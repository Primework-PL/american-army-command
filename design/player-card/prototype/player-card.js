/* AAO285 scoreboard: player card flow + voice indicators. Reference implementation (vanilla JS, no build).
   The scoreboard around it is only context so the card can be seen in place.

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
  const LEVEL_COLOR = ["#9aa3ad", "#a3bf6b", "#a3bf6b", "#e8bd68", "#e8bd68", "#e8bd68", "#e8bd68", "#e0874a", "#e0874a", "#f07a74"];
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
      <div class="rows" role="table" aria-label="${t.name}"><div class="th" aria-hidden="true">${th}</div>${list.map(rowHtml).join("")}</div></div>`;
  }

  function voteHtml() {
    const v = state.vote;
    if (!v) return '<div class="vote" hidden></div>';
    return `<div class="vote" role="status"><span class="vt">Vote kick</span>
      <span class="vw"><b>${esc(v.targetName)}</b> · started by ${esc(v.startedBy)}</span>
      <span class="vr"><span class="bar" aria-hidden="true"><i class="y" style="width:${Math.min(100, v.yes / v.needed * 100)}%"></i><i class="n" style="width:${Math.min(100, v.no / v.needed * 100)}%"></i></span>
      <span class="vc"><span class="y">${v.yes} yes</span> · <span class="n">${v.no} no</span> · ${v.needed} needed</span>
      <span class="vtime">0:${String(v.secondsLeft).padStart(2, "0")}</span>
      <button type="button" class="btn small ${v.myVote === "yes" ? "is-yes" : ""}" data-act="vote-yes" ${v.myVote ? "disabled" : ""}>Yes</button>
      <button type="button" class="btn small ${v.myVote === "no" ? "is-no" : ""}" data-act="vote-no" ${v.myVote ? "disabled" : ""}>No</button></span></div>`;
  }

  /* ---------- player card ---------- */
  function cardHtml(p) {
    const t = p.tracker;
    const lv = t && t.rankedLevel;
    const col = lv ? LEVEL_COLOR[lv - 1] : "#9aa3ad";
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
        <button type="button" class="btn ${muted ? "is-on-red" : ""}" data-act="mute" aria-pressed="${muted}" title="${muted ? "Click to unmute" : "Mute this player's voice for you"}">${muted ? ICON_MUTED + "Muted" : "Mute voice"}</button>
        ${vote ? `<button type="button" class="btn" disabled title="${vote.targetId === p.id ? "A vote to kick this player is running" : "Another vote is running. One vote at a time."}">${vote.targetId === p.id ? "Vote running" : "Vote kick"}</button>`
               : `<button type="button" class="btn" data-act="votekick">Vote kick</button>`}
        ${reported ? `<button type="button" class="btn" disabled style="color:#9aa3ad;opacity:1">Reported</button>`
                   : `<button type="button" class="btn danger-text ${state.reportOpen ? "is-on-red" : ""}" data-act="report" aria-expanded="${state.reportOpen}" aria-controls="report-${p.id}">Report</button>`}
      </div>
      ${reported ? '<span class="c-done" role="status">Report sent. Thank you, admins will review it.</span>' : `
      <div class="report ${state.reportOpen ? "is-open" : ""}" id="report-${p.id}" ${state.reportOpen ? "" : "inert"}><div><div class="rp">
        <span class="rt">Report ${esc(p.name)}</span>
        <div class="grid3">${REASONS.map((r) => `<button type="button" class="reason" data-reason="${r[0]}" aria-pressed="${!!state.reasons[r[0]]}">${r[1]}</button>`).join("")}</div>
        <span class="note">Sent to server admins and aao285.gg with the server, map, round, time and scoreboard.</span>
        <div class="grid3"><button type="button" class="btn" data-act="report-cancel">Cancel</button>
          <button type="button" class="btn primary-red send" data-act="report-send" ${picked ? "" : "disabled"}>${picked ? "Send report" : "Pick a reason"}</button></div>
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
          <span class="ring"><svg width="46" height="46" viewBox="0 0 46 46" aria-hidden="true"><circle cx="23" cy="23" r="20" fill="none" stroke="rgba(255,255,255,0.08)" stroke-width="4"/>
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
      ${voteHtml()}${teamHtml("west")}${teamHtml("east")}`;
    placeCard();
    lastOpen = state.openId;
  }

  // expand / collapse the report form in place, so the height animates
  function toggleReport() {
    const box = root.querySelector(".report"), btn = root.querySelector('[data-act="report"]');
    if (!box) return;
    box.classList.toggle("is-open", state.reportOpen);
    box.toggleAttribute("inert", !state.reportOpen);
    btn.classList.toggle("is-on-red", state.reportOpen);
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

  /* ---------- live updates from the game (demo: random talkers + vote countdown) ---------- */
  window.AAO285Card = {
    state, render,
    setSpeaking(id, on) { const p = byId(id); if (p && p.isSpeaking !== on) { p.isSpeaking = on; render(); } },
    setVote(v) { state.vote = v; render(); },
    open(id, opts) { state.openId = id; Object.assign(state, opts || {}); render(); }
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
    castVote: (v) => console.log("[game] vote", v)
  };
  const api = window.aaoApi || { sendReport: (payload) => console.log("[api] report", payload) };

  render();
})();
