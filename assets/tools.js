/* Interactive tools for the lesson library. Pure rules live in `logic` so they can be tested on their own.
   Each tool mounts on <div data-widget="name"></div>. */
(function (root) {
  'use strict';
  const rad = d => d * Math.PI / 180;
  const n360 = a => ((a % 360) + 360) % 360;
  const n180 = a => { const x = n360(a); return x > 180 ? x - 360 : x; };
  const deg3 = a => { const v = Math.round(n360(a)); return String(v === 0 ? 360 : v).padStart(3, '0'); };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const comma = n => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const pick = (a, r) => a[Math.floor((r || Math.random)() * a.length)];
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  /* ================= rules ================= */
  const logic = {};

  // 14 CFR 91.177(a): MEA, or MOCA when the navigation signal is available (VOR: within 22 NM of the VOR).
  logic.floor = function (o) {
    if (o.nav === 'gps') return { alt: o.moca, why: 'moca-gps' };
    return o.dist <= 22 ? { alt: o.moca, why: 'moca-vor' } : { alt: o.mea, why: 'mea' };
  };

  // 14 CFR 91.169(b)(2)(ii), helicopters.
  logic.alternate = function (o) {
    const need = Math.max(1000, o.minCeil + 400);
    if (!o.iap) return { required: true, need, reason: 'no-iap' };
    const c = o.ceil >= need, v = o.vis >= 2;
    return { required: !(c && v), need, ceilOk: c, visOk: v };
  };
  // 14 CFR 91.169(c)(1)(ii), helicopters.
  logic.alternateMins = o => ({ ceil: o.minCeil + 200, vis: Math.max(1, o.minVis) });

  // 14 CFR 61.57(c),(d). met and now are {y, m} with m 1..12. met = month the oldest needed task was logged.
  logic.currency = function (met, now) {
    const k = (now.y * 12 + now.m) - (met.y * 12 + met.m);
    if (k < 0) return { state: 'future', k };
    return { state: k <= 6 ? 'current' : k <= 12 ? 'grace' : 'ipc', k };
  };
  logic.addMonths = function (d, k) { const t = d.y * 12 + (d.m - 1) + k; return { y: Math.floor(t / 12), m: t % 12 + 1 }; };

  // 14 CFR 97.3 and AIM 10-1-2. Visibility in sixteenths of a statute mile.
  logic.heliVis = function (o) {
    const base = o.vis + (o.als || 0);
    if (o.copter) return { vis: base, step: 'copter' };
    if (o.note === 'na') return { vis: base, step: 'na' };
    if (o.kias > 90) return { vis: base, step: 'fast' };
    let v = base / 2, step = 'half';
    if (v < 4) { v = 4; step = 'floor'; }
    if (o.note === '12' && v < 12) { v = Math.min(12, base); step = 'note'; }
    return { vis: Math.min(v, base), step };
  };
  logic.frac = function (n) {
    const whole = Math.floor(n / 16); let a = n % 16, b = 16;
    if (a % 1 !== 0) { a *= 2; b *= 2; }
    if (!a) return String(whole);
    while (a % 2 === 0 && b > 1) { a /= 2; b /= 2; }
    const nice = { '1/2': '½', '1/4': '¼', '3/4': '¾', '1/8': '⅛', '3/8': '⅜', '5/8': '⅝', '7/8': '⅞' };
    return (whole || '') + (nice[a + '/' + b] || ((whole ? ' ' : '') + a + '/' + b));
  };

  // VOR indicator: brg = radial the aircraft is on, obs = selected course. needle: + is right, in degrees off course.
  logic.vor = function (brg, obs) {
    const d = n180(brg - obs), a = Math.abs(d);
    if (Math.abs(a - 90) < 4) return { flag: 'OFF', needle: d > 0 ? -10 : 10 };
    if (a < 90) return { flag: 'FROM', needle: d === 0 ? 0 : -d };
    return { flag: 'TO', needle: n180(brg - obs - 180) };
  };

  // Timed approach. angle: wind angle off the nose, 0..180.
  logic.timing = function (o) {
    const tas = o.ias * (1 + 0.02 * o.da / 1000);
    const head = o.wind * Math.cos(rad(o.angle));
    const gs = tas - head;
    return { tas, head, gs, sec: gs > 0 ? o.nm / gs * 3600 : Infinity };
  };
  logic.mmss = s => { s = Math.round(s); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

  // CDI full scale, GPS without WAAS, approach loaded. d = NM to the FAF, faf = NM from FAF to the airport.
  logic.cdi = function (d, faf) {
    if (d + faf > 30) return { mode: 'ENR', full: 5 };
    if (d > 2) return { mode: 'TERM', full: 1 };
    if (d > 0) return { mode: 'APR', full: 0.3 + 0.7 * d / 2 };
    return { mode: 'APR', full: 0.3 };
  };

  // Prescott RNAV (GPS) RWY 21L, Amdt 2D. crs = course TO PEVYU, dist in NM.
  logic.taa = function (crs, dist) {
    const ne = n360(crs - 118) <= 180;
    if (ne) return { area: 'ne', nopt: true, alt: dist <= 10 ? 9100 : 11600 };
    return { area: 'sw', nopt: false, alt: dist <= 4 ? 9100 : 10200 };
  };

  // Runway lights seen on the landing rollout; rem = feet of runway remaining, len = runway length.
  logic.rwy = function (rem, len) {
    return {
      edge: rem <= Math.min(2000, len / 2) ? 'yellow' : 'white',
      center: rem <= 1000 ? 'red' : rem <= 3000 ? 'alternating red and white' : 'white',
      sign: rem >= 1000 ? Math.floor(rem / 1000) : null
    };
  };

  // Next outbound leg: change it by about the inbound error, second for second (target 60 s).
  logic.holdTiming = inbound => Math.max(15, 60 + (60 - inbound));

  /* ================= helpers for the page ================= */
  let uidN = 0;
  function shell(el, title, body) {
    el.classList.add('ht', 'tool');
    el.innerHTML = '<div class="ht-top"><p class="ht-title">' + title + '</p><span class="tool-top"></span></div>' + body;
    return { q: s => el.querySelector(s), qa: s => Array.from(el.querySelectorAll(s)), top: el.querySelector('.tool-top') };
  }
  function range(id, key, label, min, max, step, value) {
    return '<div class="ht-field"><label for="' + id + key + '">' + label + '</label><div class="tl-row"><input type="range" id="' + id + key + '" data-k="' + key + '" min="' + min + '" max="' + max + '" step="' + step + '" value="' + value + '"><output class="tl-out" data-o="' + key + '"></output></div></div>';
  }
  function seg(key, label, opts, value) {
    return '<fieldset class="ht-field"><legend>' + label + '</legend><div class="seg seg-wide" role="group">' + opts.map(o => '<button type="button" data-s="' + key + '" data-v="' + o[0] + '" aria-pressed="' + (o[0] === value) + '">' + o[1] + '</button>').join('') + '</div></fieldset>';
  }
  function wire(w, st, render) {
    w.qa('input[type=range]').forEach(i => i.addEventListener('input', () => { st[i.dataset.k] = Number(i.value); render(); }));
    w.qa('select[data-k]').forEach(i => i.addEventListener('change', () => { st[i.dataset.k] = i.value; render(); }));
    w.qa('[data-s]').forEach(b => b.addEventListener('click', () => { st[b.dataset.s] = b.dataset.v; w.qa('[data-s="' + b.dataset.s + '"]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); render(); }));
  }
  const out = (w, k, t) => { w.q('[data-o="' + k + '"]').textContent = t; };
  const verdict = (big, cls, text) => '<p class="ht-entry ' + cls + '">' + big + '</p>' + text.map(t => '<p>' + t + '</p>').join('');
  const res = '<div class="ht-result" aria-live="polite"></div>';
  const two = (fig, panel) => '<div class="ht-body"><figure class="ht-fig">' + fig + '</figure><div class="ht-panel">' + panel + '</div></div>';

  const W = {};

  /* ---------- en route: how low can I go ---------- */
  W['altitude-floor'] = function (el) {
    const id = 'af' + (++uidN), st = { nav: 'vor', dist: 35, mea: 12000, moca: 10000 };
    const w = shell(el, 'How low can I fly?', two(
      '<svg viewBox="0 0 360 230" role="img" aria-label="Side view of an airway segment with the MEA, the MOCA and your lowest altitude"><g class="af-g"></g></svg><figcaption class="ht-cap">A made-up 50 NM segment. The orange line is your lowest legal altitude.</figcaption>',
      seg('nav', 'You navigate by', [['vor', 'VOR'], ['gps', 'IFR GPS']], 'vor') + range(id, 'dist', 'Distance from the VOR', 0, 50, 1, 35) + range(id, 'mea', 'MEA', 8000, 14000, 500, 12000) + range(id, 'moca', 'MOCA', 6000, 14000, 500, 10000) + res));
    function render() {
      if (st.moca > st.mea) { st.moca = st.mea; w.q('#' + id + 'moca').value = st.moca; }
      const r = logic.floor(st), X = d => 30 + d * 6.2, Y = a => 200 - (a - 4000) / 10500 * 175;
      out(w, 'dist', st.dist + ' NM'); out(w, 'mea', comma(st.mea)); out(w, 'moca', '*' + comma(st.moca));
      const path = st.nav === 'gps' ? 'M' + X(0) + ',' + Y(st.moca) + ' H' + X(50) : 'M' + X(0) + ',' + Y(st.moca) + ' H' + X(22) + ' V' + Y(st.mea) + ' H' + X(50);
      const t = Y(st.moca) + 24;
      w.q('.af-g').innerHTML = '<path d="M30,205 L30,' + (t + 40) + ' L90,' + (t + 26) + ' L150,' + (t + 34) + ' L215,' + t + ' L270,' + (t + 28) + ' L340,' + (t + 16) + ' L340,205 Z" class="tl-land"/>' +
        '<line x1="30" x2="340" y1="' + Y(st.mea) + '" y2="' + Y(st.mea) + '" class="tl-dash"/><text x="338" y="' + (Y(st.mea) - 6) + '" class="tl-t tl-e">MEA ' + comma(st.mea) + '</text>' +
        '<line x1="30" x2="340" y1="' + Y(st.moca) + '" y2="' + Y(st.moca) + '" class="tl-dash"/><text x="338" y="' + (Y(st.moca) + 14) + '" class="tl-t tl-e">MOCA *' + comma(st.moca) + '</text>' +
        '<line x1="' + X(22) + '" x2="' + X(22) + '" y1="14" y2="205" class="tl-dash"/><text x="' + X(22) + '" y="221" class="tl-t tl-m">22 NM</text><text x="30" y="221" class="tl-t tl-m">VOR</text>' +
        '<path d="' + path + '" class="tl-act"/><circle cx="' + X(st.dist) + '" cy="' + Y(r.alt) + '" r="7" class="tl-me"/>';
      const why = { mea: 'You are more than 22 NM from the VOR, so you cannot count on its signal at the MOCA. Stay at or above the MEA.', 'moca-vor': 'Within 22 NM of the VOR the signal is good at the MOCA, so you may go down to it.', 'moca-gps': 'An approved GPS gives you a navigation signal along the whole segment, so the MOCA works everywhere on it.' }[r.why];
      w.q('.ht-result').innerHTML = verdict(comma(r.alt) + ' ft', '', [why, 'You still need ATC\'s clearance for the altitude.']);
    }
    wire(w, st, render); render();
  };

  /* ---------- holding: timing and wind ---------- */
  W['hold-timing'] = function (el) {
    const id = 'hw' + (++uidN), st = { inb: 45, corr: 5 };
    const w = shell(el, 'Hold wind corrector', '<div class="ht-panel">' + range(id, 'inb', 'Your last inbound leg took', 30, 90, 5, 45) + range(id, 'corr', 'Inbound wind correction (− left, + right)', -15, 15, 1, 5) + res + '</div>');
    function render() {
      out(w, 'inb', logic.mmss(st.inb)); out(w, 'corr', st.corr === 0 ? 'none' : Math.abs(st.corr) + '° ' + (st.corr < 0 ? 'left' : 'right'));
      const o = -3 * st.corr, t = logic.holdTiming(st.inb);
      w.q('.ht-result').innerHTML = verdict(logic.mmss(t) + ' outbound', '', [
        st.inb === 60 ? 'The inbound leg was one minute. Keep the same outbound time.' : 'The inbound leg was ' + Math.abs(60 - st.inb) + ' seconds too ' + (st.inb < 60 ? 'short, so make the next outbound leg longer.' : 'long, so make the next outbound leg shorter.'),
        st.corr === 0 ? 'No crosswind correction needed.' : '<b>Outbound correction: about ' + Math.abs(o) + '° ' + (o < 0 ? 'left' : 'right') + '.</b> Three times the inbound correction, the other way, because you have turned around.',
        'Both are starting points, for a 1-minute leg after a 1-minute outbound. Time the next inbound leg and adjust again.']);
    }
    wire(w, st, render); render();
  };

  /* ---------- clearance copying ---------- */
  const LTR = { A: 'Alfa', B: 'Bravo', C: 'Charlie', D: 'Delta', E: 'Echo', F: 'Foxtrot', G: 'Golf', H: 'Hotel', K: 'Kilo', M: 'Mike', P: 'Papa', R: 'Romeo', T: 'Tango', W: 'Whiskey' };
  const NUM = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'niner'];
  const say = s => String(s).split('').map(c => c === '.' ? 'point' : /\d/.test(c) ? NUM[+c] : (LTR[c] || c)).join(' ');
  logic.makeClearance = function (r) {
    r = r || Math.random;
    const dest = pick(['Flagstaff', 'Winslow', 'Sedona', 'Kingman', 'Show Low', 'Page', 'Safford'], r);
    const alt = pick([7, 8, 9, 10, 11], r), exp = alt + pick([2, 3, 4], r), mins = pick([5, 10], r);
    const freq = (118 + Math.floor(r() * 18)) + '.' + pick(['1', '25', '4', '55', '7', '85', '9'], r);
    let sq; do { sq = [0, 0, 0, 0].map(() => Math.floor(r() * 8)).join(''); } while (/^(7[567]00|1200|0000)$/.test(sq) || sq[0] === '0');
    const tail = 'N' + (10 + Math.floor(r() * 89)) + pick(['A', 'B', 'C', 'D', 'G', 'H', 'K', 'M'], r) + pick(['A', 'E', 'F', 'P', 'R', 'T'], r);
    const route = pick([['as filed', 'as filed'], ['radar vectors, then as filed', 'radar vectors as filed']], r);
    const text = tail + ', cleared to the ' + dest + ' airport, ' + route[0] + '. Climb and maintain ' + comma(alt * 1000) + ', expect ' + comma(exp * 1000) + ' ' + mins + ' minutes after departure. Departure frequency ' + freq + ', squawk ' + sq + '.';
    const th = n => n >= 10 ? say(n) + ' thousand' : NUM[n] + ' thousand';
    const spoken = 'Helicopter ' + say(tail.slice(1)) + ', cleared to the ' + dest + ' airport, ' + route[0] + '. Climb and maintain ' + th(alt) + ', expect ' + th(exp) + ', ' + (mins === 5 ? 'five' : 'one zero') + ' minutes after departure. Departure frequency ' + say(freq) + '. Squawk ' + say(sq) + '.';
    return { text, spoken, c: dest, r: route[1], a: alt * 1000, exp: exp * 1000, mins, f: freq, t: sq };
  };
  logic.checkClearance = function (d, x) {
    const z = s => String(s || '').toLowerCase();
    const altOk = (s, v) => { const m = z(s).replace(/,/g, '').match(/\d+(\.\d+)?/g) || []; return m.some(n => +n === v || +n * 1000 === v || +n * 100 === v); };
    return {
      c: z(x.c).replace(/[^a-z]/g, '').includes(d.c.toLowerCase().replace(/[^a-z]/g, '')),
      r: /filed|af\b/.test(z(x.r)) && (!/radar/.test(d.r) || /rv|radar|vector/.test(z(x.r))),
      a: altOk(x.a, d.a),
      f: Math.abs(parseFloat(z(x.f)) - parseFloat(d.f)) < 0.001,
      t: z(x.t).replace(/\D/g, '') === d.t
    };
  };
  W['clearance-trainer'] = function (el) {
    const id = 'ct' + (++uidN); let d, shown = false;
    const canTalk = typeof speechSynthesis !== 'undefined' && typeof SpeechSynthesisUtterance !== 'undefined';
    const F = [['c', 'C', 'Clearance limit', 'airport'], ['r', 'R', 'Route', 'AF, or RV then AF'], ['a', 'A', 'Altitude', 'first altitude, then expect'], ['f', 'F', 'Frequency', 'departure'], ['t', 'T', 'Transponder', 'four digits']];
    const w = shell(el, 'Copy the clearance', '<div class="ht-panel"><p>Get a pen. ' + (canTalk ? 'Listen to the clearance, or show the text for a few seconds and hide it.' : 'Show the clearance for a few seconds, then hide it.') + ' Fill in each line from your notes, then check.</p><div class="tl-btns">' + (canTalk ? '<button type="button" class="btn" data-a="play">Listen</button>' : '') + '<button type="button" class="btn" data-a="show">Show text</button></div><p class="clearance" hidden></p>' +
      '<div class="craft">' + F.map(f => '<label for="' + id + f[0] + '"><b>' + f[1] + '</b><span>' + f[2] + '</span></label><input type="text" autocomplete="off" autocapitalize="characters" id="' + id + f[0] + '" data-f="' + f[0] + '" placeholder="' + f[3] + '">').join('') + '</div>' +
      '<div class="tl-btns"><button type="button" class="btn btn-primary" data-a="check">Check</button><button type="button" class="btn" data-a="next">New clearance</button></div>' + '<div class="ht-result" aria-live="polite" hidden></div><p class="small muted">Practice clearances are made up. Real ones may add a departure procedure, a release time or an EFC.</p></div>');
    const p = w.q('.clearance');
    const vis = v => { shown = v; p.hidden = !v; w.q('[data-a="show"]').textContent = v ? 'Hide text' : 'Show text'; };
    function next() { d = logic.makeClearance(); p.textContent = '"' + d.text + '"'; vis(false); w.qa('[data-f]').forEach(i => { i.value = ''; i.className = ''; }); w.q('.ht-result').hidden = true; if (canTalk) speechSynthesis.cancel(); }
    el.addEventListener('click', e => {
      const b = e.target.closest('[data-a]'); if (!b) return;
      if (b.dataset.a === 'next') next();
      if (b.dataset.a === 'show') vis(!shown);
      if (b.dataset.a === 'play') { try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(d.spoken); u.lang = 'en-US'; u.rate = 1.05; speechSynthesis.speak(u); } catch (_) { vis(true); } }
      if (b.dataset.a === 'check') {
        const x = {}; w.qa('[data-f]').forEach(i => { x[i.dataset.f] = i.value; });
        const r = logic.checkClearance(d, x), n = Object.values(r).filter(Boolean).length;
        w.qa('[data-f]').forEach(i => { i.className = r[i.dataset.f] ? 'ok' : 'no'; });
        const box = w.q('.ht-result'); box.hidden = false; vis(true);
        box.innerHTML = verdict(n + ' of 5', '', ['C ' + d.c + ' · R ' + d.r + ' · A ' + comma(d.a) + ', expect ' + comma(d.exp) + ' in ' + d.mins + ' · F ' + d.f + ' · T ' + d.t, 'Now read it back out loud, start to finish. There is no EFC because the limit is your destination.']);
      }
    });
    next();
  };

  /* ---------- alternate airport ---------- */
  W['alternate-check'] = function (el) {
    const id = 'ac' + (++uidN), st = { iap: 'yes', ceil: 1200, vis: 3, minCeil: 450, minVis: 1 };
    const w = shell(el, 'Do I need an alternate?', '<div class="ht-panel">' + seg('iap', 'Destination has an instrument approach', [['yes', 'Yes'], ['no', 'No']], 'yes') + range(id, 'ceil', 'Lowest forecast ceiling, ETA to 1 hour after', 200, 3000, 50, 1200) + range(id, 'vis', 'Lowest forecast visibility', 0.5, 6, 0.5, 3) + range(id, 'minCeil', 'Lowest approach minimum, feet above the airport', 200, 1200, 10, 450) + res + '</div>');
    function render() {
      out(w, 'ceil', comma(st.ceil) + ' ft'); out(w, 'vis', st.vis + ' SM'); out(w, 'minCeil', comma(st.minCeil) + ' ft');
      const r = logic.alternate({ iap: st.iap === 'yes', ceil: st.ceil, vis: st.vis, minCeil: st.minCeil });
      w.q('.ht-result').innerHTML = verdict(r.required ? 'File an alternate' : 'No alternate needed', r.required ? 'c-teardrop' : 'c-parallel', r.reason === 'no-iap' ? ['With no instrument approach at the destination, a helicopter must always list one.'] : [
        'Ceiling: you need at least <b>' + comma(r.need) + ' ft</b>, the higher of 1,000 ft above the airport and 400 ft above the approach minimum (' + comma(st.minCeil) + ' + 400 = ' + comma(st.minCeil + 400) + '). ' + (r.ceilOk ? 'You have it.' : 'You don\'t.'),
        'Visibility: you need at least <b>2 SM</b>. ' + (r.visOk ? 'You have it.' : 'You don\'t.')]);
    }
    wire(w, st, render); render();
  };

  /* ---------- signs and markings ---------- */
  const T = (x, y, s, fill, size, a) => '<text x="' + x + '" y="' + y + '" text-anchor="' + (a || 'middle') + '" dominant-baseline="central" font-family="Arial,Helvetica,sans-serif" font-weight="700" font-size="' + (size || 54) + '" fill="' + fill + '">' + s + '</text>';
  const board = (bg, inner, border) => '<rect x="40" y="35" width="240" height="90" rx="4" fill="' + bg + '" stroke="' + (border || '#111') + '" stroke-width="' + (border ? 6 : 2) + '"/>' + inner;
  const pave = inner => '<rect width="320" height="160" fill="#50565c"/>' + inner;
  const Yl = '#f7c600', Rd = '#c8102e', Bk = '#111', Wh = '#fff';
  const hl = (y, dash) => '<line x1="0" x2="320" y1="' + y + '" y2="' + y + '" stroke="' + Yl + '" stroke-width="7"' + (dash ? ' stroke-dasharray="26 18"' : '') + '/>';
  const ARROW = (x, y, r, c) => '<path transform="translate(' + x + ',' + y + ') rotate(' + r + ')" d="M0,-22 L16,0 H6 V22 H-6 V0 H-16 Z" fill="' + c + '"/>';
  const SIGNS = [
    { n: 'Runway holding position sign', s: board(Rd, T(160, 80, '12-30', Wh)), w: 'White on red is a mandatory sign: you are about to enter a runway. At a towered airport, stop here until ATC clears you.', src: 'AIM 2-3-8' },
    { n: 'ILS critical area sign', s: board(Rd, T(160, 80, 'ILS', Wh)), w: 'Marks the ILS critical area. When ATC tells you to hold short of it, stay behind it so you don\'t disturb the signal.', src: 'AIM 2-3-8' },
    { n: 'No entry sign', s: board(Rd, '<circle cx="160" cy="80" r="34" fill="none" stroke="#fff" stroke-width="7"/><rect x="138" y="74" width="44" height="12" fill="#fff"/>'), w: 'Aircraft may not enter this area, such as a one-way taxiway or a vehicle road.', src: 'AIM 2-3-8' },
    { n: 'Taxiway location sign', s: board(Bk, T(160, 80, 'A', Yl), Yl), w: 'Yellow on black tells you where you are. You are on taxiway A.', src: 'AIM 2-3-9' },
    { n: 'Direction sign', s: board(Yl, T(130, 80, 'B', Bk) + ARROW(200, 80, 90, Bk)), w: 'Black on yellow with an arrow points the way. Turn right for taxiway B.', src: 'AIM 2-3-10' },
    { n: 'Destination sign', s: board(Yl, T(132, 80, 'APRON', Bk, 36) + ARROW(240, 80, 45, Bk)), w: 'Black on yellow with a place name: the way to a destination on the airport, such as the apron or a runway.', src: 'AIM 2-3-11' },
    { n: 'Runway distance remaining sign', s: board(Bk, T(160, 80, '3', Wh, 70)), w: 'White number on black: thousands of feet of runway left. This one means 3,000 feet.', src: 'AIM 2-3-13' },
    { n: 'Runway boundary sign', s: board(Yl, '<g stroke="#111" stroke-width="6"><line x1="60" x2="260" y1="56" y2="56" stroke-dasharray="22 14"/><line x1="60" x2="260" y1="72" y2="72" stroke-dasharray="22 14"/><line x1="60" x2="260" y1="90" y2="90"/><line x1="60" x2="260" y1="106" y2="106"/></g>'), w: 'Seen as you leave the runway. You are clear of the runway once you are past it.', src: 'AIM 2-3-9' },
    { n: 'Runway holding position marking', s: pave(hl(48, 1) + hl(66, 1) + hl(88) + hl(106)), w: 'Two dashed and two solid yellow lines. From the solid side, stop unless you are cleared onto the runway. From the dashed side, keep going to clear the runway.', src: 'AIM 2-3-5' },
    { n: 'ILS critical area holding marking', s: pave(hl(56) + hl(104) + [20, 40, 110, 130, 200, 220, 290, 310].map(x => '<line x1="' + x + '" x2="' + x + '" y1="56" y2="104" stroke="' + Yl + '" stroke-width="6"/>').join('')), w: 'Looks like a ladder across the taxiway. Hold here when ATC tells you to hold short of the ILS critical area.', src: 'AIM 2-3-5' },
    { n: 'Taxiway intersection holding marking', s: pave(hl(80, 1)), w: 'One dashed yellow line. Hold here if ATC tells you to hold short of the crossing taxiway.', src: 'AIM 2-3-5' },
    { n: 'Displaced threshold', s: pave('<rect x="190" y="10" width="12" height="140" fill="#fff"/>' + [35, 80, 125].map(y => '<path d="M168,' + (y - 14) + ' L186,' + y + ' L168,' + (y + 14) + '" fill="none" stroke="#fff" stroke-width="6"/>').join('') + '<path d="M20,80 H120 M100,66 L122,80 L100,94" fill="none" stroke="#fff" stroke-width="7"/>' + [20, 42, 64, 86, 108, 130].map(y => '<rect x="225" y="' + y + '" width="80" height="10" fill="#fff"/>').join('')), w: 'White arrows lead to a white bar. You may take off over the pavement before the bar, or roll out on it when landing from the other end. You may not touch down on it.', src: 'AIM 2-3-3' },
    { n: 'Chevrons (blast pad or stopway)', s: pave([0, 70, 140, 210].map(x => '<path d="M' + (x + 10) + ',10 L' + (x + 60) + ',80 L' + (x + 10) + ',150" fill="none" stroke="' + Yl + '" stroke-width="10"/>').join('')), w: 'Yellow chevrons mark pavement in line with the runway that you may not use for landing, takeoff or taxiing.', src: 'AIM 2-3-3' },
    { n: 'Taxiway edge marking, solid', s: '<rect width="320" height="160" fill="#7f8a80"/><rect width="320" height="92" fill="#50565c"/>' + hl(76) + hl(90), w: 'Two solid yellow lines: the pavement beyond is not meant for aircraft. Don\'t cross.', src: 'AIM 2-3-4' },
    { n: 'Taxiway edge marking, dashed', s: pave(hl(73, 1) + hl(87, 1)), w: 'Two dashed yellow lines: the taxiway edge, next to pavement you may use, such as an apron.', src: 'AIM 2-3-4' },
    { n: 'Heliport marking', s: pave('<circle cx="160" cy="80" r="68" fill="none" stroke="#fff" stroke-width="5"/>' + T(160, 82, 'H', Wh, 92)), w: 'The H marks the landing and takeoff area. It is turned to line up with the preferred approach.', src: 'AIM 2-3-6' },
    { n: 'Hospital heliport marking', s: pave('<path d="M135,8 h50 v47 h47 v50 h-47 v47 h-50 v-47 h-47 v-50 h47 z" fill="#fff"/>' + T(160, 82, 'H', Rd, 66)), w: 'A red H on a white cross marks a hospital heliport.', src: 'AIM 2-3-2' }
  ];
  W['sign-spotter'] = function (el) {
    let order = [], cur, right = 0, tries = 0;
    const w = shell(el, 'Sign and marking spotter', two('<svg viewBox="0 0 320 160" class="sign" role="img" aria-label="Airport sign or marking to identify"></svg>', '<p class="tl-q"><b>What is this?</b></p><div class="tl-choices"></div><div class="ht-result" aria-live="polite" hidden></div>') );
    function next() {
      if (!order.length) order = shuffle(SIGNS);
      cur = order.pop();
      w.q('svg.sign').innerHTML = cur.s;
      const opts = shuffle([cur].concat(shuffle(SIGNS.filter(x => x !== cur)).slice(0, 3)));
      w.q('.tl-choices').innerHTML = opts.map(o => '<button type="button" class="opt" data-n="' + esc(o.n) + '">' + o.n + '</button>').join('');
      w.q('.ht-result').hidden = true; w.top.textContent = tries ? right + ' of ' + tries : '';
    }
    el.addEventListener('click', e => {
      if (e.target.closest('[data-next]')) return next();
      const b = e.target.closest('.opt'); if (!b || b.disabled) return;
      const ok = b.dataset.n === cur.n; tries++; if (ok) right++;
      w.qa('.opt').forEach(x => { x.disabled = true; if (x.dataset.n === cur.n) x.classList.add('is-right'); else if (x === b) x.classList.add('is-wrong'); });
      const r = w.q('.ht-result'); r.hidden = false; w.top.textContent = right + ' of ' + tries;
      r.innerHTML = '<p class="ht-verdict ' + (ok ? 'ok">Correct.' : 'no">It\'s the ' + cur.n.charAt(0).toLowerCase() + cur.n.slice(1) + '.') + '</p><p>' + cur.w + '</p><p class="small muted">Source: ' + cur.src + '</p><button type="button" class="btn" data-next>Next</button>';
    });
    next();
  };

  /* ---------- runway lights ---------- */
  W['runway-lights'] = function (el) {
    const id = 'rl' + (++uidN), st = { rem: 5000 }, LEN = 8000;
    const w = shell(el, 'What do the runway lights tell me?', two('<svg viewBox="0 0 320 230" role="img" aria-label="Runway lights ahead of you at night"><g class="rl-g"></g></svg><figcaption class="ht-cap">An 8,000 ft instrument runway at night, looking down it on the rollout.</figcaption>', range(id, 'rem', 'Runway remaining', 200, 8000, 100, 5000) + res));
    const inp = w.q('input'); inp.style.direction = 'rtl';
    function render() {
      const r = logic.rwy(st.rem, LEN); let s = '<rect width="320" height="230" fill="#0a0f18"/>';
      const P = d => 1 / (1 + d / 420), y = d => 40 + 185 * P(d), hw = d => 150 * P(d);
      s += '<path d="M' + (160 - hw(st.rem)) + ',' + y(st.rem) + ' L' + (160 + hw(st.rem)) + ',' + y(st.rem) + ' L310,225 L10,225 Z" fill="#171e29"/>';
      const dot = (x, yy, c, k) => '<circle cx="' + x.toFixed(1) + '" cy="' + yy.toFixed(1) + '" r="' + Math.max(.9, 4.6 * k).toFixed(1) + '" fill="' + c + '"/>';
      const col = { w: '#fff8e6', y: '#ffc21a', r: '#ff3b30', g: '#30d158' };
      let k = 0;
      for (let d = Math.ceil(st.rem / 100) * 100; d >= 0; d -= 100) { // d = feet from runway end
        const a = st.rem - d; if (a < 0) continue; k = P(a);
        if (d % 200 === 0) { const c = d <= 2000 ? col.y : col.w; s += dot(160 - hw(a), y(a), c, k) + dot(160 + hw(a), y(a), c, k); }
        const cc = d <= 1000 ? col.r : d <= 3000 ? (d / 100 % 2 ? col.r : col.w) : col.w; s += dot(160, y(a), cc, k * .8);
        if (d > 0 && d % 1000 === 0 && a > 60) { const hh = 30 * k; s += '<rect x="' + (160 - hw(a) - hh * 1.5) + '" y="' + (y(a) - hh * 1.2) + '" width="' + hh + '" height="' + hh * 1.1 + '" fill="#000" stroke="#889" stroke-width=".7"/>' + (hh > 7 ? T(160 - hw(a) - hh, y(a) - hh * .63, d / 1000, '#fff', hh * .9) : ''); }
      }
      for (let i = -4; i <= 4; i++) s += dot(160 + hw(st.rem) * i / 4, y(st.rem), col.r, P(st.rem));
      w.q('.rl-g').innerHTML = s; out(w, 'rem', comma(st.rem) + ' ft');
      w.q('.ht-result').innerHTML = '<p class="ht-entry">' + (st.rem <= 1000 ? 'Last 1,000 ft' : st.rem <= 2000 ? 'Caution zone' : st.rem <= 3000 ? 'Last 3,000 ft' : 'Plenty left') + '</p><ul class="tl-list"><li>Centerline lights where you are: <b>' + r.center + '</b></li><li>Edge lights where you are: <b>' + r.edge + '</b></li><li>Runway end lights: <b>red</b> from this side, <b>green</b> from the approach side</li></ul><p class="small muted">Sources: AIM 2-1-4, AIM 2-1-5</p>';
    }
    wire(w, st, render); render();
  };

  /* ---------- instrument currency ---------- */
  W['currency-check'] = function (el) {
    const id = 'cc' + (++uidN), M = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    const now = new Date(), cur = { y: now.getFullYear(), m: now.getMonth() + 1 };
    const opts = []; for (let k = 0; k < 18; k++) { const d = logic.addMonths(cur, -k); opts.push('<option value="' + d.y + '-' + d.m + '"' + (k === 4 ? ' selected' : '') + '>' + M[d.m - 1] + ' ' + d.y + '</option>'); }
    const st = { met: '' };
    const w = shell(el, 'Am I instrument current?', '<div class="ht-panel"><div class="ht-field"><label for="' + id + '">Month you logged the oldest task that still counts</label><select id="' + id + '" data-k="met">' + opts.join('') + '</select></div><p class="small muted">Look back for your sixth-most-recent approach, your last hold, and your last course intercept and track. Pick the month of whichever is oldest.</p>' + res + '</div>');
    st.met = w.q('select').value;
    const fmt = d => M[d.m - 1] + ' ' + d.y;
    function render() {
      const p = st.met.split('-').map(Number), met = { y: p[0], m: p[1] }, r = logic.currency(met, cur), e1 = fmt(logic.addMonths(met, 6)), e2 = fmt(logic.addMonths(met, 12));
      w.q('.ht-result').innerHTML = r.state === 'current' ? verdict('Current', 'c-parallel', ['You may act as PIC under IFR through the end of <b>' + e1 + '</b>.', 'After that you have through ' + e2 + ' to catch up with a safety pilot or instructor.'])
        : r.state === 'grace' ? verdict('Not current', 'c-teardrop', ['You may not act as PIC under IFR. Your currency ran out at the end of ' + e1 + '.', 'Through the end of <b>' + e2 + '</b> you can get it back by logging the missing tasks in simulated conditions with a safety pilot or instructor, or in an approved training device.'])
        : verdict('Proficiency check needed', 'c-direct', ['More than six calendar months have passed since currency ran out, so only an <b>instrument proficiency check</b> restores it.']);
    }
    wire(w, st, render); render();
  };

  /* ---------- approach segments ---------- */
  const SEG = [
    { k: 'feeder', n: 'Feeder route', a: [12, 40, 72, 40], t: 'Takes you from the en route structure to the initial approach fix (IAF). It is not counted as a segment, but it is part of your approach clearance.', d: 'Fly the charted course at or above the charted altitude.' },
    { k: 'initial', n: 'Initial segment', a: [72, 40, 150, 72], t: 'IAF to the intermediate fix (IF). It lines you up with the approach. It can be a radial, a DME arc, a procedure turn, a hold or vectors.', d: 'Brief the approach and get the radios set before you start it.' },
    { k: 'inter', n: 'Intermediate segment', a: [150, 72, 222, 88], t: 'IF to the final approach fix (FAF). It positions you for the final descent.', d: 'Slow to approach speed and finish your checks here.' },
    { k: 'final', n: 'Final segment', a: [222, 88, 330, 158], t: 'FAF to the missed approach point (MAP), or to landing. You descend to the MDA or DA and look for the runway.', d: 'Start the clock at the FAF. Hold course, speed and minimums.' },
    { k: 'missed', n: 'Missed approach segment', a: [330, 158, 392, 70], t: 'From the MAP to a fix where you can hold, try again or go somewhere else. It climbs you clear of obstacles.', d: 'Climb first. Then fly the published path and tell ATC.' }];
  W['approach-explorer'] = function (el) {
    let i = 0;
    const w = shell(el, 'Fly down the segments', '<div class="tl-pad"><svg viewBox="0 0 410 200" role="img" aria-label="Approach segments from the side"><g class="ae-g"></g></svg></div><div class="ht-panel"><div class="tl-btns"><button type="button" class="btn" data-d="-1">Back</button><button type="button" class="btn btn-primary" data-d="1">Next segment</button></div>' + res + '</div>');
    function render() {
      let s = '<rect x="0" y="176" width="410" height="24" class="tl-land"/><rect x="318" y="172" width="70" height="5" fill="currentColor"/>';
      SEG.forEach((g, j) => { const a = g.a; s += '<line x1="' + a[0] + '" y1="' + a[1] + '" x2="' + a[2] + '" y2="' + a[3] + '" class="' + (j === i ? 'tl-act' : 'tl-line') + '"' + (g.k === 'feeder' || g.k === 'missed' ? ' stroke-dasharray="7 5"' : '') + '/><rect data-i="' + j + '" x="' + Math.min(a[0], a[2]) + '" y="20" width="' + (Math.abs(a[2] - a[0])) + '" height="150" fill="transparent" style="cursor:pointer"/>'; });
      [['IAF', 72, 40], ['IF', 150, 72], ['FAF', 222, 88], ['MAP', 330, 158]].forEach(f => { s += '<line x1="' + f[1] + '" x2="' + f[1] + '" y1="' + f[2] + '" y2="176" class="tl-dash"/><circle cx="' + f[1] + '" cy="' + f[2] + '" r="4" class="tl-fix"/><text x="' + (f[1] + (f[0] === 'MAP' ? 11 : 0)) + '" y="' + (f[2] + (f[0] === 'MAP' ? 7 : -11)) + '" class="tl-t ' + (f[0] === 'MAP' ? '' : 'tl-m') + '">' + f[0] + '</text>'; });
      const a = SEG[i].a; s += '<circle cx="' + (a[0] + a[2]) / 2 + '" cy="' + (a[1] + a[3]) / 2 + '" r="7" class="tl-me"/>';
      w.q('.ae-g').innerHTML = s;
      w.q('.ht-result').innerHTML = verdict(SEG[i].n, '', [SEG[i].t, '<b>Your job:</b> ' + SEG[i].d]);
      w.top.textContent = (i + 1) + ' / ' + SEG.length;
    }
    el.addEventListener('click', e => { const b = e.target.closest('[data-d],[data-i]'); if (!b) return; i = b.dataset.i ? +b.dataset.i : (i + Number(b.dataset.d) + SEG.length) % SEG.length; render(); });
    render();
  };

  /* ---------- helicopter visibility ---------- */
  W['heli-minimums'] = function (el) {
    const id = 'hm' + (++uidN), V = [8, 10, 12, 14, 16, 18, 20, 24, 28, 32], st = { vis: '16', als: '0', note: 'none', kias: 80, copter: 'no' };
    const w = shell(el, 'Helicopter visibility calculator', '<div class="ht-panel"><div class="tl-2"><div class="ht-field"><label for="' + id + 'v">Category A visibility</label><select id="' + id + 'v" data-k="vis">' + V.map(v => '<option value="' + v + '"' + (v === 16 ? ' selected' : '') + '>' + logic.frac(v) + ' SM</option>').join('') + '</select></div><div class="ht-field"><label for="' + id + 'a">Added for inoperative lights</label><select id="' + id + 'a" data-k="als"><option value="0">Nothing out</option><option value="4">+ ¼ SM</option><option value="8">+ ½ SM</option></select></div></div><div class="ht-field"><label for="' + id + 'n">Chart note about helicopters</label><select id="' + id + 'n" data-k="note"><option value="none">No note</option><option value="12">Visibility reduction below ¾ SM NA</option><option value="na">Visibility Reduction by Helicopters NA</option></select></div>' + range(id, 'kias', 'Airspeed at the missed approach point', 60, 110, 5, 80) + seg('copter', 'COPTER in the title', [['no', 'No'], ['yes', 'Yes']], 'no') + res + '</div>');
    function render() {
      out(w, 'kias', st.kias + ' KIAS');
      const b = +st.vis + +st.als, r = logic.heliVis({ vis: +st.vis, als: +st.als, note: st.note, kias: st.kias, copter: st.copter === 'yes' });
      const add = +st.als ? ['Add for the inoperative lights first: ' + logic.frac(+st.vis) + ' + ' + logic.frac(+st.als) + ' = ' + logic.frac(b) + ' SM.'] : [];
      const why = { copter: 'COPTER minimums are built for helicopters. Use them as published.', na: 'The note cancels the helicopter reduction.', fast: 'Above 90 KIAS there is no reduction, and you must read the Category B column. Slow down.', half: 'Half of ' + logic.frac(b) + ' SM.', floor: 'Half of ' + logic.frac(b) + ' would be less than ¼ SM, and ¼ is the floor.', note: 'Half of ' + logic.frac(b) + ' is ' + logic.frac(b / 2) + ', but the note stops the reduction at ¾ SM.' }[r.step];
      w.q('.ht-result').innerHTML = verdict(logic.frac(r.vis) + ' SM', '', add.concat([why, 'The MDA or DA never changes. Where the chart gives RVR, the floor is 1,200 RVR.']));
    }
    wire(w, st, render); render();
  };

  /* ---------- VOR simulator ---------- */
  W['vor-sim'] = function (el) {
    const id = 'vs' + (++uidN), st = { brg: 60, obs: 90, hide: false };
    const w = shell(el, 'VOR simulator', two('<svg viewBox="-160 -160 320 320" role="img" aria-label="Map with the VOR and your helicopter"><g class="vs-map"></g></svg><figcaption class="ht-cap">North up. The orange line is the course you selected.</figcaption>',
      '<svg viewBox="-100 -100 200 200" class="vs-ind" role="img" aria-label="VOR indicator"><g class="vs-g"></g></svg>' + range(id, 'obs', 'OBS (selected course)', 0, 355, 5, 90) + '<div class="vs-pos">' + range(id, 'brg', 'Move the helicopter around the station', 0, 355, 5, 60) + '</div><div class="tl-btns"><button type="button" class="btn" data-a="lost">Hide the map: where am I?</button></div>' + res));
    function render() {
      const r = logic.vor(st.brg, st.obs), n = Math.max(-10, Math.min(10, r.needle));
      const [ax, ay] = [105 * Math.sin(rad(st.brg)), -105 * Math.cos(rad(st.brg))], [cx, cy] = [145 * Math.sin(rad(st.obs)), -145 * Math.cos(rad(st.obs))];
      w.q('.vs-map').innerHTML = '<circle r="145" class="ht-ringc"/>' +
        (st.hide ? '<text class="tl-t tl-m" y="50">Map hidden</text>' : '<line x1="' + -cx + '" y1="' + -cy + '" x2="' + cx + '" y2="' + cy + '" class="ht-in"/><path transform="translate(' + cx * .72 + ',' + cy * .72 + ') rotate(' + st.obs + ')" d="M-8,8 L0,-6 L8,8" class="ht-chev"/><line x2="' + ax + '" y2="' + ay + '" class="ht-track"/><circle cx="' + ax + '" cy="' + ay + '" r="9" class="tl-me"/>') +
        '<path d="M12,0 L6,10.4 L-6,10.4 L-12,0 L-6,-10.4 L6,-10.4 Z" class="ht-fix"/><circle r="2.5" class="ht-fixdot"/>' + ['N', 'E', 'S', 'W'].map((c, i) => '<text x="' + 128 * Math.sin(rad(i * 90)) + '" y="' + -128 * Math.cos(rad(i * 90)) + '" class="ht-card ht-cardinal tl-halo">' + c + '</text>').join('');
      let g = '<circle r="92" class="ht-fix"/>';
      for (let i = -5; i <= 5; i++) g += i ? '<circle cx="' + i * 12 + '" r="2.4" class="ht-fixdot"/>' : '<circle r="6" fill="none" class="ht-track" style="opacity:1"/>';
      g += '<line x1="' + n * 6 + '" x2="' + n * 6 + '" y1="-52" y2="52" class="ht-in"/><text y="-72" class="tl-t tl-m tl-big">' + deg3(st.obs) + '</text><text y="76" class="tl-t tl-m tl-big">' + r.flag + '</text>';
      w.q('.vs-g').innerHTML = g; out(w, 'obs', deg3(st.obs) + '°'); if (!st.hide) out(w, 'brg', deg3(st.brg) + '° radial');
      w.q('.vs-pos').hidden = st.hide;
      const box = w.q('.ht-result'), c = Math.abs(r.needle) < .5 && r.flag !== 'OFF';
      if (st.hide) box.innerHTML = '<p>Turn the OBS until the needle centers with a <b>FROM</b> flag. The number at the top is the radial you are on.</p>' + (c && r.flag === 'FROM' ? '<p class="ht-verdict ok">Centered with FROM: you are on the ' + deg3(st.obs) + '° radial.</p><button type="button" class="btn" data-a="found">Show the map</button>' : c ? '<p class="ht-verdict no">Centered, but the flag says TO. ' + deg3(st.obs) + '° is your course to the station. Your radial is the opposite one.</p>' : '');
      else box.innerHTML = '<p class="ht-entry">' + r.flag + '</p><p>' + (r.flag === 'OFF' ? 'You are abeam the station for this course, so the flag can\'t decide between TO and FROM.' : 'Flying ' + deg3(st.obs) + '° would take you ' + (r.flag === 'TO' ? 'toward' : 'away from') + ' the station. ' + (c ? 'You are on the course.' : 'Needle ' + (r.needle > 0 ? 'right: the course is to your right' : 'left: the course is to your left') + ' when you head ' + deg3(st.obs) + '°. You are ' + (Math.abs(r.needle) > 10 ? 'more than 10°' : Math.round(Math.abs(r.needle)) + '°') + ' off it.')) + '</p><p class="small muted">The indicator doesn\'t know your heading, so none is shown.</p>';
    }
    el.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b) return; if (b.dataset.a === 'lost') { st.hide = true; st.brg = 5 * Math.floor(Math.random() * 72); w.q('#' + id + 'brg').value = st.brg; b.textContent = 'New position'; } else { st.hide = false; w.q('[data-a="lost"]').textContent = 'Hide the map: where am I?'; } render(); });
    wire(w, st, render); render();
  };

  /* ---------- timed approach ---------- */
  W['approach-timer'] = function (el) {
    const id = 'at' + (++uidN), st = { ias: 80, da: 6000, wind: 10, angle: 30, nm: 4 };
    const w = shell(el, 'Time to the missed approach point', '<div class="ht-panel">' + range(id, 'ias', 'Airspeed', 60, 90, 5, 80) + range(id, 'da', 'Density altitude', 0, 10000, 500, 6000) + range(id, 'wind', 'Wind speed', 0, 30, 1, 10) + range(id, 'angle', 'Wind angle off your nose', 0, 180, 15, 30) + range(id, 'nm', 'Distance, FAF to MAP', 2, 8, 0.1, 4) + res + '</div>');
    function render() {
      const r = logic.timing(st); out(w, 'ias', st.ias + ' KIAS'); out(w, 'da', comma(st.da) + ' ft'); out(w, 'wind', st.wind + ' kt'); out(w, 'angle', st.angle + '°'); out(w, 'nm', st.nm.toFixed(1) + ' NM');
      const h = Math.round(Math.abs(r.head));
      w.q('.ht-result').innerHTML = verdict(logic.mmss(r.sec), '', ['<b>1. True airspeed:</b> ' + st.ias + ' + 2% per 1,000 ft = ' + Math.round(r.tas) + ' kt.', '<b>2. Wind along your course:</b> ' + (h ? h + ' kt ' + (r.head > 0 ? 'headwind' : 'tailwind') : 'none') + '.', '<b>3. Groundspeed:</b> ' + Math.round(r.gs) + ' kt. Subtract a headwind, add a tailwind.', '<b>4. Time:</b> ' + st.nm.toFixed(1) + ' NM ÷ ' + Math.round(r.gs) + ' kt.']);
    }
    wire(w, st, render); render();
  };

  /* ---------- GPS CDI scale ---------- */
  W['cdi-scale'] = function (el) {
    const id = 'cs' + (++uidN), st = { d: 12, off: 0.3 }, FAF = 5;
    const w = shell(el, 'Watch the CDI scale tighten', two('<svg viewBox="0 0 320 170" role="img" aria-label="CDI needle and full-scale limits"><g class="cs-g"></g></svg><figcaption class="ht-cap">GPS without WAAS, approach loaded. The FAF is 5 NM from the runway.</figcaption>', range(id, 'd', 'Distance to go to the FAF', 0, 40, 0.5, 12) + range(id, 'off', 'How far you are off course', 0, 1.5, 0.05, 0.3) + res));
    w.q('#' + id + 'd').style.direction = 'rtl';
    function render() {
      const r = logic.cdi(st.d, FAF), f = Math.min(1, st.off / r.full), full = st.off >= r.full && st.off > 0;
      out(w, 'd', st.d ? st.d + ' NM' : 'at the FAF'); out(w, 'off', st.off.toFixed(2) + ' NM');
      let g = '<rect x="20" y="20" width="280" height="100" rx="6" class="ht-fix"/>'; for (let i = -5; i <= 5; i++) g += '<circle cx="' + (160 + i * 25) + '" cy="70" r="' + (i ? 3.5 : 7) + '" class="' + (i ? 'ht-fixdot' : 'tl-ring') + '"/>';
      g += '<line x1="' + (160 + f * 125) + '" x2="' + (160 + f * 125) + '" y1="30" y2="110" class="ht-in"/><text x="160" y="146" class="tl-t tl-m tl-big">' + r.mode + '</text><text x="20" y="146" class="tl-t">◄ ' + r.full.toFixed(r.full < 1 ? 2 : 0) + ' NM</text><text x="300" y="146" class="tl-t tl-e">' + r.full.toFixed(r.full < 1 ? 2 : 0) + ' NM ►</text>';
      w.q('.cs-g').innerHTML = g;
      w.q('.ht-result').innerHTML = verdict(full ? 'Full scale' : Math.round(f * 100) + '% of full scale', full ? 'c-teardrop' : '', [
        { ENR: 'En route: full scale is 5 NM each side. You are more than 30 NM from the airport.', TERM: 'Terminal: within 30 NM of the airport full scale is 1 NM each side.', APR: st.d > 0 ? 'Approach mode came on 2 NM before the FAF. The scale is narrowing from 1 NM to 0.3 NM, so the needle moves out even if you don\'t.' : 'From the FAF to the missed approach point, full scale is 0.3 NM each side.' }[r.mode],
        'The checkride limit is ¾ scale: ' + (0.75 * r.full).toFixed(2) + ' NM here.' + (f > .75 ? ' <b>You are outside it.</b>' : '')]);
    }
    wire(w, st, render); render();
  };

  /* ---------- Prescott TAA ---------- */
  W['taa-explorer'] = function (el) {
    const id = 'te' + (++uidN), st = { crs: 250, dist: 18 };
    const w = shell(el, 'Arrive at Prescott', two('<svg viewBox="-170 -170 340 340" role="img" aria-label="Terminal arrival area around PEVYU. The northeast half is marked NoPT: go straight in. The southwest half is not: fly the hold first."><g class="te-g"></g></svg><figcaption class="ht-cap">RNAV (GPS) RWY 21L, Amdt 2D. NoPT means no procedure turn. Not to scale. Training only: fly the current chart.</figcaption>', range(id, 'crs', 'Your course to PEVYU', 0, 355, 5, 250) + range(id, 'dist', 'Distance to PEVYU', 1, 30, 1, 18) + res));
    const P = (b, r) => [r * Math.sin(rad(b)), -r * Math.cos(rad(b))].map(v => v.toFixed(1)).join(',');
    const R = d => 34 + d * 3.9;
    function render() {
      const r = logic.taa(st.crs, st.dist), pos = n360(st.crs + 180);
      out(w, 'crs', deg3(st.crs) + '°'); out(w, 'dist', st.dist + ' NM');
      const half = (rr, a, b, c) => '<path d="M' + P(a, rr) + ' A' + rr + ',' + rr + ' 0 0 1 ' + P(b, rr) + ' Z" class="' + c + '"/>';
      // aircraft flying courses 118..298 to the fix sit on bearings 298..118 from it
      let g = half(R(30), 298, 118, 'ht-sec ht-sec-parallel' + (r.area === 'ne' ? ' is-on' : '')) + half(R(30), 118, 298, 'ht-sec ht-sec-teardrop' + (r.area === 'sw' ? ' is-on' : '')) +
        '<path d="M' + P(298, R(10)) + ' A' + R(10) + ',' + R(10) + ' 0 0 1 ' + P(118, R(10)) + '" class="ht-bound"/><path d="M' + P(118, R(4)) + ' A' + R(4) + ',' + R(4) + ' 0 0 1 ' + P(298, R(4)) + '" class="ht-bound"/><path d="M' + P(298, R(30)) + ' L' + P(118, R(30)) + '" class="tl-dash"/>' +
        '<path d="M0,0 L' + P(208, 120) + '" class="ht-in"/><text x="-72" y="118" class="tl-t tl-e">208°</text><text x="74" y="-108" class="tl-t tl-m tl-halo">11,600</text><text x="24" y="-44" class="tl-t tl-m tl-halo">9,100</text><text x="-96" y="66" class="tl-t tl-m tl-halo">10,200</text><text x="-28" y="24" class="tl-t tl-m tl-halo">9,100</text>' +
        '<line x1="0" y1="0" x2="' + P(pos, R(st.dist)).split(',')[0] + '" y2="' + P(pos, R(st.dist)).split(',')[1] + '" class="ht-track"/><path d="M0,-10 L3,-3 L10,0 L3,3 L0,10 L-3,3 L-10,0 L-3,-3 Z" class="ht-fixdot"/><text x="16" y="14" class="tl-t tl-halo">PEVYU</text>' +
        '<g class="te-l' + (r.area === 'ne' ? ' is-on' : '') + '"><text x="-58" y="-92" class="te-big">NoPT</text><text x="-58" y="-76" class="te-sub">Go straight in</text></g>' +
        '<g class="te-l' + (r.area === 'sw' ? ' is-on' : '') + '"><text x="50" y="96" class="te-big">Hold first</text><text x="50" y="112" class="te-sub">Not marked NoPT</text></g>' +
        '<circle cx="' + P(pos, R(st.dist)).split(',')[0] + '" cy="' + P(pos, R(st.dist)).split(',')[1] + '" r="8" class="tl-me"/>';
      w.q('.te-g').innerHTML = g;
      let txt;
      if (r.nopt) txt = ['You are in the straight-in area, marked NoPT. Go to PEVYU and turn onto 208°. No hold unless ATC clears you for it.'];
      else { const h = root.HoldTrainer.solve(208, 'R', st.crs); txt = ['This half is not marked NoPT, so fly the hold at PEVYU once to turn around: inbound 208°, right turns, 7 NM legs.', '<b>Entry: ' + h.entry + '.</b>' + (h.near ? ' You are within 5° of a boundary, so ' + h.near[0] + ' or ' + h.near[1] + ' is fine.' : '')]; }
      w.q('.ht-result').innerHTML = verdict(comma(r.alt) + ' ft', '', ['Lowest altitude here once you are cleared for the approach.'].concat(txt));
    }
    wire(w, st, render); render();
  };

  /* ================= practice questions ================= */
  W.quiz = function (el, data) {
    let qs = shuffle(data), i = 0, right = 0, missed = [];
    const w = shell(el, 'Practice questions', '<div class="ht-panel qz"></div>'), box = w.q('.qz');
    function show() {
      if (i >= qs.length) {
        box.innerHTML = '<p class="ht-entry">' + right + ' of ' + qs.length + '</p><p>' + (missed.length ? 'Go over the ones you missed, then look them up in the source.' : 'All correct.') + '</p><div class="tl-btns">' + (missed.length ? '<button type="button" class="btn btn-primary" data-a="miss">Redo my misses</button>' : '') + '<button type="button" class="btn" data-a="all">Start over</button></div>';
        w.top.textContent = ''; return;
      }
      const q = qs[i]; w.top.textContent = (i + 1) + ' / ' + qs.length;
      box.innerHTML = '<p class="tl-q"><b>' + esc(q.q) + '</b></p>' + (q.pre ? '<p class="mono small tl-pre">' + esc(q.pre) + '</p>' : '') + '<div class="tl-choices">' + shuffle(q.a.map((t, j) => [t, j])).map(o => '<button type="button" class="opt" data-j="' + o[1] + '">' + esc(o[0]) + '</button>').join('') + '</div><div class="ht-result" aria-live="polite" hidden></div>';
    }
    el.addEventListener('click', e => {
      const a = e.target.closest('[data-a]');
      if (a) { if (a.dataset.a === 'next') i++; else { qs = shuffle(a.dataset.a === 'miss' ? missed : data); i = right = 0; missed = []; } return show(); }
      const b = e.target.closest('.opt'); if (!b || b.disabled) return;
      const q = qs[i], ok = +b.dataset.j === q.c; if (ok) right++; else missed.push(q);
      w.qa('.opt').forEach(x => { x.disabled = true; if (+x.dataset.j === q.c) x.classList.add('is-right'); else if (x === b) x.classList.add('is-wrong'); });
      const r = w.q('.ht-result'); r.hidden = false;
      r.innerHTML = '<p class="ht-verdict ' + (ok ? 'ok">Correct.' : 'no">Not quite.') + '</p><p>' + esc(q.why) + '</p><p class="small muted">Source: ' + q.src.map(s => '<a href="' + esc(s.u) + '">' + esc(s.t) + '</a>').join('; ') + '</p><button type="button" class="btn" data-a="next">' + (i + 1 < qs.length ? 'Next question' : 'See my score') + '</button>';
    });
    show();
  };

  /* ================= flash cards ================= */
  const KEY = 'rb-cards-v1';
  let mem = {}; try { mem = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (_) { /* private mode: marks last for this visit */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch (_) { /* same */ } };
  W.cards = function (el, data) {
    const id = 'fc' + (++uidN); let deck = 'all', only = false, list = [], i = 0, flip = false;
    const all = data.decks.reduce((a, d) => a.concat(d.cards), []);
    const w = shell(el, 'Flash cards', '<div class="ht-panel fc"><div class="ht-field"><label for="' + id + '">Deck</label><select id="' + id + '"></select></div><button type="button" class="fc-card" aria-live="polite"></button><p class="fc-src small muted"></p><div class="fc-btns"><button type="button" class="btn" data-a="prev" aria-label="Previous card">←</button><button type="button" class="btn" data-a="again">Again</button><button type="button" class="btn btn-primary" data-a="got">Got it</button><button type="button" class="btn" data-a="next" aria-label="Next card">→</button></div><div class="fc-foot"><label class="fc-chk"><input type="checkbox"> Only cards I haven\'t got</label><button type="button" class="linkish" data-a="shuffle">Shuffle</button><button type="button" class="linkish" data-a="reset">Clear marks</button></div></div>');
    const src = () => deck === 'all' ? all : data.decks[+deck].cards, sel = w.q('select');
    const known = a => a.filter(c => mem[c.i]).length;
    function names() { const v = sel.value || 'all'; sel.innerHTML = '<option value="all">All cards (' + known(all) + ' of ' + all.length + ' got)</option>' + data.decks.map((d, j) => '<option value="' + j + '">' + esc(d.t) + ' (' + known(d.cards) + '/' + d.cards.length + ')</option>').join(''); sel.value = v; }
    function build(mix) { list = src().filter(c => !only || !mem[c.i]); if (mix) list = shuffle(list); i = 0; flip = false; draw(); }
    function draw() {
      names(); const c = list[i], card = w.q('.fc-card');
      w.top.textContent = list.length ? (i + 1) + ' / ' + list.length : '';
      w.qa('.fc-btns .btn').forEach(b => { b.disabled = !c; });
      if (!c) { card.innerHTML = '<span>You\'ve got every card in this deck.</span>'; w.q('.fc-src').textContent = ''; return; }
      card.classList.toggle('is-back', flip);
      card.innerHTML = '<span class="fc-side">' + (flip ? 'Answer' : 'Question') + (mem[c.i] ? ' · got it' : '') + '</span><span class="fc-txt">' + esc(flip ? c.b : c.f).replace(/\n/g, '<br>') + '</span>' + (flip ? '' : '<span class="fc-hint">Tap to flip</span>');
      w.q('.fc-src').innerHTML = flip && c.s ? 'Source: ' + c.s : '';
    }
    const step = n => { if (!list.length) return; i = (i + n + list.length) % list.length; flip = false; draw(); };
    sel.addEventListener('change', () => { deck = sel.value; build(); });
    w.q('.fc-chk input').addEventListener('change', e => { only = e.target.checked; build(); });
    el.addEventListener('click', e => {
      if (e.target.closest('.fc-card')) { if (list.length) { flip = !flip; draw(); } return; }
      const b = e.target.closest('[data-a]'); if (!b) return; const a = b.dataset.a, c = list[i];
      if (a === 'prev') step(-1); if (a === 'next') step(1); if (a === 'shuffle') build(true);
      if (a === 'got') { mem[c.i] = 1; save(); if (only) { list.splice(i, 1); if (i >= list.length) i = 0; flip = false; draw(); } else step(1); }
      if (a === 'again') { delete mem[c.i]; save(); step(1); }
      if (a === 'reset') { src().forEach(x => { delete mem[x.i]; }); save(); build(); }
    });
    build();
  };

  const api = { logic, widgets: W, SIGNS, h: { shell, range, seg, wire, out, verdict, res, two, rad, n360, deg3, esc, comma, pick, shuffle, uid: () => ++uidN } };
  if (typeof module === 'object' && module.exports) module.exports = api; else root.LessonTools = api;
})(typeof window !== 'undefined' ? window : globalThis);
