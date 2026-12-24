/*
 * Merit badge Opportunities page (the "Badge finder").
 *
 * Started from the approved Badge finder draft. The draft carried every listing in the page;
 * this version asks the events API (events-api.scoutmasterbucky.com) for one page of results at
 * a time, and for small summaries (calendar colors, green states, map pins) instead of every event.
 */
const root = document.getElementById('opp');
const D = JSON.parse(document.getElementById('opp-data').textContent);
const { badges: BN, states: SP } = D;
const API = (import.meta.env.PUBLIC_EVENTS_API || (location.hostname === 'localhost' ? 'http://localhost:3100' : 'https://events-api.scoutmasterbucky.com')).replace(/\/$/, '');
const BUCKYIMG = '/opportunities/bucky.webp';
const TH = b => `/opportunities/badges/${encodeURIComponent(b)}.webp`;
const $ = (s, r = root) => r.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/* only web links from the API are shown, so a listing can't carry a javascript: link */
const webUrl = u => { try { const p = new URL(u); return /^https?:$/.test(p.protocol) ? p.href : ''; } catch { return ''; } };
const EAGLE = 'camping,citizenship-in-the-community,citizenship-in-the-nation,citizenship-in-the-world,communication,cooking,cycling,emergency-preparedness,environmental-science,family-life,first-aid,hiking,lifesaving,personal-fitness,personal-management,sustainability,swimming'.split(',');
const STN = { ...Object.fromEntries(SP.map(s => [s.a, s.n])), OS: 'Overseas (military)' };

/* ---------- dates ---------- */
const MN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const pd = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const ds = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const addD = (s, n) => { const d = pd(s); d.setDate(d.getDate() + n); return ds(d); };
const TODAY = ds(new Date());
const niceB = s => { const d = pd(s); return `${DN[d.getDay()]}, ${MN[d.getMonth()]} ${d.getDate()}`; };
/* dates more than about 11 months away always carry their year, so March 2028 never reads as March 2027 */
const nice = s => niceB(s) + ((pd(s) - new Date()) / 864e5 > 330 ? ', ' + s.slice(0, 4) : '');
const niceY = s => niceB(s) + ', ' + s.slice(0, 4);
/* every month from this one through the end of 2030, the furthest date listings run */
const MONTHS = (() => { const o = [], d = pd(TODAY); d.setDate(1); while (ds(d) < '2031-01-01') { o.push(ds(d).slice(0, 7)); d.setMonth(d.getMonth() + 1); } return o; })();
const mname = m => MN[+m.slice(5) - 1] + ' ' + m.slice(0, 4);

/* Online class times are shown in the visitor's own time zone. */
const ZN = { ET: 'Eastern', CT: 'Central', MT: 'Mountain', AZ: 'Arizona', PT: 'Pacific', AK: 'Alaska', HI: 'Hawaii' };
const IANA = { ET: 'America/New_York', CT: 'America/Chicago', MT: 'America/Denver', AZ: 'America/Phoenix', PT: 'America/Los_Angeles', AK: 'America/Anchorage', HI: 'Pacific/Honolulu' };
const offs = (z, d) => { const t = new Date(d + 'T18:00:00Z'), p = new Intl.DateTimeFormat('en-US', { timeZone: IANA[z], hour: 'numeric', hourCycle: 'h23', day: 'numeric' }).formatToParts(t), g = k => +p.find(x => x.type === k).value; return (g('day') !== t.getUTCDate() ? 24 : 0) + g('hour') - 18; };
let TZ = (() => { const o = new Date().getTimezoneOffset() / -60, me = Intl.DateTimeFormat().resolvedOptions().timeZone; return Object.keys(IANA).find(z => IANA[z] === me) || Object.keys(IANA).find(z => offs(z, TODAY) === o) || 'CT'; })();
function clock(e, s) {
  if (e.f !== 'on' || !s[2]) return s[2];
  const m = s[2].match(/^(.+) (ET|CT|MT|MST|PT)$/); if (!m || !/ to /.test(m[1])) return s[2];
  const z = m[2] === 'MST' ? 'AZ' : m[2], diff = offs(TZ, s[0]) - offs(z, s[0]);
  const mv = t => { const q = t.match(/(\d+)(?::(\d+))? ([AP]M)/); const h = (+q[1] % 12 + (q[3] === 'PM' ? 12 : 0) + diff + 24) % 24; return `${h % 12 || 12}${q[2] ? ':' + q[2] : ''} ${h < 12 ? 'AM' : 'PM'}`; };
  return m[1].replace(/\d+(?::\d+)? [AP]M/g, mv) + ` ${ZN[TZ]} time`; /* every time in the line, e.g. '9 AM to 12 PM and 1 PM to 4 PM' */
}
const CATS = { day: 'Merit badge days and midways', college: 'At a college or university', class: 'Single classes', camp: 'Camps and weekends' };

/* ---------- the visitor's search ---------- */
const F0 = { b: [], zip: '', mi: 100, st: '', f: 'all', eagle: false, wk: false, bk: false, day: '', pin: null };
let F = { ...F0 }, view = 'c', sub = { c: 'list' }, month = TODAY.slice(0, 7), badgeQ = '';
let mz = null, home = null, sort = '', step = 1, mapMode = 'st', fmtSet = false, matchMonth = false;
const phone = () => innerWidth <= 760;

/* ---------- talking to the events API ---------- */
/* Each answer is kept for the visit, so going back to an earlier search is instant. */
const cache = new Map();
let redrawSoon = 0;
const schedule = () => { if (!redrawSoon) redrawSoon = requestAnimationFrame(() => { redrawSoon = 0; draw(true); }); };
const urlFor = (path, params) => `${API}${path}?${new URLSearchParams(params)}`;
async function getJSON(path, params) {
  const r = await fetch(urlFor(path, params), { headers: { Accept: 'application/json' } });
  const b = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(b.error || `The server answered ${r.status}.`);
  return b;
}
/* the answer if it is here already; otherwise ask for it and draw again when it arrives */
function get(path, params) {
  const url = urlFor(path, params);
  let c = cache.get(url);
  if (!c) {
    c = {}; cache.set(url, c);
    getJSON(path, params).then(v => { c.v = v; }, e => { c.err = e.message; }).finally(schedule);
  }
  return c;
}
const failed = () => [...cache.values()].some(c => c.err) || [...pages.values()].some(l => l.err);
function retry() {
  for (const [k, c] of cache) if (c.err) cache.delete(k);
  for (const [k, l] of pages) if (l.err) pages.delete(k);
}
/* The search as API parameters. Leaving out the place, the map pin or the dates gives the
   summaries that ignore them (the green states, the calendar for the whole year). */
function P(o = {}) {
  const p = {}, b = F.b.length ? F.b : F.eagle ? EAGLE : [];
  if (b.length) p.badges = b.join();
  p.from = TODAY;
  if (o.dates !== false && F.day) p.from = p.to = F.day;
  const f = o.fmt ?? F.f;
  p.format = f === 'on' ? 'online' : f === 'in' ? 'in' : 'either';
  if (o.place !== false && f !== 'on') {
    if (F.zip && home) { p.near = home.ll.map(n => n.toFixed(4)).join(); p.miles = F.mi; }
    else if (F.st) p.state = F.st;
  }
  if (F.wk) p.weekends = 1;
  if (F.bk) p.bucky = 1;
  if (o.pin !== false && F.pin) p.ids = F.pin.join();
  return p;
}

/* API events in the shape the cards were written for */
const EVS = new Map();
function ev(x) {
  let e = EVS.get(x.id);
  if (!e) {
    e = { i: x.id, t: x.title, h: x.host, c: x.kind, f: x.format === 'online' ? 'on' : 'in', st: x.state, l: x.format === 'online' ? 'Online' : x.place, ll: x.lat != null ? [x.lat, x.lon] : null, ap: x.approximateLoc, b: (x.badges || []).filter(b => Object.hasOwn(BN, b)), s: x.sessions.map(s => [s.start, s.end, s.time, s.reg]), u: webUrl(x.url), p: x.price, note: x.note, k: x.bucky ? 1 : 0 };
    EVS.set(x.id, e);
  }
  return e;
}
const row = it => { const e = ev(it.event), j = Math.max(0, e.s.findIndex(s => s[0] <= it.date && it.date <= s[1])); return { e, j, d: it.date }; };

/* The results list, 20 at a time. "Most of my badges" has to see every row to sort them, so it loads them all (500 at most). */
const pages = new Map();
function listParams(so) { const p = P(); if (so === 'near') p.sort = 'nearest'; p.limit = so === 'most' ? 100 : 20; return p; }
function listData(so) {
  const p = listParams(so), url = urlFor('/v1/events', p);
  let L = pages.get(url);
  if (!L) { L = { p, items: [], next: null, total: null, busy: false }; pages.set(url, L); loadPage(L, so === 'most'); }
  return L;
}
async function loadPage(L, all) {
  if (L.busy) return; L.busy = true;
  try {
    do {
      const b = await getJSON('/v1/events', L.next ? { ...L.p, cursor: L.next } : L.p);
      if (L.total == null) L.total = b.total;
      L.items.push(...b.items.map(row)); L.next = b.nextCursor;
    } while (all && L.next && L.items.length < 500);
  } catch (e) { L.err = e.message; }
  L.busy = false; L.done = true; schedule();
}

/* ---------- distance and the map ---------- */
const RAD = Math.PI / 180;
const miles = (a, b) => 7918 * Math.asin(Math.sqrt(Math.sin((b[0] - a[0]) * RAD / 2) ** 2 + Math.cos(a[0] * RAD) * Math.cos(b[0] * RAD) * Math.sin((b[1] - a[1]) * RAD / 2) ** 2));
const MI = [10, 25, 50, 100, 200];
const awayMi = e => e.f === 'in' && F.zip && home && e.ll ? miles(home.ll, e.ll) : null;
const away = e => { const m = awayMi(e); return m == null ? '' : m < 1.5 ? 'About a mile away' : `About ${Math.round(m)} miles away`; };
function setZip() { const had = F.zip; F.zip = ''; home = null; if (had && sort === 'near') sort = ''; }
/* Drop a point anywhere on the map and search the distance around it */
function setSpot(e, st) {
  const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(e.target.closest('svg').getScreenCTM().inverse());
  const keepV = mz; setZip(); home = { ll: (PR[st] || PR.US).inv(p.x, p.y), st, spot: true, xy: [p.x, p.y] }; F.zip = 'your point in ' + STN[st];
  F.st = ''; F.pin = null; offOnline();
  /* dropping or moving the point never changes the zoom: the visitor zooms with the wheel or the buttons */
  mz = keepV;
}
/* Choosing a place shows what is in person there. Online classes come back with one click, and stay if the visitor asked for them. */
const offOnline = () => { if (F.f === 'on') { F.f = 'all'; fmtSet = false; } };
function placeFmt() { if (!fmtSet) F.f = F.st || F.zip || F.pin ? 'in' : 'all'; }
/* same map math the state shapes were drawn with */
function conic(rot, c, par, k, tx, ty) {
  const y0 = par[0] * RAD, n = (Math.sin(y0) + Math.sin(par[1] * RAD)) / 2, cc = 1 + Math.sin(y0) * (2 * n - Math.sin(y0)), r0 = Math.sqrt(cc) / n;
  const raw = (l, p) => { const r = Math.sqrt(Math.max(0, cc - 2 * n * Math.sin(p))) / n; return [r * Math.sin(l * n), r0 - r * Math.cos(l * n)]; }, o = raw(c[0] * RAD, c[1] * RAD);
  const f = (lat, lon) => { const p = raw(((lon + rot + 540) % 360 - 180) * RAD, lat * RAD); return [tx + k * (p[0] - o[0]), ty - k * (p[1] - o[1])]; };
  f.inv = (x, y) => { const a = (x - tx) / k + o[0], b = r0 - (o[1] - (y - ty) / k), r = Math.hypot(a, b); return [Math.asin((cc - (r * n) ** 2) / (2 * n)) / RAD, (Math.atan2(a, b) / n / RAD - rot + 540) % 360 - 180]; };
  return f;
}
const PR = { US: conic(96, [-.6, 38.7], [29.5, 45.5], 1300, 487.5, 305), AK: conic(154, [-2, 58.5], [55, 65], 455, 88.4, 566.3), HI: conic(157, [-3, 19.9], [8, 18], 1300, 221, 580.6) };
const proj = (ll, st) => (PR[st] || PR.US)(...ll);
/* where a pin goes: Alaska and Hawaii are drawn in their own boxes; Puerto Rico and overseas bases are not on this map */
function xyOf(lat, lon) {
  if (lat > 50 && lon < -129) return proj([lat, lon], 'AK');
  if (lat < 23.5 && lon < -150) return proj([lat, lon], 'HI');
  if (lat < 24.4 && lon > -100 || lon > -60 || lat > 50 && lon < -125 || lon < -130) return null;
  return proj([lat, lon], 'US');
}
function ring() {
  const [la, lo] = home.ll, d = F.mi / 3959, o = [];
  for (let i = 0; i < 48; i++) {
    const t = i / 24 * Math.PI, a = Math.asin(Math.sin(la * RAD) * Math.cos(d) + Math.cos(la * RAD) * Math.sin(d) * Math.cos(t));
    o.push(proj([a / RAD, lo + Math.atan2(Math.sin(t) * Math.sin(d) * Math.cos(la * RAD), Math.cos(d) - Math.sin(la * RAD) * Math.sin(a)) / RAD], home.st));
  }
  return o;
}
const clampBox = v => [Math.max(0, Math.min(975 - v[2], v[0])), Math.max(0, Math.min(610 - v[3], v[1])), v[2], v[3]];
function boxFor(x, y, w, h, pad) {
  const W = Math.min(975, Math.max(w * pad, h * pad * 975 / 610, 60)), H = W * 610 / 975;
  return W >= 975 ? null : clampBox([x + w / 2 - W / 2, y + h / 2 - H / 2, W, H]);
}
function zoomBy(v, f, cx, cy) {
  v = v || [0, 0, 975, 610]; const w = Math.max(40, Math.min(975, v[2] * f)), h = w * 610 / 975;
  cx ??= v[0] + v[2] / 2; cy ??= v[1] + v[3] / 2;
  return w >= 974 ? null : clampBox([cx - (cx - v[0]) / v[2] * w, cy - (cy - v[1]) / v[3] * h, w, h]);
}
/* The visible part of the map as latitude and longitude, so the API sends exact pins for it.
   Zoomed out, or near the Alaska and Hawaii boxes, the whole map is asked for. */
function bboxOf(v) {
  if (!v || v[2] > 600 || (v[0] < 330 && v[1] + v[3] > 450)) return null;
  const pts = []; for (let i = 0; i <= 4; i++) for (let j = 0; j <= 4; j++) pts.push(PR.US.inv(v[0] + v[2] * i / 4, v[1] + v[3] * j / 4));
  const la = pts.map(p => p[0]), lo = pts.map(p => p[1]), pad = .1;
  const w = Math.min(...lo), e = Math.max(...lo), s = Math.min(...la), n = Math.max(...la), dx = (e - w) * pad, dy = (n - s) * pad;
  return [w - dx, s - dy, e + dx, n + dy].map(x => x.toFixed(3)).join();
}
const NE = [690, 100, 285, 178.3];
const stateBox = (a, pad) => { const s = SP.find(s => s.a === a); return s ? boxFor(...s.bb, pad) : null; };

/* ---------- pieces ---------- */
const unlisted = e => /\byet\b|still to come/i.test(e.note || '') ? 'Badge list coming soon' : 'Badge list is on the event page';
const patch = b => `<img src="${TH(b)}" alt="${esc(BN[b] || b)}" title="${esc(BN[b] || b)}" loading="lazy">`;
const bname = b => esc(BN[b] || b.replace(/-/g, ' '));
function patches(e, max) {
  if (!e.b.length) return `<div class="patches"><span class="mut">${unlisted(e)}</span></div>`;
  const mine = F.b.filter(b => e.b.includes(b)), l = [...mine, ...e.b.filter(b => !mine.includes(b))];
  if (mine.length && l.length > 1) { const show = Math.max(max, mine.length); return `<div class="patches">${l.slice(0, show).map((b, i) => i < mine.length ? `<span class="mine">${patch(b)}${bname(b)}</span>` : patch(b)).join('')}${l.length > show ? `<span>and ${l.length - show} more</span>` : ''}</div>`; }
  return `<div class="patches">${l.slice(0, max).map(patch).join('')}${l.length === 1 ? `<span>${bname(l[0])}</span>` : l.length > max ? `<span>and ${l.length - max} more</span>` : ''}</div>`;
}
/* ---------- when registration ends ---------- */
/* Closed listings stay up through their day, marked closed; the last 10 days before closing count down.
   The API sends each date's deadline. A host that posts none closes at 12:01 AM on the day of the class. */
const COUNTDOWN = 10;
function regState(sessions) {
  const regs = sessions.map(s => s[3]).filter(Boolean);
  if (!regs.length) return null;
  const now = Date.now(), latest = l => l.reduce((a, b) => (b.at > a.at ? b : a));
  const open = regs.filter(r => !r.closed && Date.parse(r.at) > now);
  if (!open.length) return { c: 'closed', r: latest(regs) };
  const r = latest(open), n = Math.max(0, Math.round((pd(r.lastDay) - pd(ds(new Date()))) / 864e5));
  return { c: n <= COUNTDOWN ? 'soon' : '', n, r };
}
const regWords = g => g.c === 'closed' ? 'Registration closed' : g.n ? `${plural(g.n, 'day')} left to register` : 'Last day to register';
function regWhen(r) {
  const [d, t] = r.ends.split('T'), [h, m] = t.split(':').map(Number);
  return t <= '00:01' ? `${nice(addD(d, -1))}, at midnight ${r.zone}` : `${nice(d)}, ${h % 12 || 12}${m ? ':' + String(m).padStart(2, '0') : ''} ${h < 12 ? 'AM' : 'PM'} ${r.zone}`;
}
function regLine(g) {
  const { r } = g;
  if (g.c === 'closed') return `<b>Registration closed</b>${r.posted && Date.parse(r.at) <= Date.now() ? ' ' + esc(regWhen(r)) : ''}${r.posted || r.closed ? '' : '. The host posted no deadline, so check the event page'}`;
  return r.posted ? `Closes ${esc(regWhen(r))}${g.c ? ` <b>(${regWords(g).toLowerCase().replace(' to register', '')})</b>` : ''}` : 'No deadline posted. Sign up before the day of the class, and check the event page.';
}
/* one line when every date closes together, otherwise a line for each date */
function regRows(dates) {
  const by = new Map();
  for (const s of dates) by.set(s[0], [...(by.get(s[0]) || []), s]);
  const l = [...by].map(([d, ss]) => [d, regState(ss)]).filter(x => x[1]).map(([d, g]) => [d, regLine(g)]);
  if (!l.length) return '';
  const same = l.every(x => x[1] === l[0][1]);
  return `<dt>Register</dt><dd>${same ? l[0][1] : l.slice(0, l.length > 9 ? 8 : 9).map(([d, t]) => `${esc(nice(d))}: ${t}`).join('<br>') + (l.length > 9 ? `<br>and ${l.length - 8} more dates` : '')}</dd>`;
}
const hits = e => F.b.filter(b => e.b.includes(b)).length;
function card({ e, j, d }, max = 9) {
  const x = pd(d), s = e.s[j], multi = s[1] > s[0], g = regState(e.s.filter(q => q[0] === s[0]));
  return `<article class="card ${e.f} ${e.k ? 'bk' : ''} ${g?.c === 'closed' ? 'closed' : ''}"><div class="when"><span>${DN[x.getDay()].slice(0, 3)}</span><b>${x.getDate()}</b><span>${MN[x.getMonth()].slice(0, 3)}</span></div><div>
${e.k ? `<span class="tag bk"><img src="${BUCKYIMG}" alt="">Scoutmaster Bucky event</span> ` : ''}<span class="tag ${e.f}">${e.f === 'on' ? 'Online' : 'In person'}</span>${g?.c ? ` <span class="tag reg ${g.c}">${regWords(g)}</span>` : ''}${F.b.length > 1 && hits(e) ? ` <span class="tag many">${hits(e)} of your ${F.b.length} badges</span>` : ''}
<div><button class="ttl" data-ev="${e.i}">${esc(e.t)}</button></div>
<div class="row"><span>${esc(e.f === 'on' ? 'Join from anywhere' : e.l || 'Location to be announced')}</span>${away(e) ? `<b class="mi">${away(e)}</b>` : ''}</div>
<div class="row mut">${s[2] ? `<span>${esc(clock(e, s))}</span>` : ''}${multi ? `<span>Runs through ${esc(nice(s[1]))}</span>` : ''}${e.p ? `<span>${e.p === 'Free' ? '' : 'From '}${esc(e.p)}</span>` : ''}</div>
<div class="row"><span>${esc(e.h)}</span></div>${patches(e, max)}${e.note ? `<p class="sm nt">${esc(e.note)}.</p>` : ''}</div></article>`;
}
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const opps = n => plural(n, 'opportunity').replace('opportunitys', 'opportunities');
const counts = t => `${opps(t.events)} on ${plural(t.dates, 'date')}`;
const loadingP = t => `<p class="mut loading" role="status">${t}</p>`;
const errorNote = () => `<div class="note warn" role="alert"><p>We couldn't reach the class list just now. Please check your connection and try again.</p><button class="btn sec" data-act="retry">Try again</button></div>`;
/* how many online classes match, wherever the visitor is */
const onlineN = () => get('/v1/counts', P({ place: false, pin: false, fmt: 'on' })).v?.total.events ?? 0;
/* One list in date order, in person and online together. Scoutmaster Bucky events lead their own day. */
function list(L, rows, group = true, max) {
  if (L.err && !rows.length) return errorNote();
  if (!rows.length && !L.done) return loadingP('Loading classes…');
  if (!rows.length) {
    const on = F.f === 'in' ? onlineN() : 0;
    return `<div class="empty"><h3>${F.st && F.f === 'in' ? `Nothing in person in ${esc(STN[F.st])} ${F.b.length || F.eagle || F.wk || F.bk || F.day ? 'for this search' : 'right now'}` : 'Nothing matches yet'}</h3><p style="margin:.5em auto">${on ? `Try a nearby place, or ${on === 1 ? 'the online class' : 'an online class'} you can join from anywhere.` : 'Try another date, badge, or place, or clear all filters.'}</p>${on ? `<button class="btn" data-fmt="all">Show ${opps(on).replace('opportunity', 'online opportunity').replace('opportunities', 'online opportunities')}</button> ` : ''}<button class="btn sec" data-act="clear">Clear all filters</button></div>`;
  }
  let h = '', last = '';
  const key = typeof group === 'function' ? group : r => niceY(r.d);
  for (const r of rows) { if (group && key(r) !== last) { h += `${last ? '</div>' : ''}<h3 class="grouph">${last = key(r)}</h3><div class="cards">`; } h += card(r, max); }
  h = group ? h + '</div>' : `<div class="cards">${h}</div>`;
  const left = L.total != null ? L.total - rows.length : 0;
  return h + (L.next ? `<button class="btn sec morebtn" data-act="more" ${L.busy ? 'disabled' : ''}>${L.busy ? 'Loading…' : `Show more (${left} left)`}</button>` : '');
}
const opt = (v, t, cur) => `<option value="${esc(v)}" ${v === cur ? 'selected' : ''}>${esc(t)}</option>`;
const stateSel = () => `<select data-f="st">${opt('', 'All states', F.st)}${SP.map(s => opt(s.a, s.n, F.st)).join('')}${opt('OS', STN.OS, F.st)}</select>`;
const tzSel = () => `<label class="tz">Online class times in <select id="tz">${Object.entries(ZN).map(([k, t]) => opt(k, t, TZ)).join('')}</select></label>`;
const seg = (name, o, cur) => `<span class="seg" role="group">${Object.entries(o).map(([v, t]) => `<button data-${name}="${v}" aria-pressed="${v === cur}">${t}</button>`).join('')}</span>`;
const tog = (k, t, cls = '') => `<button class="tog ${cls}" data-tog="${k}" aria-pressed="${!!F[k]}">${t}</button>`;
const dirty = () => F.b.length || F.pin || Object.keys(F0).some(k => !['pin', 'b', 'mi'].includes(k) && F[k] !== F0[k]);
const clearB = () => dirty() ? '<button class="linkb" data-act="clear">Clear all filters</button>' : '';
const bkBtn = () => `<button class="tog gold" data-tog="bk" aria-pressed="${F.bk}">${F.bk ? '<span aria-hidden="true">✓ </span>' : ''}Scoutmaster Bucky only</button>`;
const KEY = () => `<div class="key"><span class="pill in">In person</span><span class="pill on">Online</span>${bkBtn()}</div>`;

/* the calendar's colors come from the API's day counts for the month on screen */
const calDays = () => get('/v1/counts', { ...P({ dates: false }), month }).v?.days ?? {};
const calNav = () => `<button class="navb" data-mo="-1" aria-label="Earlier month" ${month <= MONTHS[0] ? 'disabled' : ''}>◀</button>`;
const calNav2 = () => `<button class="navb" data-mo="1" aria-label="Later month" ${month >= MONTHS.at(-1) ? 'disabled' : ''}>▶</button>`;
function calendar() {
  const [y, m] = month.split('-').map(Number), first = new Date(y, m - 1, 1), n = new Date(y, m, 0).getDate(), bd = calDays();
  let c = DN.map(d => `<div class="dow"><span aria-hidden="true">${d.slice(0, 3)}</span></div>`).join('');
  for (let i = 0; i < first.getDay(); i++) c += '<div class="day out"></div>';
  const skip = month === TODAY.slice(0, 7) ? Math.max(0, +TODAY.slice(8) - pd(TODAY).getDay() - 1) : 0;
  if (skip) c = c.split('<div class="day out"></div>').join('');
  for (let i = skip + 1; i <= n; i++) {
    const d = `${month}-${String(i).padStart(2, '0')}`, x = bd[d] || { in: 0, online: 0 }, tot = x.in + x.online;
    const pl = (k, cls, w) => k ? `<span class="pill ${cls}">${k}<span class="w"> ${w}</span></span>` : '';
    c += `<button class="day ${d < TODAY ? 'past' : ''} ${F.day === d ? 'sel' : ''}" data-day="${d}" ${tot ? '' : 'disabled'} aria-label="${nice(d)}, ${opps(tot)}"><span class="num ${d === TODAY ? 'today' : ''}">${i}</span>${pl(x.in, 'in', 'in person')}${pl(x.online, 'on', 'online')}</button>`;
  }
  for (let i = (first.getDay() + n) % 7; i && i < 7; i++) c += '<div class="day out"></div>';
  return `<div class="calhead">${calNav()}<h2>${mname(month)}</h2>${calNav2()}</div><div class="cal">${c}</div>`;
}
function mini() {
  const [y, m] = month.split('-').map(Number), first = new Date(y, m - 1, 1), n = new Date(y, m, 0).getDate(), bd = calDays();
  let c = DN.map(d => `<span aria-hidden="true">${d[0]}</span>`).join('') + '<span></span>'.repeat(first.getDay());
  for (let i = 1; i <= n; i++) {
    const d = `${month}-${String(i).padStart(2, '0')}`, x = bd[d] || { in: 0, online: 0 }, tot = x.in + x.online;
    c += `<button data-day="${d}" class="${tot ? 'ev' : ''} ${!tot ? '' : x.in && x.online ? 'dboth' : x.in ? 'din' : 'don'} ${F.day === d ? 'sel' : ''}" ${tot ? '' : 'disabled'} aria-label="${nice(d)}, ${opps(tot)}">${i}</button>`;
  }
  return `<div class="calhead">${calNav()}<b>${mname(month)}</b>${calNav2()}</div><div class="mini">${c}</div>`;
}
/* After a filter changes, move the small calendar to the first month that has a match. */
function toMatch() { if (!F.day) matchMonth = true; }
function checkMatch() {
  if (!matchMonth) return;
  const days = get('/v1/counts', { ...P({ dates: false }), month });
  if (!days.v) return;
  if (Object.keys(days.v.days || {}).length) { matchMonth = false; return; }
  const first = get('/v1/events', { ...P({ dates: false }), limit: 1 });
  if (!first.v) return;
  matchMonth = false;
  const d = first.v.items[0]?.date;
  if (d && !d.startsWith(month) && MONTHS.includes(d.slice(0, 7))) { month = d.slice(0, 7); schedule(); }
}

/* The map: states are green when they have an in-person match (the place and pin are left out,
   so every state can show), and pins come from the API for the part of the map in view. */
function mapSvg() {
  const sp = P({ place: false, pin: false }), st = get('/v1/counts', sp).v, bb = bboxOf(mz);
  const pm = get('/v1/map', bb ? { ...sp, bbox: bb } : sp).v;
  const has = new Set(Object.keys(st?.states || {})), px = phone() ? innerWidth - 56 : Math.min(660, innerWidth - 370);
  const vb = mz || [0, 0, 975, 610], k = vb[2] / px, R = 23 * k, cl = [];
  for (const p of pm?.pins || []) {
    const xy = xyOf(p.lat, p.lon); if (!xy) continue;
    const c = cl.find(c => Math.hypot(c.x - xy[0], c.y - xy[1]) < R);
    if (c) { c.l.push({ ...p, xy }); c.n += p.n; } else cl.push({ x: xy[0], y: xy[1], n: p.n, l: [{ ...p, xy }] });
  }
  /* state letters show once a state is big enough on screen to hold them */
  const names = !mz ? SP.filter(s => s.c[2] / k > 4.4).map(s => `<text class="ab" x="${s.c[0]}" y="${s.c[1]}" font-size="${Math.min(15, Math.max(9, s.c[2] / k * .75)) * k}">${s.a}</text>`).join('') : '';
  const you = F.zip && home ? `<path class="ring" d="M${ring().map(p => p.map(n => n.toFixed(1)).join()).join('L')}Z"/><circle class="home" cx="${home.xy[0]}" cy="${home.xy[1]}" r="${5 * k}"/>` : '';
  const pin = c => {
    const ids = c.l.every(p => p.ids) ? [...new Set(c.l.flatMap(p => p.ids))] : null, r = (c.n > 9 ? 15 : c.n > 1 ? 12 : 6) * k, t = c.n > 1 ? `${opps(c.n)} here` : '1 opportunity here';
    const xs = c.l.map(p => p.xy[0]), ys = c.l.map(p => p.xy[1]), box = [Math.min(...xs), Math.min(...ys), Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)].map(n => n.toFixed(1)).join();
    return `<g class="pin in ${ids && F.pin && F.pin.join() === ids.join() ? 'act' : ''}" tabindex="0" role="button" data-pin="${ids && ids.length <= 100 ? ids.join() : ''}" data-box="${box}" aria-label="${t}"><title>${t}</title><circle cx="${c.x}" cy="${c.y}" r="${r}"/>${c.n > 1 ? `<text x="${c.x}" y="${c.y}" font-size="${12 * k}">${c.n}</text>` : ''}</g>`;
  };
  return `<svg class="map ${mz ? 'zoomed' : ''} ${mapMode === 'pt' ? 'spot' : ''}" data-map="mini" viewBox="${vb.join(' ')}" role="group" aria-label="Map of the United States. ${mapMode === 'pt' ? 'Click a point to search around it.' : 'Choose a state to search it.'}">${SP.map(s => `<path d="${s.p}" data-st="${s.a}" class="${has.has(s.a) ? 'has' : ''} ${F.st === s.a ? 'sel' : ''}"><title>${esc(s.n)}${has.has(s.a) ? '' : ': nothing in person right now'}</title></path>`).join('')}${names}${you}${cl.map(pin).join('')}</svg>`;
}
const zbtns = (a, v, extra) => `<button data-${a}="in" aria-label="Zoom in">+</button><button data-${a}="out" aria-label="Zoom out" ${v ? '' : 'disabled'}>−</button>${extra}`;
const modeTip = () => mapMode === 'pt' ? `Click anywhere on the map to search ${F.mi} miles around that point. Scroll the mouse wheel or use + and − to zoom.` : 'Green states have an in-person match. White states have none right now. Click a state to choose it.';
const miniMap = () => `<div class="mapwrap">${mapSvg()}</div><div class="mzbar">${zbtns('mz', mz, `<button data-mz="ne">Northeast</button>${mz ? '<button data-mz="reset">Whole US</button>' : ''}`)}</div><p class="sm mapnow" aria-live="polite"></p><p class="sm mut" style="margin:0">Each dot is an in-person event, and a number is several close together. Clicking a state, number, or dot zooms in one step; a dot also shows just its events. Scroll the mouse wheel to zoom in or out, and drag to move the map.</p>`;
/* Nothing close enough: say what the nearest one is and offer a wider search */
function zipNote() {
  if (!F.zip || !home || F.f === 'on') return '';
  const inHere = get('/v1/counts', P({ fmt: 'in' })).v;
  if (!inHere || inHere.total.events) return '';
  const near = get('/v1/events', { ...P({ place: false, pin: false, fmt: 'in' }), near: home.ll.map(n => n.toFixed(4)).join(), miles: 500, sort: 'nearest', limit: 1 }).v;
  if (!near) return '';
  const it = near.items[0], e = it && ev(it.event), m = e && e.ll ? miles(home.ll, e.ll) : null, w = m != null && MI.find(x => x >= m);
  return `<div class="note"><p><b>No in-person match within ${F.mi} miles of ${esc(F.zip)}.</b> ${e ? `The closest is <button class="linkb in" data-ev="${e.i}">${esc(e.t)}</button> in ${esc((e.l || '').split(', ').slice(-2).join(', '))}${m != null ? `, about ${Math.round(m)} miles away` : ''}.` : ''}</p>${w ? `<button class="btn sec" data-mi="${w}">Search within ${w} miles</button>` : ''}</div>`;
}
const intro = t => `<p class="lede">${t}</p>`;
/* top-of-page explanation: what this list is, and how hosts get on it */
const ABOUT = `<div class="note about"><p>This is one place to find merit badge opportunities for Scouting America Scouts: merit badge days, colleges, and classes, in person across the country and around the world, plus online. We search websites and social media to find them, but we can't catch every one.</p><p><b>Hosting a merit badge opportunity?</b> <button class="linkb" data-go="submit" style="padding:0;min-height:0">Submit it here</button>, or email <a href="mailto:ScoutmasterBucky@yahoo.com?subject=Merit%20badge%20opportunity">Scoutmaster Bucky</a> a link to the page that has your event's details. We review every listing before it is posted.</p></div>`;
const FOOTN = `<div class="note"><p><b>Before you sign up:</b> talk with your unit leader, and check the event page for prerequisites. Dates can change, and the event page always has the final word.</p><p>Each class is run by the host named on it. Only those marked "Scoutmaster Bucky event" are Scoutmaster Bucky classes.</p><p>We don't list Google Classroom or self-paced courses. Know of a class we missed? <button class="linkb" data-go="submit" style="padding:0;min-height:0">Submit a class</button></p></div>`;

/* ---------- the two screens ---------- */
let lastSub = '', formStarted = 0, sending = false, curL = null, mostN = 20;
const V = {
  c() {
    checkMatch();
    const q = badgeQ.toLowerCase(), have = get('/v1/badges', {}).v, n = F.b.length;
    const used = (have ? have.badges.map(b => b.id).filter(b => BN[b]) : Object.keys(BN)).sort((a, b) => BN[a].localeCompare(BN[b]));
    const bl = used.filter(b => !q ? (!F.eagle || EAGLE.includes(b)) : BN[b].toLowerCase().includes(q));
    const nm = F.b.map(bname), orl = nm.length < 2 ? nm[0] : nm.slice(0, -1).join(', ') + ' or ' + nm.at(-1);
    const what = n > 3 ? `any of your ${n} badges` : n ? orl : F.eagle ? 'Eagle-required badges' : 'all merit badges';
    const by = { soon: 'Soonest', ...(F.zip && F.f !== 'on' ? { near: 'Nearest' } : {}), ...(n > 1 ? { most: 'Most of my badges' } : {}) }, so = by[sort] ? sort : 'soon';
    const L = curL = sub.c === 'cal' && !F.day ? null : listData(so);
    let rows = L ? L.items : [];
    /* most of my badges: Scoutmaster Bucky events lead each group, then the API's own order (date, then start time) */
    if (so === 'most') rows = rows.map((r, i) => [r, i]).sort(([a, i], [b, j]) => hits(b.e) - hits(a.e) || (b.e.k || 0) - (a.e.k || 0) || i - j).map(x => x[0]);
    /* all of them are loaded to sort them, but they still show 20 at a time */
    const LL = so === 'most' && L ? { ...L, next: rows.length > mostN ? 'here' : null, total: rows.length } : L, shown = so === 'most' ? rows.slice(0, mostN) : rows;
    const pinAt = F.pin && rows[0]?.e, place = F.pin ? `at the map pin${pinAt?.l ? ` near ${esc(pinAt.l.split(', ').slice(-2).join(', '))}` : ''}` : F.zip ? `within ${F.mi} miles of ${esc(F.zip)}` : F.st ? `in ${esc(STN[F.st])}` : '';
    const where = F.f === 'on' ? 'online' : place ? place + (F.f === 'all' ? ' or online' : '') : F.f === 'in' ? 'in person, any state' : 'anywhere or online', wh = F.day ? 'on ' + nice(F.day) : 'on any date';
    const cap = t => t[0].toUpperCase() + t.slice(1);
    const grp = so === 'near' ? r => r.e.f === 'on' ? 'Online, join from anywhere' : r.e.ll ? `Within ${F.mi} miles of ${esc(F.zip)}` : 'No address posted yet' : so === 'most' ? r => hits(r.e) ? `Offers ${hits(r.e)} of your ${n} badges` : 'No badge list posted' : true;
    /* On a phone each question folds down to one line once it has been answered */
    const S = (i, t, ans, set, body, next) => `<section class="step ${step === i ? 'open' : ''}" id="step${i}"><h2><span class="hd">${i}. ${t}</span><button class="hb" data-step="${i}" aria-expanded="${step === i}"><span><b>${i}. ${t}</b><span class="ans">${ans}</span></span><span class="chg">${step === i ? 'Close' : set ? 'Change' : 'Choose'}</span></button></h2><div class="sb">${body}<button class="btn nx" data-next="${i === 3 ? 0 : i + 1}">${next}</button></div></section>`;
    const badges = `<label><span class="vh">Search badges</span><input type="text" id="bq" placeholder="Type a badge name" value="${esc(badgeQ)}" autocomplete="off"></label>
<div class="chips"><button class="tog" data-b="" aria-pressed="${!n && !F.eagle}">All badges</button>${tog('eagle', 'Eagle-required')}</div>
<div class="grid">${bl.map(b => `<button class="pb" data-b="${b}" aria-pressed="${F.b.includes(b)}"><img src="${TH(b)}" alt="" loading="lazy">${esc(BN[b])}</button>`).join('') || '<p class="sm">No badge by that name is offered right now.</p>'}</div><p class="sm mut" style="margin:0">Choose as many as you like. Select again to remove.</p>`;
    const fmtSeg = () => seg('fmt', { all: 'Either', in: 'In person', on: 'Online' }, F.f).replace('class="seg"', 'class="seg eq"');
    const place2 = `<div class="wh ${F.f === 'on' ? 'one' : ''}"><div class="whc">` + (F.f === 'on' ? '<p class="sm">Online classes are open wherever you live, so there is no place to pick. Check the event page in case a council limits sign-ups. To search by place, choose Either or In person under the calendar.</p></div></div>' : `
<div class="mrow"><button class="mbtn" data-mm="pt" aria-pressed="${mapMode === 'pt'}">Drop a point</button><label><span class="vh">Distance</span><select id="mi">${MI.map(m => opt(String(m), m + ' miles', String(F.mi))).join('')}</select></label></div>
<div class="mrow"><button class="mbtn" data-mm="st" aria-pressed="${mapMode === 'st'}">Whole state</button><label><span class="vh">State</span>${stateSel()}</label></div>
<p class="sm mut" style="margin:0">${home?.spot ? `Measured in a straight line from your point in ${esc(STN[home.st])}. Driving is farther. <button class="linkb in" data-act="nozip">Clear point</button>` : modeTip()}</p></div><div class="minimap">${miniMap()}</div></div>`);
    const when = `${mini()}<div class="minikey"><span class="kin">In person</span><span class="kboth">Both</span><span class="kon">Online only</span></div>${fmtSeg()}<div class="row" style="margin:0">${tog('wk', 'Weekends only')}${F.day ? '<button class="linkb" data-day="">Any date</button>' : ''}</div>`;
    const results = sub.c === 'cal' ? KEY() + calendar() + (F.day ? `<h2>${niceY(F.day)}</h2>` + list(LL, shown, false) : '<p class="mut" style="margin-top:10px">Choose a day to see what is offered.</p>')
      : (F.bk ? `<div class="key">${bkBtn()}</div>` : '') + list(LL, shown, grp);
    const tot = get('/v1/counts', { ...P(), month }).v?.total, onl = get('/v1/counts', { ...P(), month }).v?.online;
    const on = F.f === 'in' && place && !fmtSet && tot?.events ? onlineN() : 0;
    const line = `<b>${tot ? counts(tot) : 'Loading…'}</b> for ${what}${F.bk ? ' from Scoutmaster Bucky' : ''}, ${where}, ${wh}${F.wk ? ', weekends only' : ''}.${tot && onl && F.zip && F.f === 'all' ? ` That is ${tot.events - onl.events} in person and ${onl.events} online.` : ''}${F.pin ? ' <button class="linkb" data-act="unpin">Show all pins</button>' : ''}${on ? ` <button class="linkb" data-fmt="all">Also show ${on} online</button>` : ''} ${clearB()}`;
    return `<h1>Merit Badge Opportunities</h1>${ABOUT}<div class="sentence" id="top">${line}</div>${failed() && !L?.err ? errorNote() : ''}${intro('Answer any of the three questions. Skip the ones that don\'t matter to you.')}
<div class="steps">${S(1, 'Select Badge(s)', n > 3 ? n + ' badges' : n ? nm.join(', ') : F.eagle ? 'All Eagle-required badges' : 'All badges', n || F.eagle, badges, 'Next: When?')}
${S(2, 'When?', F.day ? nice(F.day) : F.wk ? 'Any weekend' : 'Any date', F.day || F.wk, when, 'Next: Where?')}
${S(3, 'Where?', F.f === 'on' ? 'Online' : place ? cap(place) + (F.f === 'all' ? ', or online' : '') : F.f === 'in' ? 'In person, any state' : 'Anywhere or online', F.f !== 'all' || place, place2, 'See the list')}</div>
<div class="sentence" id="res" role="status">${line}</div>
<div id="fbar0"></div><div class="fbar">${fmtSeg()}<span class="sm">${F.f === 'on' ? 'Online classes, open wherever you live' : `<b>${place ? cap(place) : 'Any state'}</b> <button class="linkb in" data-to="3">${place ? 'Change place' : 'Choose a place'}</button>`}</span></div>
<div class="bar" style="margin-top:0"><span class="row" style="margin:0">${Object.keys(by).length > 1 && sub.c !== 'cal' ? `<label class="tz">Sort by <select id="sort">${Object.entries(by).map(([k, t]) => opt(k, t, so)).join('')}</select></label>` : ''}${tzSel()}</span>${seg('subc', { list: 'List', cal: 'Full calendar' }, sub.c)}</div>${zipNote()}
${results}${FOOTN}`;
  },
  submit() {
    if (lastSub) return `<h1>Thank You!</h1>${intro(esc(lastSub))}<p>It will not show on the calendar until Scoutmaster Bucky approves it.</p><div class="acts"><button class="btn" data-act="again">Submit another class</button><button class="btn sec" data-go="c">Back to the classes</button></div>`;
    if (!formStarted) formStarted = Date.now();
    return `<h1>Submit a Merit Badge Class</h1>${intro('Hosting a merit badge class or event? Tell us about it. Scoutmaster Bucky reviews every submission before it goes on the calendar.')}
<p><button class="linkb" data-go="c" style="padding:0;min-height:0">Back to the classes</button></p>
<form class="form" id="sf" novalidate>
<fieldset class="full"><legend>The class</legend><div class="form"><label class="full">Class or event name<input type="text" name="t" maxlength="200" required></label>
<label>In person or online?<select name="f"><option value="in">In person</option><option value="on">Online, live</option></select></label><label>Type<select name="c">${Object.entries(CATS).map(([k, t]) => opt(k, t, 'class')).join('')}</select></label>
<label>Date<input type="date" name="d" min="${TODAY}" required></label><label>Start time<input type="time" name="tm"></label>
<label>City and place<input type="text" name="l" maxlength="300"><small>Leave blank if online.</small></label><label>State<select name="st">${opt('', 'Choose a state', '')}${SP.map(s => opt(s.a, s.n, '')).join('')}</select></label>
<div class="fl"><span id="bl">Merit badges offered</span><div class="picks" role="group" aria-labelledby="bl">${Object.keys(BN).sort((a, b) => BN[a].localeCompare(BN[b])).map(b => `<label class="chk"><input type="checkbox" name="b" value="${b}"><span>${esc(BN[b])}</span></label>`).join('')}</div></div>
<div style="display:grid;gap:14px;align-content:start"><label>Cost per Scout<input type="text" name="p" maxlength="80" placeholder="$15, or Free"></label><label>Sign-up link<input type="url" name="u" placeholder="https://" required></label></div>
<label class="full">Anything else Scouts should know?<textarea name="x" rows="3" maxlength="1000"></textarea></label></div></fieldset>
<fieldset class="full"><legend>Who is hosting</legend><div class="form"><label>Council, unit, or organization<input type="text" name="h" maxlength="200" required></label><label>Your name (adults only)<input type="text" name="who" maxlength="120" required></label><label class="full">Your email<input type="email" name="em" maxlength="200" required><small>Never shown on the site. Scoutmaster Bucky uses it only if there is a question about your class.</small></label></div></fieldset>
<fieldset class="full"><legend>Please confirm</legend><label class="chk"><input type="checkbox" name="k1" required><span>Every badge is taught by a counselor who is registered and approved for that badge.</span></label><label class="chk"><input type="checkbox" name="k2" required><span>The class is live with a counselor. It is not Google Classroom or self-paced.</span></label><label class="chk"><input type="checkbox" name="k3" required><span>The class follows the Guide to Advancement and Safeguarding Youth rules.</span></label></fieldset>
<label class="hp" aria-hidden="true">Leave this empty<input type="text" name="website" tabindex="-1" autocomplete="off"></label>
<div class="full"><p class="err" id="ferr" role="alert"></p><button class="btn" type="button" data-send ${sending ? 'disabled' : ''}>${sending ? 'Sending…' : 'Send for review'}</button></div></form>`;
  },
};

/* ---------- drag, pinch, and wheel on the map ---------- */
let drag = null, dragged = false; const touch = new Map();
const mapPt = (svg, x, y) => { const b = svg.getBoundingClientRect(), v = svg.viewBox.baseVal; return [v.x + (x - b.x) / b.width * v.width, v.y + (y - b.y) / b.height * v.height]; };
root.addEventListener('pointerdown', e => {
  const svg = e.target.closest?.('svg.map'); if (!svg || e.button) return; dragged = false;
  touch.set(e.pointerId, [e.clientX, e.clientY]); if (touch.size > 2) return;
  const p = [...touch.values()];
  drag = { svg, v: mz || [0, 0, 975, 610], x: p[0][0], y: p[0][1], two: p.length === 2 ? { d: Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]), c: mapPt(svg, (p[0][0] + p[1][0]) / 2, (p[0][1] + p[1][1]) / 2) } : null };
});
document.addEventListener('pointermove', e => {
  if (!drag || !touch.has(e.pointerId)) return; touch.set(e.pointerId, [e.clientX, e.clientY]);
  const p = [...touch.values()], s = drag.svg, w = s.getBoundingClientRect().width; let v;
  if (drag.two && p.length === 2) v = zoomBy(drag.v, drag.two.d / Math.max(20, Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1])), ...drag.two.c);
  else {
    if (drag.two || drag.v[2] >= 975) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (!dragged && Math.hypot(dx, dy) < 6) return;
    v = clampBox([drag.v[0] - dx / w * drag.v[2], drag.v[1] - dy / w * drag.v[2], drag.v[2], drag.v[3]]);
  }
  dragged = true; drag.now = v; s.setAttribute('viewBox', (v || [0, 0, 975, 610]).join(' '));
});
function endDrag(e) {
  if (!touch.delete(e.pointerId) || !drag || touch.size) return;
  if ('now' in drag) { mz = drag.now; setTimeout(() => { draw(true); dragged = false; }, 0); }
  drag = null;
}
document.addEventListener('pointerup', endDrag); document.addEventListener('pointercancel', endDrag);
root.addEventListener('click', e => { if (dragged) { e.stopPropagation(); e.preventDefault(); } }, true);
root.addEventListener('wheel', e => {
  const svg = e.target.closest?.('svg.map'); if (!svg || (e.deltaY > 0 && !mz)) return;
  e.preventDefault(); mz = zoomBy(mz, e.deltaY > 0 ? 1.15 : .87, ...mapPt(svg, e.clientX, e.clientY)); quick = true; draw(true);
}, { passive: false });

/* ---------- details window ---------- */
const dlg = $('#opp-dlg');
async function openEv(id) {
  let e = EVS.get(id);
  if (!e) { try { e = ev((await getJSON(`/v1/events/${encodeURIComponent(id)}`, {})).event); } catch { return; } }
  const dates = e.s.filter(s => s[1] >= TODAY), m = awayMi(e);
  dlg.innerHTML = `<div class="dh"><h2>${esc(e.t)}</h2><button class="x" data-close>Close</button></div><div class="db">${e.k ? `<p><span class="tag bk"><img src="${BUCKYIMG}" alt="">Scoutmaster Bucky event</span></p>` : ''}<dl><dt>When</dt><dd>${dates.slice(0, dates.length > 9 ? 8 : 9).map(s => esc(niceY(s[0]) + (s[1] > s[0] ? ' to ' + nice(s[1]) : '') + (s[2] ? ', ' + clock(e, s) : ''))).join('<br>')}${dates.length > 9 ? `<br>and ${dates.length - 8} more dates` : ''}</dd>${regRows(dates)}<dt>Where</dt><dd>${e.f === 'on' ? 'Online, join from anywhere' : esc(e.l || 'To be announced') + (m != null ? `<br><b>${away(e)}</b> in a straight line${e.ap ? ', measured to the town' : ''}` : '')}</dd><dt>Host</dt><dd>${esc(e.h)}</dd>${e.p ? `<dt>Cost</dt><dd>${e.p === 'Free' ? 'Free' : `From ${esc(e.p)}. Check the event page for the full price.`}</dd>` : ''}${e.note ? `<dt>Note</dt><dd>${esc(e.note)}.</dd>` : ''}<dt>Badges</dt><dd>${e.b.length ? `<p class="prep">${e.k ? '' : `<b>This is not a Scoutmaster Bucky class.</b> `}Badge links open requirements and resources on ScoutmasterBucky.com. They can help you prepare for any merit badge, but your counselor may prefer other resources.</p><div class="blist">${e.b.map(b => `<a href="/merit-badges/${encodeURIComponent(b)}/" target="_blank" rel="noopener" title="${bname(b)} requirements and resources">${patch(b)}${bname(b)}</a>`).join('')}</div>` : unlisted(e) + '.'}</dd></dl>
<div class="acts">${e.u ? `<a class="btn" href="${esc(e.u)}" target="_blank" rel="noopener">${/facebook\.com/.test(e.u) ? 'Event page on Facebook' : regState(dates)?.c === 'closed' ? 'Event page' : 'Event page and sign-up'}</a>` : ''}<button class="btn sec" data-ics="${e.i}">Add to my calendar</button></div></div>`;
  dlg.showModal();
}
function ics(e) {
  const c = s => s.replace(/-/g, ''), x = s => String(s).replace(/[\\;,]/g, m => '\\' + m);
  const t = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Scoutmaster Bucky//Opportunities//EN', ...e.s.filter(s => s[1] >= TODAY).flatMap((s, j) => ['BEGIN:VEVENT', `UID:${e.i}-${j}@scoutmasterbucky.com`, `DTSTAMP:${c(TODAY)}T000000Z`, `DTSTART;VALUE=DATE:${c(s[0])}`, `DTEND;VALUE=DATE:${c(addD(s[1], 1))}`, `SUMMARY:${x(e.t)}`, `LOCATION:${x(e.l)}`, `DESCRIPTION:${x(s[2] + ' ' + e.u)}`, 'END:VEVENT']), 'END:VCALENDAR'].join('\r\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([t], { type: 'text/calendar' })); a.download = 'merit-badge-class.ics'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

/* ---------- drawing ---------- */
const app = $('#opp-app');
function draw(keep) {
  const foc = document.activeElement, inside = root.contains(foc), sel = inside && foc?.dataset && Object.entries(foc.dataset)[0], y = scrollY, g = $('.grid')?.scrollTop, fid = inside ? foc?.id : '', caret = fid === 'bq' ? foc.selectionStart : null;
  /* keep what the visitor typed in the form if it is drawn again */
  const form = $('#sf'), typed = form && view === 'submit' ? new FormData(form) : null;
  const at = () => $('.steps')?.getBoundingClientRect().top ?? 0, was = keep ? at() : 0;
  const vb0 = {}, hm0 = {}; root.querySelectorAll('svg.map[data-map]').forEach(s => { vb0[s.dataset.map] = s.getAttribute('viewBox'); const c = s.querySelector('circle.home'); if (c) hm0[s.dataset.map] = [+c.getAttribute('cx'), +c.getAttribute('cy')]; });
  app.innerHTML = V[view]();
  root.querySelectorAll('svg.map[data-map]').forEach(s => vb0[s.dataset.map] && !dragged && !quick ? glide(s, vb0[s.dataset.map], hm0[s.dataset.map]) : nameStates(s)); quick = false;
  if (typed) for (const el of $('#sf').elements) { if (!el.name) continue; if (el.type === 'checkbox') el.checked = typed.getAll(el.name).includes(el.value); else if (typed.has(el.name)) el.value = typed.get(el.name); }
  if ($('.grid') && g) $('.grid').scrollTop = g;
  if (keep) { scrollTo(0, y); const by = at() - was; if (by) scrollBy(0, by); }
  if (caret !== null && $('#' + fid)) { const i = $('#' + fid); i.focus(); i.setSelectionRange(caret, caret); }
  else if (keep && sel) { const k = sel[0].replace(/[A-Z]/g, c => '-' + c.toLowerCase()); $(`[data-${k}="${CSS.escape(sel[1])}"]`)?.focus({ preventScroll: true }); }
}
/* Zoomed in: put each state's letters on a part of it that is in view, and name them under the map */
const BB = Object.fromEntries(SP.map(s => [s.a, s.bb]));
function nameStates(svg) {
  const v = svg.viewBox.baseVal, out = svg.closest('.minimap')?.querySelector('.mapnow');
  svg.querySelectorAll('text.ab2').forEach(t => t.remove());
  if (!svg.isConnected || v.width >= 974) { if (out) out.textContent = ''; return; }
  const k = v.width / svg.getBoundingClientRect().width, hits = {}, P2 = [...svg.querySelectorAll('path[data-st]')], pt = svg.createSVGPoint(), C = 18, R = 12;
  for (let i = 0; i < C; i++) for (let j = 0; j < R; j++) {
    pt.x = v.x + v.width * (i + .5) / C; pt.y = v.y + v.height * (j + .5) / R;
    const p = P2.find(p => { const b = BB[p.dataset.st]; return b && pt.x >= b[0] && pt.x <= b[0] + b[2] && pt.y >= b[1] && pt.y <= b[1] + b[3] && p.isPointInFill(pt); });
    if (p) (hits[p.dataset.st] ||= []).push([pt.x, pt.y]);
  }
  const fs = 14 * k;
  const put = [], clash = p => put.some(q => Math.abs(q[0] - p[0]) < 2.3 * fs && Math.abs(q[1] - p[1]) < 1.2 * fs);
  for (const [st, h] of Object.entries(hits).sort((a, b) => a[1].length - b[1].length)) {
    /* the spot nearest the middle of what shows, moved aside if another state's letters are already there */
    const mx = h.reduce((a, p) => a + p[0], 0) / h.length, my = h.reduce((a, p) => a + p[1], 0) / h.length, near = [...h].sort((a, b) => Math.hypot(a[0] - mx, a[1] - my) - Math.hypot(b[0] - mx, b[1] - my)), best = near.find(p => !clash(p)) || [[0, 1.25], [0, -1.25], [2.4, 0], [-2.4, 0]].map(o => [near[0][0] + o[0] * fs, near[0][1] + o[1] * fs]).find(p => !clash(p)) || near[0]; put.push(best);
    const t = document.createElementNS('http://www.w3.org/2000/svg', 'text'); t.setAttribute('class', 'ab ab2'); t.setAttribute('x', best[0]); t.setAttribute('y', best[1]); t.setAttribute('font-size', fs); t.textContent = st; svg.append(t);
  }
  if (out) { const l = Object.entries(hits).sort((a, b) => b[1].length - a[1].length).map(([st]) => STN[st]); out.innerHTML = l.length && l.length <= 8 ? `<b>Showing:</b> ${esc(l.join(', '))}` : ''; }
}
/* glide from the old view to the new one instead of jumping */
function glide(svg, from, home0) {
  const f = from.split(' ').map(Number), to = svg.getAttribute('viewBox').split(' ').map(Number), hc = svg.querySelector('circle.home'), rg = svg.querySelector('path.ring');
  const mv = home0 && hc ? [home0[0] - +hc.getAttribute('cx'), home0[1] - +hc.getAttribute('cy')] : null, moving = mv && Math.hypot(...mv) > .01;
  if ((f.join() === to.join() && !moving) || matchMedia('(prefers-reduced-motion: reduce)').matches) return nameStates(svg);
  const slide = x => { if (moving) for (const el of [hc, rg]) el?.setAttribute('transform', x ? `translate(${mv[0] * x} ${mv[1] * x})` : ''); };
  slide(1);
  const t0 = performance.now(), T = 500, lf = Math.log(f[2]), lt = Math.log(to[2]);
  const frame = now => {
    const u = Math.min(1, (now - t0) / T), e = u < .5 ? 4 * u ** 3 : 1 - (-2 * u + 2) ** 3 / 2, w = Math.exp(lf + (lt - lf) * e), q = (w - f[2]) / ((to[2] - f[2]) || 1);
    const z = Math.abs(to[2] - f[2]) < .01 ? e : q;
    svg.setAttribute('viewBox', [f[0] + (to[0] - f[0]) * z, f[1] + (to[1] - f[1]) * z, w, w * 610 / 975].join(' '));
    slide(1 - e);
    if (u < 1) requestAnimationFrame(frame); else { svg.setAttribute('viewBox', to.join(' ')); slide(0); nameStates(svg); }
  };
  requestAnimationFrame(frame);
}
let quick = false;
/* the Submit screen has its own address (#submit), so the back button returns to the classes */
function go(v) {
  if (v !== 'submit') lastSub = '';
  if (v === 'submit' && location.hash !== '#submit') location.hash = 'submit';
  else if (v !== 'submit' && location.hash) history.pushState(null, '', location.pathname + location.search);
  view = v; draw(); root.scrollIntoView({ block: 'start' });
}
addEventListener('hashchange', () => { const v = location.hash === '#submit' ? 'submit' : 'c'; if (v !== view) { view = v; lastSub = ''; draw(); } });
addEventListener('popstate', () => { const v = location.hash === '#submit' ? 'submit' : 'c'; if (v !== view) { view = v; draw(); } });

/* ---------- clicks and changes ---------- */
root.addEventListener('click', e => {
  const t = e.target.closest('[data-go],[data-ev],[data-close],[data-ics],[data-fmt],[data-subc],[data-tog],[data-act],[data-day],[data-mo],[data-b],[data-step],[data-next],[data-to],[data-mz],[data-mm],[data-mi],[data-st],[data-pin],[data-send]');
  if (!t) { if (e.target === dlg) dlg.close(); return; }
  const d = t.dataset, has = k => k in d;
  if (has('go')) return go(d.go);
  if (has('ev')) return void openEv(d.ev);
  if (has('close')) return dlg.close();
  if (has('ics')) return ics(EVS.get(d.ics));
  if (has('send')) return void send(t.closest('form'));
  if (d.act === 'more') { if (sort === 'most' && F.b.length > 1) mostN += 20; else if (curL?.next && !curL.busy) loadPage(curL, false); draw(true); return; }
  mostN = 20;
  if (has('fmt')) { F.f = d.fmt; F.pin = null; fmtSet = true; }
  else if (has('mm')) { /* only one way to choose a place is on at a time */
    if (mapMode !== d.mm) { mapMode = d.mm; F.pin = null; if (d.mm === 'st') setZip(); else F.st = ''; placeFmt(); } }
  else if (has('subc')) sub.c = d.subc;
  else if (has('tog')) { F[d.tog] = !F[d.tog]; F.pin = null; }
  else if (has('act')) {
    if (d.act === 'clear') { F = { ...F0 }; fmtSet = false; mapMode = 'st'; mz = home = null; badgeQ = sort = ''; step = 1; }
    if (d.act === 'nozip') { setZip(); placeFmt(); }
    if (d.act === 'unpin') { F.pin = null; placeFmt(); }
    if (d.act === 'again') { lastSub = ''; formStarted = 0; }
    if (d.act === 'retry') retry();
  }
  else if (has('day')) F.day = F.day === d.day ? '' : d.day;
  else if (has('mo')) { const i = MONTHS.indexOf(month); month = MONTHS[Math.max(0, Math.min(MONTHS.length - 1, (i < 0 ? 0 : i) + +d.mo))]; F.day = ''; }
  else if (has('b')) { const b = d.b; F.b = !b ? [] : F.b.includes(b) ? F.b.filter(x => x !== b) : [...F.b, b]; if (!b) F.eagle = false; F.pin = null; }
  else if (has('step')) step = step === +d.step ? 0 : +d.step;
  else if (has('next')) step = +d.next;
  else if (has('mi')) F.mi = +d.mi;
  else if (has('mz')) mz = d.mz === 'reset' ? null : d.mz === 'ne' ? NE : d.mz === 'out' ? zoomBy(mz, 1.8) : F.st && !mz ? stateBox(F.st, 1.8) : zoomBy(mz, .55);
  else if (has('st') && mapMode === 'pt') { setSpot(e, d.st); placeFmt(); }
  else if (has('st')) { const was = mz; setZip(); mz = was; F.st = d.st; F.pin = null; if (F.st) mz = zoomBy(mz, .55, ...mapPt(t.closest('svg'), e.clientX, e.clientY)); offOnline(); placeFmt(); }
  else if (has('pin')) {
    /* a numbered pin that covers a wide area zooms in first; once its events are close together it picks them */
    const [x, y, w, h] = d.box.split(',').map(Number), full = mz && mz[2] <= 41;
    mz = zoomBy(mz, .55, x + w / 2, y + h / 2);
    if (d.pin && (Math.max(w, h) <= 6 || full)) { F.pin = d.pin.split(','); F.st = ''; offOnline(); placeFmt(); }
  }
  /* the buttons above the results stay put while the list under them changes */
  const bar = has('fmt') && t.closest('.fbar'), barTop = bar && bar.getBoundingClientRect().top, inSteps = t.closest('.steps');
  if (!has('mo') && !has('day') && !has('step') && !has('next')) toMatch();
  /* phones: fold the question just answered and move to the next one */
  const adv = view !== 'c' || !phone() ? null : has('to') ? +d.to : has('step') || has('next') ? step : !inSteps ? null : (has('fmt') && F.f === 'on') || (has('st') && F.st) ? 0 : has('day') && F.day ? 3 : null;
  if (adv !== null) step = adv;
  draw(true);
  if (adv !== null) $(has('step') && t.getAttribute('aria-expanded') === 'true' ? '#step' + d.step : step ? '#step' + step : '#res')?.scrollIntoView({ block: 'start' });
  else if (has('to')) $('#step' + d.to)?.scrollIntoView({ block: 'start' });
  if (bar) { scrollBy(0, $('#fbar0').getBoundingClientRect().top - barTop); $(`.fbar [data-fmt="${d.fmt}"]`)?.focus({ preventScroll: true }); }
});
root.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches?.('g.pin')) { e.preventDefault(); e.target.dispatchEvent(new MouseEvent('click', { bubbles: true })); } });
root.addEventListener('change', e => {
  const t = e.target;
  if (t.id === 'tz') { TZ = t.value; return draw(true); }
  mostN = 20;
  if (t.id === 'sort') { sort = t.value; return draw(true); }
  if (t.id === 'mi') { F.mi = +t.value; toMatch(); return draw(true); }
  if (t.dataset.f !== 'st') return;
  F.st = t.value; F.pin = null; setZip(); mapMode = 'st'; mz = null;
  if (F.st) { offOnline(); mz = stateBox(F.st, 1.8); if (phone()) step = 0; }
  placeFmt(); toMatch(); draw(true);
});
root.addEventListener('input', e => { if (e.target.id === 'bq') { badgeQ = e.target.value; draw(true); } });
root.addEventListener('submit', e => { if (e.target.id === 'sf') { e.preventDefault(); send(e.target); } });

/* ---------- Submit a class ---------- */
const time12 = v => { const [h, m] = v.split(':').map(Number); return `${h % 12 || 12}${m ? ':' + String(m).padStart(2, '0') : ''} ${h < 12 ? 'AM' : 'PM'}`; };
async function send(form) {
  if (sending) return;
  const f = new FormData(form), g = k => (f.get(k) || '').toString().trim(), b = f.getAll('b'), er = $('#ferr');
  const miss = [['t', 'the class name'], ['d', 'the date'], ['u', 'the sign-up link'], ['h', 'the host'], ['who', 'your name'], ['em', 'your email']].filter(([k]) => !g(k)).map(x => x[1]);
  if (!b.length) miss.push('at least one merit badge');
  if (g('f') === 'in' && !g('st')) miss.push('the state');
  if (g('f') === 'in' && !g('l')) miss.push('the city and place');
  if (miss.length) return er.textContent = 'Please add ' + miss.join(', ') + '.';
  if (!/^https:\/\/\S+\.\S+/.test(g('u'))) return er.textContent = 'The sign-up link should start with https://';
  if (!/^\S+@\S+\.\S+$/.test(g('em'))) return er.textContent = 'Please check your email address.';
  if (g('d') < TODAY) return er.textContent = 'That date has already passed.';
  if (!f.get('k2')) return er.textContent = 'We only list live classes with a counselor, not Google Classroom or self-paced courses.';
  if (!f.get('k1') || !f.get('k3')) return er.textContent = 'Please confirm all three boxes.';
  const online = g('f') === 'on';
  const body = {
    event: {
      title: g('t'), host: g('h'), kind: g('c'), format: online ? 'online' : 'in',
      place: online ? '' : g('l'), state: online ? null : g('st'),
      badges: b, sessions: [{ start: g('d'), end: g('d'), time: g('tm') ? 'Starts ' + time12(g('tm')) : '' }],
      url: g('u'), price: g('p'), note: g('x'),
    },
    contact: { name: g('who'), email: g('em') },
    website: g('website'),
    startedAt: formStarted || Date.now(),
  };
  sending = true; draw(true);
  try {
    const r = await fetch(`${API}/v1/submissions`, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(body) });
    const a = await r.json().catch(() => ({}));
    sending = false;
    if (r.status === 201) { lastSub = a.message || `Thanks! "${g('t')}" was sent to Scoutmaster Bucky for review.`; formStarted = 0; draw(); root.scrollIntoView({ block: 'start' }); return; }
    draw(true);
    $('#ferr').textContent = [a.error || 'Something went wrong. Please try again.', ...(a.issues || [])].join(' ');
  } catch {
    sending = false; draw(true);
    $('#ferr').textContent = "We couldn't reach the server. Please check your connection and try again.";
  }
}

if (location.hash === '#submit') view = 'submit';
draw();
