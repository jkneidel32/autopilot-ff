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
    ${s.deadlineNote && pending && !s.tradeClosed && !s.seasonDoneNow ? `<div class="po-line">⏳ ${esc(s.deadlineNote)}</div>` : '' /* cycle 177 */}
    ${s.seasonDoneNow ? '' : `${s.flip && pending ? `<div class="flip">↻ ${esc(s.flip)}</div>` : ''}`}
    <details><summary>Why? ${s.reasons.length} reasons</summary><ul>${s.reasons.map(r => `<li>${esc(r)}</li>`).join('')}</ul></details>
    <div class="actions">${pending && s.seasonDoneNow ? `<span class="status">🏁 ${esc(s.seasonDoneNote || "All your starters have kicked off in the final week, so this move can't help anymore")}</span>${s.staged ? `<button class="btn no" data-unstage="${esc(s.id)}" title="Remove this staged card from Today without recording a rejection">✕ Unstage</button>` : `<button class="btn no" data-act="reject" data-id="${s.id}">✕ Dismiss</button>`}` /* cycle 207 (#105) */
      : pending && s.dropLockedNow ? `<span class="status">🔒 ${esc(s.dropClock?.name || 'The drop')}'s game already kicked off, so he can't be dropped and this pairing can't be approved; the next run re-checks it</span>${s.staged ? `<button class="btn no" data-unstage="${esc(s.id)}" title="Remove this staged card from Today without recording a rejection">✕ Unstage</button>` : `<button class="btn no" data-act="reject" data-id="${s.id}">✕ Dismiss</button>`}` /* cycle 170 + 197 */
      : pending && s.tradeClosed ? `<span class="status">🔒 ${esc(s.deadlineNote || 'Trade deadline passed')}</span><button class="btn no" data-act="reject" data-id="${s.id}">✕ Dismiss</button>` /* cycle 177 */
      : pending && s.lockedNow ? `<span class="status">🔒 ${s.type === 'injury' ? 'His game already kicked off, so this guard can\'t fire' : 'Game already kicked off, so this swap can\'t count'}</span>${s.staged ? `<button class="btn no" data-unstage="${esc(s.id)}" title="Remove this staged card from Today without recording a rejection">✕ Unstage</button>` : `<button class="btn no" data-act="reject" data-id="${s.id}">✕ Dismiss</button>`}`
      : pending ? `<button class="btn ok" data-act="approve" data-id="${s.id}">✓ ${approveLbl}</button>${s.staged ? `<button class="btn no" data-unstage="${esc(s.id)}" title="Remove this staged card from Today without recording a rejection">✕ Unstage</button>` : `<button class="btn no" data-act="reject" data-id="${s.id}">✕ Reject</button>`}`
      : `<span class="status ${s.status}">${s.locked ? '🔒 Locked' : s.status === 'approved' ? '✓ Approved' : '✕ Rejected'}</span><span class="result">· ${esc(s.result || '')} ${s.decidedAt ? '· ' + et(s.decidedAt) : ''}</span>`}</div>
  </div>`;
}

function activityRun(r, full) {
  return `<div class="run"><div class="when">${/^(scheduled|caught up on start)/.test(r.trigger) ? '🌙' : '▶'} ${esc(r.trigger)} run <small>${et(r.startedAt)} · ${((r.finishedAt - r.startedAt) / 1000).toFixed(1)}s</small></div>
  <div class="feed">${r.steps.map(s => `<div class="fitem"><div class="ic">${s.icon}</div><div class="tx">${esc(s.text)}${full && s.detail ? `<small>${esc(s.detail)}</small>` : ''}</div></div>`).join('')}</div></div>`;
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

const V = {
  today() {
    const pend = byDeadline(S.suggestions.filter(s => s.status === 'pending')), done = S.suggestions.filter(s => s.status !== 'pending');
    const gain = pend.filter(s => s.type === 'lineup').reduce((a, s) => a + (s.delta || 0), 0);
    return `<div class="grid" style="gap:16px">
      <div class="card hero">
        <div class="side-t"><b>${esc(S.me.name)}</b><div class="rec">${S.me.record.w}-${S.me.record.l} · ${S.league.demo ? 'demo record' : PL() + ' record'}</div>${heroPts(S.live?.me, S.me.proj, 'projected (your current lineup)')}</div>
        <div class="vs"><div class="prob">${S.live ? (S.live.final ? 'Final*' : 'Live win probability*') : 'Win probability*'}</div><div style="font-size:28px;font-weight:800">${wpNow() == null ? '—' : wpNow() + '%'}</div><div class="bar"><i style="width:${wpNow() || 0}%"></i></div>${S.winIf ? `<div class="win-if" title="Same heuristic as the win probability, with the pending start/sit swaps applied. Nothing changes until you approve.">→ ${esc(S.winIf.text)}${S.winIf.ids?.length ? ` <button class="btn ok win-if-go" id="winIfBtn" title="Approves only these start/sit cards, after you confirm${S.winIf.items?.length ? ': ' + esc(S.winIf.items.map(i => i.title + (i.confidence ? ' (' + i.confidence + ')' : '')).join('; ')) : ''}. Waiver, trade and guard cards still need their own tap.">✓ Approve ${S.winIf.ids.length === 1 ? 'it' : S.winIf.ids.length === 2 ? 'both' : 'all ' + S.winIf.ids.length}</button>` : '' /* cycle 167 */}</div>` : '' /* cycle 166 */}<div class="prob" style="margin-top:6px">Week ${S.week} · ${esc(S.scoring.replace('pts_', '').replace('_', '-').toUpperCase())}</div></div>
        ${S.opponent ? `<div class="side-t right"><b>${esc(S.opponent.name)}</b><div class="rec">${S.opponent.record.w}-${S.opponent.record.l} · ${S.league.demo ? 'demo opponent' : 'this week\'s opponent'}</div>${heroPts(S.live?.opp, S.opponent.proj, 'projected (optimal)')}</div>` : `<div class="side-t right"><b>No matchup</b><div class="rec">${PL()} has no Week ${S.week} opponent for you (bye or season over)</div></div>`}
        ${S.playoff && S.playoff.status !== 'over' ? `<div class="playoff-line" title="${esc(S.playoff.note || '')}">${S.playoff.status === 'clinched' ? '🏆' : S.playoff.status === 'eliminated' ? '📉' : '🎯'} <b>Playoff picture${S.playoff.demo ? ' (demo records)' : ''}:</b> ${esc(S.playoff.text)}</div>` : '' /* cycle 174 */}
        ${S.playoff?.bracket?.text ? `<div class="playoff-line">${S.playoff.bracket.round === 'consolation' ? '🥉' : '🏆'} ${esc(S.playoff.bracket.text)}${S.playoff.bracket.demo ? ' <span class="conf">(demo bracket)</span>' : ''}</div>` : '' /* cycle 176 */}
        ${S.live?.need ? `<div class="need-line">${S.live.need.icon} ${esc(S.live.need.text)}</div>` : '' /* cycle 123 */}
      </div>
      ${S.lastWeek && !liveStarted() ? `<div class="card last-week" style="padding:10px 16px"><b>Week ${S.lastWeek.week} final:</b> ${esc(S.lastWeek.me.name)} ${S.lastWeek.me.pts}, ${esc(S.lastWeek.opp.name)} ${S.lastWeek.opp.pts} <span class="pill ${S.lastWeek.result === 'won' ? 'in' : ''}">you ${S.lastWeek.result}</span> <span class="conf">Sleeper final stats on the lineup you played</span></div>` : ''}
      ${changesBanner()}
      ${gameDayCard()}
      ${S.earlyLocks && S.earlyLocks.firstAt > Date.now() ? `<div class="card early-locks" style="padding:10px 16px" title="Kickoffs from the free ESPN scoreboard; your roster from this league">🔒 <b>Early locks this week:</b> ${esc(S.earlyLocks.text)}</div>` : '' /* cycle 179 */}
      ${S.roleOpenings && S.roleOpenings.text ? `<div class="card role-openings" style="padding:10px 16px" title="Injury feed + news notes vs Sleeper weekly projections: Sleeper often keeps the old depth chart for a day or two after a starter's status changes. Context only, no projection is changed.">📈 <b>Role opening:</b> ${esc(S.roleOpenings.text)}</div>` : '' /* cycle 183 */}
      ${S.depthChartSummary && S.depthChartSummary.text && !(S.live && S.live.final) ? `<div class="card depth-alerts" style="padding:10px 16px" title="ESPN depth charts + merged injury feed vs Sleeper weekly projections. Context only: no projection is changed.">📋 <b>Next man up:</b> ${esc(S.depthChartSummary.text)} <a href="#news" style="margin-left:6px;white-space:nowrap">Injuries &amp; News →</a>${(S.depthChartAlerts || []).filter(a => (a.stage || (a.staged && a.stagedId)) && (S.depthChartSummary.items || []).some(i => String(i.nextUp?.sleeperId) === String(a.nextUp?.sleeperId))).map(a => a.staged ? ` <button class="btn no" data-unstage="${esc(a.stagedId)}" title="Remove this staged card from Today without recording a rejection" style="margin-left:6px;padding:2px 8px;font-size:12px">✕ Unstage ${esc(a.nextUp.name)}</button>` : ` <button class="btn ok" data-stage="${esc(a.stage.addId)}" title="${esc('Adds a pending ' + (a.stage.freeAgent ? 'free-agent card (no bid): ' : 'waiver card: ') + a.stage.title + '. Nothing changes until you approve it on Today')}" style="margin-left:6px;padding:2px 8px;font-size:12px">+ Stage ${esc(a.nextUp.name)}${a.stage.drop ? ' (drop ' + esc(a.stage.drop) + ')' : ''}</button>`).join('')}</div>` : '' /* cycle 193 + 194 stage buttons */}
      ${S.trackRecord && !liveStarted() ? `<div class="card track-record" style="padding:10px 16px" title="Graded on Sleeper final stats: each start/sit or waiver card as it stood when its game locked, vs the other option on the card. Trades and watch cards are not graded.">📈 <b>Agent track record:</b> ${esc(S.trackRecord.text)}</div>` : '' /* cycle 180 */}
      ${practiceStatusCard()}
      <div class="kpis">
        <div class="kpi"><b>${pend.filter(s => !s.seasonDoneNow).length}</b><span>suggestions awaiting you</span></div>
        <div class="kpi"><b class="in">+${gain.toFixed(1)}</b><span>proj pts if you approve start/sits</span></div>
        <div class="kpi"><b>${S.me.optimalProj}</b><span>optimal lineup projection</span></div>
        <div class="kpi"><b>${S.league.faab == null ? '—' : '$' + S.league.faab}</b><span>${S.league.faab == null ? 'no FAAB (rolling waivers)' : S.league.demo ? 'FAAB remaining (demo)' : 'FAAB remaining'}</span></div>
      </div>
      <div class="grid g2">
        <div class="card"><h3>Daily suggestions <span class="pill">${S.llm ? 'LLM: ' + esc(S.llm) : 'rules-v0 · $0'}</span></h3>
          ${actByStrip(pend)}${pend.length ? pend.map(suggCard).join('') : `<div class="empty">🎉 Inbox zero. Your lineup is optimized — the agent will check again overnight.</div>`}
          ${done.length ? `<details style="margin-top:8px"><summary>History (${done.length})</summary><div style="margin-top:10px">${done.map(suggCard).join('')}</div></details>` : ''}
        </div>
        <div class="grid" style="align-content:start">
          <div class="card"><h3>Agent activity <a data-go="agent">full log →</a></h3>${S.activity[0] ? activityRun(S.activity[0], false) : '<div class="empty">No runs yet</div>'}</div>
          <div class="card"><h3>Your injury report</h3>${injMine()}</div>
          <div class="card"><h3>Auto-swap guards <span class="pill">armed by you</span></h3>${guardsCard()}</div>
          ${digestCard()}
        </div>
      </div>
      <div class="conf">* Win probability and "value" are transparent heuristics (logistic on projected-point margin; value = 55% season PPG + 45% Sleeper weekly projection). Projections come from Sleeper's free projections feed.</div>
    </div>`;
  },
  roster() {
    const mu = (p) => { const m = p?.matchup; if (!m) return ''; const b = []; if (p.pos === 'DEF') { if (m.oppImplied != null) b.push(`${esc(m.opp)} implied ${m.oppImplied} pts (fewer is better)`); } else if (m.implied != null) b.push(`team implied ${m.implied} pts`); if (m.dvpRank != null) { const o = (n) => n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th'); b.push(`${esc(m.opp)} allows ${m.dvpRank <= m.dvpTeams / 2 ? o(m.dvpRank) + '-most' : o(m.dvpTeams - m.dvpRank + 1) + '-fewest'} ${esc(p.pos)} pts`); } return b.length ? `<small style="display:block;color:var(--mut)">${b.join(' · ')}</small>` : ''; };
    const row = (slot, p) => `<tr><td class="slot">${slot}</td><td>${plCell(p)}${prChip(p)}</td><td class="hide-sm">${p?.game ? esc(p.game.name) + `<small style="display:block;color:var(--mut)">${et(new Date(p.game.date).getTime(), { month: undefined, day: undefined, weekday: 'short' })}${p.game.indoor ? ' · dome' : ''}</small>${mu(p)}` : p?.bye ? 'BYE' : ''}${poRow(p)}</td><td class="num">${p ? p.ppg : ''}</td><td class="num"><b>${p ? p.proj : ''}</b></td></tr>`;
    const head = `<tr><th>Slot</th><th>Player</th><th class="hide-sm">Game</th><th class="num">PPG</th><th class="num">Proj</th></tr>`;
    return `<div class="grid g2"><div class="card"><h3>Starters <span class="pill">${S.me.proj} proj</span></h3><table>${head}${S.roster.starters.map(s => row(s.slot, s.player)).join('')}</table>
      <h3 style="margin-top:20px">Bench</h3><table>${head}${S.roster.bench.map(p => row('BN', p)).join('')}</table>${(S.roster.parked || []).length ? `<h3 style="margin-top:20px">Taxi / IR <span class="pill">not startable until moved in ${PL()}</span></h3><table>${head}${S.roster.parked.map(p => row(p.parked, p)).join('')}</table>` : ''}</div>
      <div class="grid" style="align-content:start"><div class="card"><h3>Pending for your roster</h3>${S.suggestions.filter(s => s.status === 'pending' && !s.seasonDoneNow).map(s => `<div class="fitem" style="margin-bottom:8px"><span class="tag t-${s.type}">${TYPE[s.type]}</span><div class="tx">${esc(s.title)}</div></div>`).join('') || '<div class="empty">Nothing pending</div>'}
      <button class="btn" data-go="today" style="margin-top:8px">Review on Today →</button></div>
      <div class="card"><h3>Data notes</h3><div class="conf">PPG & projections: Sleeper (${esc(S.scoring)}). Injury tags: Sleeper. Kickoffs/odds: ESPN. ${S.roster.starters.some(x => x.player?.playoffSched) ? '🏆 Playoff weeks: ESPN schedule; ▲ soft / ▼ tough = the 8 defenses allowing the most / fewest points to that position this season (Sleeper stats). Context only, picks don\'t use it. ' : ''}${S.league.demo ? 'Roster is a demo draft by Sleeper ADP; your starting lineup began "set by season PPG" (how many managers leave it), so the agent has real start/sit work against this week\'s projections and news.' : `Roster and lineup are your real ${PL()} team (read-only, synced ${S.league.syncedAt ? et(S.league.syncedAt) : '—'}). Make approved moves in the ${PL()} app; the next sync picks them up.`}</div></div></div></div>`;
  },
  league() {
    const tag = S.league.demo ? '<span class="pill">demo</span>' : `<span class="pill in">${PL()}</span>`;
    return `${connectCard()}<div class="grid g2" style="margin-top:16px"><div class="card"><h3>Standings ${tag}</h3><table><tr><th>#</th><th>Team</th><th class="num">W-L</th><th class="num">PF</th><th class="num hide-sm">Wk ${S.week} proj</th>${S.playoff?.oddsByTeam ? '<th class="num" title="Estimated chance of a top-' + S.playoff.spots + ' finish">Playoff %</th>' : ''}</tr>
      ${S.standings.map((t, i) => `<tr class="${t.me ? 'me' : ''}"><td>${i + 1}</td><td><b>${esc(t.name)}</b><small style="display:block;color:var(--mut)">${esc(t.manager)}</small></td><td class="num">${t.w}-${t.l}</td><td class="num">${t.pf}</td><td class="num hide-sm">${t.proj}</td>${S.playoff?.oddsByTeam ? `<td class="num">${poPct(S.playoff.oddsByTeam[t.id])}</td>` : ''}</tr>`).join('')}</table>${S.standingsNote ? `<div class="conf" style="margin-top:8px">${esc(S.standingsNote)}</div>` : '' /* cycle 178 */}${S.playoff?.bracket?.text ? `<div class="conf" style="margin-top:8px"><b>${S.playoff.bracket.demo ? 'Demo bracket' : 'Playoffs'}:</b> ${esc(S.playoff.bracket.text)}${S.playoff.bracket.demo ? ' Seeds by wins, then points for; top 4 of 10 (ESPN standard): Week 15 semifinals 1 v 4 and 2 v 3, Week 16 final and 3rd place.' : ''}</div>` : '' /* cycle 176 */}${S.playoff && S.playoff.status !== 'over' ? `<div class="conf" style="margin-top:8px"><b>Playoff picture:</b> ${esc(S.playoff.text)}${S.playoff.demoDefault ? ' Demo league uses ESPN\'s standard setup: top 4 of 10 after a 14-week regular season.' : ''} ${esc(S.playoff.note || '')}</div>` : '' /* cycle 174 */}</div>
      <div class="card"><h3>Week ${S.week} matchups ${tag}</h3><table>${S.matchups.length ? '' : '<tr><td class="mut">No matchups this week</td></tr>'}${S.matchups.map(m => `<tr class="${m.mine ? 'me' : ''}"><td>${esc(m.a)}<br><b>${m.aProj}</b></td><td style="color:var(--mut);text-align:center">${m.label ? `<small style="display:block">${esc(m.label)}</small>` : '' /* cycle 176 */}vs</td><td class="num">${esc(m.b)}<br><b>${m.bProj}</b></td></tr>`).join('')}</table>
      <div class="conf" style="margin-top:8px">Projections use each team's optimal lineup of real players. ${S.league.demo ? 'Import your real Sleeper or ESPN league above to replace this.' : `Teams, records and matchups come from your ${PL()} league.`}</div></div></div>`;
  },
  news() {
    const nmu = (S.depthChartAlerts || []).length ? `<div class="card" style="margin-bottom:16px"><h3>Next man up <span class="pill">ESPN depth charts · live</span></h3><p class="mut" style="margin:0 0 8px">Starters who are Out/Doubtful/IR or Questionable + DNP and the next healthy backup on ESPN's depth chart. Projections below the starter floor may still lag the role change; stage any available confirmed starter or projection-lagged free agent for approval on Today.</p><table><tr><th>Team</th><th>Starter(s) at risk</th><th>Next man up</th><th class="num">Proj / lag</th></tr>${S.depthChartAlerts.map(a => `<tr class="${a.mine || a.starterMine ? 'me' : ''}"${a.started ? ' style="opacity:.6"' : ''}><td><b>${esc(a.team)}</b> <span class="pill">${esc(a.pos)}</span> <span class="inj ${a.riskTier === 'confirmed' ? 'Out' : 'Questionable'}">${a.riskTier === 'confirmed' ? 'Out' : 'Watch'}</span>${a.started ? ' <span class="pill">started</span>' : ''}</td><td>${esc(a.chainText)}${a.starterMine ? ' <span class="mine">YOUR STARTER</span>' : ''}</td><td><b>${esc(a.pos)}${esc(a.nextUp.rank)} ${esc(a.nextUp.name)}</b>${a.nextUp.practice === 'DNP' ? ' <span class="inj Questionable" title="Did Not Participate in practice this week (official NFL practice report) — one-click staging paused until he practices">DNP</span>' : ''}${a.mine ? ' <span class="mine">YOUR PLAYER</span>' : a.onCard ? ' <span class="pill in">On pending card</span>' : a.available ? ' <span class="in">FA in your league</span>' : ' <span class="mut">rostered</span>'}${a.staged ? (a.stagedId ? ` <a href="#today" class="pill in" style="text-decoration:none" title="Review your staged card on Today">📋 Staged by you →</a> <button class="btn no" data-unstage="${esc(a.stagedId)}" title="Remove this staged card from Today without recording a rejection" style="margin-left:4px;padding:2px 8px;font-size:12px">✕ Unstage</button>` : ' <span class="pill in">Staged by you</span>') : a.stage ? ` <button class="btn ok" data-stage="${esc(a.stage.addId)}" title="${esc('Adds a pending ' + (a.stage.freeAgent ? 'free-agent card (no bid): ' : 'waiver card: ') + a.stage.title + '. Nothing changes until you approve it on Today')}" style="margin-left:6px;padding:2px 8px;font-size:12px">+ Stage ${a.stage.freeAgent ? 'free-agent add' : 'waiver claim'}${a.stage.drop ? ' (drop ' + esc(a.stage.drop) + ')' : ''}</button>` : '' /* cycle 194 + 195 */}</td><td class="num conf">${a.nextUp.projectionLag === true ? `<span class="pill hi-total">${esc(a.lagText)}</span>` : esc(a.lagText)}</td></tr>`).join('')}</table></div>` : '';
    return `${nmu}<div class="grid g2"><div class="card"><h3>Injury wire <span class="pill">Sleeper + ESPN · live tags</span></h3><table><tr><th>Player</th><th>Status</th><th class="num hide-sm">Updated</th></tr>
      ${S.injuries.map(p => `<tr class="${p.mine ? 'me' : ''}"><td>${plCell(p, (p.injuryBody ? ' · ' + esc(p.injuryBody) : '') + (p.pending ? (p.carryOver ? ' · last game\'s tag, practiced this week; no game status yet' : ' · no status yet this week (ESPN placeholder)') : p.staleTag ? ' · stale Sleeper Out, now: ' + esc(p.injury || 'Active') : ''))}${p.newsRow ? newsNote(p.newsRow) : ''}</td><td>${badge(p)} ${p.mine ? '<span class="mine">YOUR PLAYER</span>' : ''}${p.practiceChip ? wirePrac(p.practiceChip) : ''}</td><td class="num hide-sm conf">${p.newsUpdated ? et(p.newsUpdated) : ''}</td></tr>`).join('')}</table></div>
      <div class="grid" style="align-content:start"><div class="card"><h3>Trending adds (24h) <span class="pill">Sleeper</span></h3>${(n => n ? `<p class="mut" style="margin:0 0 6px">${n} already played this week, listed last: ${S.trending.some(t => t.played && t.played.finalWeek) ? `Week ${Number(S.week)} is the final week of your fantasy season, so an add can't help anymore.` : `an add helps from Week ${Number(S.week) + 1}.`}</p>` : '')(S.trending.filter(t => t.played).length)}<table>${S.trending.map(t => `<tr${t.played ? ' class="played" style="opacity:.6"' : ''}><td>${t.rank}</td><td>${plCell(t, t.played ? ` · <span class="pill" title="${esc(t.played.note)}">${esc(t.played.pill)}</span>` : '')}</td><td class="num conf">+${t.count.toLocaleString()}<br>${t.available ? `<span class="in">${t.played ? (t.played.finalWeek ? 'FA · final week, already played' : 'FA · for Week ' + (Number(S.week) + 1)) : 'FA in your league'}</span>` : 'rostered'}</td></tr>`).join('')}</table></div>
      <div class="card"><h3>News on your players <span class="pill">ESPN · matched by player id</span></h3>${(S.playerNews || []).length ? `<div class="feed">${S.playerNews.map(n => `<div class="fitem"><div class="ic">🗞️</div><div class="tx"><span class="mine">${esc(n.players.join(', '))}</span> <a href="${esc(n.link)}" target="_blank" rel="noopener">${esc(n.headline)}</a><small>${n.published ? et(Date.parse(n.published)) : ''}${n.type ? ' · ' + esc(n.type) : ''}</small></div></div>`).join('')}</div>` : '<div class="empty">No ESPN stories tagged with your players right now</div>'}</div>
      <div class="card"><h3>NFL headlines <span class="pill">ESPN RSS</span></h3><div class="feed">${S.news.map(n => `<div class="fitem"><div class="ic">📰</div><div class="tx"><a href="${esc(n.link)}" target="_blank" rel="noopener">${esc(n.title)}</a>${n.mentions.length ? ` <span class="mine">· ${esc(n.mentions.join(', '))}</span>` : ''}<small>${esc(n.description)}</small></div></div>`).join('')}</div></div></div></div>`;
  },
  agent() {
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
    if (!T) { loadTR(); return '<div class="card"><div class="empty">Grading the agent against real results (Sleeper weekly stats)…</div></div>'; }
    if (T.error) return `<div class="card"><div class="empty">Couldn't load the track record: ${esc(T.error)}</div></div>`;
    const D = T.decisions, sm = D.summary, nxt = `after Week ${T.week}'s Monday night game`;
    const dec = sm.count ? `<div class="kpis" style="margin-bottom:12px;grid-template-columns:repeat(3,1fr)"><div class="kpi"><b>${sm.pct ?? '—'}%</b><span>start/sit calls right (${sm.right} of ${sm.count})</span></div><div class="kpi"><b>${sm.gainedByApproving >= 0 ? '+' : ''}${sm.gainedByApproving}</b><span>pts gained by approving</span></div><div class="kpi"><b>${sm.leftByRejecting >= 0 ? '+' : ''}${sm.leftByRejecting}</b><span>pts you'd have gained on calls you rejected</span></div></div>
      <table><tr><th>Wk</th><th>Call</th><th class="num">Start</th><th class="num">Sit</th><th>You</th></tr>${D.graded.map(g => `<tr><td>${g.week}</td><td>Start <b>${esc(g.inName)}</b> over ${esc(g.outName)} <span class="pill ${g.verdict === 'right' ? 'in' : g.verdict === 'wrong' ? 'out' : ''}">${g.verdict === 'right' ? '✓ right' : g.verdict === 'wrong' ? '✗ wrong' : 'push'}</span></td><td class="num">${g.inPts}</td><td class="num">${g.outPts}</td><td>${g.status === 'approved' ? 'approved' : 'rejected'}</td></tr>`).join('')}</table>`
      : `<div class="empty">No graded start/sit calls yet. ${D.waiting.length ? `${D.waiting.length} decision${D.waiting.length > 1 ? 's' : ''} from Week ${T.week} will be graded ${nxt}.` : `Approve or reject a start/sit card and it gets graded ${nxt}.`}</div>`;
    const K = T.skips, ks = K?.summary; // cycle 99: waiver adds the agent skipped, graded
    const sk = !K ? '' : ks.count ? `<div class="kpis" style="margin-bottom:12px;grid-template-columns:repeat(2,1fr)"><div class="kpi"><b>${ks.pct ?? '—'}%</b><span>skips that were right (${ks.right} of ${ks.count}: the player you kept scored as much)</span></div><div class="kpi"><b>${ks.missedPts}</b><span>pts the missed adds outscored the player you kept (bench backups for stash skips, so not lineup points)</span></div></div>
      <table><tr><th>Wk</th><th>Skipped add</th><th class="num">Add</th><th class="num">Kept</th></tr>${K.graded.slice(0, 12).map(g => `<tr><td>${g.week}</td><td><b>${esc(g.add.name)}</b> vs ${esc(g.vs.name)} <span class="pill ${g.verdict === 'right' ? 'in' : 'out'}">${g.verdict === 'right' ? '✓ right to skip' : '✗ missed'}</span><small class="conf" style="display:block">${g.kind === 'bye' ? `🛌 ${esc(g.why)}; graded on Week ${g.gradeWeek} points, his first week back` : `${esc(g.why)}; proj ${g.add.proj} vs ${g.vs.proj}`}</small></td><td class="num">${g.addPts}</td><td class="num"><b>${g.vsPts}</b></td></tr>`).join('')}</table>${K.graded.length > 12 ? `<p class="conf">+${K.graded.length - 12} more</p>` : ''}${K.waitingBye ? `<p class="conf">${skWait(K, T.week).trim()}</p>` : ''}`
      : `<div class="empty">No graded skips yet.${skWait(K, T.week)}</div>`;
    const LW = T.lastWeek;
    const lw = LW ? `<div class="kpis" style="margin-bottom:12px;grid-template-columns:repeat(3,1fr)"><div class="kpi"><b>${LW.pickPts}</b><span>pts from ${LW.basis === 'played' ? 'the lineup you played' : "the projections' lineup"}</span></div><div class="kpi"><b>${LW.bestPts}</b><span>best possible in hindsight</span></div><div class="kpi"><b>${LW.captured ?? '—'}%</b><span>of the max captured</span></div></div>
      <table><tr><th>Slot</th><th>Player</th><th class="num">Proj</th><th class="num">Actual</th></tr>${LW.lineup.map(r => `<tr><td>${esc(r.slot)}</td><td>${esc(r.name)} ${r.best ? '' : '<span class="pill out">not in best lineup</span>'}</td><td class="num">${r.proj}</td><td class="num"><b>${r.act}</b></td></tr>`).join('')}</table>
      ${LW.benchedBoomers.length ? `<p class="conf" style="margin-top:8px">Should have started: ${LW.benchedBoomers.map(p => `${esc(p.name)} (${p.act} pts, proj ${p.proj})`).join(', ')}.</p>` : `<p class="conf" style="margin-top:8px">${LW.basis === 'played' ? 'You played' : 'The projections picked'} the best possible lineup from this roster.</p>`}
      <p class="conf">${LW.basis === 'played' ? `Your actual Week ${LW.week} lineup and roster, as of the agent's last check that week (${new Date(LW.snapshotAt).toLocaleString('en-US', { weekday: 'short', hour: 'numeric', minute: '2-digit' })}), vs the best lineup in hindsight` : `Uses your current roster with Week ${LW.week} projections and results (from next week on, the lineup you actually played is saved and graded instead)`}; K and DEF included.</p>${LW.final ? `<p class="conf">${LW.final.match ? '✓ ' : ''}${esc(LW.final.line)}</p>` : ''}` : '<div class="empty">No finished week yet.</div>';
    const B = T.calibration.bands, row = (k, lbl) => B[k] ? `<tr><td><b>${lbl}</b></td><td><div class="bar"><i style="width:${B[k].pct || 0}%"></i></div></td><td class="num"><b>${B[k].pct ?? '—'}%</b></td><td class="num conf hide-sm">${B[k].n.toLocaleString()} pairs</td></tr>` : '';
    const cal = `<table><tr><th>Agent confidence</th><th></th><th class="num">Favourite won</th><th class="num hide-sm">Sample</th></tr>${row('High', 'High (gap > 4 pts)')}${row('Medium', 'Medium (1.5-4 pts)')}${row('Low', 'Low (&lt; 1.5 pts)')}</table>
      <p class="conf" style="margin-top:8px">Every same-position pair of players projected ${T.calibration.minProj || 8}+ pts (the calls you actually make) who both played, Weeks 1-${T.week - 1}. A coin flip is 50%. This is why the agent labels small gaps "Low" and calls them close calls instead of forcing a confident pick.</p>${matchupBT(T.matchupBacktest)}`;
    return `<div class="grid g2"><div class="grid" style="align-content:start"><div class="card"><h3>Your start/sit decisions <span class="pill">graded vs actual points</span></h3>${dec}</div>
      ${sk ? `<div class="card"><h3>Waiver adds the agent skipped <span class="pill">graded vs actual points</span></h3>${sk}</div>` : ''}
      <div class="card"><h3>Week ${LW ? LW.week : '—'} on your roster <span class="pill">${LW?.basis === 'played' ? 'your lineup' : 'projections'} vs hindsight</span></h3>${lw}</div></div>
      <div class="grid" style="align-content:start"><div class="card"><h3>How much to trust each confidence label <span class="pill">${T.season} season</span></h3>${cal}</div>
      ${freezeCard(T.freezeAudit)}
      ${gradeCard(T.cardGrades)}
      <div class="card"><h3>Why this matters</h3><div class="conf">ESPN never tells you how its advice turned out. Every call the agent makes is graded here against real Sleeper stats once the games are over, including the ones you rejected.${boardLine(T.boardHistory)} Source: ${esc(T.source)}${T.errors.length ? ` · ⚠️ ${T.errors.length} week(s) unavailable` : ''}.</div></div></div></div>`;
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
  const lbl = { armed: ['Armed', 'in'], fired: ['Fired', 'in'], expired: ['Not needed', ''], moot: ['Not needed', ''], blocked: ['Needs you', 'out'], missed: ['Missed', 'out'] };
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
  $('#eyebrow').textContent = `${S.league.name} · Week ${S.week}, ${S.season} · last agent run ${S.lastRun ? et(S.lastRun) : '—'}`;
  const bn = $('#banner'); bn.classList.toggle('real', !S.league.demo);
  bn.innerHTML = S.league.demo ? '🧪 <b>Demo league:</b> teams, managers, records &amp; matchups are mock data. Players, projections, injuries, trends, schedule &amp; weather are <b>real</b> (Sleeper, ESPN, Open-Meteo). <a data-go="league">Import your Sleeper or ESPN league →</a>'
    : `🔗 <b>Your ${PL()} league:</b> ${esc(S.league.name)} as ${S.league.source === 'espn' ? esc(S.league.teamName || '') : '@' + esc(S.league.username || '')} · synced ${S.league.syncedAt ? et(S.league.syncedAt) : '—'}${S.league.syncError ? ' · ⚠️ last sync failed' : ''}. Read-only: approve here, then make the move in ${PL()}.`;
  $('#view').innerHTML = V[view]();
  document.querySelectorAll('[data-view]').forEach(a => a.classList.toggle('active', a.dataset.view === view));
  $('#sideFoot').innerHTML = `Data: Sleeper · ESPN · Open-Meteo<br>Agent cost today: <b>$0.00</b>${S.demoMode?.on ? '<br>⏸ Scheduled runs paused (demo mode)' : ''}`;
  const dm = $('#demoMode'); if (dm) { dm.classList.toggle('on', !!S.demoMode?.on); dm.title = S.demoMode?.on ? `Demo mode ON: scheduled agent runs paused${S.demoMode.source === 'env DEMO_MODE' ? ' (set by DEMO_MODE env; restart without it to change)' : ''}. Manual "Run agent now" still works.` : 'Demo mode OFF: scheduled runs (3:00 & 9:00 AM ET daily, Thu 5 PM, Sat 9 AM, Sun 11:30 AM) are active. Turn on to freeze cards during a demo.'; $('.lbl', dm).textContent = S.demoMode?.on ? 'Demo mode: ON' : 'Demo mode: off'; }
}
function go(v) { view = v; location.hash = v; render(); window.scrollTo(0, 0); }
document.addEventListener('click', async (e) => {
  const nav = e.target.closest('[data-view],[data-go]'); if (nav) { e.preventDefault(); return go(nav.dataset.view || nav.dataset.go); }
  if (e.target.closest('#digestCopy')) { const t = S.digest?.digest?.text || ''; (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => toast('Digest copied'), () => toast('Copy failed: select the text instead')); return; }
  if (e.target.closest('#guardBtn')) { const g = e.target.closest('#guardBtn'); g.disabled = true;
    try { const r = await api('/api/guards/check', { method: 'POST' }); S = r.state; render(); toast(r.fired ? `🔁 ${r.fired} guard${r.fired > 1 ? 's' : ''} fired: lineup updated` : `🛡️ Checked ${r.checked} guard${r.checked === 1 ? '' : 's'}: no one ruled out, nothing changed`); }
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

function gameDayCard() {
  const g = S.gameDay; if (!g || !g.items?.length) return '';
  return `<div class="card gameday"><h3>🏟️ Game-day plan <span class="pill">${g.live ? 'games underway' : g.firstKick ? 'first kickoff ' + esc(et(g.firstKick, { month: undefined, day: undefined, weekday: 'short' })) : ''}</span></h3>
    <ul>${g.items.map(x => `<li class="${esc(x.level || '')}">${x.icon} ${esc(x.text)}</li>`).join('')}</ul></div>`;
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
