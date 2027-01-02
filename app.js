const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// cycle 107: waiver add kickoff clock; a 'soon' card whose kickoff has passed since the run reads as started.
const clockPill = (c) => { const st = c.state === 'soon' && Date.now() >= c.at ? 'started' : c.state;
  return `<span class="pill clock-${esc(st)}" title="${st === 'soon' ? 'His game is today: approve before kickoff to use him this week' : 'His game this week already started, so he is locked for this week'}">${esc(st === c.state ? c.pill : '🔒 Game started')}</span>`; };
const et = (ms, opts = {}) => new Date(ms).toLocaleString('en-US', { timeZone: 'America/New_York', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', ...opts }) + ' ET';
let S = null, view = (location.hash || '#today').slice(1);

const PL = () => esc(S?.league?.platform || 'Sleeper'); // imported league's platform (Sleeper | ESPN)
async function api(path, opts) { const r = await fetch(path, { headers: { 'content-type': 'application/json' }, ...opts }); if (!r.ok) { const j = await r.json().catch(() => ({})); throw Object.assign(new Error(j.error || r.status), { code: j.code, state: j.state }); } return r.json(); }
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('show'), 2600); }

const img = (p) => `<img loading="lazy" src="${esc(p?.headshot)}" onerror="this.style.visibility='hidden'" alt="">`;
const badge = (p) => p?.bye ? `<span class="inj BYE">BYE</span>` : p?.cleared ? `<span class="inj OK" title="${esc(p.injNote || 'Cleared')}">OK</span>` : p?.pending && !p?.injury ? `<span class="inj TBD" title="${esc(p.injNote || 'No status yet this week')}">TBD</span>` : p?.injury ? `<span class="inj ${esc(p.injury)}"${p.irReturn || p.inactive || p.inGame ? ` title="${esc(p.injNote || '')}"` : ''}>${esc(p.inactive ? 'INACT' : p.injury === 'Questionable' ? 'Q' : p.injury === 'Doubtful' ? 'D' : p.injury)}</span>` : '';
const plCell = (p, extra = '') => p ? `<div class="pl">${img(p)}<div><b>${esc(p.name)}</b>${badge(p)}<small>${esc(p.pos)} · ${esc(p.team || 'FA')}${p.opp ? ' vs ' + esc(p.opp) : p.bye ? ' · bye' : ''}${extra}${p.qbNote ? ` · <span class="qbn" title="${esc(p.qbNote.text)}">🏈 ${esc(p.qbNote.starter)} ${esc(p.qbNote.status)}</span>` : ''}${p.usageNote ? ` · <span class="usn ${p.usageNote.trend === 'up' ? 'up' : 'down'}" title="${esc(p.usageNote.text)}">${p.usageNote.trend === 'up' ? '📈' : '📉'} ${esc(p.usageNote.short)}</span>` : ''}</small></div></div>` : '<span class="mut">— empty —</span>';
const prChip = (p) => p?.practice ? `<span class="prac ${esc(p.practice.short || 'TBD')}${p.practice.rest ? ' rest' : ''}" title="${esc(p.practice.label || '')}">${esc(p.practice.text)}</span>` : '';
function practiceLine(s, P, pl) {
  const pair = s.type === 'lineup' ? [['▲', pl.in], ['▼', pl.out]] : s.type === 'injury' ? [['⚠', pl.watch], ['↺', pl.backup]] : null;
  const items = (pair || []).filter(([, id]) => P[id]?.practice).map(([a, id]) => `${a} ${esc(P[id].name)}: ${prChip(P[id])}`);
  return items.length ? `<div class="prac-line">${items.join(' <span class="mut">·</span> ')}</div>` : '';
}
// cycle 186: the note itself on Injuries & News rows, plus a remembered earlier 'won't play / without him' note (lib/news-row.js)
// cycle 188: compact practice + source chip on Injury wire rows (lib/news-row.js practiceChip); same .prac colours as My Team
const wirePrac = (c) => c ? '<span class="prac wire ' + esc(c.short || 'TBD') + (c.rest ? ' rest' : '') + '" title="' + esc(c.title || '') + '">' + esc(c.text) + '</span>' : '';
const newsNote = (r) => `${r.latest ? `<div class="news-note">${esc(r.latest)}</div>` : ''}${r.earlier ? `<div class="news-note earlier" title="Remembered by the agent: the feed keeps only the latest note, so this earlier one would otherwise be gone. Newer notes haven't said he's back (no full practice, no 'expected to play').">🧠 ${esc(r.earlier.text)}</div>` : ''}`;
const TYPE = { lineup: 'Start / Sit', waiver: 'Waiver', trade: 'Trade idea', injury: 'Injury impact', weather: 'Weather' };

// cycle 175: fantasy playoff weeks on a My Team row (opponent + defense-vs-position tier; context only)
function poRow(p) { const P = p?.playoffSched; if (!P?.games?.length) return ''; return `<small class="po-sched" title="Fantasy playoff weeks: opponent and how many points that defense allows to his position (soft = top 8, tough = bottom 8). Context only.">🏆 Playoffs: ${P.games.map(g => g.bye ? `<span class="po-tough">Wk ${g.week} BYE</span>` : `<span class="po-${g.tier || 'na'}">Wk ${g.week} ${g.home ? 'vs' : '@'} ${esc(g.opp)}${g.tier && g.tier !== 'mid' ? ' ' + (g.tier === 'soft' ? '▲' : '▼') : ''}</span>`).join(' · ')}</small>`; }
function suggCard(s) {
  const P = S.players; const f = (id, cls, arrow) => P[id] ? `<span class="face">${img(P[id])}<span class="arrow ${cls}">${arrow}</span>${esc(P[id].name)}</span>` : '';
  const pl = s.players || {};
  const faces = s.type === 'lineup' ? f(pl.in, 'in', '▲ START') + f(pl.out, 'out', '▼ SIT')
    : s.type === 'waiver' ? f(pl.add, 'in', '+ ADD') + f(pl.drop, 'out', '− DROP')
    : s.type === 'trade' ? f(pl.get, 'in', '← GET') + f(pl.give, 'out', '→ GIVE')
    : s.type === 'injury' ? f(pl.watch, 'out', '⚠ WATCH') + f(pl.backup, 'in', '↺ BACKUP') : f(pl.watch, '', '☁');
  const pending = s.status === 'pending';
  const approveLbl = { lineup: pl.out ? 'Approve swap' : 'Fill slot', waiver: s.freeAgent ? 'Add now (free agent)' : `Approve claim${s.faabBid ? ` ($${s.faabBid})` : ''}`, trade: 'Send offer', injury: 'Arm guard', weather: 'Got it' }[s.type];
  return `<div class="sugg ${s.status}" id="s-${s.id}">
    <div class="hd"><span class="tag t-${s.type}">${TYPE[s.type]}</span><span class="conf">${esc(s.confidence)} confidence</span>${s.staged && s.status === 'pending' ? '<span class="pill in" title="Staged by you from a Next man up alert; nothing changes until you approve">📋 Staged by you</span>' : ''}${s.replanned && s.status === 'pending' ? `<span class="pill need-medium" title="${esc('Re-planned right after your approved move (was: ' + (s.replanned.fromTitle || 'an older card') + ')')}">↻ Re-planned</span>` : ''}${s.type === 'lineup' && s.highTotal ? `<span class="pill hi-total" title="High-total game (26+ implied): upside context only, the projection and pick are unchanged">🔥 ${s.highTotal.side === 'out' ? 'Benched ' : ''}${esc(s.highTotal.team)} ${esc(s.highTotal.implied)} implied</span>` : ''}${s.type === 'waiver' && s.need && P[pl.add] ? `<span class="pill need-${esc(s.need)}" title="Positional need this week">${{ high: 'Fills a hole', medium: 'Adds depth', low: 'Depth' }[s.need] || 'Need'}: ${esc(P[pl.add].pos)}</span>` : ''}${s.type === 'waiver' && !s.seasonDoneNow && s.addClock ? clockPill(s.addClock) : ''}${s.type === 'waiver' && !s.seasonDoneNow && !s.addClock && s.clearClock && s.clearClock.at > Date.now() ? `<span class="pill clock-soon" title="Waivers clear then: approve before it to get this claim (and its FAAB bid) into the claim run">${esc(s.clearClock.pill)}</span>` : ''}${s.type === 'waiver' && !s.dropLockedNow && !s.seasonDoneNow && s.freeAgent && s.freeAgent.until > Date.now() ? `<span class="pill need-medium" title="Waivers already cleared: he's a first-come free agent until his game kicks off, so there's no FAAB bid">${esc(s.freeAgent.pill)}</span>` : ''}${s.type === 'waiver' && !s.seasonDoneNow && !s.addClock && s.clearClock && s.clearClock.passed ? `<span class="pill clock-started" title="This claim missed the waiver run; approving now only works if he is still a free agent">${esc(s.clearClock.pill)}</span>` : ''}${s.type === 'waiver' && !s.seasonDoneNow && s.dropClock && (s.dropClock.state === 'locked' || s.dropClock.at > Date.now()) ? `<span class="pill ${s.dropClock.state === 'locked' ? 'clock-started' : 'clock-soon'}" title="${s.dropClock.state === 'locked' ? 'His game kicked off, so he can\'t be dropped until the week rolls over; the next run picks another drop' : 'Approve before his kickoff: once his game starts he can\'t be dropped this week'}">${esc(s.dropClock.pill)}</span>` : ''}${s.type === 'lineup' && !s.lockClock && !s.lockedNow && s.locksAt && s.locksAt.pill && s.locksAt.at > Date.now() ? `<span class="pill clock-later" title="${esc(s.locksAt.name || 'The first player')} kicks off first, and this swap can't be made once his game starts">${esc(s.locksAt.pill)}</span>` : ''}${s.type !== 'waiver' && s.lockClock && !s.lockedNow && s.lockClock.at > Date.now() ? `<span class="pill clock-soon" title="Approve before kickoff: once this game starts the move can't count this week">${esc(s.lockClock.pill)}</span>` : ''}${s.earlyLock && s.earlyLock.at > Date.now() && !s.seasonDoneNow ? `<span class="pill clock-later" title="${esc('Early-lock week: ' + s.earlyLock.why)}">${esc(s.earlyLock.pill)}</span>` : '' /* cycle 179 */}${s.type === 'waiver' && s.roleOpening && s.status === 'pending' ? `<span class="pill hi-total" title="${esc('Role opening: ' + s.roleOpening.starter + ' (' + s.roleOpening.starterProj + ' proj) ' + s.roleOpening.why + '. Sleeper still projects him as if he plays, so this add\'s projection likely leaves out the extra work. Context only: no projection is changed')}">${esc(s.roleOpening.pill)}</span>` : '' /* cycle 181 */}${!s.roleOpening && s.depthAlert && s.status === 'pending' ? `<span class="pill hi-total" title="${esc('Next man up (ESPN depth chart): ' + s.depthAlert.backup + ' behind ' + s.depthAlert.starter + ' (' + s.depthAlert.proj + ' proj < ' + s.depthAlert.lagFloor + ' floor). Context only: no projection is changed')}">${esc(s.depthAlert.pill)}</span>` : '' /* cycle 192 */}${s.type === 'waiver' && s.openSpot ? '<span class="pill need-medium" title="You have an open roster spot">No drop needed</span>' : ''}${s.delta != null ? `<span class="delta">+${s.delta} ${s.type === 'lineup' ? 'proj pts' : 'value'}</span>` : ''}</div>
    <div class="ttl" style="margin-top:8px">${esc(s.title)}</div>
    <div class="sum">${esc(s.summary)}${s.llm ? ` <span class="pill">✍ ${esc(s.llm)}</span>` : ''}</div>
    <div class="faces">${faces}</div>
    ${practiceLine(s, P, pl)}
    ${s.roleOpening && s.roleOpening.short && pending ? `<div class="po-line">${esc(s.roleOpening.short)}</div>` : '' /* cycle 181 */}
    ${!s.roleOpening && s.depthAlert && s.depthAlert.short && pending ? `<div class="po-line">${esc(s.depthAlert.short)}</div>` : '' /* cycle 192 */}
    ${s.playoffLine && pending ? `<div class="po-line">${esc(s.playoffLine)}</div>` : '' /* cycle 175 */}
    ${s.addAndStart && pending && !s.seasonDoneNow && !s.dropLockedNow && !s.lockedNow ? '<div class="po-line add-start">⚡ ' + esc(s.addAndStart.text) + '</div>' : '' /* cycle 211 */}
    ${s.deadlineNote && pending && !s.tradeClosed && !s.seasonDoneNow ? `<div class="po-line">⏳ ${esc(s.deadlineNote)}</div>` : '' /* cycle 177 */}
    ${s.moveOrder && pending && !s.lockedNow ? `<div class="po-line move-order" style="color:inherit">🔀 ${esc(s.moveOrder.text)} <button type="button" class="btn" style="margin-top:6px" data-show-card="${esc(s.moveOrder.waiverId)}">Review ${esc(s.moveOrder.add)} add</button></div>` : '' /* cycle 209 */}
    ${s.seasonDoneNow ? '' : `${s.flip && pending ? `<div class="flip">↻ ${esc(s.flip)}</div>` : ''}`}
    <details><summary>Why? ${s.reasons.length} reasons</summary><ul>${s.reasons.map(r => `<li>${esc(r)}</li>`).join('')}</ul></details>
    <div class="actions">${pending && s.seasonDoneNow ? `<span class="status">🏁 ${esc(s.seasonDoneNote || "All your starters have kicked off in the final week, so this move can't help anymore")}</span>${s.staged ? `<button class="btn no" data-unstage="${esc(s.id)}" title="Remove this staged card from Today without recording a rejection">✕ Unstage</button>` : `<button class="btn no" data-act="reject" data-id="${s.id}">✕ Dismiss</button>`}` /* cycle 207 (#105) */
      : pending && s.dropLockedNow ? `<span class="status">🔒 ${esc(s.dropClock?.name || 'The drop')}'s game already kicked off, so he can't be dropped and this pairing can't be approved; the next run re-checks it</span>${s.staged ? `<button class="btn no" data-unstage="${esc(s.id)}" title="Remove this staged card from Today without recording a rejection">✕ Unstage</button>` : `<button class="btn no" data-act="reject" data-id="${s.id}">✕ Dismiss</button>`}` /* cycle 170 + 197 */
      : pending && s.tradeClosed ? `<span class="status">🔒 ${esc(s.deadlineNote || 'Trade deadline passed')}</span><button class="btn no" data-act="reject" data-id="${s.id}">✕ Dismiss</button>` /* cycle 177 */
      : pending && s.lockedNow ? `<span class="status">🔒 ${s.type === 'injury' ? 'His game already kicked off, so this guard can\'t fire' : 'Game already kicked off, so this swap can\'t count'}</span>${s.staged ? `<button class="btn no" data-unstage="${esc(s.id)}" title="Remove this staged card from Today without recording a rejection">✕ Unstage</button>` : `<button class="btn no" data-act="reject" data-id="${s.id}">✕ Dismiss</button>`}`
      : pending ? `${s.addAndStart ? '<button class="btn ok" data-add-start="' + esc(s.id) + '">✓ ' + (s.addAndStart.freeAgent ? 'Add' : 'Claim') + ' &amp; start over ' + esc(s.addAndStart.outName) + '</button><button class="btn no" data-act="approve" data-id="' + esc(s.id) + '">' + (s.addAndStart.freeAgent ? 'Add only' : 'Claim only') + '</button>' : '<button class="btn ok" data-act="approve" data-id="' + s.id + '">✓ ' + approveLbl + '</button>'}${s.staged ? `<button class="btn no" data-unstage="${esc(s.id)}" title="Remove this staged card from Today without recording a rejection">✕ Unstage</button>` : `<button class="btn no" data-act="reject" data-id="${s.id}">✕ Reject</button>`}`
      : `<span class="status ${s.status}">${s.locked ? '🔒 Locked' : s.status === 'approved' ? '✓ Approved' : '✕ Rejected'}</span><span class="result">· ${esc(s.result || '')} ${s.decidedAt ? '· ' + et(s.decidedAt) : ''}</span>`}</div>
  </div>`;
}

function activityRun(r, full, extra = '') {
  return `<div class="run"><div class="when">${/^(scheduled|caught up on start)/.test(r.trigger) ? '🌙' : '▶'} ${esc(r.trigger)} run <small>${et(r.startedAt)} · ${((r.finishedAt - r.startedAt) / 1000).toFixed(1)}s</small></div>
  <div class="feed">${r.steps.map(s => `<div class="fitem"><div class="ic">${s.icon}</div><div class="tx">${esc(s.text)}${full && s.detail ? `<small>${esc(s.detail)}</small>` : ''}</div></div>`).join('')}</div>${extra}</div>`;
}

// Cycle 68: once the week's games start, show points banked (Sleeper live stats) plus starters still to play.
const poPct = (x) => x == null ? '' : x >= 0.995 && x < 1 ? '>99%' : x > 0 && x < 0.005 ? '<1%' : Math.round(x * 100) + '%'; // cycle 174
const wpNow = () => (S.live && S.live.winProb != null ? S.live.winProb : S.winProb);
// Cycle 124: once this week has banked points (live or final), last week's final card steps aside (digest does the same).
const liveStarted = () => !!(S.live && S.live.me && ((S.live.me.banked || 0) > 0 || (S.live.opp?.banked || 0) > 0));
function heroPts(side, proj, label) {
  if (!side) return `<div class="pts">${proj}</div><div class="rec">${label}</div>`;
  // Cycle 69 (Improver #69b): starters mid-game count as still to play, so a 1:30 PM Sunday hero never says "all starters done".
  const playing = side.playing || [];
  const left = side.toPlay.length + playing.length;
  const who = left === 1 ? esc([...side.toPlay, ...playing][0]) : left + ' starters';
  const rest = left ? `+${side.remaining} projected from ${who} still to play${playing.length ? ` (${playing.length} in progress)` : ''}` : 'all starters done';
  return `<div class="pts" title="points scored so far (Sleeper live stats)">${side.banked}</div><div class="rec">scored so far · ${rest}</div><div class="rec">est. final ${side.est} (was ${proj} projected)</div>`;
}

// Cycle 149: waiting skips; 🛌 bye skips are graded a week later (his first week back), so say when.
function skWait(K, wk) {
  const n = (K.waiting || 0) - (K.waitingBye || 0), b = K.waitingBye || 0, pl = (x) => x > 1 ? 's' : '';
  return (n > 0 ? ` ${n} skipped add${pl(n)} get graded after Week ${wk}'s Monday night game.` : '')
    + (b ? ` ${b} 🛌 bye-week skip${pl(b)} ${b > 1 ? 'get' : 'gets'} graded on Week ${K.byeGradeWeek} points, after that week's Monday night game.` : '');
}
// Cycle 108: "Act by" strip (same rule as lib/act-by.js): pending cards whose add kicks off before the next run lock at
// kickoff, so they sort first and get one line naming the deadline. Disappears on its own once the game starts.
// Cycle 112: start/sit and guard cards carry lockClock (server lib/act-by.js lockClock) and join the strip.
// Cycle 128: a waiver card with no kickoff clock carries clearClock (waivers clear Wed 3:00 AM ET, lib/waiver-clear.js).
// Cycle 131: a waiver card whose drop kicks off first carries dropClock (lib/drop-lock.js): the pairing locks at his kickoff.
const dropDue = (s) => s.type === 'waiver' && s.dropClock && s.dropClock.state === 'soon' && !(s.addClock && s.addClock.state === 'soon' && s.addClock.at <= s.dropClock.at) && !(s.clearClock && !s.clearClock.passed && s.clearClock.at <= s.dropClock.at);
const dueOf = (s) => (s.lockedNow || s.seasonDoneNow ? null : dropDue(s) ? { ...s.dropClock, drop: true } : s.addClock && s.addClock.state === 'soon' ? s.addClock : s.type !== 'waiver' && s.lockClock ? s.lockClock : s.type === 'waiver' && !s.addClock && s.clearClock && !s.clearClock.passed ? ((ed => ed && ed.at < s.clearClock.at ? ed : { ...s.clearClock, clear: true })(earlyDue(s))) : earlyDue(s));
// Cycle 191: outside the run window, a card whose deadline is an early (pre-Sunday, e.g. Christmas Fri) game still joins the
// "Act by" strip and the deadline sort: its cycle 179 earlyLock, or a start/sit/guard locksAt on a Wed-Sat / Sun-morning kickoff.
const isEarlyKick = (at) => { if (!Number.isFinite(at)) return false; const o = {}; for (const x of new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', weekday: 'short', hour: 'numeric', hourCycle: 'h23' }).formatToParts(new Date(at))) o[x.type] = x.value; return ['Wed', 'Thu', 'Fri', 'Sat'].includes(o.weekday) || (o.weekday === 'Sun' && (+o.hour % 24) < 12); };
const earlyDue = (s) => { const e = s.earlyLock; if (e && Number.isFinite(e.at) && isEarlyKick(e.at)) return { at: e.at, game: e.game || null, name: e.name || null, ...(e.role === 'drop' ? { drop: true } : {}), early: true };
  const la = s.locksAt; if (s.type !== 'waiver' && la && Number.isFinite(la.at) && isEarlyKick(la.at)) return { at: la.at, game: la.game || null, early: true }; return null; };
const dueAt = (s) => { const d = dueOf(s); return d && d.at > Date.now() ? d.at : Infinity; };
const dueLabel = (s) => { const t = s.title || ''; let m = /^Add (.+?) \(/.exec(t); if (m) { const d = dueOf(s); return d?.drop && d.name ? `add ${m[1]}, dropping ${d.name}` : m[1]; } /* cycle 191 + Improver #96 */
  m = /start (.+?)(?: over |\?|$)/i.exec(t); if (s.type === 'lineup' && m) return 'start ' + m[1];
  m = /^Auto-swap guard: if (.+?) is ruled out/.exec(t); return m ? `the ${m[1]} guard` : t; };
const byDeadline = (a) => a.map((s, i) => [s, i]).sort((x, y) => (dueAt(x[0]) - dueAt(y[0])) || (x[1] - y[1])).map(x => x[0]);
// Cycle 109: the reminder push for that kickoff (server lib/act-by-nudge.js nudgeStatus): scheduled / sent / not set up.
let NUDGE = {}; // kept across action responses that return a plain view without actByNudge
const nudgeNote = (at) => { if (S && S.actByNudge) NUDGE = S.actByNudge; const st = NUDGE[at]; return st && st.text ? ` <span class="nudge nudge-${esc(st.state)}">${esc(st.text)}</span>` : ''; };
function actByStrip(pend) {
  const g = new Map();
  for (const s of pend) { const at = dueAt(s); if (at === Infinity) continue; const gm = dueOf(s).game || null, e = g.get(at) || { at, game: gm, names: [], adds: 0, clears: 0, relook: false }; if (dueOf(s).clear) { e.clears++; if (dueOf(s).lastLook === false) e.relook = true; }
    const gk = (x) => String(x).split(' vs ').sort().join('|'); if (gm && e.names.length && (!e.game || gk(e.game) !== gk(gm))) e.game = null; const ad = s.type === 'waiver' && !dueOf(s).drop; e.names.push((ad ? '\u0001' : '') + dueLabel(s)); if (ad) e.adds++; g.set(at, e); }
  if (!g.size) return '';
  const et = (ms, o) => new Date(ms).toLocaleString('en-US', { timeZone: 'America/New_York', ...o });
  const today = et(Date.now(), { dateStyle: 'short' });
  return [...g.values()].sort((a, b) => a.at - b.at).map((e, gi) => {
    const when = et(e.at, { dateStyle: 'short' }) === today ? (+et(e.at, { hour: 'numeric', hourCycle: 'h23' }) >= 17 ? 'tonight' : 'today') : et(e.at, { weekday: 'short' });
    const n = e.names.length, mixed = e.adds < n;
    e.names = e.names.map(x => x[0] === '\u0001' ? (mixed ? 'add ' : '') + x.slice(1) : x);
    if (e.clears === n) return `<div class="act-by" title="Waivers clear then: approve before it to get the claim into the claim run; after it, unclaimed players are first-come free agents">⏳ <b>Claim by ${esc(et(e.at, { hour: 'numeric', minute: '2-digit' }))} ET ${when}:</b> waivers clear ${e.relook ? 'then' : 'before the agent runs again'}; ${n === 1 ? '1 claim' : n + ' claims'} (${esc(e.names.join(', '))}) ${n === 1 ? 'is' : 'are'} waiting for your OK. ${n === 1 ? "It's" : "They're"} listed ${gi ? 'next' : 'first'}.${nudgeNote(e.at)}</div>`;
    if (mixed) return `<div class="act-by" title="Approve before kickoff: once a game starts, a start/sit swap or guard for it can't count this week">⏰ <b>Act by ${esc(et(e.at, { hour: 'numeric', minute: '2-digit' }))} ET ${when}:</b> ${n === 1 ? '1 move' : n + ' moves'} (${esc(e.names.join(', '))}) lock${n === 1 ? 's' : ''} at ${e.game ? 'the ' + esc(e.game) + ' ' : ''}kickoff. ${n === 1 ? "It's" : "They're"} listed ${gi ? 'next' : 'first'}.${nudgeNote(e.at)}</div>`;
    return `<div class="act-by" title="Approve before kickoff: once the game starts the player is locked for this week">⏰ <b>Act by ${esc(et(e.at, { hour: 'numeric', minute: '2-digit' }))} ET ${when}:</b> ${n === 1 ? '1 add' : n + ' adds'} (${esc(e.names.join(', '))}) ${n === 1 ? 'plays' : 'play'}${e.game ? ' in ' + esc(e.game) : ''} and lock${n === 1 ? 's' : ''} at kickoff. ${n === 1 ? "It's" : "They're"} listed ${gi ? 'next' : 'first'}.${nudgeNote(e.at)}</div>`;
  }).join('');
}

// Cycle 210: Season Recap, display only. Rendered from /api/state so the static snapshot works too.
let seasonRecapOpen = null;
function seasonRecapCard(where = 'today') {
  const R = S.seasonRecap;
  if (!R) return '';
  const sp = (x) => x == null ? '—' : (x > 0 ? '+' : '') + Number(x).toFixed(1);
  const A = R.approved, G = R.agent, C = R.suggestions;
  const list = (title, items, empty) => '<div><b>' + esc(title) + '</b>' + (items.length
    ? '<ul style="margin:6px 0 0;padding-left:20px">' + items.map(c => '<li>Week ' + esc(c.week) + ': ' + esc(c.title) + ' — <b>' + sp(c.gain) + '</b> pts (' + esc(c.pick) + ' vs ' + esc(c.alt) + ')</li>').join('') + '</ul>'
    : '<div class="conf">' + esc(empty) + '</div>') + '</div>';
  const open = where !== 'today' || (seasonRecapOpen ?? !!R.status.final);
  const cov = R.coverage.weeks.length ? (R.coverage.first === R.coverage.last ? 'Week ' + R.coverage.first : 'Weeks ' + R.coverage.first + '–' + R.coverage.last) : 'no saved suggestions';
  const M = R.matchups;
  return '<details class="card season-recap" style="padding:12px 16px"' + (open ? ' open' : '') + '>'
    + '<summary style="cursor:pointer"><b>📋 ' + esc(R.title) + ' · ' + esc(R.season) + '</b> <span class="pill">' + esc(R.league.demo ? 'demo league' : (R.league.source === 'espn' ? 'ESPN' : R.league.source === 'sleeper' ? 'Sleeper' : R.league.source) + ' league') + '</span>'
    + ' <span class="conf">' + C.made + ' suggestions · ' + C.approved + ' approved · ' + C.rejected + ' rejected</span></summary>'
    + '<div class="grid" style="gap:12px;margin-top:12px">'
    + '<div><b>' + esc(R.status.text) + '</b><div class="conf">' + esc(R.league.name || '') + ' · saved suggestions: ' + esc(cov) + '</div></div>'
    + '<div><b>Playoffs:</b> ' + esc(R.playoff.text) + '</div>'
    + '<div class="kpis">'
    + '<div class="kpi"><b>' + sp(A.projected.net) + '</b><span>projected pts, approved start/sits (' + A.projected.n + ')</span></div>'
    + '<div class="kpi"><b>' + sp(A.net) + '</b><span>actual pts, graded approved moves (' + A.graded + ')</span></div>'
    + '<div class="kpi"><b>' + (G.n ? G.right + '/' + G.n : '—') + '</b><span>agent cards right at lock</span></div>'
    + '<div class="kpi"><b>' + (M.finals.length ? M.w + '–' + M.l + (M.t ? '–' + M.t : '') : '—') + '</b><span>saved weekly matchup results</span></div>'
    + '</div>'
    + (C.made ? recapTypeTable(C)
      : '<div class="empty">No suggestions saved for this league this season yet.</div>')
    + '<div><b>Your approved moves</b><div>' + (!A.count ? 'No approved moves recorded for this league.'
      : A.graded + ' of ' + A.count + ' graded: ' + A.right + ' right, ' + A.wrong + ' wrong, ' + A.pushes + ' tied.'
        + (A.gradedProjected.n ? ' Graded start/sits were projected at ' + sp(A.gradedProjected.net) + ' pts.' : '')
        + (A.ungraded ? ' ' + A.ungraded + ' not graded.' : '')) + '</div>'
    + (A.moves.length ? '<details style="margin-top:6px"><summary>All approved moves (' + A.moves.length + ')</summary><ul style="padding-left:20px">'
      + A.moves.map(c => '<li>Week ' + esc(c.week) + ': ' + esc(c.title) + (c.projected != null ? ' — projected ' + sp(c.projected) : '') + ' — '
        + (c.graded ? '<b>' + sp(c.gain) + ' actual</b> (' + esc(c.pick) + ' vs ' + esc(c.alt) + ')' : esc(c.why)) + '</li>').join('') + '</ul></details>' : '') + '</div>'
    + (A.graded ? '<div class="grid g2">' + list('Your best approved calls', A.best, 'None yet.') + list('Your approved misses', A.misses, 'None.') + '</div>' : '')
    + '<div><b>Agent suggestions</b><div>' + (G.n ? G.right + ' of ' + G.n + ' right at lock, ' + sp(G.net) + ' actual pts summed across those cards.'
      + (G.withdrawn ? ' ' + G.withdrawn + ' withdrawn before lock are not graded here.' : '')
      : 'No final agent grades yet.')
      + (G.projected.n ? ' All saved start/sit suggestions: ' + sp(G.projected.net) + ' projected pts across ' + G.projected.n + ' cards (overlapping alternatives included).' : '') + '</div></div>'
    + '<div class="grid g2">' + list("Agent's best calls", G.best, 'No positive graded calls yet.') + list("Agent's misses", G.misses, 'No graded misses.') + '</div>'
    + '<div class="conf">' + R.notes.map(n => esc(n)).join('<br>') + '</div>'
    + '</div></details>';
}
// Cycle 218: the suggestions-by-type table drops columns that are zero for every type (e.g. Pending after the season) and,
// on phones, becomes a stacked list so no column hides off-screen behind a horizontal scroll.
function recapTypeTable(C) {
  const cols = [['made', 'Made'], ['approved', 'Approved'], ['rejected', 'Rejected'], ['pending', 'Pending'], ['undecided', 'No decision']]
    .filter(([k]) => k === 'made' || Number(C[k]) > 0);
  const n = (v) => Number(v) || 0;
  const table = '<div class="recap-types-tbl" style="overflow-x:auto"><table><thead><tr><th>Type</th>' + cols.map(([, l]) => '<th class="num">' + esc(l) + '</th>').join('') + '</tr></thead><tbody>'
    + C.byType.map(t => '<tr><td>' + esc(t.label) + '</td>' + cols.map(([k]) => '<td class="num">' + n(t[k]) + '</td>').join('') + '</tr>').join('')
    + '<tr><th>Total</th>' + cols.map(([k]) => '<th class="num">' + n(C[k]) + '</th>').join('') + '</tr></tbody></table></div>';
  const line = (label, o, total) => '<li' + (total ? ' class="total"' : '') + '><b>' + esc(label) + '</b><span>'
    + cols.filter(([k]) => k === 'made' || n(o[k]) > 0).map(([k, l]) => n(o[k]) + ' ' + esc(l.toLowerCase())).join(' · ') + '</span></li>';
  const list = '<ul class="recap-types-list">' + C.byType.map(t => line(t.label, t, false)).join('') + line('Total', C, true) + '</ul>';
  return table + list;
}

document.addEventListener('click', (e) => {
  const sum = e.target.closest?.('details.season-recap > summary');
  if (sum && view === 'today') seasonRecapOpen = !sum.parentElement.open;
});

// Cycle 219: offseason demo replay. Practice decisions live only in this browser tab; no roster, decision or track record changes.
let replayUI = { season: null, week: null, active: false, index: 0, decisions: [] };
let seasonClosedOpen = false;

function replayScore(c, choice) {
  if (!choice) return null;
  if (c.gain === 0) return 'push';
  return (choice === 'approve') === (c.gain > 0) ? 'good' : 'bad';
}
// Cycle 223: keep each week's practice progress for this browser tab, including reloads.
let replayContext = null, replaySaved = {}, replayStorageOK = true;
const replaySignature = W => JSON.stringify(W.cards.map(c => [c.id, c.type]));
function replayKey(R) {
  return 'autopilot-ff.replay.v1.' + String(R.season) + '.' + String(R.scoring || '');
}
function replayValid(p, W) {
  if (!p || p.signature !== replaySignature(W) || !Number.isInteger(p.index) || p.index < 0 || p.index > W.cards.length || !Array.isArray(p.decisions)) return false;
  const n = p.decisions.length;
  if (n !== p.index && !(n === p.index + 1 && p.index < W.cards.length)) return false;
  return Array.from(p.decisions).every(d => d === 'approve' || d === 'reject');
}
function replayRemember() {
  const U = replayUI, R = S && S.replay;
  if (!R || !U.active) return;
  const W = R.weeks.find(w => w.week === U.week);
  if (W && U.signature === replaySignature(W)) {
    replaySaved[W.week] = { signature: U.signature, index: U.index, decisions: U.decisions.slice() };
  }
}
function replayPersist() {
  if (!replayContext) return;
  replayRemember();
  try {
    window.sessionStorage.setItem(replayContext, JSON.stringify({ v: 1, week: replayUI.week, active: replayUI.active, weeks: replaySaved }));
    replayStorageOK = true;
  } catch {
    replayStorageOK = false;
    try { window.sessionStorage.removeItem(replayContext); } catch { /* storage unavailable */ }
  }
}
function replayLoadWeek(W, active) {
  const p = replaySaved[W.week];
  replayUI = { season: S.replay.season, week: W.week, active: !!(active && p), index: p ? p.index : 0,
    decisions: p ? p.decisions.slice() : [], signature: replaySignature(W) };
}
function replayWeek() {
  const R = S && S.replay;
  if (!R || !S.league?.demo || !Array.isArray(R.weeks) || !R.weeks.length) return null;
  const key = replayKey(R), fallback = R.weeks.find(x => x.week === R.defaultWeek) || R.weeks[R.weeks.length - 1];
  if (replayContext !== key || replayUI.season !== R.season) {
    replayContext = key; replaySaved = {};
    let saved = null;
    try {
      const raw = window.sessionStorage.getItem(key);
      replayStorageOK = true;
      try { saved = raw ? JSON.parse(raw) : null; } catch { saved = null; }
    } catch { replayStorageOK = false; }
    if (saved && saved.v === 1 && saved.weeks && typeof saved.weeks === 'object') {
      for (const w of R.weeks) {
        const p = saved.weeks[w.week];
        if (Object.prototype.hasOwnProperty.call(saved.weeks, w.week) && replayValid(p, w)) {
          replaySaved[w.week] = { signature: p.signature, index: p.index, decisions: p.decisions.slice() };
        }
      }
    }
    const chosen = saved && R.weeks.find(w => w.week === saved.week);
    replayLoadWeek(chosen || fallback, !!(chosen && saved.active === true));
  } else {
    // A refreshed snapshot may change the cards. Never attach old decisions to different suggestions.
    replayRemember();
    for (const k of Object.keys(replaySaved)) {
      const w = R.weeks.find(x => String(x.week) === k);
      if (!w || !replayValid(replaySaved[k], w)) delete replaySaved[k];
    }
    const w = R.weeks.find(x => x.week === replayUI.week);
    if (!w || replayUI.signature !== replaySignature(w)) replayLoadWeek(w || fallback, false);
  }
  return R.weeks.find(w => w.week === replayUI.week);
}
function replaySessionSummary() {
  const R = S.replay;
  const done = R.weeks.filter(w => replaySaved[w.week] && replaySaved[w.week].index === w.cards.length);
  if (!done.length) return '';
  let good = 0, agent = 0, total = 0;
  for (const w of done) w.cards.forEach((c, i) => {
    if (c.gain === 0) return;
    total++;
    if (replayScore(c, replaySaved[w.week].decisions[i]) === 'good') good++;
    if (c.gain > 0) agent++;
  });
  let myPoints = 0, agentPoints = 0;
  for (const w of done) {
    myPoints += replayImpact(w.cards, replaySaved[w.week].decisions).total;
    agentPoints += replayImpact(w.cards, w.cards.map(() => 'approve')).total;
  }
  return '<div class="replay-session" id="replaySession"><b>Completed this session: ' + done.length + ' of ' + R.weeks.length + ' weeks.</b> '
    + (total ? 'You made ' + good + '/' + total + ' right decisions; approving every suggestion would have made ' + agent + '/' + total + '. Ties are excluded.' : 'All decisions in these weeks were ties.')
    + '<div class="replay-impact-text">Point impact across completed weeks: <b>' + replayPts(myPoints) + '</b> for your choices, <b>' + replayPts(agentPoints) + '</b> if you approved every suggestion. Each week is calculated separately and counts a player only once.</div>'
    + '</div>';
}
function replayStorageNote() {
  return '<div class="conf replay-storage">' + (replayStorageOK
    ? 'Your practice progress stays in this browser tab, even if you reload. Closing the tab clears it.'
    : 'This browser cannot save practice progress between reloads; progress lasts only while this page is open.') + '</div>';
}
// Cycle 225: count approved moves in replay order, using each player at most once per week.
// Selection never looks at actual points, so losing approvals are not silently dropped.
function replayPlayerKeys(c) {
  if (Array.isArray(c.playerIds) && c.playerIds.length === 2 && c.playerIds.every(id => id != null && id !== ''))
    return c.playerIds.map(id => 'id:' + String(id));
  return [c.pick, c.alt].map(p => 'name:' + String(p && p.name || '').trim().toLowerCase());
}
function replayRound(x) { return Math.round(Number(x) * 10) / 10 || 0; }
function replayImpact(cards, decisions) {
  const used = new Map();
  const out = { total: 0, raw: 0, lineup: 0, waiver: 0, counted: [], skipped: [] };
  cards.forEach((c, i) => {
    if (decisions[i] !== 'approve') return;
    const ids = replayPlayerKeys(c);
    const gain = Number.isFinite(c.gain) ? c.gain : 0;
    out.raw += gain;
    const conflicts = [];
    ids.forEach((id, j) => {
      if (used.has(id)) conflicts.push({ player: (j === 0 ? c.pick : c.alt).name, by: used.get(id) });
    });
    if (conflicts.length) { out.skipped.push({ index: i, gain, conflicts }); return; }
    ids.forEach(id => used.set(id, i));
    out.counted.push({ index: i, gain });
    out.total += gain;
    if (c.type === 'waiver') out.waiver += gain; else out.lineup += gain;
  });
  for (const k of ['total', 'raw', 'lineup', 'waiver']) out[k] = replayRound(out[k]);
  return out;
}
function replayPts(x) {
  const v = replayRound(x);
  return !v ? '0.0' : (v > 0 ? '+' : '−') + Math.abs(v).toFixed(1);
}
// Best possible non-overlapping set with hindsight; shown only after the replay is complete.
function replayHindsight(cards) {
  if (cards.length > 12) return null;
  let best = { total: 0, chosen: [] };
  const keys = cards.map(replayPlayerKeys), used = new Set(), chosen = [];
  function visit(i, sum) {
    if (i === cards.length) {
      if (sum > best.total + 1e-9) best = { total: sum, chosen: chosen.slice() };
      return;
    }
    const c = cards[i], k = keys[i];
    if (Number.isFinite(c.gain) && c.gain > 0 && k[0] !== k[1] && !used.has(k[0]) && !used.has(k[1])) {
      used.add(k[0]); used.add(k[1]); chosen.push(i);
      visit(i + 1, sum + c.gain);
      chosen.pop(); used.delete(k[0]); used.delete(k[1]);
    }
    visit(i + 1, sum);
  }
  visit(0, 0);
  best.total = replayRound(best.total);
  return best;
}
function replayImpactHTML(W, score, mine, agent) {
  const delta = replayRound(mine.total - agent.total);
  const compare = delta > 0 ? 'Your choices scored ' + delta.toFixed(1) + ' more points than approving every suggestion.'
    : delta < 0 ? 'Approving every suggestion would have scored ' + Math.abs(delta).toFixed(1) + ' more points than your choices.'
    : 'Your choices and approving every suggestion scored the same.';
  const best = replayHindsight(W.cards);
  const moves = n => n + (n === 1 ? ' move' : ' moves');
  return '<div class="replay-impact" id="replayImpact"><h4>Point impact (' + esc(score) + ')</h4>'
    + '<div class="kpis"><div class="kpi"><b>' + replayPts(mine.total) + '</b><span>Your choices</span></div>'
    + '<div class="kpi"><b>' + replayPts(agent.total) + '</b><span>Approve all</span></div>'
    + '<div class="kpi"><b>0.0</b><span>Reject all</span></div></div>'
    + '<div class="replay-impact-text"><b>' + esc(compare) + '</b></div>'
    + '<div class="conf replay-impact-text">Counted: ' + moves(mine.counted.length) + '. Start/sit ' + replayPts(mine.lineup)
    + ' · Waivers ' + replayPts(mine.waiver)
    + (mine.skipped.length ? ' · Left out for overlap: ' + mine.skipped.length : '') + '.</div>'
    + (mine.skipped.length || agent.skipped.length ? '<div class="conf replay-impact-text">'
      + (mine.skipped.length ? 'Adding all your approved cards separately would give ' + replayPts(mine.raw) + '. ' : '')
      + (agent.skipped.length ? 'Approving every suggestion counts ' + moves(agent.counted.length) + ' and leaves out ' + agent.skipped.length
        + ' for overlap; adding them separately would give ' + replayPts(agent.raw) + '.' : '') + '</div>' : '')
    + (best ? '<details class="replay-hindsight"><summary>Best possible with hindsight: ' + replayPts(best.total) + '</summary>'
      + '<div class="conf">The highest-scoring set of suggestions that share no players, chosen using actual scores. This was not knowable before kickoff.</div>'
      + (best.chosen.length ? '<ul>' + best.chosen.map(i => '<li>' + esc(W.cards[i].title) + ' <b>(' + replayPts(W.cards[i].gain) + ')</b></li>').join('') + '</ul>' : '<div class="conf">No suggestion gained points.</div>')
      + '</details>' : '')
    + '<details class="replay-hindsight"><summary>How point impact is calculated</summary>'
    + '<div class="conf">Approved moves are counted in the order shown. A move is left out if either player was already used by an earlier counted approval. Rejecting a move leaves its players available for later ones. The same rule applies to approving every suggestion.</div></details>'
    + '<div class="conf replay-impact-text">One-week practice estimate: each player is counted in at most one move. Waiver points compare the added and dropped players, whether or not they started. These points are separate from the recorded matchup.</div></div>';
}
// Cycle 227: warn before a replay decision when the final point impact would leave this move out.
// Use the same counting rule as the completed replay, without passing in actual scores.
function replayOverlapHTML(W, index, decisions) {
  const c = W.cards[index];
  if (!c || index === 0) return '';
  const prefix = W.cards.slice(0, index + 1).map(x => ({
    type: x.type, playerIds: x.playerIds, gain: 0,
    pick: { name: x.pick.name }, alt: { name: x.alt.name },
  }));
  const choices = decisions.slice(0, index);
  choices[index] = 'approve';
  const skipped = replayImpact(prefix, choices).skipped.find(x => x.index === index);
  if (!skipped) return '';
  const reserved = new Set();
  skipped.conflicts.forEach(x => replayPlayerKeys(W.cards[x.by]).forEach(k => reserved.add(k)));
  const free = [];
  replayPlayerKeys(c).forEach((k, j) => {
    const name = (j === 0 ? c.pick : c.alt).name;
    if (!reserved.has(k) && !free.includes(name)) free.push(name);
  });
  const choice = decisions[index];
  const heading = choice === 'approve' ? 'Not counted in point impact because of player overlap'
    : choice === 'reject' ? 'Rejected move overlapped with an earlier approved move'
    : 'Overlaps with an earlier approved move';
  let note = choice ? 'This card is still graded on its own above.'
    : 'If you approve it, this move will not be added to your point impact. It will still be graded on its own.';
  if (free.length && index + 1 < W.cards.length) note += ' ' + free.map(esc).join(' and ') + (free.length === 1 ? ' is' : ' are') + ' still available for later moves.';
  return '<div class="replay-overlap" id="replayOverlap" role="note" aria-label="Player overlap"><b>' + heading + '</b><ul>'
    + skipped.conflicts.map(x => '<li><b>' + esc(x.player) + '</b> was already used by suggestion ' + (x.by + 1) + ': “' + esc(W.cards[x.by].title) + '”</li>').join('')
    + '</ul><div>' + note + '</div></div>';
}

function replayCard() {
  const W = replayWeek(); if (!W) return '';
  const R = S.replay, U = replayUI;
  const sp = x => (x > 0 ? '+' : '') + Number(x).toFixed(1);
  const score = { pts_ppr: 'PPR', pts_half_ppr: 'half-PPR', pts_std: 'standard' }[R.scoring] || R.scoring;
  const head = '<h3 class="replay-head"><span>↺ Replay a past week</span><span class="pill">practice only</span></h3>';
  const intro = '<div class="conf">The agent proposes, you approve or reject. Actual results stay hidden until you decide. This replay never changes your roster, decisions or track record.</div>';
  if (!U.active) {
    const p = replaySaved[W.week], complete = p && p.index === W.cards.length;
    const any = Object.keys(replaySaved).length > 0;
    const label = w => { const q = replaySaved[w.week]; return q ? (q.index === w.cards.length ? ' — completed' : ' — ' + q.decisions.length + ' decided') : ''; };
    return '<section class="card week-replay" id="weekReplay">' + head + intro
      + '<div class="replay-controls"><label>Week <select id="replayWeek" aria-label="Past week to replay">'
      + [...R.weeks].reverse().map(w => '<option value="' + esc(w.week) + '"' + (w.week === U.week ? ' selected' : '') + '>Week ' + esc(w.week) + ' (' + w.cards.length + (w.cards.length === 1 ? ' suggestion)' : ' suggestions)') + label(w) + '</option>').join('')
      + '</select></label>'
      + (p ? '<button type="button" class="btn primary" data-replay="resume">' + (complete ? 'See Week ' + esc(W.week) + ' results' : 'Resume Week ' + esc(W.week) + ' replay') + '</button>'
          + '<button type="button" class="btn no" data-replay="start">' + (complete ? 'Replay Week ' + esc(W.week) + ' again' : 'Start over') + '</button>'
        : '<button type="button" class="btn primary" data-replay="start">Start Week ' + esc(W.week) + ' replay</button>')
      + '</div>'
      + (p && !complete ? '<div class="conf replay-storage">' + p.decisions.length + ' of ' + W.cards.length + ' suggestions decided.</div>' : '')
      + replaySessionSummary() + replayStorageNote()
      + (any ? '<div class="replay-storage"><button type="button" class="btn no" data-replay="clear">Clear all practice progress</button></div>' : '')
      + '</section>';
  }
  const c = W.cards[U.index];
  if (c) {
    const choice = U.decisions[U.index], result = replayScore(c, choice);
    const overlap = replayOverlapHTML(W, U.index, U.decisions);
    const player = (p, role) => '<div><b>' + esc(p.name) + '</b> <span class="conf">(' + role + ')</span>: <b>' + esc(p.pts) + '</b> pts' + (p.played ? '' : ' <span class="conf">— did not play</span>') + '</div>';
    const verdict = !choice ? '' : result === 'push' ? 'Both players scored the same: a tie.'
      : choice === 'approve' ? (result === 'good' ? 'Good approval: the suggested player scored more.' : 'This approval cost points: the other player scored more.')
      : (result === 'good' ? 'Good rejection: the other player scored more.' : 'You passed on a move that would have gained points.');
    return '<section class="card week-replay" id="weekReplay">' + head + intro
      + '<div class="replay-progress">Week ' + esc(W.week) + ' · suggestion ' + (U.index + 1) + ' of ' + W.cards.length + '</div>'
      + '<div class="sugg replay-step"><div class="hd"><span class="tag t-' + esc(c.type) + '">' + esc(TYPE[c.type] || c.type) + '</span>'
      + (c.confidence ? '<span class="conf">' + esc(c.confidence) + ' confidence</span>' : '')
      + (c.projected != null ? '<span class="delta">' + esc(sp(c.projected)) + ' proj pts</span>' : '') + '</div>'
      + '<div class="ttl" style="margin-top:8px" tabindex="-1" id="replayTitle"' + (overlap ? ' aria-describedby="replayOverlap"' : '') + '>' + esc(c.title) + '</div>'
      + (c.summary ? '<div class="sum">' + esc(c.summary) + '</div>' : '')
      + '<div class="conf">Saved suggestion: ' + esc(et(Date.parse(c.seenAt))) + ' · first kickoff: ' + esc(et(Date.parse(c.kick))) + '</div>'
      + (!choice ? overlap : '')
      + (!choice ? '<div class="actions replay-actions"><button type="button" class="btn ok" data-replay="approve" data-replay-index="' + U.index + '"' + (overlap ? ' aria-describedby="replayOverlap"' : '') + '>✓ Approve</button><button type="button" class="btn no" data-replay="reject" data-replay-index="' + U.index + '">✕ Reject</button></div>'
        : '<div class="replay-result ' + result + '" role="status"><div><b>You ' + (choice === 'approve' ? 'approved' : 'rejected') + ' this move.</b> Actual Week ' + esc(W.week) + ' results (' + esc(score) + '):</div>'
          + player(c.pick, c.type === 'lineup' ? 'start' : 'add') + player(c.alt, c.type === 'lineup' ? 'sit' : 'drop')
          + '<div><b>' + esc(verdict) + '</b></div></div>'
          + overlap
          + '<div class="actions replay-actions"><button type="button" class="btn primary" data-replay="next" data-replay-index="' + U.index + '">' + (U.index + 1 < W.cards.length ? 'Next suggestion →' : 'See Week ' + esc(W.week) + ' results →') + '</button></div>')
      + '</div><button type="button" class="btn no" data-replay="exit">Pause and choose a week</button></section>';
  }
  const good = W.cards.filter((x, i) => replayScore(x, U.decisions[i]) === 'good').length;
  const decided = W.cards.filter(x => x.gain !== 0).length;
  const ties = W.cards.length - decided;
  const agent = W.cards.filter(x => x.gain > 0).length;
  const mineImpact = replayImpact(W.cards, U.decisions);
  const agentImpact = replayImpact(W.cards, W.cards.map(() => 'approve'));
  return '<section class="card week-replay" id="weekReplay">' + head + intro
    + '<div class="replay-progress" tabindex="-1" id="replayTitle"><b>Week ' + esc(W.week) + ' replay complete</b></div>'
    + '<div class="kpis"><div class="kpi"><b>' + good + '/' + decided + '</b><span>your right decisions</span></div>'
    + '<div class="kpi"><b>' + agent + '/' + decided + '</b><span>if you approved every suggestion</span></div>'
    + '<div class="kpi"><b>' + (decided - agent) + '/' + decided + '</b><span>if you rejected every suggestion</span></div></div>'
    + (ties ? '<div class="conf" style="margin-top:8px">' + ties + ' tied suggestion' + (ties === 1 ? ' is' : 's are') + ' not counted as right or wrong.</div>' : '')
    + replayImpactHTML(W, score, mineImpact, agentImpact)
    + '<ul class="replay-list">' + W.cards.map((x, i) => {
      const r = replayScore(x, U.decisions[i]);
      const skipped = mineImpact.skipped.find(s => s.index === i);
      const counted = mineImpact.counted.find(s => s.index === i);
      const impact = counted ? '<div class="conf replay-card-impact">Counted: ' + replayPts(counted.gain) + ' pts</div>'
        : skipped ? '<div class="conf replay-card-impact">Not counted in point impact (' + replayPts(x.gain) + '): overlaps with ' + skipped.conflicts.map(c => esc(c.player) + ', already used by “' + esc(W.cards[c.by].title) + '”').join('; ') + '.</div>'
        : '<div class="conf replay-card-impact">Rejected: 0.0 pts</div>';
      return '<li><div><b>' + esc(x.title) + '</b><div class="conf">' + esc(x.pick.name) + ' ' + esc(x.pick.pts) + ' vs ' + esc(x.alt.name) + ' ' + esc(x.alt.pts) + ' pts (' + esc(score) + ')</div>' + impact + '</div>'
        + '<span class="replay-verdict ' + esc(r || '') + '">' + (U.decisions[i] === 'approve' ? 'Approved' : 'Rejected') + ' · ' + (r === 'push' ? 'tie' : r === 'good' ? 'right' : 'wrong') + '</span></li>';
    }).join('') + '</ul>'
    + (W.matchup ? '<div class="replay-matchup"><b>Recorded Week ' + esc(W.week) + ' matchup (demo):</b> ' + esc(W.matchup.me.name) + ' ' + esc(W.matchup.me.pts) + ', ' + esc(W.matchup.opp.name) + ' ' + esc(W.matchup.opp.pts) + ' — you ' + esc(W.matchup.result) + '.</div>' : '')
    + '<div class="conf">Sources: suggestions saved before kickoff; actual points from Sleeper. Only start/sit and waiver suggestions still on the board at kickoff are replayed. Each card is judged right or wrong on its own for one week.</div>'
    + replaySessionSummary()
    + '<div class="replay-controls"><button type="button" class="btn primary" data-replay="start">Replay Week ' + esc(W.week) + ' again</button><button type="button" class="btn" data-replay="exit">Choose another week</button>' + (R.weeks.some(w => w.week > W.week)
      ? '<button type="button" class="btn" data-replay="following">Go to Week ' + esc(R.weeks.find(w => w.week > W.week).week) + ' →</button>' : '') + '</div></section>';
}
function replayDo(action, index) {
  const W = replayWeek(); if (!W) return;
  const U = replayUI;
  if (action === 'start') {
    U.active = true; U.index = 0; U.decisions = []; U.signature = replaySignature(W);
  } else if (action === 'resume' && !U.active && replaySaved[W.week]) {
    replayLoadWeek(W, true);
  } else if (action === 'clear' && !U.active) {
    replaySaved = {};
    replayLoadWeek(W, false);
  } else if (!U.active) return;
  else if (action === 'exit') { replayRemember(); U.active = false; }
  else if (action === 'approve' || action === 'reject') {
    if (index !== U.index || !W.cards[U.index] || U.decisions[U.index]) return;
    U.decisions[U.index] = action;
  } else if (action === 'next') {
    if (index !== U.index || !W.cards[U.index] || !U.decisions[U.index]) return;
    U.index++;
  } else if (action === 'following' && U.index === W.cards.length) {
    const w = S.replay.weeks.find(x => x.week > W.week);
    if (!w) return;
    replayRemember();
    replayLoadWeek(w, false);
  } else return;
  replayPersist();
  render();
  const next = (action === 'approve' || action === 'reject') ? document.querySelector('[data-replay="next"]') : document.querySelector('#replayTitle');
  const target = next || document.querySelector('[data-replay="resume"]') || document.querySelector('[data-replay="start"]');
  if (target && target.focus) target.focus({ preventScroll: true });
}
document.addEventListener('click', (e) => {
  const b = e.target.closest?.('[data-replay]');
  if (b) {
    replayDo(b.dataset.replay, b.dataset.replayIndex == null ? null : Number(b.dataset.replayIndex));
    return;
  }
  const sum = e.target.closest?.('details.season-closed > summary');
  if (sum) seasonClosedOpen = !sum.parentElement.open;
});
document.addEventListener('change', (e) => {
  if (e.target.id !== 'replayWeek' || !replayWeek()) return;
  const w = S.replay.weeks.find(x => String(x.week) === String(e.target.value));
  if (!w) return;
  replayRemember();
  replayLoadWeek(w, false);
  replayPersist();
  render();
  const el = document.querySelector('#replayWeek'); if (el && el.focus) el.focus({ preventScroll: true });
});

// Cycle 219: after the league's season ended, closed cards sit under one note instead of repeating it on every card.
function endedCard(s) { return S.seasonEndedWeek != null && s.status === 'pending' && !!s.seasonDoneNow; }
function closedSeasonCards(list) {
  if (!list.length) return '';
  const n = list.length;
  return '<details class="season-closed"' + (seasonClosedOpen ? ' open' : '') + '><summary>🏁 Your fantasy season is over. It ended in Week ' + esc(S.seasonEndedWeek)
    + ', so there is nothing left to approve. Show ' + n + ' closed card' + (n === 1 ? '' : 's') + '</summary><ul>'
    + list.map(s => '<li id="s-' + esc(s.id) + '"><div><span class="tag t-' + esc(s.type) + '">' + esc(TYPE[s.type] || s.type) + '</span> <span>' + esc(s.title) + '</span></div>'
      + (s.staged ? '<button class="btn no" data-unstage="' + esc(s.id) + '" title="Remove this staged card from Today without recording a rejection">✕ Unstage</button>'
        : '<button class="btn no" data-act="reject" data-id="' + esc(s.id) + '">✕ Dismiss</button>') + '</li>').join('')
    + '</ul></details>';
}

// Cycle 214: only cards the user can still approve count as awaiting a decision (same rules as the digest and Season Recap).
function awaitingDecision(s) {
  if (!s || s.status !== 'pending' || s.lockedNow || s.dropLockedNow || s.tradeClosed || s.seasonDoneNow) return false;
  const l = S.live;
  const done = !!(l && l.final && l.me && l.opp && (l.me.banked > 0 || l.opp.banked > 0));
  return !(done && s.type === 'lineup');
}
const V = {
  today() {
    const pend = byDeadline(S.suggestions.filter(s => s.status === 'pending')), done = S.suggestions.filter(s => s.status !== 'pending');
    const over = S.seasonEndedWeek != null; // cycle 220: display only
    const gain = pend.filter(s => s.type === 'lineup' && awaitingDecision(s)).reduce((a, s) => a + (s.delta || 0), 0);
    return `<div class="grid" style="gap:16px">
      ${over ? endedHero() : `<div class="card hero">
        <div class="side-t"><b>${esc(S.me.name)}</b><div class="rec">${S.me.record.w}-${S.me.record.l} · ${S.league.demo ? 'demo record' : PL() + ' record'}</div>${heroPts(S.live?.me, S.me.proj, 'projected (your current lineup)')}</div>
        <div class="vs"><div class="prob">${S.live ? (S.live.final ? 'Final*' : 'Live win probability*') : 'Win probability*'}</div><div style="font-size:28px;font-weight:800">${wpNow() == null ? '—' : wpNow() + '%'}</div><div class="bar"><i style="width:${wpNow() || 0}%"></i></div>${S.winIf ? `<div class="win-if" title="Same heuristic as the win probability, with the pending start/sit swaps applied. Nothing changes until you approve.">→ ${esc(S.winIf.text)}${S.winIf.ids?.length ? ` <button class="btn ok win-if-go" id="winIfBtn" title="Approves only these start/sit cards, after you confirm${S.winIf.items?.length ? ': ' + esc(S.winIf.items.map(i => i.title + (i.confidence ? ' (' + i.confidence + ')' : '')).join('; ')) : ''}. Waiver, trade and guard cards still need their own tap.">✓ Approve ${S.winIf.ids.length === 1 ? 'it' : S.winIf.ids.length === 2 ? 'both' : 'all ' + S.winIf.ids.length}</button>` : '' /* cycle 167 */}</div>` : '' /* cycle 166 */}<div class="prob" style="margin-top:6px">Week ${S.week} · ${esc(S.scoring.replace('pts_', '').replace('_', '-').toUpperCase())}</div></div>
        ${S.opponent ? `<div class="side-t right"><b>${esc(S.opponent.name)}</b><div class="rec">${S.opponent.record.w}-${S.opponent.record.l} · ${S.league.demo ? 'demo opponent' : 'this week\'s opponent'}</div>${heroPts(S.live?.opp, S.opponent.proj, 'projected (optimal)')}</div>` : `<div class="side-t right"><b>No matchup</b><div class="rec">${PL()} has no Week ${S.week} opponent for you (bye or season over)</div></div>`}
        ${S.playoff && S.playoff.status !== 'over' ? `<div class="playoff-line" title="${esc(S.playoff.note || '')}">${S.playoff.status === 'clinched' ? '🏆' : S.playoff.status === 'eliminated' ? '📉' : '🎯'} <b>Playoff picture${S.playoff.demo ? ' (demo records)' : ''}:</b> ${esc(S.playoff.text)}</div>` : '' /* cycle 174 */}
        ${S.playoff?.bracket?.text ? `<div class="playoff-line">${S.playoff.bracket.round === 'consolation' ? '🥉' : '🏆'} ${esc(S.playoff.bracket.text)}${S.playoff.bracket.demo ? ' <span class="conf">(demo bracket)</span>' : ''}</div>` : '' /* cycle 176 */}
        ${S.live?.need ? `<div class="need-line">${S.live.need.icon} ${esc(S.live.need.text)}</div>` : '' /* cycle 123 */}
      </div>`}
      ${!over && S.lastWeek && !liveStarted() ? `<div class="card last-week" style="padding:10px 16px"><b>Week ${S.lastWeek.week} final:</b> ${esc(S.lastWeek.me.name)} ${S.lastWeek.me.pts}, ${esc(S.lastWeek.opp.name)} ${S.lastWeek.opp.pts} <span class="pill ${S.lastWeek.result === 'won' ? 'in' : ''}">you ${S.lastWeek.result}</span> <span class="conf">Sleeper final stats on the lineup you played</span></div>` : ''}
      ${over && S.offseason ? offseasonCard() : ''}
      ${replayCard()}
      ${over ? '' : `
      ${missedChecksCard()}
      ${changesBanner()}
      ${gameDayCard()}
      ${S.earlyLocks && S.earlyLocks.firstAt > Date.now() ? `<div class="card early-locks" style="padding:10px 16px" title="Kickoffs from the free ESPN scoreboard; your roster from this league">🔒 <b>Early locks this week:</b> ${esc(S.earlyLocks.text)}</div>` : '' /* cycle 179 */}
      ${S.roleOpenings && S.roleOpenings.text ? `<div class="card role-openings" style="padding:10px 16px" title="Injury feed + news notes vs Sleeper weekly projections: Sleeper often keeps the old depth chart for a day or two after a starter's status changes. Context only, no projection is changed.">📈 <b>Role opening:</b> ${esc(S.roleOpenings.text)}</div>` : '' /* cycle 183 */}
      ${S.depthChartSummary && S.depthChartSummary.text && !(S.live && S.live.final) ? `<div class="card depth-alerts" style="padding:10px 16px" title="ESPN depth charts + merged injury feed vs Sleeper weekly projections. Context only: no projection is changed.">📋 <b>Next man up:</b> ${esc(S.depthChartSummary.text)} <a href="#news" style="margin-left:6px;white-space:nowrap">Injuries &amp; News →</a>${(S.depthChartAlerts || []).filter(a => (a.stage || (a.staged && a.stagedId)) && (S.depthChartSummary.items || []).some(i => String(i.nextUp?.sleeperId) === String(a.nextUp?.sleeperId))).map(a => a.staged ? ` <button class="btn no" data-unstage="${esc(a.stagedId)}" title="Remove this staged card from Today without recording a rejection" style="margin-left:6px;padding:2px 8px;font-size:12px">✕ Unstage ${esc(a.nextUp.name)}</button>` : ` <button class="btn ok" data-stage="${esc(a.stage.addId)}" title="${esc('Adds a pending ' + (a.stage.freeAgent ? 'free-agent card (no bid): ' : 'waiver card: ') + a.stage.title + '. Nothing changes until you approve it on Today')}" style="margin-left:6px;padding:2px 8px;font-size:12px">+ Stage ${esc(a.nextUp.name)}${a.stage.drop ? ' (drop ' + esc(a.stage.drop) + ')' : ''}</button>`).join('')}</div>` : '' /* cycle 193 + 194 stage buttons */}
      `}
      ${S.trackRecord && !liveStarted() ? `<div class="card track-record" style="padding:10px 16px" title="Graded on Sleeper final stats: each start/sit or waiver card as it stood when its game locked, vs the other option on the card. Trades and watch cards are not graded.">📈 <b>Agent track record:</b> ${esc(S.trackRecord.text)}</div>` : '' /* cycle 180 */}
      ${over ? '' : `
      ${practiceStatusCard()}
      `}
      ${over ? endedKpis() : `<div class="kpis">
        <div class="kpi"><b>${pend.filter(awaitingDecision).length}</b><span>suggestions awaiting you</span></div>
        <div class="kpi"><b class="in">+${gain.toFixed(1)}</b><span>proj pts if you approve start/sits</span></div>
        <div class="kpi"><b>${S.me.optimalProj}</b><span>optimal lineup projection</span></div>
        <div class="kpi"><b>${S.league.faab == null ? '—' : '$' + S.league.faab}</b><span>${S.league.faab == null ? 'no FAAB (rolling waivers)' : S.league.demo ? 'FAAB remaining (demo)' : 'FAAB remaining'}</span></div>
      </div>`}
      ${over ? seasonRecapCard('today') : ''}
      <div class="grid g2${over ? ' post-season-grid' : ''}">
        <div class="card"><h3>${over ? 'Closed suggestions' : 'Daily suggestions'} <span class="pill">${S.llm ? 'LLM: ' + esc(S.llm) : 'rules-v0 · $0'}</span></h3>
          ${over ? '' : `${actByStrip(pend)}`}${pend.some(s => !endedCard(s)) ? pend.filter(s => !endedCard(s)).map(suggCard).join('') : pend.some(endedCard) ? '' : over ? `<div class="empty">🏁 Your fantasy season is over. It ended in Week ${esc(S.seasonEndedWeek)}, so there is nothing left to approve.</div>` : `<div class="empty">🎉 Inbox zero. Your lineup is optimized — the agent will check again overnight.</div>`}
          ${closedSeasonCards(pend.filter(endedCard))}
          ${done.length ? `<details style="margin-top:8px"><summary>History (${done.length})</summary><div style="margin-top:10px">${done.map(suggCard).join('')}</div></details>` : ''}
        </div>
        <div class="grid" style="align-content:start">
          <div class="card"><h3>Agent activity <a data-go="agent">full log →</a></h3>${over && S.activity[0] ? postSeasonDetails('activity', 'Show latest run (' + S.activity[0].steps.length + (S.activity[0].steps.length === 1 ? ' check)' : ' checks)'), endedActivityRun(0, false)) : S.activity[0] ? activityRun(S.activity[0], false) : '<div class="empty">No runs yet</div>'}</div>
          <div class="card"><h3>Your injury report</h3>${over ? postSeasonDetails('injuries', 'Show injury report', injMine()) : injMine()}</div>
          ${over && !(S.guards || []).length ? '' : `<div class="card"><h3>Auto-swap guards <span class="pill">${over ? 'season over' : 'armed by you'}</span></h3>${guardsCard()}</div>`}
          ${digestCard()}
        </div>
      </div>
      ${over ? '' : seasonRecapCard('today')}
      ${over ? '<div class="conf">Season details and sources are in Season Recap and Track record.</div>' : `<div class="conf">* Win probability and "value" are transparent heuristics (logistic on projected-point margin; value = 55% season PPG + 45% Sleeper weekly projection). Projections come from Sleeper's free projections feed.</div>`}
    </div>`;
  },
  roster() {
    if (S.seasonEndedWeek != null) return endedRoster(); // cycle 221: display only
    const mu = (p) => { const m = p?.matchup; if (!m) return ''; const b = []; if (p.pos === 'DEF') { if (m.oppImplied != null) b.push(`${esc(m.opp)} implied ${m.oppImplied} pts (fewer is better)`); } else if (m.implied != null) b.push(`team implied ${m.implied} pts`); if (m.dvpRank != null) { const o = (n) => n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th'); b.push(`${esc(m.opp)} allows ${m.dvpRank <= m.dvpTeams / 2 ? o(m.dvpRank) + '-most' : o(m.dvpTeams - m.dvpRank + 1) + '-fewest'} ${esc(p.pos)} pts`); } return b.length ? `<small style="display:block;color:var(--mut)">${b.join(' · ')}</small>` : ''; };
    const row = (slot, p) => `<tr><td class="slot">${slot}</td><td>${plCell(p)}${prChip(p)}</td><td class="hide-sm">${p?.game ? esc(p.game.name) + `<small style="display:block;color:var(--mut)">${et(new Date(p.game.date).getTime(), { month: undefined, day: undefined, weekday: 'short' })}${p.game.indoor ? ' · dome' : ''}</small>${mu(p)}` : p?.bye ? 'BYE' : ''}${poRow(p)}</td><td class="num">${p ? p.ppg : ''}</td><td class="num"><b>${p ? p.proj : ''}</b></td></tr>`;
    const head = `<tr><th>Slot</th><th>Player</th><th class="hide-sm">Game</th><th class="num">PPG</th><th class="num">Proj</th></tr>`;
    return `<div class="grid g2"><div class="card"><h3>Starters <span class="pill">${S.me.proj} proj</span></h3><table>${head}${S.roster.starters.map(s => row(s.slot, s.player)).join('')}</table>
      <h3 style="margin-top:20px">Bench</h3><table>${head}${S.roster.bench.map(p => row('BN', p)).join('')}</table>${(S.roster.parked || []).length ? `<h3 style="margin-top:20px">Taxi / IR <span class="pill">not startable until moved in ${PL()}</span></h3><table>${head}${S.roster.parked.map(p => row(p.parked, p)).join('')}</table>` : ''}</div>
      <div class="grid" style="align-content:start"><div class="card"><h3>Pending for your roster</h3>${S.suggestions.filter(awaitingDecision).map(s => `<div class="fitem" style="margin-bottom:8px"><span class="tag t-${s.type}">${TYPE[s.type]}</span><div class="tx">${esc(s.title)}</div></div>`).join('') || '<div class="empty">Nothing pending</div>'}
      <button class="btn" data-go="today" style="margin-top:8px">Review on Today →</button></div>
      <div class="card"><h3>Data notes</h3><div class="conf">PPG & projections: Sleeper (${esc(S.scoring)}). Injury tags: Sleeper. Kickoffs/odds: ESPN. ${S.roster.starters.some(x => x.player?.playoffSched) ? '🏆 Playoff weeks: ESPN schedule; ▲ soft / ▼ tough = the 8 defenses allowing the most / fewest points to that position this season (Sleeper stats). Context only, picks don\'t use it. ' : ''}${S.league.demo ? 'Roster is a demo draft by Sleeper ADP; your starting lineup began "set by season PPG" (how many managers leave it), so the agent has real start/sit work against this week\'s projections and news.' : `Roster and lineup are your real ${PL()} team (read-only, synced ${S.league.syncedAt ? et(S.league.syncedAt) : '—'}). Make approved moves in the ${PL()} app; the next sync picks them up.`}</div></div></div></div>`;
  },
  league() {
    if (S.seasonEndedWeek != null) return endedLeague(); // cycle 222: display only
    const tag = S.league.demo ? '<span class="pill">demo</span>' : `<span class="pill in">${PL()}</span>`;
    return `${connectCard()}<div class="grid g2" style="margin-top:16px"><div class="card"><h3>Standings ${tag}</h3><table><tr><th>#</th><th>Team</th><th class="num">W-L</th><th class="num">PF</th><th class="num hide-sm">Wk ${S.week} proj</th>${S.playoff?.oddsByTeam ? '<th class="num" title="Estimated chance of a top-' + S.playoff.spots + ' finish">Playoff %</th>' : ''}</tr>
      ${S.standings.map((t, i) => `<tr class="${t.me ? 'me' : ''}"><td>${i + 1}</td><td><b>${esc(t.name)}</b><small style="display:block;color:var(--mut)">${esc(t.manager)}</small></td><td class="num">${t.w}-${t.l}</td><td class="num">${t.pf}</td><td class="num hide-sm">${t.proj}</td>${S.playoff?.oddsByTeam ? `<td class="num">${poPct(S.playoff.oddsByTeam[t.id])}</td>` : ''}</tr>`).join('')}</table>${S.standingsNote ? `<div class="conf" style="margin-top:8px">${esc(S.standingsNote)}</div>` : '' /* cycle 178 */}${S.playoff?.bracket?.text ? `<div class="conf" style="margin-top:8px"><b>${S.playoff.bracket.demo ? 'Demo bracket' : 'Playoffs'}:</b> ${esc(S.playoff.bracket.text)}${S.playoff.bracket.demo ? ' Seeds by wins, then points for; top 4 of 10 (ESPN standard): Week 15 semifinals 1 v 4 and 2 v 3, Week 16 final and 3rd place.' : ''}</div>` : '' /* cycle 176 */}${S.playoff && S.playoff.status !== 'over' ? `<div class="conf" style="margin-top:8px"><b>Playoff picture:</b> ${esc(S.playoff.text)}${S.playoff.demoDefault ? ' Demo league uses ESPN\'s standard setup: top 4 of 10 after a 14-week regular season.' : ''} ${esc(S.playoff.note || '')}</div>` : '' /* cycle 174 */}</div>
      <div class="card"><h3>Week ${S.week} matchups ${tag}</h3><table>${S.matchups.length ? '' : '<tr><td class="mut">No matchups this week</td></tr>'}${S.matchups.map(m => `<tr class="${m.mine ? 'me' : ''}"><td>${esc(m.a)}<br><b>${m.aProj}</b></td><td style="color:var(--mut);text-align:center">${m.label ? `<small style="display:block">${esc(m.label)}</small>` : '' /* cycle 176 */}vs</td><td class="num">${esc(m.b)}<br><b>${m.bProj}</b></td></tr>`).join('')}</table>
      <div class="conf" style="margin-top:8px">Projections use each team's optimal lineup of real players. ${S.league.demo ? 'Import your real Sleeper or ESPN league above to replace this.' : `Teams, records and matchups come from your ${PL()} league.`}</div></div></div>`;
  },
  news() {
    const over = S.seasonEndedWeek != null; // cycle 221: display only
    const nmu = !over && (S.depthChartAlerts || []).length ? `<div class="card" style="margin-bottom:16px"><h3>Next man up <span class="pill">ESPN depth charts · live</span></h3><p class="mut" style="margin:0 0 8px">Starters who are Out/Doubtful/IR or Questionable + DNP and the next healthy backup on ESPN's depth chart. Projections below the starter floor may still lag the role change; stage any available confirmed starter or projection-lagged free agent for approval on Today.</p><table><tr><th>Team</th><th>Starter(s) at risk</th><th>Next man up</th><th class="num">Proj / lag</th></tr>${S.depthChartAlerts.map(a => `<tr class="${a.mine || a.starterMine ? 'me' : ''}"${a.started ? ' style="opacity:.6"' : ''}><td><b>${esc(a.team)}</b> <span class="pill">${esc(a.pos)}</span> <span class="inj ${a.riskTier === 'confirmed' ? 'Out' : 'Questionable'}">${a.riskTier === 'confirmed' ? 'Out' : 'Watch'}</span>${a.started ? ' <span class="pill">started</span>' : ''}</td><td>${esc(a.chainText)}${a.starterMine ? ' <span class="mine">YOUR STARTER</span>' : ''}</td><td><b>${esc(a.pos)}${esc(a.nextUp.rank)} ${esc(a.nextUp.name)}</b>${a.nextUp.practice === 'DNP' ? ' <span class="inj Questionable" title="Did Not Participate in practice this week (official NFL practice report) — one-click staging paused until he practices">DNP</span>' : ''}${a.mine ? ' <span class="mine">YOUR PLAYER</span>' : a.onCard ? ' <span class="pill in">On pending card</span>' : a.available ? ' <span class="in">FA in your league</span>' : ' <span class="mut">rostered</span>'}${a.staged ? (a.stagedId ? ` <a href="#today" class="pill in" style="text-decoration:none" title="Review your staged card on Today">📋 Staged by you →</a> <button class="btn no" data-unstage="${esc(a.stagedId)}" title="Remove this staged card from Today without recording a rejection" style="margin-left:4px;padding:2px 8px;font-size:12px">✕ Unstage</button>` : ' <span class="pill in">Staged by you</span>') : a.stage ? ` <button class="btn ok" data-stage="${esc(a.stage.addId)}" title="${esc('Adds a pending ' + (a.stage.freeAgent ? 'free-agent card (no bid): ' : 'waiver card: ') + a.stage.title + '. Nothing changes until you approve it on Today')}" style="margin-left:6px;padding:2px 8px;font-size:12px">+ Stage ${a.stage.freeAgent ? 'free-agent add' : 'waiver claim'}${a.stage.drop ? ' (drop ' + esc(a.stage.drop) + ')' : ''}</button>` : '' /* cycle 194 + 195 */}</td><td class="num conf">${a.nextUp.projectionLag === true ? `<span class="pill hi-total">${esc(a.lagText)}</span>` : esc(a.lagText)}</td></tr>`).join('')}</table></div>` : '';
    return `${over ? endedTabNote('news') + '<div class="grid g2 post-season-grid">' : nmu + '<div class="grid g2">'}<div class="card"><h3>Injury wire <span class="pill">Sleeper + ESPN · live tags</span></h3><table><tr><th>Player</th><th>Status</th><th class="num hide-sm">Updated</th></tr>
      ${S.injuries.map(p => `<tr class="${p.mine ? 'me' : ''}"><td>${(over ? endedPlayerCell : plCell)(p, over ? endedInjuryNote(p) : (p.injuryBody ? ' · ' + esc(p.injuryBody) : '') + (p.pending ? (p.carryOver ? ' · last game\'s tag, practiced this week; no game status yet' : ' · no status yet this week (ESPN placeholder)') : p.staleTag ? ' · stale Sleeper Out, now: ' + esc(p.injury || 'Active') : ''))}${p.newsRow ? newsNote(p.newsRow) : ''}</td><td>${over ? endedPlayerBadge(p) : badge(p)} ${p.mine ? '<span class="mine">YOUR PLAYER</span>' : ''}${!over && p.practiceChip ? wirePrac(p.practiceChip) : ''}</td><td class="num hide-sm conf">${p.newsUpdated ? et(p.newsUpdated) : ''}</td></tr>`).join('')}</table></div>
      <div class="grid" style="align-content:start">${over ? endedTrending() : `<div class="card"><h3>Trending adds (24h) <span class="pill">Sleeper</span></h3>${(n => n ? `<p class="mut" style="margin:0 0 6px">${n} already played this week, listed last: ${S.trending.some(t => t.played && t.played.finalWeek) ? `Week ${Number(S.week)} is the final week of your fantasy season, so an add can't help anymore.` : `an add helps from Week ${Number(S.week) + 1}.`}</p>` : '')(S.trending.filter(t => t.played).length)}<table>${S.trending.map(t => `<tr${t.played ? ' class="played" style="opacity:.6"' : ''}><td>${t.rank}</td><td>${plCell(t, t.played ? ` · <span class="pill" title="${esc(t.played.note)}">${esc(t.played.pill)}</span>` : '')}</td><td class="num conf">+${t.count.toLocaleString()}<br>${t.available ? `<span class="in">${t.played ? (t.played.finalWeek ? 'FA · final week, already played' : 'FA · for Week ' + (Number(S.week) + 1)) : 'FA in your league'}</span>` : 'rostered'}</td></tr>`).join('')}</table></div>`}
      <div class="card"><h3>News on your players <span class="pill">ESPN · matched by player id</span></h3>${(S.playerNews || []).length ? `<div class="feed">${S.playerNews.map(n => `<div class="fitem"><div class="ic">🗞️</div><div class="tx"><span class="mine">${esc(n.players.join(', '))}</span> <a href="${esc(n.link)}" target="_blank" rel="noopener">${esc(n.headline)}</a><small>${n.published ? et(Date.parse(n.published)) : ''}${n.type ? ' · ' + esc(n.type) : ''}</small></div></div>`).join('')}</div>` : '<div class="empty">No ESPN stories tagged with your players right now</div>'}</div>
      <div class="card"><h3>NFL headlines <span class="pill">ESPN RSS</span></h3><div class="feed">${S.news.map(n => `<div class="fitem"><div class="ic">📰</div><div class="tx"><a href="${esc(n.link)}" target="_blank" rel="noopener">${esc(n.title)}</a>${n.mentions.length ? ` <span class="mine">· ${esc(n.mentions.join(', '))}</span>` : ''}<small>${esc(n.description)}</small></div></div>`).join('')}</div></div></div></div>`;
  },
  agent() {
    if (S.seasonEndedWeek != null) return endedAgent(); // cycle 224
    const src = Object.values(S.sources).map(s => `<tr><td>${esc(s.label)}</td><td class="conf">${et(s.fetchedAt)}</td><td>${s.stale ? '<span class="inj Questionable">stale</span>' : s.cached ? '<span class="pill">cache</span>' : '<span class="pill in">live</span>'}</td></tr>`).join('');
    return `<div class="grid g2"><div class="card"><h3>Agent runs</h3>${S.activity.map(r => activityRun(r, true)).join('')}</div>
      <div class="grid" style="align-content:start"><div class="card"><h3>Schedule (ET)</h3><div class="feed">
        <div class="fitem"><div class="ic">🌙</div><div class="tx">3:00 AM daily — overnight sweep<small>injuries, news, trending, projections, weather → fresh suggestions by breakfast</small></div></div>
        <div class="fitem"><div class="ic">☀️</div><div class="tx">9:00 AM daily — morning refresh<small>catches overnight practice reports & beat-writer news</small></div></div>
        <div class="fitem"><div class="ic">🏈</div><div class="tx">Sun 11:30 AM — pre-kickoff sweep<small>fresh suggestions before the early games</small></div></div>
        <div class="fitem"><div class="ic">🛡️</div><div class="tx">90, 60, 30 and 10 min before each guarded player's kickoff<small>re-checks the injury feed and fires armed auto-swap guards only if the player is ruled inactive (TNF, Sunday, SNF, MNF)</small></div></div></div></div>
      <div class="card"><h3>Data sources (all free)</h3><table>${src}</table></div>
      <div class="card"><h3>Guardrails</h3><div class="conf">The agent never changes your team without approval. Approved "guards" are the only automatic action, and only fire on an official inactive. Every suggestion shows its sources.</div></div></div></div>`;
  },
  record() {
    const T = S.tr;
    const over = S.seasonEndedWeek != null; // cycle 224
    if (!T) { loadTR(); return '<div class="card"><div class="empty">Grading the agent against real results (Sleeper weekly stats)…</div></div>'; }
    if (T.error) return `<div class="card"><div class="empty">Couldn't load the track record: ${esc(T.error)}</div></div>`;
    const D = T.decisions, sm = D.summary, nxt = `after Week ${T.week}'s Monday night game`;
    const dec = sm.count ? `<div class="kpis" style="margin-bottom:12px;grid-template-columns:repeat(3,1fr)"><div class="kpi"><b>${sm.pct ?? '—'}%</b><span>start/sit calls right (${sm.right} of ${sm.count})</span></div><div class="kpi"><b>${sm.gainedByApproving >= 0 ? '+' : ''}${sm.gainedByApproving}</b><span>pts gained by approving</span></div><div class="kpi"><b>${sm.leftByRejecting >= 0 ? '+' : ''}${sm.leftByRejecting}</b><span>pts you'd have gained on calls you rejected</span></div></div>
      <table><tr><th>Wk</th><th>Call</th><th class="num">Start</th><th class="num">Sit</th><th>You</th></tr>${D.graded.map(g => `<tr><td>${g.week}</td><td>Start <b>${esc(g.inName)}</b> over ${esc(g.outName)} <span class="pill ${g.verdict === 'right' ? 'in' : g.verdict === 'wrong' ? 'out' : ''}">${g.verdict === 'right' ? '✓ right' : g.verdict === 'wrong' ? '✗ wrong' : 'push'}</span></td><td class="num">${g.inPts}</td><td class="num">${g.outPts}</td><td>${g.status === 'approved' ? 'approved' : 'rejected'}</td></tr>`).join('')}</table>`
      : `<div class="empty">No graded start/sit calls yet. ${over ? endedWaitingDecisions(D) : D.waiting.length ? `${D.waiting.length} decision${D.waiting.length > 1 ? 's' : ''} from Week ${T.week} will be graded ${nxt}.` : `Approve or reject a start/sit card and it gets graded ${nxt}.`}</div>`;
    const K = T.skips, ks = K?.summary; // cycle 99: waiver adds the agent skipped, graded
    const sk = !K ? '' : ks.count ? `<div class="kpis" style="margin-bottom:12px;grid-template-columns:repeat(2,1fr)"><div class="kpi"><b>${ks.pct ?? '—'}%</b><span>skips that were right (${ks.right} of ${ks.count}: the player you kept scored as much)</span></div><div class="kpi"><b>${ks.missedPts}</b><span>pts the missed adds outscored the player you kept (bench backups for stash skips, so not lineup points)</span></div></div>
      <table><tr><th>Wk</th><th>Skipped add</th><th class="num">Add</th><th class="num">Kept</th></tr>${K.graded.slice(0, 12).map(g => `<tr><td>${g.week}</td><td><b>${esc(g.add.name)}</b> vs ${esc(g.vs.name)} <span class="pill ${g.verdict === 'right' ? 'in' : 'out'}">${g.verdict === 'right' ? '✓ right to skip' : '✗ missed'}</span><small class="conf" style="display:block">${g.kind === 'bye' ? `🛌 ${esc(g.why)}; graded on Week ${g.gradeWeek} points, his first week back` : `${esc(g.why)}; proj ${g.add.proj} vs ${g.vs.proj}`}</small></td><td class="num">${g.addPts}</td><td class="num"><b>${g.vsPts}</b></td></tr>`).join('')}</table>${K.graded.length > 12 ? `<p class="conf">+${K.graded.length - 12} more</p>` : ''}${over ? (endedWaitingSkips(K) ? `<p class="conf">${endedWaitingSkips(K).trim()}</p>` : '') : K.waitingBye ? `<p class="conf">${skWait(K, T.week).trim()}</p>` : ''}`
      : `<div class="empty">No graded skips yet.${over ? endedWaitingSkips(K) : skWait(K, T.week)}</div>`;
    const LW = T.lastWeek;
    const lw = LW ? `<div class="kpis" style="margin-bottom:12px;grid-template-columns:repeat(3,1fr)"><div class="kpi"><b>${LW.pickPts}</b><span>pts from ${LW.basis === 'played' ? 'the lineup you played' : "the projections' lineup"}</span></div><div class="kpi"><b>${LW.bestPts}</b><span>best possible in hindsight</span></div><div class="kpi"><b>${LW.captured ?? '—'}%</b><span>of the max captured</span></div></div>
      <table><tr><th>Slot</th><th>Player</th><th class="num">Proj</th><th class="num">Actual</th></tr>${LW.lineup.map(r => `<tr><td>${esc(r.slot)}</td><td>${esc(r.name)} ${r.best ? '' : '<span class="pill out">not in best lineup</span>'}</td><td class="num">${r.proj}</td><td class="num"><b>${r.act}</b></td></tr>`).join('')}</table>
      ${LW.benchedBoomers.length ? `<p class="conf" style="margin-top:8px">Should have started: ${LW.benchedBoomers.map(p => `${esc(p.name)} (${p.act} pts, proj ${p.proj})`).join(', ')}.</p>` : `<p class="conf" style="margin-top:8px">${LW.basis === 'played' ? 'You played' : 'The projections picked'} the best possible lineup from this roster.</p>`}
      <p class="conf">${LW.basis === 'played' ? `Your actual Week ${LW.week} lineup and roster, as of the agent's last check that week (${new Date(LW.snapshotAt).toLocaleString('en-US', { weekday: 'short', hour: 'numeric', minute: '2-digit' })}), vs the best lineup in hindsight` : `Uses your current roster with Week ${LW.week} projections and results (${over ? 'no saved lineup is available for this week' : 'from next week on, the lineup you actually played is saved and graded instead'})`}; K and DEF included.</p>${LW.final ? `<p class="conf">${LW.final.match ? '✓ ' : ''}${esc(LW.final.line)}</p>` : ''}` : `<div class="empty">${over ? 'No lineup results are saved for your final week (Week ' + esc(S.seasonEndedWeek) + ').' : 'No finished week yet.'}</div>`;
    const B = T.calibration.bands, row = (k, lbl) => B[k] ? `<tr><td><b>${lbl}</b></td><td><div class="bar"><i style="width:${B[k].pct || 0}%"></i></div></td><td class="num"><b>${B[k].pct ?? '—'}%</b></td><td class="num conf hide-sm">${B[k].n.toLocaleString()} pairs</td></tr>` : '';
    const cal = `<table><tr><th>Agent confidence</th><th></th><th class="num">Favourite won</th><th class="num hide-sm">Sample</th></tr>${row('High', 'High (gap > 4 pts)')}${row('Medium', 'Medium (1.5-4 pts)')}${row('Low', 'Low (&lt; 1.5 pts)')}</table>
      <p class="conf" style="margin-top:8px">Every same-position pair of players projected ${T.calibration.minProj || 8}+ pts (the calls you actually make) who both played, Weeks 1-${T.week - 1}. A coin flip is 50%. This is why the agent labels small gaps "Low" and calls them close calls instead of forcing a confident pick.</p>${matchupBT(T.matchupBacktest)}`;
    const recordHtml = `<div class="grid g2"><div class="grid" style="align-content:start"><div class="card"><h3>Your start/sit decisions <span class="pill">graded vs actual points</span></h3>${dec}${over && sm.count && D.waiting.length ? '<p class="conf">' + endedWaitingDecisions(D) + '</p>' : ''}</div>
      ${sk ? `<div class="card"><h3>Waiver adds the agent skipped <span class="pill">graded vs actual points</span></h3>${sk}</div>` : ''}
      <div class="card"><h3>Week ${LW ? LW.week : over ? esc(S.seasonEndedWeek) : '—'} on your roster ${over && LW && Number(LW.week) === Number(S.seasonEndedWeek) ? '<span class="pill">final week</span>' : ''}<span class="pill">${LW?.basis === 'played' ? 'your lineup' : 'projections'} vs hindsight</span></h3>${lw}</div></div>
      <div class="grid" style="align-content:start"><div class="card"><h3>How much to trust each confidence label <span class="pill">${T.season} season</span></h3>${cal}</div>
      ${freezeCard(over && T.freezeAudit && Number(T.freezeAudit.week) > Number(S.seasonEndedWeek) ? null : T.freezeAudit)}
      ${gradeCard(over && T.cardGrades && Number(T.cardGrades.week) > Number(S.seasonEndedWeek) ? null : T.cardGrades)}
      <div class="card"><h3>Why this matters</h3><div class="conf">ESPN never tells you how its advice turned out. Every call the agent makes is graded here against real Sleeper stats once the games are over, including the ones you rejected.${over ? '' : boardLine(T.boardHistory)} Source: ${esc(T.source)}${T.errors.length ? ` · ⚠️ ${T.errors.length} week(s) unavailable` : ''}.</div></div></div></div>`;
    return over ? '<div class="card ended-tab-note" style="margin:0 0 16px">🏁 <b>Your fantasy season is over.</b> It ended in Week ' + esc(S.seasonEndedWeek) + '. Only results through that week count toward your fantasy season. Practice replay choices do not affect this record.</div>' + recordHtml : recordHtml;
  },
  why() {
    const rows = [['Lineup help', 'Generic rankings; you check every player', 'Daily start/sit for <i>your</i> roster with reasons + one-tap approve'],
      ['Waivers', 'You hunt the wire yourself', 'Trending adds + injury handcuffs matched to your weakest bench spot, with a FAAB bid'],
      ['Injuries', 'Red "O" tag after the fact', 'Overnight injury sweep + auto-swap guard before kickoff (only if you arm it)'],
      ['Trades', 'Trade machine, no ideas', 'Fair-value trade ideas aimed at your weakest position'],
      ['Always-on', 'Only when you open the app', '24/7 agent: news, injuries, weather, trends — logged so you see what it checked'],
      ['Control', '—', 'AI proposes, you approve. Nothing changes without a tap'],
      ['Cost', 'Free (with ads) / premium add-ons', 'Free core; built on free data, near-$0 to run'],
      ['Track record', 'Never shows how its advice turned out', 'Every start/sit call graded against real points, even the ones you rejected'],
      ['Your league', 'ESPN only', 'Import your Sleeper league or a public ESPN league in one step (read-only); approve here, make the move there']];
    return `<div class="grid"><div class="card why-hero"><h2>Keep your league. Fire the busywork.</h2><p>Autopilot FF is a co-manager for ESPN players: every morning it has already checked injuries, news, weather and the waiver wire, and it hands you a short list of moves with reasons. You approve or reject — that's it.</p>
      <div style="margin-top:14px;display:flex;gap:8px;flex-wrap:wrap"><button class="btn primary" data-go="today">See today's suggestions</button><span class="pill">~2 min/day instead of 30</span><span class="pill">Football only</span></div></div>
      <div class="card"><h3>ESPN Fantasy vs Autopilot FF</h3><table class="compare"><tr><th></th><th>ESPN Fantasy</th><th>Autopilot FF</th></tr>${rows.map(r => `<tr><td>${r[0]}</td><td>${r[1]}</td><td>${r[2]}</td></tr>`).join('')}</table></div></div>`;
  },
};
// Morning digest preview: the same text the 3:00 AM run saves (and pushes only if DIGEST_NTFY_TOPIC / DIGEST_WEBHOOK_URL is set).
let dgBusy = false;
async function loadDigest() { if (dgBusy) return; dgBusy = true; try { S.digest = await api('/api/digest'); } catch (e) { S.digest = { error: e.message }; } dgBusy = false; if (view === 'today') render(); }
function digestCard() {
  if (!S.digest) { loadDigest(); return '<div class="card"><h3>Morning digest</h3><div class="empty">Loading…</div></div>'; }
  const D = S.digest, d = D.digest;
  if (!d) return `<div class="card"><h3>Morning digest</h3><div class="empty">Couldn't build the digest (${esc(D.error || 'unknown')}).</div></div>`;
  const on = D.channels && (D.channels.ntfy || D.channels.webhook);
  return `<div class="card" id="digestCard"><h3>Morning digest <span class="pill">${on ? 'push on' : 'preview only · $0'}</span></h3>
    <div style="font-weight:700;margin-bottom:6px">${esc(d.subject)}</div>
    <pre style="white-space:pre-wrap;font:13px/1.45 inherit;color:#cbd5e1;margin:0 0 8px">${esc(d.lines.map(l => '• ' + l).join('\n'))}</pre>
    <small style="color:var(--mut)">${on ? `Sent after the 3:00 AM ET run${D.lastSent ? ` · last pushed ${et(D.lastSent.at)} via ${esc((D.lastSent.channels || []).join(', '))}` : ' · nothing pushed yet'}.` : 'Saved after every scheduled run. To get it on your phone for free, set <code>DIGEST_NTFY_TOPIC</code> (ntfy.sh) on the server. Anyone who knows an ntfy topic name can read it, so use a long random one, like <code>ff-</code> plus 16 random characters.'} Nothing is applied until you approve it.</small>
    <div style="margin-top:8px"><button class="btn" id="digestCopy">Copy digest</button></div></div>`;
}
function guardsCard() {
  const G = S.guards || [];
  if (!G.length) return '<div class="empty">No guards armed. When a starter is Questionable, the agent offers one: approve it and the agent swaps in your backup only if he\'s ruled inactive before kickoff.</div>';
  const lbl = { season_over: ['Season over', ''], armed: ['Armed', 'in'], fired: ['Fired', 'in'], expired: ['Not needed', ''], moot: ['Not needed', ''], blocked: ['Needs you', 'out'], missed: ['Missed', 'out'] };
  return `<div class="feed">${G.map(g => { const [t, c] = lbl[g.status] || [g.status, ''];
    return `<div class="fitem"><div class="ic">${g.status === 'fired' ? '🔁' : g.status === 'armed' ? '🛡️' : (g.status === 'blocked' || g.status === 'missed') ? '⚠️' : '✓'}</div><div class="tx"><b>${esc(g.watch?.name || '?')}</b>${badge(g.watch)} → ${esc(g.backup?.name || '?')} <span class="pill ${c}">${t}</span>
      <small>${g.status === 'armed' ? `Kickoff ${g.kickoff ? et(g.kickoff, { month: undefined, day: undefined, weekday: 'short' }) : 'TBD'} · next check ${g.nextCheck ? et(g.nextCheck, { month: undefined, day: undefined, weekday: 'short' }) : 'at the next agent run'}` : esc(g.note || '')}</small></div></div>`; }).join('')}</div>
    ${G.some(g => g.status === 'armed') ? '<button class="btn" id="guardBtn" style="margin-top:8px">Check guards now</button>' : ''}`;
}
function injMine() {
  const all = [...S.roster.starters.map(s => s.player), ...S.roster.bench].filter(p => p && (p.injury || p.bye || p.pending || p.cleared));
  return all.length ? `<table>${all.map(p => `<tr><td>${plCell(p, (p.injuryBody && !p.pending ? ' · ' + esc(p.injuryBody) : '') + (p.pending || p.cleared || p.irReturn || p.inactive || p.inGame ? ' · ' + esc(p.injNote || 'No status yet this week') : p.staleTag ? ' · Sleeper still shows last game\'s Out' : '') + (p.practice ? ' · ' + esc(p.practice.text) : ''))}</td></tr>`).join('')}</table>` : '<div class="empty">All healthy 💪</div>';
}

let trBusy = false;
// #76: last week's pre-game data graded (D&R freeze audit): error as a lineup decision sees it, who sat out, how old the copy was.
const PRAC = { DNP: 'did not practice', LP: 'limited practice', FP: 'full practice', NIR: 'rest day (not injury)' };
// Cycle 105: the cards as you saw them before kickoff, graded by D&R's card-grade.js (lineup: in vs out; waiver: add vs drop that week).
function gradeCard(G) {
  if (!G) return '';
  if (G.state === 'pending') return `<div class="card"><h3>Week ${G.week} cards, as you saw them <span class="pill">grading Tuesday</span></h3><div class="conf">📸 ${G.gradeable} start/sit and waiver card${G.gradeable === 1 ? '' : 's'} saved so far (${G.snaps} board version${G.snaps === 1 ? '' : 's'}). Each one gets graded on the Tuesday after Monday night's game, as it stood right before its own kickoff: did the player it started (or added) outscore the one it benched (or dropped)?</div></div>`;
  const pct = G.n ? Math.round(100 * G.right / G.n) : 0;
  const sgn = (x) => `${x > 0 ? '+' : ''}${x}`;
  if (G.calls?.line) return callsCard(G, sgn);
  const conf = Object.entries(G.byConfidence || {}).map(([k, v]) => `${esc(k)} ${v.right}/${v.n}`).join(' · ');
  const rows = (G.cards || []).slice(0, 8).map(c => `<tr><td>${c.right ? '✅' : '❌'} ${esc(c.title)}</td><td class="hide-sm">${esc(c.confidence || '')}</td><td class="num">${c.pick} vs ${c.alt}</td><td class="num">${sgn(c.gain)}</td></tr>`).join('');
  return `<div class="card"><h3>Week ${G.week} cards, as you saw them <span class="pill">graded vs actual points</span></h3>
    <div style="margin-bottom:8px"><b>${G.right}/${G.n}</b> right (${pct}%) · net <b>${sgn(G.net)}</b> pts${conf ? ` · ${conf}` : ''}${G.approved?.n ? ` · you approved ${G.approved.n} (${G.approved.right} right)` : ''}</div>
    <table><tr><th>Card</th><th class="hide-sm">Conf.</th><th class="num">Pick vs other</th><th class="num">Gain</th></tr>${rows}</table>
    <div class="conf">Each card as it stood right before its own kickoff, ${G.scoring === 'pts_ppr' ? 'PPR' : G.scoring === 'pts_std' ? 'standard' : 'half-PPR'} points. Waivers count this week only, not rest of season.${G.ungraded ? ` ${G.ungraded} trade/other card${G.ungraded === 1 ? '' : 's'} not graded.` : ''}</div></div>`;
}
// Cycle 126: one row per call you could actually have made (lib/card-calls.js), not one per card version.
function callsCard(G, sgn) {
  const C = G.calls, sc = G.scoring === 'pts_ppr' ? 'PPR' : G.scoring === 'pts_std' ? 'standard' : 'half-PPR';
  const lr = C.lineup.calls.map(c => `<tr><td>${c.right ? '✅' : '❌'} ${esc(c.title)}</td><td class="hide-sm">${esc(c.confidence || '')}</td><td class="num">${c.pick} vs ${c.alt}${c.altSat ? ' (sat out)' : ''}${c.bench === 'forced' ? ' · only healthy option' : ''}</td><td class="num">${sgn(c.gain)}</td></tr>`);
  const wr = C.waiver.calls.map(c => c.tested
    ? `<tr><td>${c.right ? '✅' : '❌'} ${esc(c.title)}</td><td class="hide-sm">${esc(c.confidence || '')}</td><td class="num">${c.pick} vs ${c.alt}</td><td class="num">${sgn(c.gain)}</td></tr>`
    : `<tr><td>➖ Add ${esc(c.add)}${c.drops > 1 ? ` <span class="conf">(${c.drops} drop options)</span>` : ''}</td><td class="hide-sm">${esc(c.confidence || '')}</td><td class="num">${c.pick} vs drop sat out</td><td class="num">untested</td></tr>`);
  const F = C.lineup.ifFollowed;
  const kp = F ? `<div class="kpis" style="margin-bottom:12px;grid-template-columns:repeat(3,1fr)"><div class="kpi"><b>${C.lineup.right}/${C.lineup.n}</b><span>start/sit calls right</span></div><div class="kpi"><b>${sgn(F.gain)}</b><span>pts if you had followed them</span></div><div class="kpi"><b>${F.pts}</b><span>your score then, vs ${esc(F.oppName)} at ${F.opp}${F.flips ? ' (a win)' : ''}</span></div></div>` : '';
  return `<div class="card"><h3>Week ${G.week} cards, as you saw them <span class="pill">graded vs actual points</span></h3>${kp}
    <div style="margin-bottom:8px">${esc(C.line)}</div>
    <table><tr><th>Call</th><th class="hide-sm">Conf.</th><th class="num">Pick vs other</th><th class="num">Gain</th></tr>${[...lr, ...wr].slice(0, 14).join('')}</table>
    <div class="conf">Each card as it stood right before its own kickoff, ${sc} points. One row per call: an add offered with several drops counts once, and two start/sit cards for the same bench spot count once. A waiver is graded only against a drop who played (this week only, not rest of season).${G.n !== C.n ? ` The raw grader counted ${G.n} card versions (${G.right} right, ${sgn(G.net)}).` : ''}${G.ungraded ? ` ${G.ungraded} trade/other card${G.ungraded === 1 ? '' : 's'} not graded.` : ''}</div></div>`;
}
function freezeCard(F) {
  if (!F) return '';
  const fresh = F.staleTeams ? `${F.staleTeams} of ${F.teams} teams were graded on a copy more than ${F.staleH} h old at kickoff (median ${F.medianGapH} h, worst ${F.maxGapH} h). The app now refreshes a copy that old automatically before kickoff.` : `Every team's copy was under ${F.staleH} h old at kickoff (median ${F.medianGapH} h).`;
  const sat = F.satOut.length ? `<p class="conf" style="margin-top:8px">Sat out despite a ${F.minProj}+ projection: ${F.satOut.map(p => `${esc(p.name)} (${esc(p.pos)} ${esc(p.team)}, proj ${p.proj}${p.status && !/^act/i.test(p.status) ? `, ${esc(p.status)}` : ''}${PRAC[p.practice] ? `, ${PRAC[p.practice]}` : ''})`).join(', ')}.</p>` : '';
  const qb = F.qb ? `<p class="conf">Starting QB right for ${F.qb.matched} of ${F.qb.teams} teams${F.qb.misses.length ? `; missed ${F.qb.misses.map(esc).join('; ')}` : ''}.</p>` : '';
  return `<div class="card"><h3>Week ${F.week} pre-game data, graded <span class="pill">honest error</span></h3>
    <div class="kpis" style="margin-bottom:12px;grid-template-columns:repeat(3,1fr)"><div class="kpi"><b>${F.mae ?? '—'}</b><span>pts off per player, no-shows as 0 (${F.n} players ${F.minProj}+)</span></div><div class="kpi"><b>${F.noShows}</b><span>sat out (${F.noShowPoints} projected pts lost)</span></div><div class="kpi"><b>${F.maePlayedOnly ?? '—'}</b><span>pts off for players who played</span></div></div>
    <p class="conf">${fresh}</p>${sat}${qb}<p class="conf">Most sites only grade players who played. This counts a starter who sat as 0, because that is what it costs your lineup.</p></div>`;
}
// Cycle 102: the board is saved after every run and decision so each card is graded as it stood before its own kickoff.
const boardLine = (H) => !H || !H.snaps ? '' : ` 📸 Week ${H.week}'s board is saved after every agent run and every approve/reject (${H.snaps} version${H.snaps > 1 ? 's' : ''} of ${H.cards} card${H.cards === 1 ? '' : 's'} since ${new Date(H.first).toLocaleString('en-US', { weekday: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'America/New_York' })} ET), so each card is graded as you saw it right before its kickoff, not as it looks afterwards.`;
async function loadTR() { if (trBusy) return; trBusy = true; try { S.tr = await api('/api/track-record'); } catch (e) { S.tr = { error: e.message }; } trBusy = false; if (view === 'record') render(); }
function matchupBT(bt) {
  if (!bt?.lowFavourite || !bt?.softerDefence) return '';
  return `<h3 style="margin-top:16px">Do matchups break close calls? <span class="pill">backtest</span></h3><table><tr><th>Close calls (gap &lt; 1.5 pts)</th><th></th><th class="num">Won</th><th class="num hide-sm">Sample</th></tr>
    <tr><td><b>Pick the projection favourite</b></td><td><div class="bar"><i style="width:${bt.lowFavourite.pct}%"></i></div></td><td class="num"><b>${bt.lowFavourite.pct}%</b></td><td class="num conf hide-sm">${bt.lowFavourite.n.toLocaleString()} pairs</td></tr>
    <tr><td><b>Pick the softer defence</b></td><td><div class="bar"><i style="width:${bt.softerDefence.pct}%"></i></div></td><td class="num"><b>${bt.softerDefence.pct}%</b></td><td class="num conf hide-sm">${bt.softerDefence.n.toLocaleString()} pairs</td></tr></table>
    <p class="conf" style="margin-top:8px">Weeks ${bt.weeks[0]}-${bt.weeks[1]}, players projected ${bt.minProj}+ pts, defence ranked by points allowed to the position in prior weeks. Projections already price in the matchup, so the agent shows matchup and Vegas totals as context on close calls but doesn't flip picks on them. Past Vegas lines aren't kept by ESPN, so those can't be backtested yet.</p>`;
}
const TITLES = { today: 'Today', roster: 'My Team', league: 'League', news: 'Injuries & News', agent: 'Agent Log', record: 'Track record', why: 'Why switch from ESPN' };
function render() {
  if (!V[view]) view = 'today';
  $('#title').textContent = TITLES[view];
  $('#eyebrow').textContent = `${S.league.name} · ${S.seasonEndedWeek != null ? S.season + ' season over' : 'Week ' + S.week + ', ' + S.season} · last agent run ${S.lastRun ? et(S.lastRun) : '—'}`;
  const bn = $('#banner'); bn.classList.toggle('real', !S.league.demo);
  bn.innerHTML = S.league.demo ? '🧪 <b>Demo league:</b> teams, managers, records &amp; matchups are mock data. Players, projections, injuries, trends, schedule &amp; weather are <b>real</b> (Sleeper, ESPN, Open-Meteo). <a data-go="league">Import your Sleeper or ESPN league →</a>'
    : `🔗 <b>Your ${PL()} league:</b> ${esc(S.league.name)} as ${S.league.source === 'espn' ? esc(S.league.teamName || '') : '@' + esc(S.league.username || '')} · synced ${S.league.syncedAt ? et(S.league.syncedAt) : '—'}${S.league.syncError ? ' · ⚠️ last sync failed' : ''}. Read-only: approve here, then make the move in ${PL()}.`;
  const recapFirst = view === 'record' && S.seasonRecap ? seasonRecapCard('record') : '';
  $('#view').innerHTML = S.rollover?.status === 'pending' && view === 'today' ? rolloverToday()
    : recapFirst ? '<div class="grid" style="gap:16px">' + recapFirst + V[view]() + '</div>' : V[view]();
  if (S.rollover && !(S.rollover.status === 'pending' && view === 'today')) {
    if (S.rollover.status === 'pending') $('#view').insertAdjacentHTML('afterbegin', '<section class="card rollover" style="margin-bottom:16px"><b>Your demo league is waiting for approval to start ' + esc(S.rollover.to) + '.</b> <a data-go="today">Choose how to start →</a></section>');
    else if (S.rollover.status === 'upcoming' && view === 'today') $('#view').insertAdjacentHTML(S.rollover.archives.length ? 'afterbegin' : 'beforeend', rolloverCard());
    else if (S.rollover.status === 'current' && (view === 'league' || view === 'record')) $('#view').insertAdjacentHTML('beforeend', '<div style="margin-top:16px">' + rolloverArchives(S.rollover) + '</div>');
    else if (S.rollover.status === 'upcoming' && view === 'league' && S.rollover.archives.length) $('#view').insertAdjacentHTML('beforeend', '<div style="margin-top:16px">' + rolloverArchives(S.rollover) + '</div>');
  }
  document.querySelectorAll('[data-view]').forEach(a => a.classList.toggle('active', a.dataset.view === view));
  $('#sideFoot').innerHTML = `Data: Sleeper · ESPN · Open-Meteo<br>Agent cost today: <b>$0.00</b>${S.demoMode?.on ? '<br>⏸ Scheduled runs paused (demo mode)' : ''}`;
  const dm = $('#demoMode'); if (dm) { dm.classList.toggle('on', !!S.demoMode?.on); dm.title = S.demoMode?.on ? `Demo mode ON: scheduled agent runs paused${S.demoMode.source === 'env DEMO_MODE' ? ' (set by DEMO_MODE env; restart without it to change)' : ''}. Manual "Run agent now" still works.` : 'Demo mode OFF: scheduled runs (3:00 & 9:00 AM ET daily, Thu 5 PM, Sat 9 AM, Sun 11:30 AM) are active. Turn on to freeze cards during a demo.'; $('.lbl', dm).textContent = S.demoMode?.on ? 'Demo mode: ON' : 'Demo mode: off'; }
}
function go(v) { view = v; location.hash = v; render(); window.scrollTo(0, 0); }
document.addEventListener('click', async (e) => {
  const show = e.target.closest('[data-show-card]'); if (show) { const el = document.getElementById('s-' + show.dataset.showCard); if (el) { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); el.querySelector('button')?.focus({ preventScroll: true }); } return; } // cycle 209
  const nav = e.target.closest('[data-view],[data-go]'); if (nav) { e.preventDefault(); return go(nav.dataset.view || nav.dataset.go); }
  if (e.target.closest('#digestCopy')) { const t = S.digest?.digest?.text || ''; (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => toast('Digest copied'), () => toast('Copy failed: select the text instead')); return; }
  if (e.target.closest('#guardBtn')) { const g = e.target.closest('#guardBtn'); g.disabled = true;
    try { const r = await api('/api/guards/check', { method: 'POST' }); S = r.state; render(); toast(r.retired ? '🛡️ ' + r.retired + ' guard' + (r.retired === 1 ? '' : 's') + ' retired: your fantasy season is over, lineup unchanged' : r.fired ? `🔁 ${r.fired} guard${r.fired > 1 ? 's' : ''} fired: lineup updated` : `🛡️ Checked ${r.checked} guard${r.checked === 1 ? '' : 's'}: no one ruled out, nothing changed`); }
    catch (err) { toast('Error: ' + err.message); g.disabled = false; } return; }
  if (e.target.closest('#winIfBtn')) { const g = e.target.closest('#winIfBtn'); const W = S.winIf; if (!W?.ids?.length) return; // cycle 167
    const titles = W.ids.map(id => (S.suggestions || []).find(x => String(x.id) === String(id))?.title).filter(Boolean);
    if (!window.confirm(W.confirm || `Approve ${titles.length === 1 ? 'this start/sit card' : 'these ' + titles.length + ' start/sit cards'}?\n\n• ${titles.join('\n• ')}\n\nWin chance ${W.now}% → ${W.winProb}%. Waiver, trade and guard cards are not touched.`)) return;
    g.disabled = true;
    try { const r = await api('/api/suggestions/approve-batch', { method: 'POST', body: JSON.stringify({ ids: W.ids }) }); S = r.state; render(); toast('✓ ' + r.note); }
    catch (err) { if (err.state) { S = err.state; render(); toast('↻ ' + err.message); } else { toast('Error: ' + err.message); g.disabled = false; } } return; }
  const sb = e.target.closest('[data-stage]'); if (sb) { sb.disabled = true; // cycle 194
    try { const r = await api('/api/next-man-up/stage', { method: 'POST', body: JSON.stringify({ addId: sb.dataset.stage }) }); S = r.state; render(); toast('📋 ' + r.note); }
    catch (err) { if (err.state) { S = err.state; render(); } toast('↻ ' + err.message); sb.disabled = false; } return; }
  const ub = e.target.closest('[data-unstage]'); if (ub) { ub.disabled = true; // cycle 197
    try { const r = await api('/api/next-man-up/unstage', { method: 'POST', body: JSON.stringify({ id: ub.dataset.unstage }) }); S = r.state; render(); toast('✕ ' + r.note); }
    catch (err) { if (err.state) { S = err.state; render(); } toast('↻ ' + err.message); ub.disabled = false; } return; }
  const cs = e.target.closest('[data-add-start]'); if (cs) { // cycle 211
    const s = (S.suggestions || []).find(x => String(x.id) === cs.dataset.addStart), p = s && s.addAndStart; if (!p) return;
    const msg = p.text + '.\n\n' + (p.freeAgent ? 'Free agent: no FAAB bid.' : 'Waiver claim' + (p.bid ? ': $' + p.bid + ' FAAB.' : '.')) + ' Both moves will be recorded as approved.';
    if (!window.confirm(msg)) return;
    cs.disabled = true;
    try { const r = await api('/api/suggestions/' + encodeURIComponent(s.id) + '/approve-start', { method: 'POST', body: JSON.stringify({ add: p.add, drop: p.drop, out: p.out, week: p.week, bid: p.bid }) });
      S = r.state; render(); toast('✓ ' + r.note); }
    catch (err) { if (err.state) { S = err.state; render(); toast('↻ ' + err.message); } else { toast('Error: ' + err.message); cs.disabled = false; } }
    return;
  }
  const b = e.target.closest('[data-act]'); if (!b) return;
  b.disabled = true;
  try { const r = await api(`/api/suggestions/${b.dataset.id}/${b.dataset.act}`, { method: 'POST' }); S = r.state; render(); toast((b.dataset.act === 'approve' ? '✓ ' : '✕ ') + r.note); }
  catch (err) { if (err.state) { S = err.state; render(); toast('↻ ' + err.message); } else { toast('Error: ' + err.message); b.disabled = false; } }
});
$('#runBtn').addEventListener('click', async () => {
  const b = $('#runBtn'); b.disabled = true; b.classList.add('busy'); $('.lbl', b).textContent = 'Agent working…';
  try { S = await api('/api/agent/run', { method: 'POST', body: JSON.stringify({ force: true }) }); render(); toast(`🤖 ${S.activity[0].steps.at(-1).text}`); }
  catch (err) { toast('Error: ' + err.message); }
  b.disabled = false; b.classList.remove('busy'); $('.lbl', b).textContent = 'Run agent now';
});
$('#demoMode')?.addEventListener('click', async () => {
  const b = $('#demoMode'); b.disabled = true;
  try { S.demoMode = await api('/api/demo-mode', { method: 'POST', body: JSON.stringify({ on: !S.demoMode?.on }) }); render(); toast(S.demoMode.on ? '⏸ Demo mode on: scheduled runs paused, cards stay put' : '▶ Demo mode off: scheduled runs resume'); }
  catch (err) { toast('Error: ' + err.message); }
  b.disabled = false;
});
$('#resetBtn')?.addEventListener('click', async () => {
  if (!confirm('Reset the demo? This restores the demo league and clears all approvals, rejections and any imported league.')) return;
  const b = $('#resetBtn'); b.disabled = true; b.textContent = 'Resetting…';
  try { S = await api('/api/reset', { method: 'POST' }); LG = { user: '', list: null, err: '', busy: false }; EL = { input: '', info: null, err: '', busy: false, teamId: null }; go('today'); toast(`↺ Demo reset: ${S.suggestions.filter(s => s.status === 'pending').length} fresh suggestions`); }
  catch (err) { toast('Error: ' + err.message); }
  b.disabled = false; b.textContent = '↺ Reset demo';
});
window.addEventListener('hashchange', () => { view = location.hash.slice(1) || 'today'; render(); });
api('/api/state').then(s => { S = s; render(); }).catch(e => ($('#view').innerHTML = `<div class="card">Failed to load: ${esc(e.message)}</div>`));

// Cycle 215: dedicated weekly notice, independent of the game-day plan.
function missedChecksCard() {
  const m = S.missedChecks; if (!m || (!m.items?.length && !m.notes?.length)) return '';
  const row = x => '<li class="' + (x.alert ? 'act' : '') + '"><b>' + esc(x.label) + ' games</b>'
    + x.lines.map(l => '<div>' + esc(l) + '</div>').join('') + '<div class="conf">' + esc(x.status) + '</div></li>';
  const items = m.items || [];
  return '<div class="card missed-checks" id="missedChecks"><h3><span>⏰ ' + esc(m.title) + '</span><a data-go="agent">Agent log →</a></h3>'
    + '<div class="conf">The agent normally checks injuries and inactives about 75 minutes before your players kick off. A missed check means its suggestions may not have included the latest news.'
    + (m.checked ? ' ' + esc(m.checked) + ' other check' + (m.checked === 1 ? '' : 's') + ' ran on time.' : '') + '</div>'
    + (items.length ? '<ul>' + items.slice(0, 3).map(row).join('') + '</ul>' : '')
    + (items.length > 3 ? '<details><summary>' + (items.length - 3) + ' earlier missed check' + (items.length === 4 ? '' : 's') + '</summary><ul>' + items.slice(3).map(row).join('') + '</ul></details>' : '')
    + (m.notes || []).map(n => '<div class="conf">' + esc(n) + '</div>').join('')
    + (m.next ? '<div class="missed-next">' + esc(m.next) + ' <a data-go="roster">My Team →</a></div>' : '')
    + '</div>';
}
function gameDayCard() {
  const g = S.gameDay; if (!g || !g.items?.length) return '';
  const shown = S.missedChecks ? g.items.filter(x => !(x.icon === '⏰' && String(x.text || '').startsWith('Missed check:'))) : g.items;
  if (!shown.length) return '';
  return `<div class="card gameday"><h3>🏟️ Game-day plan <span class="pill">${g.live ? 'games underway' : g.firstKick ? 'first kickoff ' + esc(et(g.firstKick, { month: undefined, day: undefined, weekday: 'short' })) : ''}</span></h3>
    <ul>${shown.map(x => `<li class="${esc(x.level || '')}">${x.icon} ${esc(x.text)}</li>`).join('')}</ul></div>`;
}
function practiceStatusCard() {
  const p = S.practiceStatus; if (!p) return '';
  return `<div class="card pracstat"><h3>📋 Practice reports <span class="pill">${p.teamsIn != null ? esc(p.teamsIn + ' of ' + p.total + ' teams in') : 'Week ' + esc(p.week)}</span></h3><div class="conf">${esc(p.text)}</div></div>`;
}
function changesBanner() {
  const c = S.changes; if (!c || !c.since || !c.items?.length) return '';
  const ic = (x) => x.dir === 'worse' ? '🔻' : x.dir === 'better' ? '🟢' : '•';
  return `<div class="card changes"><h3>🔔 Changed since last run <span class="pill">vs ${esc(new Date(c.since).toLocaleString('en-US', { timeZone: 'America/New_York', weekday: 'short', hour: 'numeric', minute: '2-digit' }))} ET</span></h3>
    <ul>${c.items.map(x => `<li class="${x.dir || ''}">${ic(x)} ${esc(x.text)}</li>`).join('')}</ul></div>`;
}

// ---- Real league import (Sleeper or public ESPN, read-only) ----
let LG = { user: '', list: null, err: '', busy: false };
let EL = { input: '', info: null, err: '', busy: false, teamId: null };
function connectCard() {
  if (!S.league.demo) { const espn = S.league.source === 'espn';
    return `<div class="card connect"><h3>Connected league <span class="pill in">${PL()} · read-only</span></h3>
    <div class="conf"><b>${esc(S.league.name)}</b> (${S.league.size} teams) as ${espn ? esc(S.league.teamName || '') + (S.league.username ? ' (' + esc(S.league.username) + ')' : '') : '@' + esc(S.league.username || '')}. Synced ${S.league.syncedAt ? et(S.league.syncedAt) : '—'}; the agent re-syncs on each run (at most every 15 min).${S.league.unsupportedSlots?.length ? ` Slots not handled yet: ${esc(S.league.unsupportedSlots.join(', '))}.` : ''}${S.league.unmapped?.length ? ` ${S.league.unmapped.length} player(s) couldn't be matched and are skipped: ${esc(S.league.unmapped.slice(0, 5).join(', '))}.` : ''}${S.league.syncError ? ` ⚠️ Last sync failed: ${esc(S.league.syncError)}.` : ''}</div>
    <div style="margin-top:10px"><button class="btn" id="demoBtn">Back to demo league</button></div></div>`; }
  const sc = (k) => esc(String(k || '').replace('pts_', '').replace('_', '-').toUpperCase());
  return `<div class="card connect"><h3>Bring your real league <span class="pill">Sleeper · free · no password</span></h3>
    <div class="conf">Enter your Sleeper username. We only read public league data (rosters, lineups, records, matchups). Nothing is changed in Sleeper.</div>
    <form id="lgForm"><input id="lgUser" placeholder="Sleeper username" value="${esc(LG.user)}" autocomplete="off"><button class="btn primary" ${LG.busy ? 'disabled' : ''}>${LG.busy ? 'Looking…' : 'Find my leagues'}</button></form>
    ${LG.err ? `<div class="conf" style="color:#f87171;margin-top:8px">${esc(LG.err)}</div>` : ''}
    ${LG.list ? (LG.list.leagues.length ? `<div class="lg-list">${LG.list.leagues.map(l => `<div class="lg-item"><div><b>${esc(l.name)}</b><small>${l.size} teams · ${sc(l.scoring)} · ${l.faab != null ? '$' + l.faab + ' FAAB' : 'rolling waivers'} · ${esc(l.season)} ${esc(l.status)}</small></div><button class="btn ok" data-import="${esc(l.leagueId)}">Import</button></div>`).join('')}</div>`
      : `<div class="conf" style="margin-top:8px">@${esc(LG.list.user.username || LG.user)} has no ${esc(LG.list.season)} NFL leagues on Sleeper.</div>`) : ''}
    <h3 style="margin-top:18px">…or an ESPN league <span class="pill">public leagues · no login</span></h3>
    <div class="conf">Paste your ESPN league URL (or just the league ID), then pick your team. Works for leagues set to "viewable to the public" in ESPN league settings; we never ask for your ESPN password or cookies. Nothing is changed in ESPN.</div>
    <form id="espnForm"><input id="espnIn" placeholder="https://fantasy.espn.com/football/league?leagueId=…" value="${esc(EL.input)}" autocomplete="off"><button class="btn primary" ${EL.busy ? 'disabled' : ''}>${EL.busy ? 'Looking…' : 'Find league'}</button></form>
    ${EL.err ? `<div class="conf" style="color:#f87171;margin-top:8px">${esc(EL.err)}</div>` : ''}
    ${EL.info ? `<div class="conf" style="margin-top:8px"><b>${esc(EL.info.name)}</b> · ${EL.info.size} teams · ${sc(EL.info.scoring)} · ${EL.info.faab != null ? '$' + EL.info.faab + ' FAAB budget' : 'no FAAB'} · ${esc(EL.info.season)}${EL.info.unsupportedSlots?.length ? ' · slots not handled yet: ' + esc(EL.info.unsupportedSlots.join(', ')) : ''}. Which team is yours?</div>
      <div class="lg-list">${EL.info.teams.map(t => `<div class="lg-item"><div><b>${esc(t.name)}</b>${EL.info.suggestedTeamId === t.teamId ? ' <span class="pill in">from your link</span>' : ''}<small>${esc(t.manager)} · ${t.record.w}-${t.record.l}${t.record.t ? '-' + t.record.t : ''} · ${t.record.pf} PF</small></div><button class="btn ok" data-espn-team="${t.teamId}">This is me</button></div>`).join('')}</div>` : ''}
  </div>`;
}
document.addEventListener('submit', async (e) => {
  if (e.target.id !== 'espnForm') return; e.preventDefault();
  EL.input = $('#espnIn').value.trim(); if (!EL.input) return;
  EL.busy = true; EL.err = ''; EL.info = null; render();
  try { EL.info = await api('/api/import/espn/league?league=' + encodeURIComponent(EL.input)); } catch (err) { EL.err = err.message; }
  EL.busy = false; render();
});
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-espn-team]'); if (!b || !EL.info) return;
  b.disabled = true; b.textContent = 'Importing…';
  try {
    S = await api('/api/import/espn', { method: 'POST', body: JSON.stringify({ league: EL.info.leagueId, season: EL.info.season, teamId: Number(b.dataset.espnTeam) }) });
    EL = { input: EL.input, info: null, err: '', busy: false, teamId: null };
    go('today'); toast(`🔗 Imported ${S.league.name} from ESPN: ${S.suggestions.filter(s => s.status === 'pending').length} suggestions for your real team`);
  } catch (err) { EL.err = err.message; render(); }
});
document.addEventListener('submit', async (e) => {
  if (e.target.id !== 'lgForm') return; e.preventDefault();
  LG.user = $('#lgUser').value.trim(); if (!LG.user) return;
  LG.busy = true; LG.err = ''; LG.list = null; render();
  try { LG.list = await api('/api/import/sleeper/leagues?username=' + encodeURIComponent(LG.user)); } catch (err) { LG.err = err.message; }
  LG.busy = false; render();
});
document.addEventListener('click', async (e) => {
  const imp = e.target.closest('[data-import]'), demo = e.target.closest('#demoBtn');
  if (!imp && !demo) return;
  (imp || demo).disabled = true; (imp || demo).textContent = imp ? 'Importing…' : 'Switching…';
  try {
    S = imp ? await api('/api/import/sleeper', { method: 'POST', body: JSON.stringify({ username: LG.user, leagueId: imp.dataset.import }) })
      : await api('/api/league/demo', { method: 'POST' });
    LG = { user: LG.user, list: null, err: '', busy: false };
    go('today'); toast(imp ? `🔗 Imported ${S.league.name}: ${S.suggestions.filter(s => s.status === 'pending').length} suggestions for your real team` : '🧪 Back on the demo league');
  } catch (err) { LG.err = err.message; render(); }
});



function endedWaitingDecisions(D) {
  const waiting = D.waiting || [], end = Number(S.seasonEndedWeek);
  if (!waiting.length) return 'Season Recap shows how the agent\'s suggestions turned out.';
  const inside = waiting.filter(d => Number(d.week) <= end);
  const outside = waiting.length - inside.length;
  const parts = [];
  if (inside.length) {
    const weeks = [...new Set(inside.map(d => Number(d.week)))].sort((a, b) => a - b);
    parts.push('Awaiting final stats for ' + inside.length + ' recorded decision' + (inside.length === 1 ? '' : 's') + ' from ' + (weeks.length === 1 ? 'Week ' : 'Weeks ') + esc(weeks.join(', ')) + '.');
  }
  if (outside) parts.push(outside + ' recorded decision' + (outside === 1 ? '' : 's') + ' after Week ' + esc(end) + (outside === 1 ? ' is' : ' are') + ' outside your fantasy season.');
  return parts.join(' ');
}
function endedWaitingSkips(K) {
  const end = Number(S.seasonEndedWeek);
  const b = K.waitingBye || 0;
  const n = Math.max(0, (K.waiting || 0) - b);
  const other = n && S.tr && Number(S.tr.week) === end + 1
    ? ' ' + n + ' skipped add' + (n === 1 ? ' is' : 's are') + ' awaiting final stats.' : '';
  if (b && Number(K.byeGradeWeek) <= end) return other + ' ' + b + ' bye-week skip' + (b === 1 ? '' : 's') + ' awaiting Week ' + esc(K.byeGradeWeek) + ' stats.';
  if (b) return ' Bye-week skips whose next week falls after your fantasy season are not part of your season results.';
  return '';
}

// Cycle 224: post-season Agent Log. The saved log itself is never changed.
function endedRunWeek(index) {
  const runs = S.activity || [];
  const explicit = r => {
    if (!r) return null;
    for (const s of r.steps || []) {
      const text = String(s.text || '');
      const m = /^Loaded Week (\d+) projections\b/.exec(text)
        || /^Saved this week's pre-kickoff forecasts for grading: .*\bWeek (\d+)\b/.exec(text);
      if (m) return Number(m[1]);
    }
    return null;
  };
  const own = explicit(runs[index]);
  if (own != null) return own;
  // Guard checks and imports may not load projections. A newer run is also post-season
  // if the preceding recorded full run was already past the league's final week.
  for (let i = index + 1; i < runs.length; i++) {
    const w = explicit(runs[i]);
    if (w != null) return w > Number(S.seasonEndedWeek) ? w : null;
  }
  return null;
}
function endedActivityRun(index, full = true) {
  const r = (S.activity || [])[index];
  if (!r) return '';
  const wk = endedRunWeek(index), end = Number(S.seasonEndedWeek);
  if (S.seasonEndedWeek == null || wk == null || wk <= end || r.trigger === 'import') return activityRun(r, full);
  const shown = [];
  for (const s of r.steps || []) {
    const text = String(s.text || '');
    const warning = String(s.icon || '').includes('⚠') || (/\b(failed|failure|unavailable|error|could not|couldn't)\b/i.test(text)
      && !/awaiting your approval/.test(text));
    if (warning) { shown.push(s); continue; }
    if (/^(Pulled |Checked injury designations |Changed since last run:|Nothing changed on your roster|Scanned .*ESPN player-tagged stories)/.test(text)) {
      shown.push(s);
    } else if (/^Loaded Week \d+ projections\b/.test(text)) {
      shown.push({ ...s, text: text.replace(/^Loaded Week (\d+)/, 'Loaded NFL Week $1') + ' (for reference only)' });
    } else if (/^(Auto-swap|Guard swapped|Guard fired|Guard retired|Swapped|Imported )/i.test(text)) {
      shown.push(s);
    } else if (String(s.icon || '').includes('🔗')) {
      shown.push(s);
    }
  }
  shown.push({ icon: '🏁', text: 'Your fantasy season ended in Week ' + end + '. There are no moves left to approve.', detail: '' });
  const hidden = (r.steps || []).length;
  const original = '<div class="ended-original-log">' + postSeasonDetails('agent-original-' + (r.id || r.startedAt),
    'Show original recorded log (' + hidden + (hidden === 1 ? ' entry)' : ' entries)'),
    '<p class="conf">Exact entries recorded at the time. Any weekly needs, waiver ideas or approval counts in this post-season record did not create moves you could approve.</p>'
    + '<div class="feed">' + (r.steps || []).map(s => {
      return '<div class="fitem"><div class="ic">' + (s.icon || '') + '</div><div class="tx">' + esc(s.text)
        + (full && s.detail ? '<small>' + esc(s.detail) + '</small>' : '') + '</div></div>';
    }).join('') + '</div>')
    + '</div>';
  return activityRun({ ...r, steps: shown }, full, original);
}
function endedAgent() {
  const runs = S.activity || [];
  const src = Object.values(S.sources || {}).map(s => '<tr><td>' + esc(s.label) + '</td><td class="conf">' + et(s.fetchedAt) + '</td><td>'
    + (s.stale ? '<span class="inj Questionable">stale</span>' : s.cached ? '<span class="pill">cache</span>' : '<span class="pill in">live</span>') + '</td></tr>').join('');
  const item = (icon, text, detail = '') => '<div class="fitem"><div class="ic">' + icon + '</div><div class="tx">' + text
    + (detail ? '<small>' + detail + '</small>' : '') + '</div></div>';
  const earlier = runs.slice(1).map((r, j) => {
    const i = j + 1, wk = endedRunWeek(i);
    const label = esc(r.trigger) + ' run · ' + esc(et(r.startedAt))
      + (wk != null ? ' · ' + (wk > Number(S.seasonEndedWeek) ? 'after your season' : 'Week ' + esc(wk)) : '');
    return postSeasonDetails('agent-run-' + (r.id || r.startedAt), label, endedActivityRun(i, true));
  }).join('');
  const armed = (Array.isArray(S.guards) ? S.guards : []).filter(g => g && (!g.status || g.status === 'armed')).length;
  return '<div class="card ended-tab-note" style="margin:0 0 16px">🏁 <b>Your fantasy season is over.</b> It ended in Week '
    + esc(S.seasonEndedWeek) + '. The agent still records background NFL data checks, but there are no lineups, waivers or trades left to approve.'
    + '<div class="ended-tab-actions" style="margin-top:10px"><button class="btn" data-go="record">Season Recap and Track record →</button></div></div>'
    + '<div class="grid g2 post-season-grid ended-agent"><div class="card"><h3>Agent runs</h3>'
    + (runs.length ? endedActivityRun(0, true) : '<div class="empty">No runs yet</div>')
    + (earlier ? postSeasonDetails('agent-earlier', 'Show earlier runs (' + (runs.length - 1) + ')', earlier) : '')
    + '</div><div class="grid" style="align-content:start"><div class="card"><h3>Schedule (ET)</h3>'
    + (S.demoMode?.on ? '<p class="conf">Scheduled runs are paused (demo mode).</p>' : '')
    + '<div class="feed">'
    + item('🌙', '3:00 AM daily — background refresh', 'NFL player data, injuries and news; saves data for review')
    + item('☀️', '9:00 AM daily — background refresh', 'checks for updated NFL data')
    + item('🏈', 'Thu 5:00 PM, Sat 9:00 AM and Sun 11:30 AM — background refresh', 'NFL data only; no fantasy moves remain to approve')
    + (armed ? item('🛡️', armed + ' armed guard' + (armed === 1 ? '' : 's') + ' from a weekly check', 'It will be retired on the next agent run without changing your lineup.') : '')
    + '</div></div>'
    + '<div class="card"><h3>Data sources (all free)</h3>' + (src ? '<table>' + src + '</table>' : '<div class="empty">No data source information saved</div>') + '</div>'
    + '<div class="card"><h3>Guardrails</h3><div class="conf">The agent never changes your team without approval. Your season is closed to approvals; practice replays do not change your roster or Track record.</div></div>'
    + '</div></div>';
}

// Cycle 220: after the league's season, Today shows final results instead of a week the league no longer plays.
const postSeasonOpen = {};
document.addEventListener('toggle', (e) => {
  const d = e.target;
  if (d && d.dataset && d.dataset.postSeason) postSeasonOpen[d.dataset.postSeason] = !!d.open;
}, true);
// label is trusted HTML assembled here; other text is escaped by callers.
function postSeasonDetails(key, label, body) {
  return '<details class="post-season-details" data-post-season="' + esc(key) + '"' + (postSeasonOpen[key] ? ' open' : '')
    + '><summary>' + label + '</summary><div style="margin-top:10px">' + body + '</div></details>';
}
// Cycle 231: offseason planner. Saving a plan only stores it in this browser.
const offseasonMemory = new Map();
let offseasonWatchPos = null;
const offseasonFlex = {
  FLEX: ['RB', 'WR', 'TE'], SFLX: ['QB', 'RB', 'WR', 'TE'], SUPER_FLEX: ['QB', 'RB', 'WR', 'TE'],
  'WR/TE': ['WR', 'TE'], REC_FLEX: ['WR', 'TE'], 'W/R': ['RB', 'WR'], WRRB_FLEX: ['RB', 'WR']
};
function offseasonKey() {
  const O = S.offseason, L = S.league || {};
  return 'autopilot-ff.offseason.v1.' + JSON.stringify([O.season, L.demo ? 'demo' : [L.source || '', L.leagueId || ''], L.name || '', S.me?.name || '']);
}
function offseasonSame(a, b) {
  return !!a && !!b && a.count === b.count && a.ids.length === b.ids.length && a.ids.every(id => b.ids.includes(id));
}
function offseasonState() {
  const O = S && S.offseason;
  if (!O || O.unavailable || S.seasonEndedWeek == null) return null;
  const key = offseasonKey();
  let U = offseasonMemory.get(key);
  if (!U) {
    U = { count: O.defaultCount, ids: O.suggested.slice(0, O.defaultCount), saved: null, storageOK: true, removed: 0, dirty: false };
    try {
      const raw = window.localStorage.getItem(key);
      if (raw) {
        const p = JSON.parse(raw);
        if (p && Number.isInteger(p.count) && p.count >= 0 && p.count <= 5 && Array.isArray(p.ids)) {
          U.count = p.count;
          U.ids = [...new Set(p.ids.map(String))].slice(0, p.count);
          U.saved = { count: p.count, ids: U.ids.slice() };
        }
      }
    } catch { U.storageOK = false; }
    offseasonMemory.set(key, U);
  }
  return U;
}
function offseasonSelected(O, U) {
  const valid = new Set(O.roster.filter(p => p.eligible).map(p => p.id));
  return O.roster.filter(p => valid.has(p.id) && U.ids.includes(p.id));
}
function offseasonLineup(O, selected) {
  const slots = O.slots.map(slot => ({ slot, player: null, allowed: offseasonFlex[slot] || [slot] }));
  // Maximum matching lets flex slots fit around dedicated positions.
  function place(p, seen) {
    const order = slots.map((s, i) => i).sort((a, b) => slots[a].allowed.length - slots[b].allowed.length);
    for (const i of order) {
      if (seen.has(i) || !slots[i].allowed.includes(p.pos)) continue;
      seen.add(i);
      if (!slots[i].player || place(slots[i].player, seen)) { slots[i].player = p; return true; }
    }
    return false;
  }
  const extra = [];
  // Prefer a core that fills dedicated positions first, then remaining flex slots.
  const remaining = new Set(selected.map(p => p.id));
  for (const s of slots) {
    if (offseasonFlex[s.slot]) continue;
    const p = selected.find(x => remaining.has(x.id) && x.pos === s.slot);
    if (p) { s.player = p; remaining.delete(p.id); }
  }
  for (const p of selected) if (remaining.has(p.id) && !place(p, new Set())) extra.push(p);
  return { slots, extra };
}
function offseasonPriorities(O, selected) {
  const L = offseasonLineup(O, selected), chosen = new Set(selected.map(p => p.id));
  const groups = [];
  for (const p of O.positions) {
    if (!p.dedicated) continue;
    const open = L.slots.filter(s => s.slot === p.pos && !s.player).length;
    if (open) groups.push({ key: p.pos, open, positions: [p.pos], previous: p.previous, score: p.missing ? -100 : p.previousScore });
  }
  const late = g => g.key === 'K' || g.key === 'DEF';
  groups.sort((a, b) => Number(late(a)) - Number(late(b)) || (a.score ?? -100) - (b.score ?? -100) || b.open - a.open);
  const flex = new Map();
  for (const s of L.slots) {
    if (s.player || !offseasonFlex[s.slot]) continue;
    if (!flex.has(s.slot)) flex.set(s.slot, { key: s.slot, open: 0, positions: offseasonFlex[s.slot], previous: [], score: 0, flex: true });
    flex.get(s.slot).open++;
  }
  const insert = groups.findIndex(late);
  groups.splice(insert < 0 ? groups.length : insert, 0, ...flex.values());
  const used = new Set(chosen);
  for (const g of groups) {
    const list = g.positions.flatMap(pos => O.drafts[pos] || [])
      .sort((a, b) => (b.score ?? -Infinity) - (a.score ?? -Infinity));
    g.targets = list.filter(p => !used.has(p.id)).slice(0, 3);
    g.targets.forEach(p => used.add(p.id));
  }
  return { ...L, groups };
}
function offseasonNum(x, signed = false) {
  return typeof x === 'number' && Number.isFinite(x) ? (signed && x > 0 ? '+' : '') + x.toFixed(1) : '—';
}
function offseasonTarget(O, p) {
  return '<li><b>' + esc(p.name) + '</b> <span class="conf">' + esc(p.pos) + ' · ' + esc(p.team || 'No NFL team')
    + (p.age != null ? ' · age ' + esc(p.age) : '') + '</span>'
    + '<div class="conf">' + esc(offseasonNum(p.ppg)) + ' PPG in ' + esc(p.gp) + ' games · score ' + esc(offseasonNum(p.score, true))
    + (p.mine ? ' · on your ' + esc(O.season) + ' team' : '') + '</div></li>';
}
function offseasonReport() {
  const O = S.offseason, U = offseasonState();
  const selected = offseasonSelected(O, U), P = offseasonPriorities(O, selected);
  const approved = offseasonSame(U.saved, { count: U.count, ids: selected.map(p => p.id) });
  const lines = [
    'Autopilot FF — ' + O.nextSeason + ' offseason plan',
    (S.league.name || '') + (S.league.demo && !/demo/i.test(S.league.name || '') ? ' (demo league)' : ''),
    'Mode: ' + (U.count ? 'Core of up to ' + U.count + ' players' : 'Redraft — no returning players'),
    'Status: ' + (approved ? 'Approved and saved in browser' : 'Not yet approved'),
    '',
    'Core: ' + (selected.length ? selected.map(p => p.name + ' (' + p.pos + ')').join(', ') : 'None'),
    '',
    'Starting slots to draft:'
  ];
  for (const g of P.groups) {
    lines.push('- ' + g.key + ': ' + g.open + (g.open === 1 ? ' slot' : ' slots') + '. To watch: '
      + (g.targets.length ? g.targets.map(p => p.name + ' (' + p.pos + ', ' + offseasonNum(p.ppg) + ' PPG)').join('; ') : 'No data'));
  }
  lines.push('', 'Final ' + O.season + ' roster (' + O.scoringLabel + '):');
  for (const p of O.roster) lines.push('- ' + p.name + ' (' + p.pos + '): ' + offseasonNum(p.ppg) + ' PPG, ' + p.gp + ' games, score '
    + offseasonNum(p.score, true) + (p.notes.length ? '. ' + p.notes.join('; ') : ''));
  if (O.watch?.available) {
    lines.push('', 'Offseason watch (Sleeper data from ' + et(O.watch.dataAt) + '):');
    const changes = offseasonWatchSorted(O.watch, U);
    for (const e of changes) lines.push('- ' + e.name + ' (' + e.pos + '), ' + et(e.at) + ': ' + e.text);
    if (!changes.length) lines.push('No changes detected since ' + et(O.watch.startedAt) + '.');
  }
  lines.push('', 'Based on past Sleeper statistics, not ' + O.nextSeason + ' projections. Planning only; no roster changes.');
  return lines.join('\n');
}
// Cycle 234: automatic offseason changes. Review marks stay in this browser.
const offseasonWatchMemory = new Map();
function offseasonWatchReviewed(W) {
  const key = offseasonKey() + '.changes';
  if (!offseasonWatchMemory.has(key)) {
    let ids = [];
    try {
      const raw = window.localStorage.getItem(key);
      const v = raw ? JSON.parse(raw) : [];
      if (Array.isArray(v)) ids = v.filter(x => typeof x === 'string');
    } catch {}
    offseasonWatchMemory.set(key, new Set(ids));
  }
  return offseasonWatchMemory.get(key);
}
function offseasonWatchSorted(W, U) {
  const core = new Set(offseasonSelected(S.offseason, U).map(p => String(p.id)));
  const rank = e => core.has(String(e.playerId)) ? 0 : e.mine ? 1 : 2;
  return (W.events || []).map((e, i) => ({ ...e, priority: rank(e), order: i }))
    .sort((a, b) => a.priority - b.priority || a.order - b.order);
}
function offseasonWatchCard(U) {
  const W = S.offseason && S.offseason.watch;
  if (!W) return '';
  let h = '<div class="offseason-monitor" id="offseasonMonitor" tabindex="-1"><h4>Offseason watch</h4>';
  if (W.warning) h += '<div class="conf offseason-notes">' + esc(W.warning) + '</div>';
  if (!W.available) return h + '</div>';
  const reviewed = offseasonWatchReviewed(W);
  const events = offseasonWatchSorted(W, U);
  const unread = events.filter(e => !reviewed.has(e.id));
  const seen = events.filter(e => reviewed.has(e.id));
  h += '<div class="conf">The agent automatically watches ' + esc(W.watched) + ' players from your final roster and draft pool for team, injury and role changes. '
    + 'Monitoring since ' + esc(et(W.startedAt)) + '. Sleeper data: ' + esc(et(W.dataAt)) + '.</div>';
  const item = e => '<li><b>' + esc(e.name) + '</b> <span class="conf">' + esc(e.pos) + '</span> '
    + '<span class="pill' + (e.priority === 0 && e.important ? ' offseason-monitor-core' : '') + '">'
    + (e.priority === 0 ? 'Your core' : e.priority === 1 ? 'Your final roster' : 'Draft pool') + '</span>'
    + '<div>' + esc(e.text) + '</div><div class="conf">Detected ' + esc(et(e.at)) + ' · Sleeper</div></li>';
  const coreUnread = unread.filter(e => e.priority === 0);
  if (coreUnread.length) h += '<div class="offseason-warn"><b>Review your core:</b> '
    + [...new Set(coreUnread.map(e => e.name))].map(esc).join(', ') + ' '
    + (new Set(coreUnread.map(e => e.playerId)).size === 1 ? 'has' : 'have') + ' new changes.</div>';
  if (unread.length) {
    h += '<ul class="offseason-monitor-list">' + unread.slice(0, 5).map(item).join('') + '</ul>';
    if (unread.length > 5) h += postSeasonDetails('offseason-monitor-more', 'Show ' + (unread.length - 5) + ' more new changes',
      '<ul class="offseason-monitor-list">' + unread.slice(5).map(item).join('') + '</ul>');
    h += '<button type="button" class="btn" data-offseason-watch="review">Mark ' + unread.length + (unread.length === 1 ? ' change' : ' changes') + ' as reviewed</button>';
  } else h += '<div class="conf offseason-monitor-empty">' + (events.length ? 'You have reviewed all detected changes.' : 'No changes detected since monitoring began.') + '</div>';
  if (seen.length) h += postSeasonDetails('offseason-monitor-seen', 'Previously reviewed changes (' + seen.length + ')',
    '<ul class="offseason-monitor-list">' + seen.slice(0, 50).map(item).join('') + '</ul>'
    + (seen.length > 50 ? '<div class="conf">Showing the first 50 reviewed changes.</div>' : ''));

  const core = new Set(offseasonSelected(S.offseason, U).map(p => String(p.id)));
  const mine = new Set(S.offseason.roster.map(p => String(p.id)));
  const newsRank = n => (n.playerIds || []).some(id => core.has(id)) ? 0 : (n.playerIds || []).some(id => mine.has(id)) ? 1 : 2;
  const news = (W.news || []).map((n, i) => ({ ...n, i }))
    .sort((a, b) => newsRank(a) - newsRank(b) || a.i - b.i);
  if (news.length) {
    const renderNews = arr => '<ul class="offseason-monitor-list">' + arr.map(n => {
      const link = typeof n.link === 'string' && /^https?:\/\/[^\s]+$/i.test(n.link) ? n.link : null;
      const title = link ? '<a href="' + esc(link) + '" target="_blank" rel="noopener noreferrer">' + esc(n.title) + '</a>' : esc(n.title);
      return '<li>' + title + '<div class="conf">' + esc((n.playerIds || []).map(id => W.playerNames?.[id] || '').filter(Boolean).join(', '))
        + ' · ESPN · ' + esc(et(n.at)) + '</div></li>';
    }).join('') + '</ul>';
    const shown = news.slice(0, 12);
    if (news.some(n => newsRank(n) < 2)) {
      h += '<div class="offseason-monitor-news"><b>Recent roster and injury headlines</b>' + renderNews(shown.slice(0, 4)) + '</div>';
      if (shown.length > 4) h += postSeasonDetails('offseason-monitor-news', 'More roster and injury headlines (' + (shown.length - 4) + ')', renderNews(shown.slice(4)));
    } else h += postSeasonDetails('offseason-monitor-news', 'Recent roster and injury headlines (' + shown.length + ')', renderNews(shown));
  }
  if ((W.conditions || []).length) {
    const conditions = W.conditions.slice().sort((a, b) => Number(core.has(String(b.playerId))) - Number(core.has(String(a.playerId))));
    h += postSeasonDetails('offseason-monitor-current', 'Current flags on your final roster (' + conditions.length + ')',
      '<div class="conf">Existing conditions listed by Sleeper; these are not necessarily new changes.</div><ul class="offseason-monitor-list">'
      + conditions.map(c => '<li><b>' + esc(c.name) + '</b> ' + esc(c.pos) + (core.has(String(c.playerId)) ? ' <span class="pill">Your core</span>' : '')
        + '<div>' + esc(c.text) + '</div></li>').join('') + '</ul>');
  }
  return h + '</div>';
}
document.addEventListener('click', e => {
  const b = e.target.closest?.('[data-offseason-watch="review"]');
  if (!b) return;
  const U = offseasonState(), W = S?.offseason?.watch;
  if (!U || !W?.available) return;
  // Keep only marks for events still retained by the server.
  const ids = new Set((W.events || []).map(x => x.id));
  offseasonWatchMemory.set(offseasonKey() + '.changes', ids);
  try {
    window.localStorage.setItem(offseasonKey() + '.changes', JSON.stringify([...ids]));
    toast('Offseason changes marked as reviewed');
  } catch { toast('Marked as reviewed for this page only'); }
  offseasonRefresh('#offseasonMonitor');
});

function offseasonCard() {
  const O = S && S.offseason;
  if (!O || S.seasonEndedWeek == null || String(O.season) !== String(S.season)) return '';
  const title = '<h3><span>Plan for ' + esc(O.nextSeason) + '</span>';
  if (O.unavailable) return '<section class="card offseason" id="offseasonPlan">' + title + '</h3><div class="conf">' + esc(O.unavailable) + '</div></section>';
  const U = offseasonState(), selected = offseasonSelected(O, U), P = offseasonPriorities(O, selected);
  const ids = selected.map(p => p.id);
  const approved = offseasonSame(U.saved, { count: U.count, ids });
  const missing = U.ids.filter(id => !ids.includes(id)).length;
  const badge = approved ? (U.storageOK ? 'Approved · saved in this browser' : 'Approved · this page only')
    : U.saved ? 'Unsaved changes' : 'Proposed by the agent';
  const custom = U.dirty || U.saved;
  const badgeText = !approved && custom ? (U.saved ? 'Unsaved changes' : 'Edited · not saved') : badge;
  let h = '<section class="card offseason" id="offseasonPlan">' + title + '<span class="pill">' + esc(badgeText) + '</span></h3>'
    + '<div class="conf">The agent reviewed every player on your final roster, including the bench and IR. '
    + (U.count ? 'Use the proposed core as keeper candidates or players to target again in next year\'s draft.' : 'Redraft mode: plan to draft a completely new team.')
    + ' This plan never changes your roster or sends anything to ESPN or Sleeper.</div>'
    + '<div class="offseason-controls"><label for="offseasonCount">Next season\'s plan</label><select id="offseasonCount">'
    + [0, 1, 2, 3, 4, 5].map(n => '<option value="' + n + '"' + (U.count === n ? ' selected' : '') + '>'
      + (n ? 'Build around ' + n + (n === 1 ? ' player' : ' players') : 'Redraft — no returning players') + '</option>').join('')
    + '</select></div>';
  if (U.count) {
    h += '<div class="offseason-core"><b>Core (' + selected.length + '/' + U.count + '):</b> '
      + (selected.length ? selected.map(p => '<span class="pill">' + esc(p.name) + ' · ' + esc(p.pos) + '</span>').join(' ') : '<span class="conf">No players selected</span>')
      + '</div>';
    if (!O.suggested.length) h += '<div class="conf">No roster player meets the automatic selection rules. You can still choose eligible players below.</div>';
  }
  if (missing) h += '<div class="conf offseason-warn">' + missing + ' previously selected player' + (missing === 1 ? ' is' : 's are') + ' no longer available on this roster and ' + (missing === 1 ? 'was' : 'were') + ' left out.</div>';
  h += '<div class="offseason-controls">'
    + '<button type="button" class="btn primary" data-offseason="save"' + (approved && U.storageOK && !missing ? ' disabled' : '') + '>'
    + (approved ? (U.storageOK ? '✓ Plan saved' : 'Save plan again') : 'Approve and save plan') + '</button>'
    + '<button type="button" class="btn" data-offseason="download">Download plan</button>'
    + ((U.dirty || U.saved || U.count !== O.defaultCount) ? '<button type="button" class="btn" data-offseason="reset">Reset to suggestions</button>' : '')
    + '</div>';
  if (!U.storageOK) h += '<div class="conf offseason-warn">Browser storage is unavailable. Download your plan to keep a copy.</div>';

  const group = (g, i) => '<div class="offseason-need"><h4>' + (i + 1) + '. ' + esc(g.key) + ' <span class="pill">' + g.open + ' starting slot' + (g.open === 1 ? '' : 's') + ' to fill</span></h4>'
    + '<div class="conf">' + (g.flex ? 'Can be filled by ' + esc(g.positions.join(', ')) + '.'
      : g.key === 'K' || g.key === 'DEF' ? 'Usually filled in the final rounds.'
      : 'Your best ' + esc(O.season) + ' ' + esc(g.key) + ': ' + esc(g.previous.join(', ') || 'none') + '.') + '</div>'
    + (g.targets.length ? '<ul>' + g.targets.map(p => offseasonTarget(O, p)).join('') + '</ul>' : '<div class="conf">No draft candidates with enough saved data.</div>')
    + '</div>';
  h += offseasonWatchCard(U);
  h += '<h4 class="offseason-sub">Draft priorities</h4><div class="conf">Updates with your core. Earlier positions are those where your '
    + esc(O.season) + ' roster was weaker compared with other NFL players at that position; flex and late-round positions follow. '
    + 'Candidates come from across the NFL and are not a list of free agents.</div>';
  h += P.groups.length ? '<div class="offseason-needs">' + P.groups.slice(0, 3).map(group).join('') + '</div>'
    : '<div class="conf">Your core fills every starting slot.</div>';
  if (P.groups.length > 3) h += postSeasonDetails('offseason-more', 'Show ' + (P.groups.length - 3) + ' more draft priorities', '<div class="offseason-needs">' + P.groups.slice(3).map((g, i) => group(g, i + 3)).join('') + '</div>');
  if (P.extra.length) h += '<div class="conf offseason-warn">Your core has more players than can start together: ' + esc(P.extra.map(p => p.name).join(', ')) + ' would be on the bench.</div>';

  h += postSeasonDetails('offseason-mock', 'Practice a ' + esc(O.nextSeason) + ' mock draft', mockCard());

  if (offseasonWatchPos == null || !O.drafts[offseasonWatchPos]) offseasonWatchPos = P.groups[0]?.positions[0] || O.positions[0]?.pos || null;
  const watch = (O.drafts[offseasonWatchPos] || []).filter(p => !ids.includes(p.id));
  h += postSeasonDetails('offseason-watch', 'Browse the full draft watchlist',
    '<div class="offseason-controls"><label for="offseasonWatch">Position</label><select id="offseasonWatch">'
    + O.positions.map(p => '<option value="' + esc(p.pos) + '"' + (p.pos === offseasonWatchPos ? ' selected' : '') + '>' + esc(p.pos) + '</option>').join('')
    + '</select></div><ul class="offseason-watch">' + watch.map(p => offseasonTarget(O, p)).join('') + '</ul>'
    + '<div class="conf">Top performers at this position, plus additional young players when available. Your selected core is excluded.</div>');

  h += postSeasonDetails('offseason-roster', (U.count ? 'Review your roster and change your core' : 'Review your full roster') + ' (' + O.roster.length + ' players)',
    '<table class="offseason-table"><thead><tr><th><span class="offseason-sr">Core</span></th><th>Player</th><th class="num">PPG</th><th class="num offseason-late">Late PPG</th><th class="num">Score</th></tr></thead><tbody>'
    + O.roster.map(p => {
      const checked = ids.includes(p.id);
      const disabled = !p.eligible || !U.count || (!checked && selected.length >= U.count);
      const late = p.late.games ? offseasonNum(p.late.ppg) + ' (' + p.late.games + ' GP)' : '—';
      return '<tr' + (checked ? ' class="me"' : '') + '><td class="offseason-check"><input type="checkbox" data-offseason-player="' + esc(p.id) + '" aria-label="Include ' + esc(p.name) + ' in core"'
        + (checked ? ' checked' : '') + (disabled ? ' disabled' : '') + '></td><td><b>' + esc(p.name) + '</b>'
        + '<div class="conf">' + esc(p.pos) + ' · ' + esc(p.team || 'No NFL team') + ' · ' + esc(p.gp) + ' GP'
        + (p.positionRank ? ' · ' + esc(p.positionRank) + ' in total points' : '') + '</div>'
        + '<div class="conf offseason-mobile">Late PPG: ' + esc(late) + '</div>'
        + (p.weekly.games ? '<div class="conf">At or above replacement: ' + esc(p.weekly.above) + ' of ' + esc(p.weekly.games) + ' saved games</div>' : '')
        + (p.notes.length ? '<div class="conf offseason-notes">' + p.notes.map(esc).join(' · ') + '</div>' : '')
        + '</td><td class="num">' + esc(offseasonNum(p.ppg)) + '</td><td class="num offseason-late">' + esc(late) + '</td><td class="num"><b>' + esc(offseasonNum(p.score, true)) + '</b></td></tr>';
    }).join('') + '</tbody></table><div class="conf" style="margin-top:8px">'
    + (U.count ? 'To swap a player, uncheck one core player first. Kickers and defenses are left for the late rounds.' : 'Choose a core size above to select players.')
    + '</div>');

  h += postSeasonDetails('offseason-method', 'How this plan is calculated',
    '<div class="conf">Source: Sleeper ' + esc(O.season) + ' regular-season statistics, ' + esc(O.scoringLabel)
    + (O.statsAt ? ', saved ' + esc(et(O.statsAt)) : '') + '. Season totals may include NFL weeks after your fantasy league ended. '
    + 'Replacement level is the average PPG around the first player outside the starting roles for a ' + esc(O.size) + '-team league with your lineup: '
    + O.positions.map(p => esc(p.pos) + ' ' + esc(offseasonNum(p.replacement))).join(' · ') + '. '
    + 'Score = (player PPG − replacement PPG) × games played ÷ (games played + 3), which reduces the influence of small samples. '
    + 'Automatic suggestions need at least 4 games, a positive score and an NFL team, and prefer QB, RB, WR and TE. They spread suggestions across positions by limiting quarterbacks and tight ends to the league\'s needs. '
    + 'Late PPG covers Weeks ' + esc(O.roster[0]?.late.from ?? '') + '–' + esc(O.roster[0]?.late.to ?? '') + ' (' + 'saved weekly data for ' + esc(O.weeklyWeeks.length) + ' weeks). '
    + 'Age, injuries and late-season form are notes only. These are past results, not ' + esc(O.nextSeason) + ' projections; check your league\'s keeper rules.'
    + (O.unsupportedSlots?.length ? ' Unsupported lineup slots not planned: ' + esc(O.unsupportedSlots.join(', ')) + '.' : '')
    + '</div>');
  return h + '</section>';
}
// Cycle 232: practice snake draft. All opponents are mock managers; progress stays in this browser.
const mockMemory = new Map(), mockSetup = new Map();
function mockKey() { return offseasonKey().replace('autopilot-ff.offseason.', 'autopilot-ff.mockdraft.'); }
function mockName(D, t) { return t === D.user ? 'You' : 'Mock team ' + (t + 1); }
function mockPool(O) {
  const map = new Map();
  const add = (p, watch) => {
    if (!p || p.id == null || !O.slots.some(s => (offseasonFlex[s] || [s]).includes(p.pos))) return;
    const id = String(p.id);
    if (map.has(id)) { if (watch) map.get(id).watch = true; return; }
    map.set(id, { id, name: String(p.name || id), pos: p.pos, team: p.team || null,
      ppg: typeof p.ppg === 'number' && Number.isFinite(p.ppg) ? p.ppg : null,
      gp: p.gp || 0, score: typeof p.score === 'number' && Number.isFinite(p.score) ? p.score : null, watch: !!watch });
  };
  for (const list of Object.values(O.drafts || {})) for (const p of list) add(p, true);
  for (const p of O.mockPool || []) add(p, false);
  return [...map.values()];
}
function mockOptions(O, U) {
  const selected = offseasonSelected(O, U);
  let C = mockSetup.get(mockKey());
  if (!C) {
    C = { teams: O.size, pick: Math.ceil((O.size + 1) / 2), mode: 'redraft' };
    mockSetup.set(mockKey(), C);
  }
  return C;
}
function mockPlayer(D, id) {
  if (!D._map) Object.defineProperty(D, '_map', { value: new Map(D.pool.map(p => [p.id, p])), writable: true, configurable: true });
  return D._map.get(id);
}
function mockRoster(D, t) {
  const ids = t === D.user ? D.keepers.slice() : (D.botKeepers?.[t] || []).slice();
  for (const p of D.picks) if (p.team === t && p.id != null && p.kind !== 'keeper') ids.push(p.id);
  return ids.map(id => mockPlayer(D, id)).filter(Boolean);
}
function mockLineup(D, t) { return offseasonLineup(D, mockRoster(D, t)); }
function mockFits(D, L) {
  const filled = L.slots.filter(s => s.player).length;
  const have = L.slots.filter(s => s.player).map(s => s.player);
  const cache = {}, config = { slots: D.slots };
  return pos => {
    if (!(pos in cache)) {
      if (filled === D.slots.length) cache[pos] = false;
      else {
        const next = offseasonLineup(config, have.concat([{ id: '__probe__', pos }]));
        cache[pos] = next.slots.filter(s => s.player).length > filled;
      }
    }
    return cache[pos];
  };
}
function mockTaken(D) {
  return new Set(D.keepers.concat(...(D.botKeepers || []), D.picks.filter(p => p.id != null).map(p => p.id)));
}
function mockTurn(D, i = D.cursor) {
  if (i >= D.teams * D.slots.length) return null;
  const round = Math.floor(i / D.teams), at = i % D.teams;
  return { round, team: round % 2 === 0 ? at : D.teams - 1 - at };
}
function mockAvailable(D, t = D.user) {
  const taken = mockTaken(D), fits = mockFits(D, mockLineup(D, t));
  return D.pool.filter(p => !taken.has(p.id) && fits(p.pos));
}
function mockRandom(D) {
  // Small repeatable variation between mock managers; undo replays the same choices.
  D.seed = (Math.imul(D.seed >>> 0, 1664525) + 1013904223) >>> 0;
  return D.seed / 4294967296;
}
function mockRanked(D, t, vary = false) {
  const list = mockAvailable(D, t);
  if (!list.length) return [];
  const L = mockLineup(D, t), open = L.slots.filter(s => !s.player);
  let remaining = 0;
  for (let i = D.cursor; i < D.teams * D.slots.length; i++) if (mockTurn(D, i).team === t) remaining++;
  const late = p => p.pos === 'K' || p.pos === 'DEF';
  const openLate = open.filter(s => s.slot === 'K' || s.slot === 'DEF').length;
  const skill = list.filter(p => !late(p)), special = list.filter(late);
  let candidates = list;
  if (openLate && remaining <= openLate && special.length) candidates = special;
  else if (skill.length) candidates = skill;

  const counts = {};
  for (const p of list) counts[p.pos] = (counts[p.pos] || 0) + 1;
  const noise = {};
  if (vary) for (const pos of ['QB', 'RB', 'WR', 'TE', 'K', 'DEF']) noise[pos] = (mockRandom(D) - .5) * 1.6;

  return candidates.map(p => {
    const dedicated = open.some(s => s.slot === p.pos);
    const flex = open.find(s => (offseasonFlex[s.slot] || [s.slot]).includes(p.pos));
    let value = (p.score == null ? -100 : p.score) + (vary ? noise[p.pos] || 0 : 0);
    let reason = dedicated ? 'Fills your open ' + p.pos + ' slot' : 'Fills your open ' + (flex ? flex.slot : 'starting') + ' slot';
    const supply = counts[p.pos] || 0;
    const teamsLeft = Math.max(1, D.teams - Math.floor(D.cursor / D.teams));
    if (!late(p) && supply <= teamsLeft && dedicated) { value += .5; reason += '; few players remain at this position'; }
    return { p, value, reason };
  }).sort((a, b) => b.value - a.value || (b.p.ppg ?? -Infinity) - (a.p.ppg ?? -Infinity) || a.p.id.localeCompare(b.p.id));
}
function mockSuggestion(D) {
  const ranked = mockRanked(D, D.user);
  // Prefer a watchlist player when one is still useful and close to the best available player.
  const best = ranked[0];
  if (!best) return null;
  const watch = ranked.find(x => x.p.watch);
  if (watch && !best.p.watch && best.value - watch.value <= 1) return watch;
  return best;
}
function mockRecord(D, turn, id, kind) {
  D.picks.push({ overall: D.cursor + 1, round: turn.round + 1, team: turn.team, id, kind });
  D.cursor++;
}
function mockAdvance(D) {
  while (D.cursor < D.teams * D.slots.length) {
    const turn = mockTurn(D);
    const teamKeepers = turn.team === D.user ? D.keepers : (D.botKeepers?.[turn.team] || []);
    if (turn.round < teamKeepers.length) {
      mockRecord(D, turn, teamKeepers[turn.round], 'keeper');
      continue;
    }
    const available = mockAvailable(D, turn.team);
    if (!available.length) { mockRecord(D, turn, null, 'skip'); continue; }
    if (turn.team === D.user) return;
    const choice = mockRanked(D, turn.team, true)[0];
    mockRecord(D, turn, choice.p.id, 'mock');
  }
}
function mockAssignKeepers(D) {
  // Every mock team gets comparable keepers, so keeping a core does not put only the user behind.
  D.botKeepers = Array.from({ length: D.teams }, () => []);
  for (let k = 0; k < D.keepers.length; k++) {
    const mine = mockPlayer(D, D.keepers[k]);
    const order = Array.from({ length: D.teams }, (_, i) => i).filter(t => t !== D.user);
    if (k % 2) order.reverse();
    for (const t of order) {
      const score = mine.score == null ? 0 : mine.score;
      const candidates = mockAvailable(D, t).filter(p => ['QB', 'RB', 'WR', 'TE'].includes(p.pos));
      const cost = p => Math.abs((p.score == null ? -100 : p.score) - score) + (p.pos === mine.pos ? 0 : .25);
      candidates.sort((a, b) => cost(a) - cost(b) || a.id.localeCompare(b.id));
      if (candidates.length) D.botKeepers[t].push(candidates[0].id);
    }
  }
}
function mockCreate(O, U, options, seed = 232) {
  const selected = offseasonSelected(O, U);
  const teams = Number(options.teams), pick = Number(options.pick);
  if (!Number.isInteger(teams) || teams < 2 || teams > 32 || !Number.isInteger(pick) || pick < 1 || pick > teams || !O.slots.length)
    throw new Error('Choose a valid number of teams and draft position');
  const pool = mockPool(O);
  const keep = options.mode === 'keep' ? selected : [];
  let keepers = [];
  if (keep.length) {
    const L = offseasonLineup(O, keep);
    keepers = L.slots.filter(s => s.player).map(s => s.player.id);
    for (const p of keep) if (keepers.includes(p.id)) {
      const compact = { id: String(p.id), name: String(p.name), pos: p.pos, team: p.team || null, ppg: p.ppg, gp: p.gp, score: p.score,
        watch: Object.values(O.drafts || {}).some(list => list.some(x => x.id === p.id)) };
      const i = pool.findIndex(x => x.id === p.id);
      if (i < 0) pool.push(compact); else pool[i] = compact;
    }
  }
  const D = {
    v: 1, season: String(O.season), nextSeason: String(O.nextSeason), scoring: O.scoring, scoringLabel: O.scoringLabel,
    teams, user: pick - 1, slots: O.slots.slice(), pool, keepers, keeperTurns: keepers.length,
    core: selected.map(p => String(p.id)).sort(), cursor: 0, picks: [], seed: seed >>> 0, history: [],
    filter: 'all', showMore: false
  };
  mockAssignKeepers(D);
  mockAdvance(D);
  return D;
}
function mockSnapshot(D) {
  return { cursor: D.cursor, picks: D.picks.slice(), seed: D.seed };
}
function mockPick(D, id) {
  const turn = mockTurn(D);
  if (!turn || turn.team !== D.user) return false;
  if (!mockAvailable(D).some(p => p.id === String(id))) return false;
  D.history.push(mockSnapshot(D));
  mockRecord(D, turn, String(id), 'you');
  mockAdvance(D);
  return true;
}
function mockFinish(D) {
  const turn = mockTurn(D);
  if (!turn || turn.team !== D.user) return false;
  D.history.push(mockSnapshot(D));
  while (D.cursor < D.teams * D.slots.length) {
    const t = mockTurn(D), s = mockSuggestion(D);
    if (!s) break;
    mockRecord(D, t, s.p.id, 'you');
    mockAdvance(D);
  }
  return true;
}
function mockUndo(D) {
  const prev = D.history.pop();
  if (!prev) return false;
  D.cursor = prev.cursor; D.picks = prev.picks; D.seed = prev.seed;
  return true;
}
function mockState() {
  const U = offseasonState();
  if (!U) return null;
  const key = mockKey();
  if (!mockMemory.has(key)) {
    let M = { D: null, storageOK: true };
    try {
      const raw = window.localStorage.getItem(key);
      if (raw) {
        const D = JSON.parse(raw);
        if (D && D.v === 1 && String(D.season) === String(S.offseason.season) && Array.isArray(D.pool) && Array.isArray(D.slots)
          && Array.isArray(D.picks) && Array.isArray(D.history) && Array.isArray(D.keepers) && Array.isArray(D.core)
          && Number.isInteger(D.teams) && D.teams >= 2 && D.teams <= 32 && Number.isInteger(D.user) && D.user >= 0 && D.user < D.teams
          && Number.isInteger(D.cursor) && D.cursor >= 0 && D.cursor <= D.teams * D.slots.length) M.D = D;
      }
    } catch (e) { M.storageOK = false; }
    mockMemory.set(key, M);
  }
  return mockMemory.get(key);
}
function mockSave(M) {
  try {
    // Serialize only data; the player lookup map is not stored.
    if (M.D) window.localStorage.setItem(mockKey(), JSON.stringify(M.D));
    else window.localStorage.removeItem(mockKey());
    M.storageOK = true;
  } catch { M.storageOK = false; }
}
function mockPlain(D) {
  const o = {};
  for (const k of Object.keys(D)) if (k !== '_map') o[k] = D[k];
  return o;
}
function mockLabel(D, p) {
  const tags = [];
  if (p.watch) tags.push('Watchlist');
  if ((S.offseason?.watch?.events || []).some(e => String(e.playerId) === String(p.id))) tags.push('Offseason change');
  if (D.core.includes(p.id)) tags.push('Your core');
  return esc(p.pos) + ' · ' + esc(p.team || 'No NFL team') + (tags.length ? ' · ' + esc(tags.join(' · ')) : '');
}
function mockTotals(D, t) {
  const L = mockLineup(D, t), filled = L.slots.filter(s => s.player);
  return { L, filled: filled.length, ppg: filled.reduce((sum, s) => sum + (s.player.ppg || 0), 0) };
}
function mockNextUser(D) {
  for (let i = D.cursor + 1; i < D.teams * D.slots.length; i++) if (mockTurn(D, i).team === D.user) return i + 1;
  return null;
}
function mockSurvival(D, p) {
  // Estimate whether a player lasts until the following user turn by simulating a copy.
  const C = mockPlain(D);
  Object.defineProperty(C, '_map', { value: D._map || new Map(D.pool.map(x => [x.id, x])), writable: true, configurable: true });
  C.picks = D.picks.slice();
  C.history = [];
  const t = mockTurn(C);
  if (!t || t.team !== C.user) return null;
  const s = mockSuggestion(C);
  if (!s || s.p.id === p.id) return null;
  mockRecord(C, t, s.p.id, 'you');
  mockAdvance(C);
  const taken = C.picks.slice(D.picks.length).find(x => x.id === p.id);
  return taken ? taken.team : null;
}
function mockLineupTable(D) {
  const { L, ppg, filled } = mockTotals(D, D.user);
  return '<table class="offseason-table mock-lineup"><thead><tr><th>Slot</th><th>Your player</th><th class="num">PPG</th></tr></thead><tbody>'
    + L.slots.map(s => '<tr><td>' + esc(s.slot) + '</td><td>'
      + (s.player ? '<b>' + esc(s.player.name) + '</b> <span class="conf">' + esc(s.player.pos) + (D.keepers.includes(s.player.id) ? ' · keeper' : '') + '</span>' : '<span class="conf">Open</span>')
      + '</td><td class="num">' + (s.player ? esc(offseasonNum(s.player.ppg)) : '—') + '</td></tr>').join('')
    + '</tbody><tfoot><tr><th></th><th>' + filled + ' of ' + L.slots.length + ' starting slots filled</th><th class="num">' + esc(offseasonNum(ppg)) + '</th></tr></tfoot></table>';
}
function mockCard() {
  const U = offseasonState();
  if (!U) return '';
  const O = S.offseason;
  if (!O.slots || !O.slots.length) return '';
  const M = mockState(), D = M.D, selected = offseasonSelected(O, U);
  let h = '<div id="mockDraft"><h4 class="offseason-sub">Practice mock draft for ' + esc(O.nextSeason) + '</h4>'
    + '<div class="conf">Practice only. Other managers are mock teams. Rankings use actual ' + esc(D ? D.season : O.season)
    + ' ' + esc(D ? D.scoringLabel : O.scoringLabel) + ' results, not ' + esc(O.nextSeason) + ' projections. Your league roster does not change.</div>';
  if (!D) {
    const C = mockOptions(O, U);
    const sizes = [...new Set([4, 6, 8, 10, 12, 14, 16, O.size])].filter(n => n >= 2 && n <= 32).sort((a, b) => a - b);
    const pool = mockPool(O);
    const mode = selected.length ? C.mode : 'redraft';
    h += '<div class="offseason-controls">'
      + '<label for="mockTeams">Teams</label><select id="mockTeams">' + sizes.map(n => '<option value="' + n + '"' + (C.teams === n ? ' selected' : '') + '>' + n + '</option>').join('') + '</select>'
      + '<label for="mockPosition">Your draft position</label><select id="mockPosition">' + Array.from({ length: C.teams }, (_, i) => '<option value="' + (i + 1) + '"' + (C.pick === i + 1 ? ' selected' : '') + '>' + (i + 1) + '</option>').join('') + '</select>'
      + '<label for="mockMode">Starting team</label><select id="mockMode"><option value="redraft"' + (mode === 'redraft' ? ' selected' : '') + '>Redraft — start empty</option>'
      + (selected.length ? '<option value="keep"' + (mode === 'keep' ? ' selected' : '') + '>Keep my current core (' + selected.length + ')</option>' : '')
      + '</select></div>'
      + '<div class="conf" style="margin-top:10px">Snake draft for ' + O.slots.length + ' starting slots. The player pool contains ' + pool.filter(p => p.watch).length
      + ' watchlist players and ' + pool.filter(p => !p.watch).length + ' additional Sleeper players.'
      + (selected.length ? ' In redraft mode, your core stays in the pool so you can try to draft those players again. In keeper mode, they replace your first picks; mock teams receive the same number of mock keepers with similar past scores.' : '')
      + '</div><div class="offseason-controls"><button type="button" class="btn primary" data-mock="start"' + (pool.length ? '' : ' disabled') + '>Start practice mock draft</button></div>';
  } else {
    const turn = mockTurn(D), done = !turn;
    h += '<div class="offseason-core"><b>' + (done ? 'Mock draft complete' : 'Your turn · Round ' + (turn.round + 1) + ' of ' + D.slots.length + ' · pick ' + (D.cursor + 1)) + '</b>'
      + '<span class="pill">' + D.teams + ' teams · draft position ' + (D.user + 1) + '</span><span class="pill">'
      + (D.keepers.length ? D.keepers.length + (D.keepers.length === 1 ? ' keeper' : ' keepers') : 'Redraft') + '</span></div>';
    const coreNow = selected.map(p => String(p.id)).sort();
    if (JSON.stringify(coreNow) !== JSON.stringify(D.core) || D.scoring !== O.scoring || JSON.stringify(D.slots) !== JSON.stringify(O.slots))
      h += '<div class="conf offseason-warn">Your offseason plan or league settings changed after this mock draft started. This draft keeps its original settings; start a new one to use the changes.</div>';
    if (!done) {
      const next = mockNextUser(D);
      h += '<div class="conf">' + (next ? 'Your following pick: ' + next + '.' : 'This is your last pick.') + ' Only players who fill an open starting slot are shown.</div>';
      const s = mockSuggestion(D);
      if (s) h += '<div class="mock-suggestion"><b>Agent suggestion: ' + esc(s.p.name) + '</b>'
        + '<div class="conf">' + mockLabel(D, s.p) + ' · ' + esc(offseasonNum(s.p.ppg)) + ' PPG in ' + esc(s.p.gp) + ' games</div>'
        + '<div>' + esc(s.reason) + '.</div>'
        + '<button type="button" class="btn primary" data-mock="suggest">Draft ' + esc(s.p.name) + '</button></div>';
      const available = mockAvailable(D).sort((a, b) => (b.score ?? -Infinity) - (a.score ?? -Infinity) || (b.ppg ?? -Infinity) - (a.ppg ?? -Infinity));
      const positions = [...new Set(mockPositions(D))].filter(pos => available.some(p => p.pos === pos));
      const filter = D.filter || 'all';
      const filtered = available.filter(p => filter === 'all' || (filter === 'watch' ? p.watch : p.pos === filter));
      h += '<div class="offseason-controls"><label for="mockFilter">Available players</label><select id="mockFilter">'
        + [['all', 'All positions'], ['watch', 'Offseason watchlist only']].concat(positions.map(p => [p, p])).map(([v, label]) =>
          '<option value="' + esc(v) + '"' + (filter === v ? ' selected' : '') + '>' + esc(label) + '</option>').join('')
        + (filter !== 'all' && filter !== 'watch' && !positions.includes(filter) ? '<option value="' + esc(filter) + '" selected>' + esc(filter) + ' — none available</option>' : '')
        + '</select></div>';
      const shown = filtered.slice(0, D.showMore ? 30 : 8);
      h += '<ul class="mock-players">' + shown.map((p, i) => {
        const risk = next && i < 8 ? mockSurvival(D, p) : null;
        return '<li><div><b>' + esc(p.name) + '</b><div class="conf">' + mockLabel(D, p) + '</div><div class="conf">'
          + esc(offseasonNum(p.ppg)) + ' PPG · ' + esc(p.gp) + ' GP · score ' + esc(offseasonNum(p.score, true)) + '</div>'
          + (risk != null ? '<div class="conf mock-risk">Mock teams may take this player before your next pick</div>' : '')
          + '</div><button type="button" class="btn" data-mock="pick" data-mock-id="' + esc(p.id) + '" data-mock-cursor="' + D.cursor + '" aria-label="Draft ' + esc(p.name) + '">Draft</button></li>';
      }).join('') + '</ul>';
      if (!shown.length) h += '<div class="conf" style="margin-top:10px">No available players match this filter. Choose All positions to see other players.</div>';
      if (filtered.length > 8) h += '<div class="offseason-controls"><button type="button" class="btn" data-mock="more">' + (D.showMore ? 'Show fewer players' : 'Show more players') + '</button><span class="conf">Showing ' + shown.length + ' of ' + filtered.length + '</span></div>';
    } else {
      const standings = Array.from({ length: D.teams }, (_, t) => ({ t, ...mockTotals(D, t) }))
        .sort((a, b) => b.ppg - a.ppg || a.t - b.t);
      const mine = standings.find(x => x.t === D.user);
      const rank = 1 + standings.filter(x => offseasonNum(x.ppg) !== offseasonNum(mine.ppg) && x.ppg > mine.ppg).length;
      h += '<div class="mock-suggestion"><b>Your team ranks ' + rank + ' of ' + D.teams + ' by combined past PPG</b>'
        + '<div class="conf">Sum of each starter\'s ' + esc(D.season) + ' PPG. This is a practice comparison, not a forecast.'
        + (D.keepers.length ? D.botKeepers ? ' Each team started with keepers; mock teams received players with similar past scores to yours.' : ' Mock teams had no keepers.' : '') + '</div></div>';
      h += mockLineupTable(D);
      h += postSeasonDetails('mock-standings', 'Compare all mock teams',
        '<table class="offseason-table"><thead><tr><th>Team</th><th class="num">Starters</th><th class="num">PPG</th></tr></thead><tbody>'
        + standings.map(x => '<tr' + (x.t === D.user ? ' class="me"' : '') + '><td>' + esc(mockName(D, x.t)) + '</td><td class="num">' + x.filled + '/' + D.slots.length + '</td><td class="num">' + esc(offseasonNum(x.ppg)) + '</td></tr>').join('')
        + '</tbody></table>');
    }
    if (!done) h += postSeasonDetails('mock-lineup', 'Your current mock lineup', mockLineupTable(D));
    let lastUser = -1;
    D.picks.forEach((p, i) => { if (p.kind === 'you') lastUser = i; });
    const since = D.picks.slice(lastUser + 1).filter(p => p.id != null);
    if (!done && since.length) h += '<div class="conf" style="margin-top:12px"><b>Mock teams picked ' + (lastUser < 0 ? 'before your first turn' : 'since your last pick') + ':</b> '
      + since.map(p => { const pl = mockPlayer(D, p.id); return esc(pl.name) + ' (' + esc(pl.pos) + ')'; }).join(', ') + '</div>';
    const recent = D.picks.filter(p => p.kind !== 'keeper').slice(-D.teams).reverse();
    if (recent.length) h += postSeasonDetails('mock-history', done ? 'Review the draft board' : 'Recent picks and draft board',
      '<ul class="mock-history">' + D.picks.slice().reverse().filter(p => done || recent.includes(p)).map(p => {
        const pl = p.id == null ? null : mockPlayer(D, p.id);
        return '<li' + (p.team === D.user ? ' class="mock-mine"' : '') + '><span class="conf">#' + p.overall + '</span> ' + esc(mockName(D, p.team)) + ': '
          + (pl ? '<b>' + esc(pl.name) + '</b> (' + esc(pl.pos) + ')' : '<span class="conf">Skipped — no eligible player available</span>') + '</li>';
      }).join('') + '</ul>');
    h += '<div class="offseason-controls">'
      + (D.history.length ? '<button type="button" class="btn" data-mock="undo">Undo my last action</button>' : '')
      + (!done ? '<button type="button" class="btn" data-mock="finish">Finish with agent suggestions</button>' : '<button type="button" class="btn primary" data-mock="download">Download mock draft</button>')
      + '<button type="button" class="btn" data-mock="new">New mock draft</button></div>'
      + '<div class="conf" style="margin-top:8px">' + (M.storageOK ? 'Progress is saved in this browser.' : 'Browser storage is unavailable; this mock draft lasts only while this page is open.') + '</div>';
  }
  return h + '</div>';
}
function mockPositions(D) {
  return ['QB', 'RB', 'WR', 'TE', 'K', 'DEF'].filter(pos => D.pool.some(p => p.pos === pos));
}
function mockReport(D) {
  const lines = ['Autopilot FF — ' + D.nextSeason + ' practice mock draft',
    D.teams + ' teams, snake draft, your position ' + (D.user + 1) + ', ' + D.scoringLabel, '', 'Your starting lineup:'];
  const total = mockTotals(D, D.user);
  for (const s of total.L.slots) lines.push('- ' + s.slot + ': ' + (s.player ? s.player.name + ' (' + s.player.pos + ', ' + offseasonNum(s.player.ppg) + ' PPG)' + (D.keepers.includes(s.player.id) ? ' — keeper' : '') : 'Open'));
  lines.push('Combined past PPG: ' + offseasonNum(total.ppg), '', 'Draft board:');
  for (const p of D.picks) {
    const pl = p.id == null ? null : mockPlayer(D, p.id);
    lines.push('#' + p.overall + ' Round ' + p.round + ' — ' + mockName(D, p.team) + ': ' + (pl ? pl.name + ' (' + pl.pos + ')' + (p.kind === 'keeper' ? ' — keeper' : '') : 'Skipped'));
  }
  lines.push('', 'Practice only. Other managers are mock teams. Based on past Sleeper ' + D.season + ' statistics, not ' + D.nextSeason + ' projections.');
  return lines.join('\n');
}
function mockRefresh() {
  postSeasonOpen['offseason-mock'] = true;
  offseasonRefresh();
  const el = document.querySelector('[data-mock="suggest"], [data-mock="download"], [data-mock="start"]');
  if (el && el.focus) el.focus({ preventScroll: true });
}
document.addEventListener('click', e => {
  const b = e.target.closest?.('[data-mock]');
  if (!b || b.disabled) return;
  const U = offseasonState(); if (!U) return;
  const M = mockState(), D = M && M.D, action = b.dataset.mock;
  if (action === 'start') {
    if (D) return;
    const O = S.offseason, C = mockOptions(O, U);
    const mode = offseasonSelected(O, U).length ? C.mode : 'redraft';
    try { M.D = mockCreate(O, U, { ...C, mode }, (Date.now() ^ Math.floor(Math.random() * 4294967296)) >>> 0); }
    catch (err) { toast(err.message); return; }
  } else if (!D) return;
  else if (action === 'pick') {
    if (b.dataset.mockCursor != null && Number(b.dataset.mockCursor) !== D.cursor) return;
    if (!mockPick(D, b.dataset.mockId)) { toast('That player is no longer available for an open slot'); return; }
  } else if (action === 'suggest') {
    const s = mockSuggestion(D);
    if (!s || !mockPick(D, s.p.id)) return;
  } else if (action === 'undo') { if (!mockUndo(D)) return; }
  else if (action === 'finish') {
    if (!confirm('Finish the remaining picks with the agent\'s suggestions? You can undo this.')) return;
    if (!mockFinish(D)) return;
  } else if (action === 'new') {
    if (mockTurn(D) && !confirm('Discard this unfinished practice draft and choose new settings?')) return;
    mockSetup.set(mockKey(), { teams: D.teams, pick: D.user + 1, mode: D.keepers.length ? 'keep' : 'redraft' });
    M.D = null;
  } else if (action === 'more') { D.showMore = !D.showMore; }
  else if (action === 'download') {
    const url = URL.createObjectURL(new Blob([mockReport(D)], { type: 'text/plain;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url; a.download = 'autopilot-ff-' + D.nextSeason + '-mock-draft.txt';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return;
  } else return;
  mockSave(M);
  mockRefresh();
});
document.addEventListener('change', e => {
  const t = e.target;
  if (!['mockTeams', 'mockPosition', 'mockMode', 'mockFilter'].includes(t.id)) return;
  const U = offseasonState(); if (!U) return;
  const M = mockState();
  if (t.id === 'mockFilter') {
    if (!M.D) return;
    M.D.filter = t.value; M.D.showMore = false; mockSave(M);
  } else {
    if (M.D) return;
    const C = mockOptions(S.offseason, U);
    const n = Number(t.value);
    if (t.id === 'mockTeams' && Number.isInteger(n) && n >= 2 && n <= 32) { C.teams = n; C.pick = Math.min(C.pick, n); }
    if (t.id === 'mockPosition' && Number.isInteger(n) && n >= 1 && n <= C.teams) C.pick = n;
    if (t.id === 'mockMode' && ['keep', 'redraft'].includes(t.value)) C.mode = t.value;
  }
  postSeasonOpen['offseason-mock'] = true;
  offseasonRefresh('#' + t.id);
});

function offseasonRefresh(focus) {
  render();
  if (focus && document.querySelector) {
    const el = document.querySelector(focus);
    if (el && el.focus) el.focus({ preventScroll: true });
  }
}
function offseasonDownload() {
  const blob = new Blob([offseasonReport()], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'autopilot-ff-' + S.offseason.nextSeason + '-offseason-plan.txt';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
document.addEventListener('click', e => {
  const b = e.target.closest?.('[data-offseason]');
  if (!b || b.disabled) return;
  const U = offseasonState(); if (!U) return;
  const O = S.offseason, key = offseasonKey(), action = b.dataset.offseason;
  if (action === 'download') { offseasonDownload(); return; }
  if (action === 'save') {
    U.ids = offseasonSelected(O, U).map(p => p.id);
    U.saved = { count: U.count, ids: U.ids.slice() };
    U.dirty = false;
    try { window.localStorage.setItem(key, JSON.stringify(U.saved)); U.storageOK = true; }
    catch { U.storageOK = false; }
    toast(U.storageOK ? '✓ Offseason plan saved in this browser' : 'Plan approved for this page only; download it to keep a copy');
  } else if (action === 'reset') {
    if (U.saved && !confirm('Clear your saved offseason plan and restore the agent\'s suggestions?')) return;
    offseasonMemory.set(key, { count: O.defaultCount, ids: O.suggested.slice(0, O.defaultCount), saved: null, storageOK: true, removed: 0, dirty: false });
    try { window.localStorage.removeItem(key); }
    catch { offseasonMemory.get(key).storageOK = false; }
    toast('Restored the agent\'s offseason suggestions');
  }
  offseasonRefresh('[data-offseason="download"]');
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.id !== 'offseasonCount' && t.id !== 'offseasonWatch' && t.dataset?.offseasonPlayer == null) return;
  const U = offseasonState(); if (!U) return;
  const O = S.offseason;
  if (t.id === 'offseasonWatch') {
    if (Object.prototype.hasOwnProperty.call(O.drafts, t.value)) offseasonWatchPos = t.value;
    offseasonRefresh('#offseasonWatch');
    return;
  }
  if (t.id === 'offseasonCount') {
    const n = Number(t.value);
    if (!Number.isInteger(n) || n < 0 || n > 5) return;
    const current = offseasonSelected(O, U).map(p => p.id);
    if (!U.dirty && !U.saved) U.ids = O.suggested.slice(0, n);
    else {
      // Keep the user's existing choices where they fit; if leaving redraft, start from suggestions.
      const next = U.count === 0 ? [] : current.slice(0, n);
      for (const id of O.suggested) if (next.length < n && !next.includes(id)) next.push(id);
      U.ids = next;
    }
    U.count = n;
    offseasonRefresh('#offseasonCount');
    return;
  }
  const id = String(t.dataset.offseasonPlayer);
  const p = O.roster.find(x => x.id === id && x.eligible);
  if (!p || !U.count) return;
  const current = offseasonSelected(O, U).map(x => x.id);
  if (t.checked && !current.includes(id)) {
    if (current.length >= U.count) { toast('Remove a player from your core first'); offseasonRefresh(); return; }
    current.push(id);
  } else if (!t.checked) {
    const i = current.indexOf(id); if (i >= 0) current.splice(i, 1);
  }
  U.ids = current;
  U.dirty = true;
  offseasonRefresh('[data-offseason-player="' + id.replace(/[^a-zA-Z0-9_-]/g, '') + '"]');
});

document.addEventListener('click', e => {
  if (!e.target.closest?.('#offseasonOpen')) return;
  go('today');
  const el = document.querySelector('#offseasonPlan');
  if (el && el.scrollIntoView) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
});

function offseasonWatchAlert() {
  const W = S.offseason?.watch, U = offseasonState();
  if (!W?.available || !U || String(S.offseason.season) !== String(S.season)) return '';
  const reviewed = offseasonWatchReviewed(W);
  const unread = offseasonWatchSorted(W, U).filter(e => !reviewed.has(e.id));
  if (!unread.length) return '';
  const core = new Set(unread.filter(e => e.priority === 0).map(e => e.playerId)).size;
  return '<div class="playoff-line"><button type="button" class="btn" id="offseasonWatchOpen">'
    + esc(unread.length) + ' new offseason change' + (unread.length === 1 ? '' : 's')
    + (core ? ' · ' + core + ' core player' + (core === 1 ? '' : 's') + ' affected' : '') + ' →</button></div>';
}
document.addEventListener('click', e => {
  if (!e.target.closest?.('#offseasonWatchOpen')) return;
  go('today');
  const el = document.querySelector('#offseasonMonitor');
  if (el && el.scrollIntoView) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
});

function endedHero() {
  const end = Number(S.seasonEndedWeek), R = S.seasonRecap;
  const recap = R && String(R.season) === String(S.season) ? R : null;
  const list = [...(recap?.matchups?.finals || []), ...(S.lastWeek ? [S.lastWeek] : [])];
  const m = list.filter(x => x && Number.isFinite(Number(x.week)) && Number(x.week) <= end
    && x.me && x.opp && Number.isFinite(x.me.pts) && Number.isFinite(x.opp.pts))
    .sort((x, y) => Number(y.week) - Number(x.week))[0];
  const P = recap?.playoff, bracket = S.playoff?.bracket;
  const known = !!(P && P.known && P.result);
  const result = known ? String(P.result).charAt(0).toUpperCase() + String(P.result).slice(1) : 'Week ' + S.seasonEndedWeek;
  const detail = P?.text || bracket?.text || ('Your fantasy season ended in Week ' + S.seasonEndedWeek + '.');
  const week = m ? esc(m.week) : '';
  const outcome = m ? (m.result === 'won' ? 'You won Week ' + week : m.result === 'lost' ? 'You lost Week ' + week : m.result === 'tied' ? 'Tied in Week ' + week : 'Week ' + week + ' final') : '';
  return '<div class="card hero hero-ended">'
    + '<div class="side-t"><b>' + esc(S.me.name) + '</b><div class="rec">' + esc(S.me.record.w) + '-' + esc(S.me.record.l)
    + ' · ' + (S.league.demo ? 'demo record' : PL() + ' record') + '</div>'
    + (m ? '<div class="pts">' + esc(m.me.pts) + '</div><div class="rec">final points, Week ' + week + '</div>' : '') + '</div>'
    + '<div class="vs"><div class="prob">🏁 Season over</div><div class="ended-result">' + esc(result) + '</div>'
    + '<div class="prob">' + (known ? 'Season ended in Week ' + esc(S.seasonEndedWeek) : 'Last week of your fantasy season') + '</div>'
    + (m && !known ? '<div class="rec" style="margin-top:6px">' + outcome + '</div>' : '') + '</div>'
    + (m ? '<div class="side-t right"><b>' + esc(m.opp.name) + '</b><div class="rec">Week ' + week + ' opponent</div>'
      + '<div class="pts">' + esc(m.opp.pts) + '</div><div class="rec">final points, Week ' + week + '</div></div>'
      : '<div class="side-t right"><b>No more matchups</b><div class="rec">Nothing left to approve this season</div></div>')
    + '<div class="playoff-line">' + (known ? '🏆 ' : '') + esc(detail) + '</div>' + offseasonWatchAlert() + '</div>';
}
function endedKpis() {
  const R = S.seasonRecap;
  if (!R || String(R.season) !== String(S.season)) return '';
  const C = R.suggestions, G = R.agent;
  if (!C || !G) return '';
  const kpi = (v, label) => '<div class="kpi"><b>' + esc(v) + '</b><span>' + esc(label) + '</span></div>';
  return '<div class="kpis ended-kpis">'
    + kpi(C.made, 'agent suggestions this season')
    + kpi(C.approved, 'moves you approved')
    + kpi(G.n ? G.right + '/' + G.n : '—', 'agent cards right at lock')
    + kpi(S.league.faab == null ? '—' : '$' + S.league.faab, S.league.faab == null ? 'no FAAB (rolling waivers)' : 'FAAB left at season end' + (S.league.demo ? ' (demo)' : ''))
    + '</div>';
}

// Cycle 221: post-season My Team and Injuries & News. Display only; in-season rendering stays in roster() and news().
function endedPlayerBadge(p) {
  if (!p || !p.injury || p.cleared) return '';
  // Weekly bye, inactive and pending tags must not hide or replace the injury itself.
  return badge({ ...p, bye: false, pending: false, inactive: null, inGame: null });
}
function endedPlayerCell(p, extra = '') {
  if (!p) return '<span class="mut">— empty —</span>';
  return '<div class="pl">' + img(p) + '<div><b>' + esc(p.name) + '</b>' + endedPlayerBadge(p)
    + '<small>' + esc(p.pos) + ' · ' + esc(p.team || 'FA') + extra + '</small></div></div>';
}
function endedInjuryNote(p) {
  return (p.injuryBody ? ' · ' + esc(p.injuryBody) : '')
    + (p.staleTag && !p.pending ? ' · stale Sleeper Out, now: ' + esc(p.injury || 'Active') : '');
}
function endedTabNote(where) {
  const rest = where === 'news'
    ? 'Injury reports and headlines remain below. Weekly practice reports and waiver opportunities are hidden.'
    : 'Your saved roster is shown with NFL season statistics. There are no lineups or moves left to approve.';
  return '<div class="card ended-tab-note" style="margin:0 0 16px">🏁 <b>Your fantasy season is over.</b> It ended in Week '
    + esc(S.seasonEndedWeek) + '. ' + rest + '</div>';
}
function endedRoster() {
  const num = (p, k) => p ? (p[k] == null || p[k] === '' ? '—' : esc(p[k])) : '';
  const row = (slot, p) => '<tr><td class="slot">' + esc(slot) + '</td><td>' + endedPlayerCell(p) + '</td>'
    + '<td class="num hide-sm">' + num(p, 'gp') + '</td><td class="num">' + num(p, 'ppg') + '</td><td class="num"><b>' + num(p, 'seasonPts') + '</b></td></tr>';
  const head = '<tr><th>Slot</th><th>Player</th><th class="num hide-sm">GP</th><th class="num">PPG</th><th class="num">Season pts</th></tr>';
  const R = S.roster || {}, parked = R.parked || [];
  const closed = (S.suggestions || []).filter(endedCard).length;
  return endedTabNote('roster') + '<div class="grid g2 post-season-grid ended-roster"><div class="card">'
    + '<h3>Final starters <span class="pill">' + esc(S.season) + ' season</span></h3><table>' + head
    + (R.starters || []).map(x => row(x.slot, x.player)).join('') + '</table>'
    + '<h3 style="margin-top:20px">Bench</h3>'
    + ((R.bench || []).length ? '<table>' + head + R.bench.map(p => row('BN', p)).join('') + '</table>' : '<div class="empty">No bench players</div>')
    + (parked.length ? '<h3 style="margin-top:20px">Taxi / IR</h3><table>' + head + parked.map(p => row(p.parked, p)).join('') + '</table>' : '')
    + '</div><div class="grid" style="align-content:start"><div class="card"><h3>Review your season</h3>'
    + '<p class="mut" style="margin:0 0 8px">' + esc(S.me.record.w) + '-' + esc(S.me.record.l) + (S.me.record.t ? '-' + esc(S.me.record.t) : '')
    + ' · ' + esc(S.me.name) + '</p>'
    + (closed ? '<p class="mut" style="margin:0 0 8px">' + closed + ' earlier weekly card' + (closed === 1 ? ' is' : 's are') + ' closed and can still be dismissed on Today.</p>' : '')
    + (S.offseason && !S.offseason.unavailable ? '<p class="mut" style="margin:0 0 12px"><button type="button" class="btn primary" id="offseasonOpen">See your ' + esc(S.offseason.nextSeason) + ' offseason plan →</button></p>' : '')
    + '<div class="ended-tab-actions"><button class="btn" data-go="today">Season results on Today →</button>'
    + '<button class="btn" data-go="record">Track record →</button></div></div>'
    + '<div class="card"><h3>Data notes</h3><div class="conf">Games played (GP), points per game (PPG) and season points: latest Sleeper NFL '
    + esc(S.season) + ' statistics (' + esc(S.scoring) + '). These are individual NFL totals, not only points scored for your fantasy team, and may include NFL weeks after your league ended. Injury tags: Sleeper + ESPN. '
    + (S.league.demo ? 'Roster is a demo draft by Sleeper ADP.'
      : 'Roster and lineup are your real ' + PL() + ' team (read-only, synced ' + (S.league.syncedAt ? et(S.league.syncedAt) : '—') + ').')
    + '</div></div></div></div>';
}
function endedTrending() {
  const list = S.trending || [];
  if (!list.length) return '<div class="card"><h3>Trending adds (24h) <span class="pill">Sleeper</span></h3><div class="empty">No trending adds right now</div></div>';
  const rows = list.map(t => '<tr><td>' + esc(t.rank) + '</td><td>' + endedPlayerCell(t) + '</td><td class="num conf">+'
    + esc(Number(t.count || 0).toLocaleString()) + '<br>' + (t.available ? 'unrostered' : 'rostered') + '</td></tr>').join('');
  return '<div class="card"><h3>Trending adds (24h) <span class="pill">Sleeper</span></h3>'
    + postSeasonDetails('news-trending', 'Show trending adds (' + list.length + ')',
      '<p class="mut" style="margin:0 0 6px">For reference only. Adding a player cannot help your fantasy season now.</p><table>' + rows + '</table>')
    + '</div>';
}

// Cycle 222: post-season League. Standings keep their order; matchups come only from this league's saved finals.
function endedLeague() {
  const end = Number(S.seasonEndedWeek), demo = !!S.league.demo;
  const lid = String(S.league.leagueId || (demo ? 'demo' : ''));
  const R0 = S.seasonRecap;
  const R = R0 && String(R0.season) === String(S.season)
    && (!R0.league || (String(R0.league.id ?? '') === lid)) ? R0 : null;
  const tag = demo ? '<span class="pill">demo</span>' : '<span class="pill in">' + PL() + '</span>';
  const val = v => v == null || v === '' ? '—' : esc(v);
  const record = t => val(t.w) + '-' + val(t.l) + (Number(t.t) > 0 ? '-' + esc(t.t) : '');
  const note = body => '<div class="conf" style="margin-top:8px">' + body + '</div>';
  const standings = S.standings || [];
  const rows = standings.map((t, i) => '<tr class="' + (t.me ? 'me' : '') + '"><td>' + (i + 1) + '</td><td><b>' + esc(t.name)
    + '</b><small style="display:block;color:var(--mut)">' + esc(t.manager) + '</small></td><td class="num">' + record(t)
    + '</td><td class="num">' + val(t.pf) + '</td></tr>').join('');
  const B = S.playoff?.bracket, P = R?.playoff;

  const score = v => typeof v === 'number' && Number.isFinite(v);
  const byWeek = new Map();
  const saved = Array.isArray(R?.matchups?.finals) ? R.matchups.finals : [];
  const addGame = m => {
    if (!m || m.week == null || !Number.isInteger(Number(m.week))) return;
    const w = Number(m.week);
    if (w < 1 || w > end || byWeek.has(w) || !m.me || !m.opp || !score(m.me.pts) || !score(m.opp.pts)) return;
    byWeek.set(w, m);
  };
  saved.forEach(addGame);
  // lastWeek is already scoped to the active league by the server. Use it only when frozen.
  if (S.lastWeek?.frozen) addGame(S.lastWeek);
  const games = [...byWeek.values()].sort((a, b) => Number(b.week) - Number(a.week));
  const resultOf = m => m.result === 'won' || m.result === 'lost' || m.result === 'tied' ? m.result
    : m.me.pts > m.opp.pts ? 'won' : m.me.pts < m.opp.pts ? 'lost' : 'tied';
  const count = k => games.filter(m => resultOf(m) === k).length;
  const ties = count('tied');
  const savedRecord = count('won') + '-' + count('lost') + (ties ? '-' + ties : '');
  const table = list => '<table class="ended-results"><thead><tr><th>Week</th><th>Opponent</th><th class="num">You – opp</th><th class="num">Result</th></tr></thead><tbody>'
    + list.map(m => {
      const r = resultOf(m);
      return '<tr' + (Number(m.week) === end ? ' class="me"' : '') + '><td>' + esc(m.week) + '</td><td>' + esc(m.opp.name || 'Opponent')
        + (Number(m.week) === end ? '<small style="display:block;color:var(--mut)">Final week</small>' : '')
        + '</td><td class="num">' + esc(m.me.pts) + '–' + esc(m.opp.pts) + '</td><td class="num">'
        + (r === 'won' ? 'Won' : r === 'lost' ? 'Lost' : 'Tied') + '</td></tr>';
    }).join('') + '</tbody></table>';
  const recent = games.slice(0, 4), earlier = games.slice(4);
  const results = (P?.known && P.text ? note('<b>' + esc(P.text) + '</b>') : '')
    + (games.length
      ? '<p class="mut" style="margin:10px 0 8px">' + games.length + ' saved final result' + (games.length === 1 ? '' : 's') + ' · ' + savedRecord + '</p>'
        + table(recent)
        + (byWeek.has(end) ? '' : note('No final score is saved for Week ' + esc(end) + '.'))
        + (earlier.length ? '<div style="margin-top:10px">' + postSeasonDetails('league-results', 'Show earlier results (' + earlier.length + ')', table(earlier)) + '</div>' : '')
      : '<div class="empty">No saved final scores for this league yet.</div>')
    + note((demo ? 'Demo matchups are mock data; player points are actual Sleeper scores.' : 'Actual scores saved by this app from your ' + PL() + ' league.')
      + ' Only your team\'s saved weekly results are listed; this may not cover every week or every team.')
    + '<div class="ended-tab-actions" style="margin-top:12px"><button class="btn" data-go="record">Season Recap and Track record →</button></div>';

  return connectCard()
    + '<div class="grid g2 post-season-grid ended-league" style="margin-top:16px">'
    + '<div class="card"><h3>Final standings ' + tag + '</h3>'
    + (standings.length ? '<table><thead><tr><th>#</th><th>Team</th><th class="num">' + (standings.some(t => Number(t.t) > 0) ? 'W-L-T' : 'W-L')
      + '</th><th class="num">PF</th></tr></thead><tbody>' + rows + '</tbody></table>' : '<div class="empty">No standings saved</div>')
    + note('Your fantasy season ended in Week ' + esc(S.seasonEndedWeek) + '. '
      + (demo ? 'Demo standings reflect the regular season (Weeks 1–14); playoff results are shown separately.' : 'Teams and records come from your ' + PL() + ' league.'))
    + (S.standingsNote ? note(esc(S.standingsNote)) : '')
    + (B?.text ? note('<b>' + (B.demo ? 'Demo bracket' : 'Playoffs') + ':</b> ' + esc(B.text)
      + (B.demo ? ' Seeds by wins, then points for; top 4 of 10 (ESPN standard): Week 15 semifinals 1 v 4 and 2 v 3, Week 16 final and 3rd place.' : '')) : '')
    + (S.playoff && S.playoff.status !== 'over' && S.playoff.text ? note('<b>Playoff picture:</b> ' + esc(S.playoff.text)) : '')
    + '</div><div class="card"><h3>Your final results ' + tag + '</h3>' + results + '</div></div>';
}

// Cycle 233: the user approves how a saved demo league enters the next NFL regular season.
let rolloverChoice = null;
let rolloverBusy = false;
function rolloverState(R) {
  const key = [R.from, R.to, R.token].join('|');
  if (!rolloverChoice || rolloverChoice.key !== key) {
    let selected = [];
    try {
      const k = 'autopilot-ff.offseason.v1.' + JSON.stringify([R.from, 'demo', S.league.name || '', S.me?.name || '']);
      const saved = JSON.parse(window.localStorage.getItem(k) || 'null');
      if (saved && Array.isArray(saved.ids)) {
        const available = new Set((R.keepable || []).map(p => String(p.id)));
        selected = [...new Set(saved.ids.map(String))].filter(id => available.has(id)).slice(0, 5);
      }
    } catch { /* no saved browser plan */ }
    rolloverChoice = { key, mode: 'redraft', selected, error: '' };
  }
  return rolloverChoice;
}
function rolloverRecord(t) {
  return esc(t.w || 0) + '-' + esc(t.l || 0) + (Number(t.t) > 0 ? '-' + esc(t.t) : '');
}
function rolloverArchives(R) {
  const list = R.archives || [];
  if (!list.length) return '';
  return '<section class="card rollover" id="rolloverArchives"><h3>Previous demo seasons <span class="pill">demo</span></h3>'
    + list.map(a => postSeasonDetails('rollover-archive-' + a.id, esc(a.season) + ' · ' + esc(a.league || 'Demo league'),
      '<h4>Final regular-season standings</h4><table class="rollover-table"><thead><tr><th>Team</th><th class="num">W-L</th><th class="num">PF</th></tr></thead><tbody>'
      + (a.standings || []).map(t => '<tr' + (t.me ? ' class="me"' : '') + '><td>' + esc(t.name) + '</td><td class="num">' + rolloverRecord(t) + '</td><td class="num">' + esc(t.pf ?? '—') + '</td></tr>').join('')
      + '</tbody></table><h4 class="rollover-sub">Your final roster</h4><p>' + (a.roster || []).map(p => esc(p.name) + ' (' + esc(p.pos) + (p.starter ? '' : ', bench') + ')').join(', ') + '</p>'
      + ((a.finals || []).length ? postSeasonDetails('rollover-finals-' + a.id, 'Saved final results (' + a.finals.length + ')',
        '<table class="rollover-table"><thead><tr><th>Week</th><th>Opponent</th><th class="num">You – opp</th></tr></thead><tbody>'
        + a.finals.map(f => '<tr><td>' + esc(f.week) + '</td><td>' + esc(f.opp) + '</td><td class="num">' + esc(f.mePts ?? '—') + '–' + esc(f.oppPts ?? '—') + '</td></tr>').join('')
        + '</tbody></table>') : '')
      + '<div class="offseason-controls"><button type="button" class="btn" data-rollover="download" data-id="' + esc(a.id) + '">Download ' + esc(a.season) + ' archive</button></div>'
    )).join('') + '</section>';
}
function rolloverCard() {
  const R = S && S.rollover;
  if (!R) return '';
  if (R.status === 'upcoming') {
    return '<section class="card rollover" id="rolloverPlan"><h3>Start ' + esc(R.to) + ' when you approve <span class="pill">demo</span></h3>'
      + '<div class="conf">Your ' + esc(R.from) + ' demo league stays saved through the offseason and preseason. When the ' + esc(R.to)
      + ' NFL regular season starts, the app will ask whether to redraft, keep selected players, or keep all previous teams. Your previous season will be archived before anything changes.</div></section>'
      + rolloverArchives(R);
  }
  if (R.status !== 'pending') return rolloverArchives(R);
  const U = rolloverState(R);
  const disabled = rolloverBusy ? ' disabled' : '';
  const modes = [
    ['redraft', 'Redraft all teams', 'Draft 10 new demo teams using ' + esc(R.to) + ' projections and draft rankings.'],
    ['keepers', 'Keep 1–5 players and draft the rest', 'Each rival keeps the same number of players from its own previous roster. Keepers replace early draft picks.'],
    ['continue', 'Keep all previous teams', 'Every team keeps its previous roster, with new lineups, a fresh waiver budget and new standings.']
  ];
  let h = '<section class="card rollover" id="rolloverPlan"><h3>Start your ' + esc(R.to) + ' demo season <span class="pill">awaiting approval</span></h3>'
    + '<p>The ' + esc(R.to) + ' NFL regular season has started. Your demo league is still on ' + esc(R.from)
    + ', and league moves are paused. Approving saves the entire previous season in an archive, restores your $100 waiver budget and retires previous auto-swap guards.</p>';
  if (R.week > 1) h += '<p class="conf">You are starting in Week ' + esc(R.week) + '. Earlier weeks of ' + esc(R.to) + ' will not be played by this demo league.</p>';
  if (R.unavailable) h += '<p class="offseason-warn">' + esc(R.unavailable) + '</p>';
  h += '<fieldset class="rollover-modes"><legend>How should the new season start?</legend>'
    + modes.map(m => '<label class="rollover-option"><input type="radio" name="rolloverMode" data-rollover-mode value="' + m[0] + '"' + (U.mode === m[0] ? ' checked' : '') + disabled
      + '><span><b>' + m[1] + '</b><small>' + m[2] + '</small></span></label>').join('') + '</fieldset>';
  if (U.mode === 'keepers') {
    h += '<fieldset class="rollover-keepers"><legend>Keepers (' + U.selected.length + '/5)</legend><div class="rollover-player-grid">'
      + ((R.keepable || []).length ? R.keepable.map(p => '<label class="rollover-option"><input type="checkbox" data-rollover-keeper="' + esc(p.id) + '"'
        + (U.selected.includes(String(p.id)) ? ' checked' : '') + (rolloverBusy || (!U.selected.includes(String(p.id)) && U.selected.length >= 5) ? ' disabled' : '')
        + '><span>' + esc(p.name) + '<small>' + esc(p.pos) + ' · ' + esc(p.team || '') + '</small></span></label>').join('') : '<p>No previous players are available as keepers.</p>')
      + '</div></fieldset>';
  }
  const blocked = rolloverBusy || (U.mode === 'keepers' && !U.selected.length) || (U.mode !== 'continue' && !!R.unavailable);
  h += '<div class="offseason-controls"><button type="button" class="btn primary" data-rollover="approve"' + (blocked ? ' disabled' : '') + '>'
    + (rolloverBusy ? 'Starting ' + esc(R.to) + '…' : 'Approve and start ' + esc(R.to)) + '</button>'
    + '<button type="button" class="btn" data-go="league">Import a league instead</button></div>';
  if (U.error) h += '<p class="offseason-warn" role="alert">' + esc(U.error) + '</p>';
  return h + '</section>';
}
function rolloverToday() {
  const R = S.rollover;
  const starters = S.roster?.starters || [], bench = S.roster?.bench || [];
  return '<div class="grid" style="gap:16px">' + rolloverCard()
    + '<section class="card rollover"><h3>Your saved ' + esc(R.from) + ' team</h3><p>'
    + [...starters.map(x => x.player), ...bench].filter(Boolean).map(p => esc(p.name) + ' (' + esc(p.pos) + ')').join(', ')
    + '</p><div class="conf">Scoring remains ' + esc(({ pts_ppr: 'PPR', pts_half_ppr: 'Half-PPR', pts_std: 'Standard' })[S.scoring] || S.scoring) + '.</div></section>'
    + rolloverArchives(R) + '</div>';
}
document.addEventListener('change', e => {
  const t = e.target;
  if (!t || !t.matches || !S?.rollover || S.rollover.status !== 'pending' || rolloverBusy) return;
  const U = rolloverState(S.rollover);
  let focus = '';
  if (t.matches('[data-rollover-mode]')) { U.mode = t.value; focus = '[data-rollover-mode][value="' + U.mode + '"]'; }
  else if (t.matches('[data-rollover-keeper]')) {
    const id = String(t.dataset.rolloverKeeper);
    if (t.checked && !U.selected.includes(id) && U.selected.length < 5) U.selected.push(id);
    if (!t.checked) U.selected = U.selected.filter(x => x !== id);
    focus = '[data-rollover-keeper]';
    U.focusKeeper = id;
  } else return;
  U.error = '';
  render();
  const items = [...document.querySelectorAll(focus)];
  const target = items.length === 1 ? items[0] : items.find(x => x.dataset.rolloverKeeper === U.focusKeeper);
  if (target && target.focus) target.focus({ preventScroll: true });
});
document.addEventListener('click', async e => {
  const b = e.target.closest?.('[data-rollover]');
  if (!b || b.disabled) return;
  if (b.dataset.rollover === 'download') {
    try {
      const a = await api('/api/league/archives?id=' + encodeURIComponent(b.dataset.id));
      const url = URL.createObjectURL(new Blob([JSON.stringify(a, null, 2)], { type: 'application/json' }));
      const link = document.createElement('a');
      link.href = url; link.download = 'autopilot-ff-demo-' + a.season + '.json';
      document.body.appendChild(link); link.click(); link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) { toast(err.message); }
    return;
  }
  if (b.dataset.rollover !== 'approve' || rolloverBusy || S?.rollover?.status !== 'pending') return;
  const R = S.rollover, U = rolloverState(R);
  if (!confirm('Archive your ' + R.from + ' demo season and start ' + R.to + '?')) return;
  rolloverBusy = true; U.error = ''; render();
  try {
    const r = await api('/api/league/rollover', { method: 'POST', body: JSON.stringify({
      approved: true, from: R.from, to: R.to, token: R.token, mode: U.mode, ...(U.mode === 'keepers' ? { keepers: U.selected } : {})
    }) });
    const dm = S.demoMode;
    S = r.state; if (S && S.demoMode == null) S.demoMode = dm;
    rolloverChoice = null;
    toast(r.warning || r.note);
  } catch (err) {
    U.error = err.message;
    try { const fresh = await api('/api/state'); if (fresh?.rollover?.status !== 'pending') { S = fresh; toast(err.message); } } catch { /* keep the error visible */ }
  } finally { rolloverBusy = false; render(); }
});
