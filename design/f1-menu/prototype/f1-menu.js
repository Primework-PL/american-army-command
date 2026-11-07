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
    players: window.SAMPLE_PLAYERS,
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
        <span class="hon">${p.honor}</span>
        <img class="rk" src="${A}ranks/${p.rank.key}.svg" alt="${esc(p.rank.name)}" title="${esc(p.rank.name)}">
        <span class="cls">${p.squadRole === "SL" ? `<span title="Squad leader"><img src="${A}icons/role-squad-leader.svg" alt=""></span>` : ""}${p.squadRole === "FTL" ? `<span title="Fireteam leader"><img src="${A}icons/role-fireteam-leader.svg" alt=""></span>` : ""}<span>${p.weaponClass}</span>${p.isMedic ? `<span title="Medic"><img src="${A}icons/role-medic.svg" alt=""></span>` : ""}</span>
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
    const th = ["", "Honor", "", "Class", "Player", "Score", "Goals", "Leader", "Enemy", "KIA", "ROE", "Ping"]
      .map((h, i) => `<span class="${i > 4 ? "r" : ""}">${h}</span>`).join("");
    return `<div class="team ${team}"><div class="badge">${badgeSvg(team, t.roundsWon)}<span class="bn">${t.name}</span>
      <span class="ba">Alive ${alive} / ${list.length}</span><span class="bs">Σ ${sum}</span></div>
      <div class="rows" role="table" aria-label="${t.name}"><div class="th" aria-hidden="true">${th}</div><div class="list">${list.map(rowHtml).join("")}</div></div></div>`;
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
    return `<div class="spec"><b>Spectators</b>${s.map((p) => `<span class="sp"><img class="flag" src="${A}flags/${p.country.code}.svg" alt="${esc(p.country.name)}">
      <img class="rk" src="${A}ranks/${p.rank.key}.svg" alt="${esc(p.rank.name)}"><span class="h">${p.honor}</span><span>${esc(p.name)}</span>${p.isAdmin ? '<span class="tag admin">Admin</span>' : ""}</span>`).join("")}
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

  /* ---------- render ---------- */
  const root = document.getElementById("scoreboard");
  let lastOpen = null;
  function render() {
    const m = state.match;
    root.innerHTML = `
      <div class="sb-head"><div class="sb-title"><img src="${A}icons/aao285-icon.svg" alt="">
        <div><b>${m.gameType} <i>|</i> ${m.map}</b><small>${m.server} · ${m.address}${m.honorEnabled ? " · Honor-enabled" : ""}</small></div></div>
        <div class="sb-time"><b>${m.timeLeft}</b><small>Round ${m.round} of ${m.rounds}</small></div></div>
      ${voteHtml()}${teamHtml("west")}${teamHtml("east")}${specHtml()}`;
    placeCard();
    lastOpen = state.openId;
    const sel = state.openId && byId(state.openId);
    document.getElementById("buddy").disabled = !sel || sel.isLocalPlayer;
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
      setTimeout(() => {   // flip up if the expanded card no longer fits
        const r = card.getBoundingClientRect();
        if (card.classList.contains("down") && r.bottom > window.innerHeight - 12) { card.classList.add("settled"); card.classList.replace("down", "up"); }
      }, 220);
    }
  }

  // open downwards if the card fits below the row, otherwise upwards; never outside the screen
  function placeCard() {
    const card = root.querySelector(".card");
    if (!card) return;
    const r = card.getBoundingClientRect();
    if (r.bottom > window.innerHeight - 12) {
      card.classList.replace("down", "up");
      if (card.getBoundingClientRect().top < 12) card.classList.replace("up", "down");
    }
  }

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
  function renderWC() {
    const sq = window.SAMPLE_SQUAD, me = local();
    const who = (name) => state.players.find((p) => p.name === name);
    const slotHtml = (s) => {
      const mine = state.slot === s.id;
      const occName = mine ? me.name : (s.player === me.name ? null : s.player);
      const p = occName && who(occName);
      const lead = s.lead === "SL" ? `<span title="Squad leader"><img src="${A}icons/role-squad-leader.svg" alt=""></span>`
                 : s.lead === "FTL" ? `<span title="Fireteam leader"><img src="${A}icons/role-fireteam-leader.svg" alt=""></span>` : '<span class="empty"></span>';
      const occ = p ? `<span class="occ"><img src="${A}ranks/${p.rank.key}.svg" alt="${esc(p.rank.name)}"><span class="n">${esc(p.name)}</span><span class="h">${p.honor}</span></span>`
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
  state.myTeam = "west";
  function renderTeam() {
    const max = window.SAMPLE_TEAMS_MAX || 8;
    const card = (team) => {
      const t = state.match.teams[team], list = state.players.filter((p) => p.team === team), mine = state.myTeam === team, full = list.length >= max && !mine;
      return `<section class="panel tcard ${team} ${mine ? "is-mine" : ""}">
        <div class="th2">${SQ_BADGE(team)}<div><b>${t.name}</b><small><i>${list.length} / ${max}</i> players · ${t.roundsWon} rounds won</small></div></div>
        <div class="well brief aa-scroll">${(window.SAMPLE_BRIEFING || []).map((p) => `<p>${p}</p>`).join("")}</div>
        <div class="members">${list.map((p) => `<span>${p.clanTag ? esc(p.clanTag) : ""}${esc(p.name)}</span>`).join("")}</div>
        <div class="tfoot">${mine ? '<span class="on">You are on this team</span>' : full ? '<span class="full">Team full</span>' : `<button type="button" class="aa-btn is-on" data-join="${team}">Join</button>`}</div>
      </section>`;
    };
    document.getElementById("view-team").innerHTML = `<div class="ts"><div class="ts-cards">${card("west")}${card("east")}</div>
      <div class="panel ts-bar"><button type="button" class="aa-btn" data-join="auto">Auto select</button>
      <span class="muted-text">Read the mission briefing, then pick a team. Teams are balanced by the server.</span>
      <button type="button" class="aa-btn" data-join="spectate">Spectate</button></div></div>`;
  }
  document.getElementById("view-team").addEventListener("click", (e) => {
    const b = e.target.closest("[data-join]"); if (!b) return;
    const v = b.dataset.join;
    if (v === "west" || v === "east") { state.myTeam = v; game.joinTeam(v); } else if (v === "auto") game.joinTeam("auto"); else game.spectate();
    renderTeam();
  });

  /* ---------- MAP ---------- */
  function renderMap() {
    const m = window.SAMPLE_MAP;
    document.getElementById("view-map").innerHTML = `<div class="mv">
      <section class="panel pv mv-map" aria-label="Map"><div style="display:flex;align-items:baseline;justify-content:space-between;gap:12px"><h2>${esc(m.name)}</h2>
        <span class="muted-text">Grid reference for callouts, e.g. "Bravo, 45 by 95"</span></div>
        <div class="frame"><img src="${m.image}" alt="Overhead map of ${esc(m.name)}">
          ${m.gridX.map((x) => `<span class="gx" style="left:${x}%">${x}</span>`).join("")}
          ${m.gridY.map((y, i) => `<span class="gy" style="top:${((i + 1) * 10.06).toFixed(1)}%">${y}</span>`).join("")}
          ${m.objectives.map((o) => `<span class="obj-pin ${o.team}" style="left:${o.x}%;top:${o.y}%">${o.key}</span>`).join("")}</div>
        <span class="muted-text">Map created by America's Army</span></section>
      <aside class="panel pv mv-side"><span class="lab">Objectives</span>
        ${m.objectives.map((o) => `<div class="well obj"><span class="k ${o.team}">${o.key}</span><span><b>${esc(o.title)}</b><small style="color:${o.state === "Contested" ? "var(--gold)" : o.team === "west" ? "var(--west)" : "var(--east)"}">${esc(o.state)}</small></span></div>`).join("")}
        <span class="lab">Tour</span><p>${esc(m.tour)}</p>
        <span class="lab">Your position</span><p>Shown on the live map in game.</p></aside></div>`;
  }

  /* ---------- SERVER INFO ---------- */
  function renderInfo() {
    const s = window.SAMPLE_SERVER, m = state.match, max = window.SAMPLE_TEAMS_MAX || 8;
    const cnt = (t) => state.players.filter((p) => p.team === t).length;
    const kv = (a, b) => `<div class="kv"><span>${esc(a)}</span><span>${b}</span></div>`;
    document.getElementById("view-info").innerHTML = `<section class="panel pv si aa-scroll">
      <div class="si-head"><div class="id"><img src="${A}flags/${s.country}.svg" alt=""><div><h2>${esc(s.name)}</h2><span class="addr">${esc(s.address)}</span></div></div>
        <div class="btns"><button type="button" class="aa-btn" data-act-info="copy">Copy address</button><button type="button" class="aa-btn" data-act-info="fav">Add to favorites</button></div></div>
      <div class="well motd">${esc(s.motd)}</div>
      <div class="tiles" style="grid-template-columns:repeat(5,minmax(0,1fr))">
        <div class="tile"><small>Map</small><b>${esc(m.map)}</b></div><div class="tile"><small>Round</small><b>${m.round} / ${m.rounds}</b></div>
        <div class="tile"><small>Time left</small><b>${m.timeLeft}</b></div>
        <div class="tile"><small>Assault West</small><b style="color:var(--west)">${cnt("west")} / ${max}</b></div>
        <div class="tile"><small>Assault East</small><b style="color:var(--east)">${cnt("east")} / ${max}</b></div></div>
      <div class="si-cols"><div><span class="lab">Server rules</span>${s.rules.map((r) => kv(r[0], esc(r[1]))).join("")}</div>
        <div><span class="lab">Server</span>${s.details.map((r) => kv(r[0], r[0] === "Admins online" ? esc(r[1]) + ' <span class="tag admin" style="margin-left:6px">Admin</span>' : esc(r[1]))).join("")}</div></div>
    </section>`;
  }

  /* ---------- MATCH STATS ---------- */
  function renderStats() {
    const s = window.SAMPLE_MATCH_STATS, me = local();
    document.getElementById("view-stats").innerHTML = `<section class="panel pv ms aa-scroll">
      <div class="ms-head"><h2>Current match stats <em>${esc(me.name)}</em></h2><span class="muted-text">Resets when you leave. Saved to your Personnel Jacket at round end.</span></div>
      <div class="tiles" style="grid-template-columns:repeat(4,minmax(0,1fr))">
        <div class="tile"><small>Time played</small><b>${s.timePlayed}</b><span>Alive ${s.timeAlive}</span></div>
        <div class="tile"><small>Rounds</small><b>${s.rounds}</b><span>Survived and won ${s.survivedWon}, survived and lost ${s.survivedLost}</span></div>
        <div class="tile"><small>Objectives captured</small><b style="color:var(--green)">${s.objectives}</b><span>Deaths while capturing ${s.deathsCapturing}</span></div>
        <div class="tile"><small>Grenades</small><b>${s.grenadesThrown} / ${s.grenadesHit}</b><span>Thrown / hit</span></div></div>
      <span class="lab">Accuracy by weapon</span>
      <div><div class="acc-h"><span>Weapon group</span><span class="r">Fired</span><span class="r">Hit</span><span>Accuracy</span><span></span></div>
        <div style="display:flex;flex-direction:column;gap:1px;margin-top:3px">${s.weapons.map((w) => { const pct = w[1] ? Math.round(w[2] / w[1] * 100) : 0;
          return `<div class="acc"><b>${esc(w[0])}</b><span class="num r">${w[1]}</span><span class="num hit r">${w[2]}</span><span class="barw"><i style="width:${pct}%"></i></span><span class="num pct r">${pct}%</span></div>`; }).join("")}</div></div>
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
      <section class="panel span2"><span class="lab">Scoreboard columns</span>
        ${def("Honor", "Your experience level. Grows from score on honor-enabled servers, ROE takes it away.")}${def("Score", "Total for this map: goals + leader + enemy + KIA + ROE.")}
        ${def("Goals", "Objective points: capturing, holding, winning the round.")}${def("Leader", "Squad and fireteam leaders gain on a win, lose on a loss.")}
        ${def("Enemy", "+10 for each enemy neutralized.")}${def("KIA", "−10 each time you are killed in action.")}
        ${def("ROE", "Penalty for hurting teammates or civilians. Around −400 gets you kicked.")}${def("Ping", "Your connection to the server in milliseconds.")}</section>
      <section class="panel"><span class="lab">Icons</span>
        ${leg(box(ico("role-squad-leader.svg")), "Squad leader")}${leg(box(ico("role-fireteam-leader.svg")), "Fireteam leader")}${leg(box("R"), "Rifleman")}
        ${leg(box("AR"), "Automatic rifleman")}${leg(box("S"), "Sniper")}${leg(box(ico("role-medic.svg")), "Medic")}
        ${leg('<span class="tag admin">Admin</span>', "Server admin")}${leg('<span class="voice speaking">' + ICON_SPEAK + "</span>", "Speaking")}
        ${leg('<span class="voice muted">' + ICON_MUTED + "<b>Muted</b></span>", "Muted by you")}${leg('<span style="color:var(--sage-dim);padding-left:6px">✕</span>', "Killed this round")}</section>
      <section class="panel"><span class="lab">Ranks (aao285.gg)</span>
        ${lad.map((r) => `<div class="rkr"><img src="${A}ranks/${r.key}.svg" alt=""><b>${esc(r.name)}</b><span>${fmt(r.minScore)}</span></div>`).join("")}
        <span class="muted-text">Earned from total ranked score. Full ladder on your Personnel Jacket.</span></section>
      <section class="panel span4"><span class="lab">Keys</span><div class="keys4">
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
    spectate: () => console.log("[game] spectate")
  };
  const api = window.aaoApi || { sendReport: (payload) => console.log("[api] report", payload) };

  render();
  const startTab = new URLSearchParams(location.search).get("tab");
  if (startTab) setTab(startTab);
})();
