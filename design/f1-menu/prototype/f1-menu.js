/* AAO285 in-game F1 menu in the original AA menu colors: tab bar, Score (scoreboard + player card + voice + vote kick),
   Weapon class, bottom bar. Reference implementation (vanilla JS, no build).

   Integration points for the game (replace the stubs at the bottom):
     game.mutePlayer(id, muted)      -> existing voice mute for that player (local, this client only)
     game.startVoteKick(id)          -> existing server vote kick
     game.castVote("yes" | "no")     -> existing vote
     api.sendReport(payload)         -> NEW: POST to aao285.gg API
     api.trackerStats(name)          -> NEW: GET tracker stats (kills, deaths, kd, rankedLevel, levelProgress)
   Live updates the game must push:  setSpeaking(id, bool), setVote(vote|null), setPlayers(list)
*/
(function () {
  const A = "../assets/";
  const LEVEL_COLOR = ["#7f9a78", "#a3bf6b", "#a3bf6b", "#e8bd68", "#e8bd68", "#e8bd68", "#e8bd68", "#e0874a", "#e0874a", "#f07a74"];
  const REASONS = [["cheat", "Cheating"], ["tk", "Teamkilling"], ["voice", "Voice / chat"], ["grief", "Griefing"], ["name", "Offensive name"], ["other", "Other"]];
  const SPK = '<path d="M2 5.5H4.5L8 2.5V13.5L4.5 10.5H2Z" fill="currentColor"/>';
  const ICON_SPEAK = '<svg viewBox="0 0 16 16" aria-hidden="true">' + SPK + '<path d="M10.3 5.6C11.2 6.6 11.2 9.4 10.3 10.4M12.3 3.8C14.3 5.8 14.3 10.2 12.3 12.2" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>';
  const ICON_MUTED = '<svg viewBox="0 0 16 16" aria-hidden="true">' + SPK + '<path d="M10.5 6L14.5 10M14.5 6L10.5 10" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';

  const state = {
    match: window.SAMPLE_MATCH,
    players: (function () {
      // ?many=1 : 16 players per team, to see how the scrolling team lists look on a full server
      const base = window.SAMPLE_PLAYERS;
      if (new URLSearchParams(location.search).get("many") !== "1") return base;
      const extra = [], names = ["Gh0st", "Sarge_PL", "Kowal", "Viper-9", "Rook", "Tank", "D3lta", "Nomad"], fl = ["pl", "de", "nl", "us", "gb", "fr", "cz", "fi"];
      ["west", "east"].forEach((team) => names.forEach((n, i) => extra.push(Object.assign({}, base.find((p) => p.team === team && !p.isLocalPlayer && !p.squadRole), {
        id: team[0] + "x" + i, name: n + (team === "east" ? "_E" : ""), clanTag: null, distinctions: [], isSpeaking: false, isLocalPlayer: false, isDead: i % 3 === 0,
        fireteam: "CD"[i % 2], squadRole: i % 4 === 0 ? "FTL" : null, honor: 10 + i * 9, score: 40 - i * 6, ping: 12 + i * 7,
        country: { code: fl[i], name: fl[i].toUpperCase() } }))));
      return base.concat(extra);
    })(),
    openId: null,          // player whose card is open
    muted: {},             // id -> true (local only)
    vote: null,            // { targetId, targetName, startedBy, yes, no, needed, secondsLeft, myVote }
    reportOpen: false,     // report form expanded inside the open card
    reasons: {},           // selected reasons in the form
    reported: {}           // id -> true (already reported this match)
  };

  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const fmt = (n) => Number(n).toLocaleString("en-US");
  const byId = (id) => state.players.find((p) => p.id === id);
  const local = () => state.players.find((p) => p.isLocalPlayer);

  /* ---------- distinctions (special status, from aao285.gg), shown like the original special icons in the Class column ---------- */
  // order = priority: the row shows the first 2, the player card shows all
  const DIST = {
    staff:      { name: "AAO285 Staff",       color: "#d9b134", svg: '<path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z" fill="currentColor"/>' },
    army:       { name: "U.S. Army verified", color: "#d7dde2", svg: '<path d="M7.5 3.5h9a2.5 2.5 0 0 1 2.5 2.5v12a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3V6a2.5 2.5 0 0 1 2.5-2.5z" fill="none" stroke="currentColor" stroke-width="1.9"/><circle cx="12" cy="6.6" r="1.2" fill="currentColor"/><path d="M12 9.6l1.25 2.55 2.8.4-2.03 1.98.48 2.79L12 16l-2.5 1.32.48-2.79-2.03-1.98 2.8-.4z" fill="currentColor"/>' },
    tournament: { name: "Tournament winner",  color: "#e8bd68", svg: '<path d="M7 3h10v4.5a5 5 0 0 1-10 0z" fill="currentColor"/><path d="M7 5H4v1.5A3.5 3.5 0 0 0 7.5 10M17 5h3v1.5A3.5 3.5 0 0 1 16.5 10" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M10.5 12.3h3V16h-3z" fill="currentColor"/><path d="M8 17h8l1 3.5H7z" fill="currentColor"/>' },
    supporter:  { name: "Supporter",          color: "#9fc7d9", svg: '<path d="M12 2.8l8.4 8.4L12 21.6l-8.4-10.4z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M3.6 11.2h16.8M12 2.8l-3.6 8.4L12 21.6l3.6-10.4z" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/>' }
  };
  const DIST_ORDER = ["staff", "army", "tournament", "supporter"];
  const distList = (p) => (p.distinctions || []).filter((d) => DIST[d.type]).sort((a, b) => DIST_ORDER.indexOf(a.type) - DIST_ORDER.indexOf(b.type));
  const distTitle = (d) => DIST[d.type].name + (d.label ? " · " + d.label : "");
  const SHORT = { staff: "Staff", army: "Army verified", tournament: "Winner", supporter: "Supporter" };
  const distShort = (d) => SHORT[d.type] + (d.label ? " · " + d.label : "");
  const distIcon = (d) => `<span class="dist" title="${esc(distTitle(d))}" style="color:${DIST[d.type].color}"><svg viewBox="0 0 24 24" aria-hidden="true">${DIST[d.type].svg}</svg></span>`;

  /* position icon, like the original: squad leader (3 chevrons), fireteam leader (2), fireteam member (1) */
  const POS = { SL: ["pos-squad-leader.svg", "Squad leader"], FTL: ["pos-fireteam-leader.svg", "Fireteam leader"], M: ["pos-member.svg", "Fireteam member"] };
  const posBox = (role) => { const p = POS[role || "M"]; return `<span class="pos" title="${p[1]}"><img src="${A}icons/${p[0]}" alt=""></span>`; };

  /* ---------- table ---------- */
  function badgeSvg(team, won) {
    const g = team === "west" ? ["#e5505c", "#83121c"] : ["#4c7fe0", "#11265f"];
    return `<svg viewBox="0 0 100 100" role="img" aria-label="${won} rounds won"><defs><linearGradient id="g${team}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${g[0]}"/><stop offset="1" stop-color="${g[1]}"/></linearGradient></defs>
      <polygon points="16,3 84,3 97,16 97,84 84,97 16,97 3,84 3,16" fill="#08090b"/>
      <polygon points="18,8 82,8 92,18 92,82 82,92 18,92 8,82 8,18" fill="url(#g${team})"/>
      <polygon points="18,8 82,8 92,18 92,82 82,92 18,92 8,82 8,18" fill="none" stroke="rgba(255,255,255,0.55)" stroke-width="2.5"/>
      <text x="50" y="70" text-anchor="middle" font-family="Barlow Condensed" font-weight="700" font-size="60" fill="#fff">${won}</text></svg>`;
  }

  function voiceHtml(p) {
    if (state.muted[p.id]) return `<span class="voice muted" title="Muted by you">${ICON_MUTED}<b>Muted</b></span>`;
    if (p.isSpeaking) return `<span class="voice speaking" title="Speaking">${ICON_SPEAK}</span>`;
    return "";
  }

  function rowHtml(p) {
    const cls = ["row", p.isDead && "is-dead", p.isLocalPlayer && "is-local", state.openId === p.id && "is-open"].filter(Boolean).join(" ");
    const ping = p.ping < 40 ? "good" : p.ping < 100 ? "mid" : "bad";
    const n = (v, extra) => `<span class="num ${extra || ""} ${v < 0 ? "neg" : ""}">${v}</span>`;
    return `<div class="slot ${state.openId === p.id ? "is-open" : ""}" data-slot="${p.id}">
      <button type="button" class="${cls}" data-row="${p.id}" aria-expanded="${state.openId === p.id}" aria-haspopup="dialog">
        <span class="kia">${p.isDead ? "✕" : ""}</span>
        <span class="cls"><b class="ft" title="${p.fireteam === "SL" ? "Squad command" : "Fireteam " + (p.fireteam || "")}">${p.fireteam && p.fireteam !== "SL" ? p.fireteam : ""}</b>${distList(p).slice(0, 2).map(distIcon).join("")}${posBox(p.squadRole)}<span title="${p.weaponClass === "AR" ? "Automatic rifleman" : p.weaponClass === "S" ? "Sniper" : "Rifleman"}">${p.weaponClass}</span>${p.isMedic ? `<span title="Medic"><img src="${A}icons/role-medic.svg" alt=""></span>` : ""}</span>
        <span class="hon">${p.honor}</span>
        <img class="rk" src="${A}ranks/${p.rank.key}.svg" alt="${esc(p.rank.name)}" title="${esc(p.rank.name)}">
        <span class="who"><img class="flag" src="${A}flags/${p.country.code}.svg" alt="${esc(p.country.name)}">
          <span class="nm">${p.clanTag ? `<i>${esc(p.clanTag)}</i>` : ""}${esc(p.name)}</span>
          ${p.isAdmin ? '<span class="tag admin">Admin</span>' : ""}${p.isLocalPlayer ? '<span class="tag you">You</span>' : ""}${voiceHtml(p)}</span>
        ${n(p.score, "score")}${n(p.goals)}${n(p.leader)}${n(p.enemy)}${n(p.kia)}${n(p.roe)}
        <span class="num ping ${ping}">${p.ping}</span>
      </button>${state.openId === p.id ? cardHtml(p) : ""}</div>`;
  }

  function teamHtml(team) {
    const t = state.match.teams[team];
    const list = state.players.filter((p) => p.team === team);
    const alive = list.filter((p) => !p.isDead).length;
    const sum = list.reduce((a, p) => a + p.score, 0);
    const th = ["", "Class", "Honor", "", "Player", "Score", "Goals", "Leader", "Enemy", "KIA", "ROE", "Ping"]
      .map((h, i) => `<span class="${i > 4 ? "r" : ""}">${h}</span>`).join("");
    return `<div class="team ${team}">
      <div class="team-head"><span class="badge">${badgeSvg(team, t.roundsWon)}</span><b class="bn">${t.name}</b>
        <span class="ba">Alive <i>${alive} / ${list.length}</i></span><span class="bw">Rounds won <i>${t.roundsWon}</i></span></div>
      <div class="rows" role="table" aria-label="${t.name}"><div class="th" aria-hidden="true">${th}</div><div class="list">${list.map(rowHtml).join("")}</div><span class="more" hidden></span></div></div>`;
  }

  function voteHtml() {
    const v = state.vote;
    if (!v) return '<div class="vote" hidden></div>';
    return `<div class="vote" role="status"><span class="vt">Vote kick</span>
      <span class="vw"><b>${esc(v.targetName)}</b> · started by ${esc(v.startedBy)}</span>
      <span class="vr"><span class="bar" aria-hidden="true"><i class="y" style="width:${Math.min(100, v.yes / v.needed * 100)}%"></i><i class="n" style="width:${Math.min(100, v.no / v.needed * 100)}%"></i></span>
      <span class="vc"><span class="y">${v.yes} yes</span> · <span class="n">${v.no} no</span> · ${v.needed} needed</span>
      <span class="vtime">0:${String(v.secondsLeft).padStart(2, "0")}</span>
      <button type="button" class="aa-btn ${v.myVote === "yes" ? "is-green" : ""}" data-act="vote-yes" ${v.myVote ? "disabled" : ""}>Yes</button>
      <button type="button" class="aa-btn ${v.myVote === "no" ? "is-red" : ""}" data-act="vote-no" ${v.myVote ? "disabled" : ""}>No</button></span></div>`;
  }

  function specHtml() {
    const s = window.SAMPLE_SPECTATORS || [];
    // same order as the table: (class area: distinction) · Honor · rank · flag · name · ADMIN
    return `<div class="spec"><b>Spectators</b>${s.map((p) => `<span class="sp">${distList(p).slice(0, 1).map(distIcon).join("")}<span class="h">${p.honor}</span><img class="rk" src="${A}ranks/${p.rank.key}.svg" alt="${esc(p.rank.name)}" title="${esc(p.rank.name)}"><img class="flag" src="${A}flags/${p.country.code}.svg" alt="${esc(p.country.name)}" title="${esc(p.country.name)}"><span class="n">${esc(p.name)}</span>${p.isAdmin ? '<span class="tag admin">Admin</span>' : ""}</span>`).join("")}
      <span class="hint">Click a player for quick actions</span></div>`;
  }

  /* ---------- player card ---------- */
  function cardHtml(p) {
    const t = p.tracker;
    const lv = t && t.rankedLevel;
    const col = lv ? LEVEL_COLOR[lv - 1] : "#7f9a78";
    const circ = 2 * Math.PI * 20;
    const dash = lv ? `${(circ * (t.levelProgress || 0)).toFixed(1)} ${circ.toFixed(1)}` : `0 ${circ.toFixed(1)}`;
    const mine = p.isLocalPlayer;
    const muted = !!state.muted[p.id];
    const vote = state.vote;
    const reported = !!state.reported[p.id];
    const picked = Object.keys(state.reasons).length > 0;
    const initial = (p.name.replace(/[^A-Za-z0-9]/g, "").charAt(0) || "?").toUpperCase();

    const tracker = t ? `
      <div class="c-label"><span>Tracker · all time</span><em>aao285.gg</em></div>
      <div class="grid3 c-stats">
        <div class="stat"><b>${fmt(t.kills)}</b><small>Kills</small></div>
        <div class="stat"><b>${fmt(t.deaths)}</b><small>Deaths</small></div>
        <div class="stat kd"><b>${t.kd.toFixed(2)}</b><small>K/D</small></div>
      </div>` : "";

    const actions = mine ? "" : `
      <div class="grid3">
        <button type="button" class="aa-btn full ${muted ? "is-red" : ""}" data-act="mute" aria-pressed="${muted}" title="${muted ? "Click to unmute" : "Mute this player's voice for you"}">${muted ? ICON_MUTED + "Muted" : "Mute voice"}</button>
        ${vote ? `<button type="button" class="aa-btn full" disabled title="${vote.targetId === p.id ? "A vote to kick this player is running" : "Another vote is running. One vote at a time."}">${vote.targetId === p.id ? "Vote running" : "Vote kick"}</button>`
               : `<button type="button" class="aa-btn full" data-act="votekick">Vote kick</button>`}
        ${reported ? `<button type="button" class="aa-btn full" disabled style="opacity:0.6">Reported</button>`
                   : `<button type="button" class="aa-btn full red-text ${state.reportOpen ? "is-red" : ""}" data-act="report" aria-expanded="${state.reportOpen}" aria-controls="report-${p.id}">Report</button>`}
      </div>
      ${reported ? '<span class="c-done" role="status">Report sent. Thank you, admins will review it.</span>' : `
      <div class="report ${state.reportOpen ? "is-open" : ""}" id="report-${p.id}" ${state.reportOpen ? "" : "inert"}><div><div class="rp">
        <span class="rt">Report ${esc(p.name)}</span>
        <div class="grid3">${REASONS.map((r) => `<button type="button" class="reason" data-reason="${r[0]}" aria-pressed="${!!state.reasons[r[0]]}">${r[1]}</button>`).join("")}</div>
        <span class="note">Sent to server admins and aao285.gg with the server, map, round, time and scoreboard.</span>
        <div class="grid3"><button type="button" class="aa-btn full" data-act="report-cancel">Cancel</button>
          <button type="button" class="aa-btn full is-red send" data-act="report-send" ${picked ? "" : "disabled"}>${picked ? "Send report" : "Pick a reason"}</button></div>
      </div></div></div>`}`;

    return `<div class="card ${p.team} down ${lastOpen === p.id ? "settled" : ""}" role="dialog" aria-label="Player ${esc(p.name)}" data-card="${p.id}">
      <div class="c-head">
        <span class="avatar"><span class="ini" aria-hidden="true">${initial}</span>${p.avatarUrl ? `<img class="photo" src="${p.avatarUrl}" alt="">` : ""}
          <img class="flag" src="${A}flags/${p.country.code}.svg" alt="${esc(p.country.name)}" title="${esc(p.country.name)}"></span>
        <div class="c-id">
          <span class="c-name"><b>${p.clanTag ? esc(p.clanTag) : ""}${esc(p.name)}</b>${p.isAdmin ? '<span class="tag admin">Admin</span>' : ""}</span>
          <span class="c-rank"><img src="${A}ranks/${p.rank.key}.svg" alt=""><span>${esc(p.rank.name)}</span></span>
          <span class="c-honor">Honor <b>${p.honor}</b></span>
          ${distList(p).length ? `<span class="c-dist">${distList(p).map((d) => `<span style="color:${DIST[d.type].color}"><svg viewBox="0 0 24 24" aria-hidden="true">${DIST[d.type].svg}</svg>${esc(distShort(d))}</span>`).join("")}</span>` : ""}
        </div>
        ${t ? `<div class="lvl" title="Ranked level">
          <span class="lt"><small>Ranked</small><b>${lv ? "Level " + lv : "Unranked"}</b></span>
          <span class="ring"><svg width="46" height="46" viewBox="0 0 46 46" aria-hidden="true"><circle cx="23" cy="23" r="20" fill="none" stroke="rgba(168,198,156,0.14)" stroke-width="4"/>
            <circle cx="23" cy="23" r="20" fill="none" stroke="${col}" stroke-width="4" stroke-linecap="round" stroke-dasharray="${dash}"/></svg>
            <span style="color:${col}">${lv || "-"}</span></span></div>` : ""}
      </div>
      ${tracker}
      ${actions}
    </div>`;
  }

  /* ---------- favorite server (saved to the launcher favorites of the signed-in account) ---------- */
  const HEART_OUT = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5s-7.5-4.6-9.3-9.2C1.4 8 3.6 4.5 7.1 4.5c2 0 3.6 1.1 4.9 2.8 1.3-1.7 2.9-2.8 4.9-2.8 3.5 0 5.7 3.5 4.4 6.8-1.8 4.6-9.3 9.2-9.3 9.2z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>';
  const HEART_FULL = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5s-7.5-4.6-9.3-9.2C1.4 8 3.6 4.5 7.1 4.5c2 0 3.6 1.1 4.9 2.8 1.3-1.7 2.9-2.8 4.9-2.8 3.5 0 5.7 3.5 4.4 6.8-1.8 4.6-9.3 9.2-9.3 9.2z" fill="currentColor"/></svg>';
  state.favorite = new URLSearchParams(location.search).get("fav") === "1";
  function renderFav() {
    document.querySelectorAll("[data-fav]").forEach((b) => {
      b.disabled = state.favorite;
      b.classList.toggle("is-fav", state.favorite);
      b.title = state.favorite ? "This server is in your launcher favorites" : "Add this server to your launcher favorites";
      b.innerHTML = (state.favorite ? HEART_FULL : HEART_OUT) + (state.favorite ? "In favorites" : (b.dataset.fav === "short" ? "Add to favorites" : "Favorite server"));
    });
  }
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-fav]");
    if (b && !state.favorite) { state.favorite = true; game.addFavoriteServer(state.match.address); renderFav(); }
  });

  /* ---------- render ---------- */
  const root = document.getElementById("scoreboard");
  let lastOpen = null;
  /* =================== DEATHMATCH (?mode=dm): everyone on one list, no teams, no squads =================== */
  const DM = new URLSearchParams(location.search).get("mode") === "dm";
  state.dm = { fragLimit: 30, maxPlayers: 24, joined: new URLSearchParams(location.search).get("joined") !== "0", weapon: "R" };
  const dmStats = (p) => { const k = Math.max(0, Math.round(p.enemy / 10 + (p.goals % 7))), d = Math.max(0, Math.round(-p.kia / 10 + (p.ping % 3)));
    return { kills: k, deaths: d, kd: d ? (k / d).toFixed(2) : k.toFixed(2), score: k * 10 - d * 2, streak: (p.honor % 5) }; };
  function dmRowHtml(p, place) {
    const st = dmStats(p), cls = ["row", p.isDead && "is-dead", p.isLocalPlayer && "is-local", state.openId === p.id && "is-open"].filter(Boolean).join(" ");
    const ping = p.ping < 40 ? "good" : p.ping < 100 ? "mid" : "bad";
    const kdc = parseFloat(st.kd) >= 1.5 ? "good" : parseFloat(st.kd) >= 1 ? "mid" : "bad";
    return `<div class="slot ${state.openId === p.id ? "is-open" : ""}" data-slot="${p.id}">
      <button type="button" class="${cls}" data-row="${p.id}" aria-expanded="${state.openId === p.id}" aria-haspopup="dialog">
        <span class="place p${place}">${place}</span>
        <span class="cls">${distList(p).slice(0, 2).map(distIcon).join("")}<span title="${p.weaponClass === "AR" ? "Automatic rifleman" : p.weaponClass === "S" ? "Sniper" : "Rifleman"}">${p.weaponClass}</span></span>
        <span class="hon">${p.honor}</span>
        <img class="rk" src="${A}ranks/${p.rank.key}.svg" alt="${esc(p.rank.name)}" title="${esc(p.rank.name)}">
        <span class="who"><img class="flag" src="${A}flags/${p.country.code}.svg" alt="${esc(p.country.name)}">
          <span class="nm">${p.clanTag ? `<i>${esc(p.clanTag)}</i>` : ""}${esc(p.name)}</span>
          ${p.isAdmin ? '<span class="tag admin">Admin</span>' : ""}${p.isLocalPlayer ? '<span class="tag you">You</span>' : ""}${voiceHtml(p)}</span>
        <span class="num score">${st.score}</span><span class="num kills">${st.kills}</span><span class="num">${st.deaths}</span>
        <span class="num kd ${kdc}">${st.kd}</span><span class="num">${st.streak || ""}</span>
        <span class="num ping ${ping}">${p.ping}</span>
      </button>${state.openId === p.id ? cardHtml(p) : ""}</div>`;
  }
  function dmHtml() {
    const list = state.players.slice().sort((a, b) => dmStats(b).score - dmStats(a).score);
    const lead = dmStats(list[0]), alive = list.filter((p) => !p.isDead).length;
    const th = ["#", "Class", "Honor", "", "Player", "Score", "Kills", "Deaths", "K/D", "Streak", "Ping"].map((h) => `<span>${h}</span>`).join("");
    return `<div class="team dm">
      <div class="team-head"><b class="bn">Free for all</b><span class="ba">Players <i>${list.length} / ${state.dm.maxPlayers}</i></span><span class="ba">Alive <i>${alive}</i></span>
        <span class="bw">Leader <i>${esc(list[0].name)}</i> · <i>${lead.kills} / ${state.dm.fragLimit}</i> kills</span></div>
      <div class="rows" role="table" aria-label="All players"><div class="th dm-th" aria-hidden="true">${th}</div><div class="list">${list.map((p, i) => dmRowHtml(p, i + 1)).join("")}</div><span class="more" hidden></span></div></div>`;
  }

  function render() {
    const m = state.match;
    if (DM) {
      root.innerHTML = `
      <div class="sb-head"><div class="sb-title"><img src="${A}icons/aao285-logo.png" alt="AAO285">
        <div><b>Deathmatch <i>|</i> ${m.map}</b><small>${m.server} · ${m.address} · First to ${state.dm.fragLimit} kills</small></div></div>
        <div class="sb-time"><b>${m.timeLeft}</b><small>Time left</small></div></div>
      ${voteHtml()}${dmHtml()}${specHtml()}`;
      placeCard(); lastOpen = state.openId; updateMore(); renderFav(); return;
    }
    root.innerHTML = `
      <div class="sb-head"><div class="sb-title"><img src="${A}icons/aao285-logo.png" alt="AAO285">
        <div><b>${m.gameType} <i>|</i> ${m.map}</b><small>${m.server} · ${m.address}${m.honorEnabled ? " · Honor-enabled" : ""}</small></div></div>
        <div class="sb-time"><b>${m.timeLeft}</b><small>Round ${m.round} of ${m.rounds}</small></div></div>
      ${voteHtml()}${teamHtml("west")}${teamHtml("east")}${specHtml()}`;
    placeCard();
    lastOpen = state.openId;
    updateMore();
    renderFav();
  }

  // expand / collapse the report form in place, so the height animates
  function toggleReport() {
    const box = root.querySelector(".report"), btn = root.querySelector('[data-act="report"]');
    if (!box) return;
    box.classList.toggle("is-open", state.reportOpen);
    box.toggleAttribute("inert", !state.reportOpen);
    btn.classList.toggle("is-red", state.reportOpen);
    btn.setAttribute("aria-expanded", String(state.reportOpen));
    box.querySelectorAll("[data-reason]").forEach((b) => b.setAttribute("aria-pressed", "false"));
    const send = box.querySelector('[data-act="report-send"]');
    send.disabled = true; send.textContent = "Pick a reason";
    if (state.reportOpen) {
      const card = root.querySelector(".card");
      setTimeout(() => { card.classList.add("settled"); placeCard(); }, 220);   // re-place after the form opened
    }
  }

  // open downwards if the card fits below the row, otherwise upwards; never outside the screen
  // The card is position: fixed (so the scrolling team list never clips it), placed next to the clicked row:
  // below the row if it fits, otherwise above it; always kept inside the screen.
  function placeCard() {
    const card = root.querySelector(".card");
    if (!card) return;
    const row = root.querySelector(".row.is-open");
    const rr = row.getBoundingClientRect(), rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
    const h = card.offsetHeight, w = card.offsetWidth, m = 8;
    let left = Math.min(rr.left + (window.innerWidth <= 1100 ? 6 : 9.375) * rem, window.innerWidth - w - m);
    let top = rr.bottom + 4, up = false;
    if (top + h > window.innerHeight - m) { top = rr.top - 4 - h; up = true; }
    if (top < m) { top = Math.max(m, window.innerHeight - m - h); up = false; }
    card.style.left = left + "px"; card.style.top = top + "px";
    card.classList.toggle("up", up); card.classList.toggle("down", !up);
  }
  window.addEventListener("resize", placeCard);
  // "N more" hint at the bottom of a team list that has rows below the visible part
  function updateMore() {
    root.querySelectorAll(".rows").forEach((box) => {
      const list = box.querySelector(".list"), hint = box.querySelector(".more");
      if (!list || !hint) return;
      const rowH = (list.querySelector(".slot") || {}).offsetHeight || 1;
      const below = Math.round((list.scrollHeight - list.clientHeight - list.scrollTop) / rowH);
      hint.hidden = below < 1; hint.textContent = "\u25BE " + below + (below === 1 ? " more player below" : " more players below");
    });
  }
  window.addEventListener("resize", updateMore);
  root.addEventListener("scroll", updateMore, true);
  // scrolling a team list closes the player card (the row moves away from it)
  root.addEventListener("scroll", (e) => { if (state.openId && e.target.classList && e.target.classList.contains("list")) { state.openId = null; state.reportOpen = false; render(); } }, true);

  /* ---------- events ---------- */
  root.addEventListener("click", (e) => {
    const row = e.target.closest("[data-row]");
    if (row) {
      const id = row.dataset.row;
      state.openId = state.openId === id ? null : id;
      state.reportOpen = false; state.reasons = {};
      return render();
    }
    const reason = e.target.closest("[data-reason]");
    if (reason) {
      const k = reason.dataset.reason;
      if (state.reasons[k]) delete state.reasons[k]; else state.reasons[k] = true;
      reason.setAttribute("aria-pressed", String(!!state.reasons[k]));
      const send = root.querySelector('[data-act="report-send"]');
      const picked = Object.keys(state.reasons).length > 0;
      send.disabled = !picked; send.textContent = picked ? "Send report" : "Pick a reason";
      return;
    }
    const act = e.target.closest("[data-act]");
    if (!act) return;
    const p = byId(state.openId);
    switch (act.dataset.act) {
      case "mute":
        state.muted[p.id] = !state.muted[p.id];
        if (!state.muted[p.id]) delete state.muted[p.id];
        game.mutePlayer(p.id, !!state.muted[p.id]);
        break;
      case "votekick":
        if (!state.vote) {
          game.startVoteKick(p.id);
          state.vote = { targetId: p.id, targetName: p.name, startedBy: local().name, yes: 1, no: 0, needed: 6, secondsLeft: 30, myVote: "yes" };
        }
        break;
      case "vote-yes": case "vote-no":
        if (state.vote && !state.vote.myVote) {
          const y = act.dataset.act === "vote-yes";
          state.vote.myVote = y ? "yes" : "no";
          state.vote[y ? "yes" : "no"] += 1;
          game.castVote(state.vote.myVote);
        }
        break;
      case "report": case "report-cancel":
        state.reportOpen = act.dataset.act === "report" ? !state.reportOpen : false;
        state.reasons = {};
        return toggleReport();
      case "report-send": {
        const m = state.match;
        api.sendReport({ target: p.name, reasons: Object.keys(state.reasons), server: m.server, address: m.address, map: m.map,
          round: m.round, time: new Date().toISOString(), reporter: local().name, scoreboard: state.players.map((x) => ({ name: x.name, team: x.team, score: x.score, roe: x.roe })) });
        state.reported[p.id] = true; state.reportOpen = false; state.reasons = {};
        break;
      }
    }
    render();
  });

  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || !state.openId) return;
    if (state.reportOpen) { state.reportOpen = false; state.reasons = {}; return toggleReport(); }
    state.openId = null;
    render();
  });
  document.addEventListener("mousedown", (e) => {
    if (state.openId && !e.target.closest(".slot.is-open") && !e.target.closest(".vote")) { state.openId = null; state.reportOpen = false; render(); }
  });


  /* ---------- WEAPON CLASS ---------- */
  const CHEV2 = '<svg viewBox="0 0 14 14" aria-hidden="true"><path d="M1 6L7 1L13 6V8.5L7 3.5L1 8.5Z M1 11L7 6L13 11V13.5L7 8.5L1 13.5Z" fill="currentColor"/></svg>';
  Object.assign(state, { tab: "score", slot: "a2", medic: true, loadout: "1" });
  const wcRoot = document.getElementById("weaponclass");
  const DM_CLASSES = [
    { cls: "R", name: "Rifleman", weapon: "M16A2 rifle", kit: "6 magazines, 2 frag, 1 smoke, 1 flashbang" },
    { cls: "AR", name: "Automatic rifleman", weapon: "M249 SAW", kit: "3 box magazines, 1 frag, 1 smoke" },
    { cls: "S", name: "Sniper", weapon: "M24 sniper rifle", kit: "5 clips, M9 pistol, 1 smoke", qual: "Marksman", max: 3 }
  ];
  function renderWCDM() {
    const used = (c) => state.players.filter((p) => p.weaponClass === c).length;
    wcRoot.innerHTML = `
      <section class="panel wc-board dm-wc" aria-label="Weapon class">
        <div class="wc-top"><h2>Weapon class</h2><span class="dm-mode">Deathmatch · no teams, no squads</span></div>
        <p class="dm-hint">Pick your weapon. You spawn with it on your next respawn.</p>
        <div class="dm-classes">${DM_CLASSES.map((c) => { const on = state.dm.weapon === c.cls, n = used(c.cls), full = c.max && n >= c.max && !on;
          return `<div class="dm-class ${on ? "is-on" : ""}"><span class="big">${c.cls}</span>
            <b>${c.name}</b><span class="w">${c.weapon}</span><span class="k">${c.kit}</span>
            <span class="u">${n}${c.max ? " / " + c.max : ""} players${c.qual ? " · needs " + c.qual + " qual." : ""}</span>
            ${on ? '<span class="sel">\u2713 Selected</span>' : full ? '<button type="button" class="aa-btn" disabled>Full</button>' : `<button type="button" class="aa-btn" data-dmw="${c.cls}">Select</button>`}</div>`; }).join("")}</div>
      </section>
      <div class="wc-side">
        <section class="panel ua dm-join"><div class="top"><h2>${state.dm.joined ? "In the match" : "Join the match"}</h2></div>
          <p>${state.dm.joined ? "You are playing. Your new weapon is used on the next respawn." : "No team to pick. Choose a weapon and join, you spawn right away."}</p>
          ${state.dm.joined ? '<button type="button" class="aa-btn full is-joined" disabled>\u2713 Joined</button>' : '<button type="button" class="aa-btn full is-on dm-joinbtn" data-dmjoin="1">Join match</button>'}
          <button type="button" class="aa-btn full" data-dmspec="1">Spectate</button></section>
        <div class="panel opt"><b>Weapon loadout</b><select id="loadout" aria-label="Weapon loadout">${[1, 2, 3, 4, 5].map((n) => `<option value="${n}" ${state.loadout == n ? "selected" : ""}>Set ${n}</option>`).join("")}</select></div>
      </div>`;
  }
  function renderWC() {
    if (DM) return renderWCDM();
    const sq = window.SAMPLE_SQUAD, me = local();
    const who = (name) => state.players.find((p) => p.name === name);
    const slotHtml = (s) => {
      const mine = state.slot === s.id;
      const occName = mine ? me.name : (s.player === me.name ? null : s.player);
      const p = occName && who(occName);
      const lead = posBox(s.lead);
      const occ = p ? `<span class="occ"><img src="${A}ranks/${p.rank.key}.svg" alt="${esc(p.rank.name)}"><img class="flag" src="${A}flags/${p.country.code}.svg" alt="${esc(p.country.name)}" title="${esc(p.country.name)}"><span class="n">${esc(p.name)}</span><span class="h">${p.honor}</span></span>`
                    : `<span class="occ open">Open slot</span>`;
      const act = mine ? '<span class="act mine">Your slot</span>'
                : occName ? '<span class="act">Taken</span>'
                : s.qualified === false ? `<span class="act qual" title="Needs ${s.needsQual} qualification">${s.needsQual} qual.</span>`
                : `<button type="button" class="aa-btn" data-pick="${s.id}">Select</button>`;
      return `<div class="ws ${mine ? "is-mine" : ""}" title="${esc(s.role)}"><span class="sym">${lead}<span>${s.cls}</span></span>${occ}${act}</div>`;
    };
    const unit = (u) => `<div class="unit ${u.mark === "SL" ? "sl" : ""}"><span class="mark" aria-label="${u.mark === "SL" ? "Squad command" : "Fireteam " + u.mark}">${u.mark === "SL" ? CHEV2 : u.mark}</span>
      <div class="slots">${u.slots.map(slotHtml).join("")}</div></div>`;
    const ua = window.SAMPLE_UNASSIGNED || [];
    wcRoot.innerHTML = `
      <section class="panel wc-board" aria-label="Squad slots">
        <div class="wc-top"><h2>Weapon class</h2><span>${esc(state.match.teams[sq.team].name)} · ${esc(sq.squad)}</span></div>
        <div class="wc-th" aria-hidden="true"><span></span><span>Class</span><span>Player</span><span></span></div>
        ${unit(sq.units[0])}<div class="units">${sq.units.slice(1).map(unit).join("")}</div>
      </section>
      <div class="wc-side">
        <section class="panel ua" aria-label="Unassigned players">
          <div class="top"><h2>Unassigned</h2><span>${ua.length} players</span></div>
          <p>Pick a slot within 30 s or the server places you automatically.</p>
          <div class="uth" aria-hidden="true"><span></span><span></span><span>Player</span><span class="r">Honor</span><span class="r">Score</span><span class="r">Time</span></div>
          ${ua.map((u) => `<div class="ur"><img class="flag" src="${A}flags/${u.country}.svg" alt=""><img class="rk" src="${A}ranks/${u.rank}.svg" alt="">
            <span class="n">${esc(u.name)}</span><span class="num hon r">${u.honor}</span><span class="num r">${u.score}</span><span class="num r">${u.time}</span></div>`).join("")}
        </section>
        <label class="panel opt" for="medic"><span><b>Request medic class</b><small>Needs Combat Lifesaver training</small></span>
          <input id="medic" type="checkbox" ${state.medic ? "checked" : ""}></label>
        <div class="panel opt"><b>Weapon loadout</b><select id="loadout" aria-label="Weapon loadout">${[1, 2, 3, 4, 5].map((n) => `<option value="${n}" ${state.loadout == n ? "selected" : ""}>Set ${n}</option>`).join("")}</select></div>
      </div>`;
  }
  wcRoot.addEventListener("click", (e) => {
    const b = e.target.closest("[data-pick]");
    if (b) { state.slot = b.dataset.pick; game.selectSlot(state.slot); renderWC(); }
    const w = e.target.closest("[data-dmw]");
    if (w) { state.dm.weapon = w.dataset.dmw; game.selectWeaponClass(state.dm.weapon); renderWC(); }
    if (e.target.closest("[data-dmjoin]")) { state.dm.joined = true; game.joinMatch(state.dm.weapon); renderWC(); }
    if (e.target.closest("[data-dmspec]")) { state.dm.joined = false; game.spectate(); renderWC(); }
  });
  wcRoot.addEventListener("change", (e) => {
    if (e.target.id === "medic") { state.medic = e.target.checked; game.requestMedic(state.medic); }
    if (e.target.id === "loadout") { state.loadout = e.target.value; game.setLoadout(Number(state.loadout)); }
  });


  /* ---------- TEAM ---------- */
  const SQ_BADGE = (team) => { const g = team === "west" ? ["#c23a4c", "#5e1520"] : ["#5a59c0", "#26266a"];
    return `<svg viewBox="0 0 100 100" aria-hidden="true"><defs><linearGradient id="tb${team}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${g[0]}"/><stop offset="1" stop-color="${g[1]}"/></linearGradient></defs>
      <polygon points="18,8 82,8 92,18 92,82 82,92 18,92 8,82 8,18" fill="url(#tb${team})" stroke="rgba(243,236,217,0.6)" stroke-width="2.5"/>
      <path d="M28 58L50 40L72 58V68L50 50L28 68Z" fill="#f3ecd9"/><path d="M28 42L50 24L72 42V50L50 32L28 50Z" fill="#f3ecd9" opacity="0.6"/></svg>`; };
  state.myTeam = new URLSearchParams(location.search).get("team") === "none" ? null : "west";   // demo: ?team=none = not on a team yet
  function renderJoinDM() {
    const n = state.players.length, max = state.dm.maxPlayers, full = n >= max && !state.dm.joined;
    document.getElementById("view-team").innerHTML = `<div class="ts"><div class="ts-cards dm-one">
      <section class="panel tcard ${state.dm.joined ? "is-mine" : ""}">
        <div class="th2"><div><b class="dm-title">Deathmatch</b><small><i>${n} / ${max}</i> players · first to <i>${state.dm.fragLimit}</i> kills · no teams</small></div>
          ${state.dm.joined ? '<span class="you-here">You are in</span>' : ""}</div>
        <div class="well brief aa-scroll"><p><b>FREE FOR ALL:</b> every player for himself. No teams, no squads, no objectives.</p>
          <p><b>WIN:</b> the first player to ${state.dm.fragLimit} kills, or the most kills when the time runs out.</p>
          <p><b>RULES:</b> respawn after a few seconds, pick your weapon in Weapon class (F2). Honor counts on honor-enabled servers.</p></div>
        <div class="members">${state.players.map((p) => `<span class="${p.isLocalPlayer ? "me" : ""}"><img class="rk" src="${A}ranks/${p.rank.key}.svg" alt=""><img class="flag" src="${A}flags/${p.country.code}.svg" alt="">${esc(p.name)}</span>`).join("")}</div>
        <div class="tfoot">${state.dm.joined ? '<button type="button" class="aa-btn join is-joined" disabled>\u2713 Joined</button>'
          : full ? '<button type="button" class="aa-btn join" disabled>Server full</button>' : '<button type="button" class="aa-btn join is-on" data-dmjoin2="1">Join match</button>'}</div>
      </section></div>
      <div class="panel ts-bar"><span class="muted-text">Deathmatch has no teams. Join and you spawn right away.</span>
      <button type="button" class="aa-btn" data-join="spectate">Spectate</button></div></div>`;
  }
  // Classic team select, stacked like the original (West on top, East below), one band per team:
  // header strip | briefing (left) + roster and Join (right)
  function renderTeam() {
    if (DM) return renderJoinDM();
    const max = window.SAMPLE_TEAMS_MAX || 8;
    const q = new URLSearchParams(location.search);
    const fullTeam = q.get("full");
    const cnt = (team) => fullTeam === team ? max : state.players.filter((p) => p.team === team).length;
    const band = (team) => {
      const t = state.match.teams[team], list = state.players.filter((p) => p.team === team), n = cnt(team);
      const mine = state.myTeam === team, full = n >= max && !mine;
      const other = team === "west" ? "east" : "west", switching = state.myTeam === other;
      const btn = mine ? `<button type="button" class="aa-btn join is-joined" disabled>\u2713 Joined</button>`
                : full ? `<button type="button" class="aa-btn join" disabled>Team full</button>`
                : `<button type="button" class="aa-btn join is-on" data-join="${team}">${switching ? "Switch to " + t.name : "Join " + t.name}</button>`;
      const status = mine ? '<span class="tstat mine">You are on this team</span>'
                   : full ? `<span class="tstat full">Team full (${n} / ${max})</span>`
                   : n > cnt(other) ? '<span class="tstat warn">More players than the other team. The server may balance you back.</span>'
                   : `<span class="tstat">${max - n} free ${max - n === 1 ? "slot" : "slots"}</span>`;
      const empty = Math.max(0, Math.min(max, 12) - list.length);
      return `<section class="panel tband ${team} ${mine ? "is-mine" : ""}" aria-label="${t.name}">
        <header class="tb-head"><span class="tb-badge">${t.roundsWon}</span><b>${t.name}</b>
          <span class="tb-meta"><i>${n} / ${max}</i> players</span><span class="tb-meta"><i>${t.roundsWon}</i> rounds won</span>
          ${mine ? '<span class="you-here">Your team</span>' : ""}</header>
        <div class="tb-body">
          <div class="tb-brief aa-scroll" tabindex="0" aria-label="Mission briefing">${(window.SAMPLE_BRIEFING || []).map((p) => `<p>${p}</p>`).join("")}</div>
          <div class="tb-side">
            <div class="tb-roster" aria-label="Players">${list.map((p) => `<div class="tb-p ${p.isLocalPlayer ? "me" : ""}"><img class="rk" src="${A}ranks/${p.rank.key}.svg" alt=""><img class="flag" src="${A}flags/${p.country.code}.svg" alt=""><span>${p.clanTag ? esc(p.clanTag) : ""}${esc(p.name)}</span><i>${p.honor}</i></div>`).join("")}${'<div class="tb-p open">Open slot</div>'.repeat(empty)}</div>
            <div class="tb-foot">${status}${btn}</div>
          </div>
        </div>
      </section>`;
    };
    document.getElementById("view-team").innerHTML = `<div class="ts ts-stack">${band("west")}${band("east")}
      <div class="panel ts-bar"><button type="button" class="aa-btn" data-join="auto">Auto select</button>
      <span class="muted-text">Read the mission briefing, then pick a team. Teams are balanced by the server.</span>
      <button type="button" class="aa-btn" data-join="spectate">Spectate</button></div></div>`;
  }
  document.getElementById("view-team").addEventListener("click", (e) => {
    if (e.target.closest("[data-dmjoin2]")) { state.dm.joined = true; game.joinMatch(state.dm.weapon); return renderTeam(); }
    const b = e.target.closest("[data-join]"); if (!b) return;
    const v = b.dataset.join;
    if (v === "west" || v === "east") { state.myTeam = v; game.joinTeam(v); } else if (v === "auto") game.joinTeam("auto"); else game.spectate();
    renderTeam();
  });

  /* ---------- MAP ---------- */
  function renderMap() {
    const m = window.SAMPLE_MAP, st = (o) => o.state === "Contested" ? "var(--gold)" : o.team === "west" ? "var(--west)" : "var(--east)";
    document.getElementById("view-map").innerHTML = `<div class="mv">
      <section class="panel pv mv-map" aria-label="Map"><header class="sec-h"><b>${esc(m.name)}</b><span class="sub">Overhead map</span>
        <span class="hint">Callouts: grid letter + numbers, e.g. "Bravo, 45 by 95"</span></header>
        <div class="frame"><img src="${m.image}" alt="Overhead map of ${esc(m.name)}">
          ${m.gridX.map((x) => `<span class="gx" style="left:${x}%">${x}</span>`).join("")}
          ${m.gridY.map((y, i) => `<span class="gy" style="top:${((i + 1) * 10.06).toFixed(1)}%">${y}</span>`).join("")}
          ${m.objectives.map((o) => `<span class="obj-pin ${o.team}" style="left:${o.x}%;top:${o.y}%">${o.key}</span>`).join("")}</div>
        <span class="muted-text">Map created by America's Army</span></section>
      <aside class="panel pv mv-side"><header class="sec-h"><b>Objectives</b><span class="hint">${m.objectives.length}</span></header>
        ${m.objectives.map((o) => `<div class="well obj"><span class="k ${o.team}">${o.key}</span><span><b>${esc(o.title)}</b><small style="color:${st(o)}">${esc(o.state)}</small></span></div>`).join("")}
        <span class="sec">Tour</span><p>${esc(m.tour)}</p>
        <span class="sec">Your position</span><p>Shown on the live map in game.</p></aside></div>`;
  }

  /* ---------- SERVER INFO ---------- */
  const ICON_DISCORD = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M19.6 5.4A17 17 0 0 0 15.4 4l-.5 1a15.7 15.7 0 0 0-5.8 0L8.6 4a17 17 0 0 0-4.2 1.4C1.7 9.4 1 13.3 1.3 17.2a17 17 0 0 0 5.2 2.6l1.1-1.8a11 11 0 0 1-1.7-.8l.4-.3a12.2 12.2 0 0 0 11.4 0l.4.3a11 11 0 0 1-1.7.8l1.1 1.8a17 17 0 0 0 5.2-2.6c.4-4.5-.7-8.4-3.1-11.8ZM8.5 14.8c-1 0-1.9-1-1.9-2.1s.8-2.1 1.9-2.1 1.9 1 1.9 2.1-.8 2.1-1.9 2.1Zm7 0c-1 0-1.9-1-1.9-2.1s.8-2.1 1.9-2.1 1.9 1 1.9 2.1-.8 2.1-1.9 2.1Z"/></svg>';
  function renderInfo() {
    const s = window.SAMPLE_SERVER, m = state.match, max = window.SAMPLE_TEAMS_MAX || 8, L = window.AAO_LINKS;
    const cnt = (t) => state.players.filter((p) => p.team === t).length;
    const kv = (a, b) => `<div class="kv"><span>${esc(a)}</span><span>${b}</span></div>`;
    document.getElementById("view-info").innerHTML = `<div class="si2">
      <section class="panel si-about" aria-label="About AAO285">
        <img class="si-banner" src="${A}img/aao285-banner.jpg" alt="AAO285, America's Army 2.8.5 online, free to play">
        <div class="si-idea">
          <h3>America's Army 2.8.5, alive again</h3>
          <p>AAO285 is a free, non-commercial community project. We keep the legendary America's Army 2.8.5 running in your browser and on PC: one account, your name in game, tracked stats, honor and community servers.</p>
          <p>Play fair, help new players, and come say hi on Discord. That is where tournaments, events, updates and server news happen.</p>
          <div class="si-cta"><button type="button" class="aa-btn discord" data-url="${L.discord}">${ICON_DISCORD}Join our Discord</button>
            <button type="button" class="aa-btn" data-url="https://aao285.gg/">Open aao285.gg</button></div>
        </div>
        <nav class="si-links" aria-label="Useful links"><span class="sec">Useful links</span>
          ${L.links.map((l) => `<button type="button" class="si-link" data-url="${l[2]}"><b>${esc(l[0])}</b><span>${esc(l[1])}</span></button>`).join("")}</nav>
      </section>
      <section class="panel si-srv aa-scroll" aria-label="This server">
        <header class="sec-h"><img src="${A}flags/${s.country}.svg" alt=""><b>${esc(s.name)}</b><span class="addr">${esc(s.address)}</span>
          <span class="btns"><button type="button" class="aa-btn" data-act-info="copy">Copy address</button><button type="button" class="aa-btn fav-btn" data-fav="short"></button></span></header>
        <div class="si-body">
          <div class="well motd">${esc(s.motd)}</div>
          <div class="tiles si-tiles">
            <div class="tile"><small>Map</small><b>${esc(m.map)}</b></div><div class="tile"><small>Round</small><b>${m.round} / ${m.rounds}</b></div>
            <div class="tile"><small>Time left</small><b>${m.timeLeft}</b></div>
            <div class="tile"><small>Assault West</small><b style="color:var(--west)">${cnt("west")} / ${max}</b></div>
            <div class="tile"><small>Assault East</small><b style="color:var(--east)">${cnt("east")} / ${max}</b></div></div>
          <div class="si-cols"><div><span class="sec">Server rules</span>${s.rules.map((r) => kv(r[0], esc(r[1]))).join("")}</div>
            <div><span class="sec">Server details</span>${s.details.map((r) => kv(r[0], r[0] === "Admins online" ? esc(r[1]) + ' <span class="tag admin" style="margin-left:6px">Admin</span>' : r[0] === "Discord" ? `<a href="#" data-url="${L.discord}">${esc(r[1])}</a>` : esc(r[1]))).join("")}</div></div>
        </div>
      </section></div>`;
    renderFav();
  }
  document.getElementById("view-info").addEventListener("click", (e) => {
    const u = e.target.closest("[data-url]");
    if (u) { e.preventDefault(); game.openUrl(u.dataset.url); }
  });

  /* ---------- MATCH STATS ---------- */
  function renderStats() {
    const s = window.SAMPLE_MATCH_STATS, me = local();
    document.getElementById("view-stats").innerHTML = `<section class="panel pv ms aa-scroll">
      <header class="sec-h"><b>Current match stats</b><span class="sub gold">${esc(me.name)}</span><span class="hint">Resets when you leave. Saved to your Personnel Jacket at round end.</span></header>
      <div class="tiles ms-tiles">
        <div class="tile"><small>Time played</small><b>${s.timePlayed}</b><span>Alive ${s.timeAlive}</span></div>
        <div class="tile"><small>Rounds</small><b>${s.rounds}</b><span>Survived and won ${s.survivedWon}, survived and lost ${s.survivedLost}</span></div>
        <div class="tile"><small>Objectives captured</small><b style="color:var(--green)">${s.objectives}</b><span>Deaths while capturing ${s.deathsCapturing}</span></div>
        <div class="tile"><small>Grenades</small><b>${s.grenadesThrown} / ${s.grenadesHit}</b><span>Thrown / hit</span></div></div>
      <span class="sec">Your score this map</span>
      <div class="ms-score">${[["Score", me.score], ["Goals", me.goals], ["Leader", me.leader], ["Enemy", me.enemy], ["KIA", me.kia], ["ROE", me.roe], ["Honor", me.honor]].map((x) =>
        `<div class="tile"><small>${x[0]}</small><b${x[0] === "ROE" && x[1] < 0 ? ' style="color:var(--red)"' : x[0] === "Score" ? ' style="color:var(--gold)"' : ""}>${fmt(x[1])}</b></div>`).join("")}</div>
      <span class="sec">Accuracy by weapon</span>
      <div><div class="acc-h"><span>Weapon group</span><span class="r">Fired</span><span class="r">Hit</span><span>Accuracy</span><span></span></div>
        <div style="display:flex;flex-direction:column;gap:1px;margin-top:3px">${s.weapons.map((w) => { const pct = w[1] ? Math.round(w[2] / w[1] * 100) : 0;
          return `<div class="acc${w[1] ? "" : " none"}"><b>${esc(w[0])}</b><span class="num r">${w[1]}</span><span class="num hit r">${w[2]}</span><span class="barw"><i style="width:${pct}%"></i></span><span class="num pct r">${w[1] ? pct + "%" : "-"}</span></div>`; }).join("")}</div></div>
    </section>`;
  }

  /* ---------- HELP ---------- */
  function renderHelp() {
    const def = (t, d) => `<div class="def"><b>${t}</b><span>${d}</span></div>`;
    const leg = (i, d) => `<div class="leg"><span>${i}</span><span>${d}</span></div>`;
    const box = (x) => `<span class="cls-box">${x}</span>`;
    const ico = (f) => `<img src="${A}icons/${f}" alt="">`;
    const key = (k, a) => `<div class="key"><kbd>${k}</kbd>${a}</div>`;
    const show = ["pvt", "cpl", "sgt", "sfc", "sgm", "cpt", "col", "ga"];
    const lad = (window.RANK_LADDER || []).filter((r) => show.includes(r.key));
    document.getElementById("view-help").innerHTML = `<div class="hv aa-scroll">
      <section class="panel span2"><header class="sec-h"><b>Scoreboard columns</b></header>
        ${def("Honor", "Your experience level. Grows from score on honor-enabled servers, ROE takes it away.")}${def("Score", "Total for this map: goals + leader + enemy + KIA + ROE.")}
        ${def("Goals", "Objective points: capturing, holding, winning the round.")}${def("Leader", "Squad and fireteam leaders gain on a win, lose on a loss.")}
        ${def("Enemy", "+10 for each enemy neutralized.")}${def("KIA", "−10 each time you are killed in action.")}
        ${def("ROE", "Penalty for hurting teammates or civilians. Around −400 gets you kicked.")}${def("Ping", "Your connection to the server in milliseconds.")}</section>
      <section class="panel"><header class="sec-h"><b>Icons</b></header>
        ${leg(box(ico("pos-squad-leader.svg")), "Squad leader")}${leg(box(ico("pos-fireteam-leader.svg")), "Fireteam leader")}${leg(box(ico("pos-member.svg")), "Fireteam member")}${leg('<span class="cls"><b class="ft">A</b></span>', "Fireteam (A to D)")}${leg(box("R"), "Rifleman")}
        ${leg(box("AR"), "Automatic rifleman")}${leg(box("S"), "Sniper")}${leg(box(ico("role-medic.svg")), "Medic")}
        ${DIST_ORDER.map((k) => leg(`<span class="cls">${distIcon({ type: k })}</span>`, DIST[k].name)).join("")}
        ${leg('<span class="tag admin">Admin</span>', "Server admin")}${leg('<span class="voice speaking">' + ICON_SPEAK + "</span>", "Speaking")}
        ${leg('<span class="voice muted">' + ICON_MUTED + "<b>Muted</b></span>", "Muted by you")}${leg('<span style="color:var(--sage-dim);padding-left:6px">✕</span>', "Killed this round")}</section>
      <section class="panel"><header class="sec-h"><b>Ranks (aao285.gg)</b></header>
        ${lad.map((r) => `<div class="rkr"><img src="${A}ranks/${r.key}.svg" alt=""><b>${esc(r.name)}</b><span>${fmt(r.minScore)}</span></div>`).join("")}
        <span class="muted-text">Earned from total ranked score. Full ladder on your Personnel Jacket.</span></section>
      <section class="panel span4"><header class="sec-h"><b>Keys</b></header><div class="keys4">
        ${key("F1", "Scoreboard")}${key("F2", "Weapon class")}${key("F3", "Team select")}${key("F5", "Map")}${key("F6", "Vote kick")}${key("T", "Say")}
        ${key("Y", "Team say")}${key("M", "Call for medic")}${key("B", "Binoculars")}${key("V", "Night vision")}${key("Esc", "Menu")}${key("`", "Console")}</div></section>
    </div>`;
  }

  /* ---------- tabs ---------- */
  const VIEWS = { score: null, class: renderWC, team: renderTeam, map: renderMap, info: renderInfo, stats: renderStats, help: renderHelp };
  function setTab(tab) {
    if (!(tab in VIEWS)) return;
    state.tab = tab;
    document.querySelectorAll("[data-tab]").forEach((b) => { const on = b.dataset.tab === tab; b.classList.toggle("is-on", on); b.setAttribute("aria-selected", String(on)); });
    Object.keys(VIEWS).forEach((k) => { document.getElementById("view-" + k).hidden = k !== tab; });
    if (VIEWS[tab]) VIEWS[tab]();
  }
  document.querySelector(".tabs").addEventListener("click", (e) => {
    const b = e.target.closest("[data-tab]");
    if (b) setTab(b.dataset.tab);
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "F1") { e.preventDefault(); setTab("score"); }
    if (e.key === "F2") { e.preventDefault(); setTab("class"); }
    if (e.key === "F3") { e.preventDefault(); setTab("team"); }
    if (e.key === "F5") { e.preventDefault(); setTab("map"); }
  });

  /* ---------- live updates from the game (demo: random talkers + vote countdown) ---------- */
  window.AAO285Card = {
    state, render,
    setSpeaking(id, on) { const p = byId(id); if (p && p.isSpeaking !== on) { p.isSpeaking = on; render(); } },
    setVote(v) { state.vote = v; render(); },
    open(id, opts) { state.openId = id; Object.assign(state, opts || {}); render(); },
    setTab
  };
  const demo = new URLSearchParams(location.search).get("demo") !== "0";
  if (demo) {
    setInterval(() => {
      const p = state.players[Math.floor(Math.random() * state.players.length)];
      if (!p.isLocalPlayer) window.AAO285Card.setSpeaking(p.id, !p.isSpeaking);
    }, 1200);
    setInterval(() => {
      if (!state.vote) return;
      state.vote.secondsLeft -= 1;
      if (state.vote.secondsLeft <= 0) state.vote = null;
      render();
    }, 1000);
  }

  /* ---------- stubs: replace with the real game / API calls ---------- */
  const game = window.game || {
    mutePlayer: (id, muted) => console.log("[game] mute", id, muted),
    startVoteKick: (id) => console.log("[game] vote kick", id),
    castVote: (v) => console.log("[game] vote", v),
    selectSlot: (id) => console.log("[game] select slot", id),
    requestMedic: (on) => console.log("[game] request medic", on),
    setLoadout: (n) => console.log("[game] loadout set", n),
    joinTeam: (t) => console.log("[game] join team", t),
    joinMatch: (w) => console.log("[game] join deathmatch with", w),
    selectWeaponClass: (c) => console.log("[game] weapon class", c),
    spectate: () => console.log("[game] spectate"),
    addFavoriteServer: (address) => console.log("[launcher] add favorite server", address),
    openUrl: (url) => { console.log("[game] open in system browser", url); try { window.open(url, "_blank", "noopener"); } catch (e) {} }
  };
  const api = window.aaoApi || { sendReport: (payload) => console.log("[api] report", payload) };

  if (DM) { const t = document.querySelector('[data-tab="team"]'); t.innerHTML = 'Join <kbd>F3</kbd>'; document.documentElement.classList.add("is-dm"); }
  render();
  const startTab = new URLSearchParams(location.search).get("tab");
  if (startTab) setTab(startTab);
})();
