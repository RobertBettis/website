/* More lesson tools and the cumulative practice tests. Rules sit in `logic` so they can be tested on their own. */
(function (root) {
  'use strict';
  const LT = typeof module === 'object' && module.exports ? require('./tools.js') : root.LessonTools;
  const { shell, range, seg, wire, out, verdict, res, two, rad, n360, deg3, esc, comma, shuffle, uid } = LT.h;
  const L = LT.logic, W = LT.widgets;
  const panel = b => '<div class="ht-panel">' + b + res + '</div>';
  const show = (w, h) => { w.q('.ht-result').innerHTML = h; };
  const tab = (a, b) => '<table class="tl-tab"><tbody>' + a.map((k, i) => '<tr><th scope="row">' + k + '</th><td>' + b[i] + '</td></tr>').join('') + '</tbody></table>';

  /* ================= rules ================= */
  // SFAR 73 section 2(b)(2). end: months since the R44 endorsement or R44 flight review, or null.
  L.sfar = function (o) {
    const inType = o.r44 + Math.min(25, o.r22), exp = o.total >= 200 && inType >= 50;
    if (exp) return { ok: true, why: 'exp', inType };
    if (o.end === null) return { ok: false, why: 'none', inType };
    return o.end <= 12 ? { ok: true, why: 'end', inType } : { ok: false, why: 'old', inType };
  };
  // R44 II POH Section 2: power on 101-102, power off 90-108; warning below 97.
  L.rpm = function (p, on) {
    if (p > 108) return 'over';
    if (p < 90) return 'danger';
    if (on) return p < 97 ? 'horn' : p < 101 ? 'low' : p <= 102 ? 'green' : 'high';
    return p < 97 ? 'offlow' : 'offgreen';
  };
  // IFH pp. 5-2 and 5-3.
  L.pitot = function (f, m) {
    const n = 'Normal';
    if (f === 'ram') return ['Drops to zero', n, n];
    if (f === 'both') return [m === 'up' ? 'Reads higher and higher' : m === 'down' ? 'Reads lower and lower' : 'Frozen, even if you speed up or slow down', n, n];
    if (f === 'static') return [m === 'up' ? 'Reads too low' : m === 'down' ? 'Reads too high' : 'Looks normal', 'Frozen', 'Stuck on zero'];
    if (f === 'alt') return ['Reads slightly high', 'Reads slightly high', 'Brief climb, then normal'];
    return [n, n, n];
  };
  L.altimeter = o => Math.round(o.ind - (o.set - o.act) * 1000);
  L.turn = function (kt, deg) { const full = kt * 0.15, bank = Math.min(full, deg); return { bank, lead: bank / 2, sec: deg / 3, small: deg < full }; };
  // IFH p. 8-15. dir: +1 right turn, -1 left turn.
  L.compassTurn = function (o) {
    const lead = Math.floor(o.bank / 2), t = { N: 360, E: 90, S: 180, W: 270 }[o.to];
    const before = o.to === 'N' ? o.lat + lead : o.to === 'S' ? -(o.lat - lead) : lead;
    return { lead, before, at: n360(t - o.dir * before) };
  };
  L.slant = (nm, ft) => Math.hypot(nm, ft / 6076.12);
  // AIM TBL 1-1-8, heights above the station.
  L.sv = function (c, h) {
    if (h < 1000) return 0;
    if (c === 'T') return h <= 12000 ? 25 : 0;
    if (c === 'L') return h <= 18000 ? 40 : 0;
    if (c === 'VL') return h < 5000 ? 40 : h < 18000 ? 70 : 0;
    if (h > 60000) return 0;
    if (c === 'VH' && h >= 5000 && h < 14500) return 70;
    if (h < 14500) return 40;
    return h >= 18000 && h <= 45000 ? 130 : 100;
  };
  L.gradient = (gs, g) => gs / 60 * g;
  // d NM to the threshold; x ft right of course; y ft above the path. +loc: needle right; +gs: needle up. Values in fractions of full scale.
  L.ils = function (o) {
    const locHalf = 350 * (1 + o.d * 6076 / 11000), dist = o.d * 6076 + 1000;
    const gsHalf = dist * Math.tan(rad(0.7));
    return { loc: -o.x / locHalf, gs: -o.y / gsHalf, locHalf, gsHalf, height: Math.round(dist * Math.tan(rad(3)) + o.y) };
  };
  L.lostAlt = function (o) { const c = [['the last assigned altitude', o.asg], ['the minimum IFR altitude', o.mea]].concat(o.exp ? [['the expected altitude', o.exp]] : []); return c.reduce((a, b) => b[1] > a[1] ? b : a); };
  L.lostLeave = function (iaf, efc) {
    if (iaf) return efc ? 'Hold. Start down as close as you can to the <b>EFC time</b>.' : 'Start down as close as you can to your <b>ETA</b> from the flight plan. If you\'re early, hold.';
    return efc ? 'Leave at the <b>EFC time</b>. Fly to a fix where an approach begins, and start down as close as you can to your <b>ETA</b>.' : 'Leave as soon as you <b>get there</b>. Fly to a fix where an approach begins, and start down as close as you can to your <b>ETA</b>.';
  };
  L.fuel = function (o) {
    const h = o.nm / o.gs + (o.alt ? o.alt / o.gs : 0), legal = (h + 0.5) * o.burn, plan = (h + 0.5 + o.extra / 60) * o.burn;
    return { h, legal, plan, ok: o.have >= legal, comfy: o.have >= plan, left: (o.have / o.burn - h) * 60 };
  };
  L.cloudBase = (t, td) => Math.max(0, (t - td) / 2.5 * 1000);
  L.stability = r => r < 0 ? 'inversion' : r < 2 ? 'stable' : r <= 3 ? 'conditional' : 'unstable';
  L.category = function (c, v) { return c < 500 || v < 1 ? 'LIFR' : c < 1000 || v < 3 ? 'IFR' : c <= 3000 || v <= 5 ? 'MVFR' : 'VFR'; };
  L.ice = function (t, big) {
    if (t > 0) return 'none';
    if (t < -20) return 'rare';
    if (big) return t >= -10 ? 'clear' : t >= -15 ? 'mixed' : 'rime';
    return t < -15 ? 'rime' : t < -10 ? 'mixed' : 'rime-ish';
  };

  /* ================= lesson 1 ================= */
  W['sfar-check'] = function (el) {
    const id = 'sf' + uid(), st = { total: 100, r44: 12, r22: 80, end: '3' };
    const w = shell(el, 'Can I be PIC of an R44?', panel(range(id, 'total', 'Total helicopter hours', 0, 300, 5, 100) + range(id, 'r44', 'R44 hours', 0, 100, 1, 12) + range(id, 'r22', 'R22 hours', 0, 200, 5, 80) + '<div class="ht-field"><label for="' + id + 'e">R44 PIC endorsement, or R44 flight review with endorsement</label><select id="' + id + 'e" data-k="end"><option value="none">Never had one</option><option value="3" selected>3 months ago</option><option value="11">11 months ago</option><option value="13">13 months ago</option></select></div>'));
    function render() {
      ['total', 'r44', 'r22'].forEach(k => out(w, k, st[k] + ' h'));
      const r = L.sfar({ total: st.total, r44: st.r44, r22: st.r22, end: st.end === 'none' ? null : +st.end });
      show(w, verdict(r.ok ? 'Yes, under SFAR 73' : 'Not yet', r.ok ? 'c-parallel' : 'c-teardrop', [
        { exp: 'You meet the experience rule, so no yearly R44 review is needed for SFAR 73. The normal flight review still applies.', end: 'You don\'t have 200 total and 50 in type yet, so you fly on your endorsement. Do an R44 flight review before 12 calendar months are up.', none: 'You need 10 hours of Robinson dual, with at least 5 in the R44, and an instructor\'s endorsement.', old: 'Your endorsement is more than 12 calendar months old. Do a flight review in an R44 and get a new endorsement.' }[r.why],
        'Experience: ' + st.total + ' of 200 total, and ' + r.inType + ' of 50 in type (R44 hours plus up to 25 from the R22).', 'You also need the five-subject ground training, your ratings, medical and currency.']));
    }
    wire(w, st, render); render();
  };
  W['rotor-rpm'] = function (el) {
    const id = 'rr' + uid(), st = { p: 102, on: 'on' };
    const w = shell(el, 'Rotor RPM gauge', two('<svg viewBox="0 0 320 110" role="img" aria-label="Rotor RPM scale with limits"><g class="rr-g"></g></svg><figcaption class="ht-cap">R44 II limits. Check your own manual.</figcaption>', seg('on', 'Engine', [['on', 'Power on'], ['off', 'Autorotation']], 'on') + range(id, 'p', 'Rotor RPM', 80, 115, 1, 102) + res));
    const X = p => 16 + (p - 80) / 35 * 288;
    function render() {
      out(w, 'p', st.p + '%'); const on = st.on === 'on', k = L.rpm(st.p, on), a = on ? 101 : 90, b = on ? 102 : 108;
      w.q('.rr-g').innerHTML = '<rect x="16" y="42" width="288" height="22" rx="4" class="tl-land"/><rect x="' + X(a) + '" y="42" width="' + (X(b) - X(a)) + '" height="22" fill="var(--parallel)"/>' + [90, 97, 108].map(p => '<line x1="' + X(p) + '" x2="' + X(p) + '" y1="36" y2="70" class="tl-dash"/><text x="' + X(p) + '" y="88" class="tl-t tl-m">' + p + '</text>').join('') + '<path d="M' + X(st.p) + ',40 l-9,-16 h18 Z" class="tl-me"/>';
      const t = {
        over: ['Overspeed', 'c-teardrop', 'Raise the collective to load the rotor, and roll off throttle. An overspeed needs a maintenance check before the next flight.'],
        danger: ['Danger: near rotor stall', 'c-teardrop', 'Lower the collective now. If the blades stall you can\'t get them back.'],
        horn: ['Horn and light on', 'c-teardrop', 'Lower the collective and roll on throttle together. In forward flight, add aft cyclic.'],
        low: ['Below the power-on limit', 'c-teardrop', 'Lower the collective a little. The horn hasn\'t sounded yet, but it will below 97%.'],
        green: ['In the green', 'c-parallel', 'Normal powered flight, held by the governor.'],
        high: ['Above the power-on limit', 'c-teardrop', 'Roll off throttle. Check the governor.'],
        offlow: ['Legal, but low', '', 'Fine for a planned stretched glide up high. The horn will sound. Get back to at least 97% by 500 ft above the ground.'],
        offgreen: ['Good for autorotation', 'c-parallel', 'Hold 97% to 108% with small collective changes.']
      }[k]; show(w, verdict(t[0], t[1], [t[2]]));
    }
    wire(w, st, render); render();
  };

  /* ================= lesson 2 ================= */
  W['pitot-static'] = function (el) {
    const st = { f: 'static', m: 'up' };
    const w = shell(el, 'Block something. What happens?', panel('<div class="ht-field"><label>What is blocked<select data-k="f"><option value="none">Nothing</option><option value="ram">Pitot opening only. The drain is open</option><option value="both">Pitot opening and drain</option><option value="static" selected>Static port</option><option value="alt">Static port, alternate source open</option></select></label></div>' + seg('m', 'You are', [['up', 'Climbing'], ['level', 'Level'], ['down', 'Descending']], 'up')));
    function render() {
      const r = L.pitot(st.f, st.m), why = { none: 'Everything is reading what it should.', ram: 'Air drains out of the pitot line, so both sides of the airspeed capsule feel the same pressure.', both: 'Old pitot pressure is trapped. As outside pressure drops in a climb, the instrument thinks you\'re going faster. It has become an altimeter.', static: 'Old static pressure is trapped, so nothing that needs static air can change. Airspeed is wrong away from the altitude where it blocked.', alt: 'Cabin air is at slightly lower pressure than outside air.' }[st.f];
      show(w, tab(['Airspeed', 'Altimeter', 'Vertical speed'], r) + '<p>' + why + '</p>');
    }
    wire(w, st, render); render();
  };
  W['altimeter-error'] = function (el) {
    const id = 'ae' + uid(), st = { ind: 7000, set: 30.10, act: 29.70 };
    const w = shell(el, 'What if I don\'t reset it?', panel(range(id, 'ind', 'Your altimeter reads', 3000, 12000, 500, 7000) + range(id, 'set', 'Setting you left in the window', 29.0, 31.0, 0.05, 30.1) + range(id, 'act', 'Correct setting here', 29.0, 31.0, 0.05, 29.7)));
    function render() {
      out(w, 'ind', comma(st.ind) + ' ft'); out(w, 'set', st.set.toFixed(2)); out(w, 'act', st.act.toFixed(2));
      const a = L.altimeter(st), d = a - st.ind;
      show(w, verdict('About ' + comma(a) + ' ft', d < 0 ? 'c-teardrop' : '', [d === 0 ? 'The setting is right, so the altitude is right.' : 'You are about <b>' + comma(Math.abs(d)) + ' ft ' + (d < 0 ? 'lower' : 'higher') + '</b> than the altimeter says. ' + Math.abs(st.set - st.act).toFixed(2) + ' inch × 1,000.', 'Cold air can make you lower still, and the setting doesn\'t fix that.']));
    }
    wire(w, st, render); render();
  };

  /* ================= lesson 3 ================= */
  const PRI = [
    ['Straight and level, steady speed', 'Altimeter', 'Heading indicator', 'Airspeed indicator', 'Altitude, heading and speed should all stay still.'],
    ['Slowing down in level flight', 'Altimeter', 'Heading indicator', 'Manifold pressure, then airspeed', 'Set the power first. As you near the new speed, airspeed takes over.'],
    ['Starting a constant airspeed climb', 'Attitude indicator', 'Heading indicator', 'Manifold pressure', 'You are changing the attitude, so look at the attitude.'],
    ['Steady constant airspeed climb', 'Airspeed indicator', 'Heading indicator', 'Manifold pressure', 'Hold the speed with pitch. The climb rate is whatever it is.'],
    ['Steady constant rate climb', 'Vertical speed indicator', 'Heading indicator', 'Airspeed indicator', 'Hold the rate with pitch and the speed with power.'],
    ['Leveling off', 'Altimeter', 'Heading indicator', 'Manifold pressure, then airspeed', 'Start 10% of your vertical speed early.'],
    ['Rolling into a level turn', 'Altimeter', 'Attitude indicator', 'Airspeed indicator', 'Set the bank on the attitude indicator.'],
    ['Steady standard rate turn', 'Altimeter', 'Turn indicator', 'Airspeed indicator', 'The turn rate should stay still, so it leads for bank.'],
    ['Straight-ahead autorotation', 'Airspeed indicator', 'Heading indicator', 'Rotor RPM with collective', 'There is no engine power to manage. Rotor RPM takes its place.']];
  LT.PRIMARY = PRI;
  W['primary-instruments'] = function (el) {
    const st = { i: '0' }; let open = false;
    const w = shell(el, 'Which instruments lead?', panel('<div class="ht-field"><label>Maneuver<select data-k="i">' + PRI.map((p, i) => '<option value="' + i + '">' + p[0] + '</option>').join('') + '</select></label></div><p>Say the primary instrument for pitch, bank and power out loud. Then check.</p><div class="tl-btns"><button type="button" class="btn btn-primary" data-a="show">Show the answer</button><button type="button" class="btn" data-a="next">Next maneuver</button></div>'));
    function render() { const p = PRI[+st.i], r = w.q('.ht-result'); r.hidden = !open; if (open) r.innerHTML = tab(['Pitch', 'Bank', 'Power'], [p[1], p[2], p[3]]) + '<p>' + p[4] + '</p>'; }
    w.q('select').addEventListener('change', () => { open = false; });
    el.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b) return; if (b.dataset.a === 'show') open = true; else { st.i = String((+st.i + 1) % PRI.length); w.q('select').value = st.i; open = false; } render(); });
    wire(w, st, render); render();
  };
  W['turn-math'] = function (el) {
    const id = 'tm' + uid(), st = { kt: 80, deg: 90 };
    const w = shell(el, 'Plan the turn', panel(range(id, 'kt', 'Airspeed', 50, 110, 5, 80) + range(id, 'deg', 'Degrees to turn', 5, 360, 5, 90)));
    function render() {
      out(w, 'kt', st.kt + ' kt'); out(w, 'deg', st.deg + '°'); const r = L.turn(st.kt, st.deg);
      show(w, verdict('Bank ' + r.bank.toFixed(0) + '°', '', [r.small ? 'Standard rate would need ' + (st.kt * 0.15).toFixed(0) + '°, but never bank more than the degrees you have to turn.' : 'Standard rate: ' + st.kt + ' ÷ 10 = ' + st.kt / 10 + ', plus half of that.', '<b>Roll out ' + r.lead.toFixed(0) + '° early.</b> Half the bank angle.', r.small ? 'A turn this small is quicker by heading than by clock.' : '<b>By the clock:</b> ' + r.sec.toFixed(0) + ' seconds at 3° a second.']));
    }
    wire(w, st, render); render();
  };

  /* ================= lesson 4 ================= */
  const PP = {
    ai: ['Attitude indicator', 'It leans or drifts slowly while the other instruments say you\'re level.', 'Altimeter, airspeed and vertical speed', 'Turn indicator and heading indicator', 'Cover it. Make small changes and wait for them to show.'],
    hi: ['Heading indicator or HSI', 'It stops, spins or drifts away from the compass. An HDG flag may show.', 'No change', 'Attitude indicator and turn indicator', 'Use the magnetic compass in level flight, or GPS track. Use timed turns. Ask ATC for no-gyro vectors.'],
    tc: ['Turn indicator', 'It stays centered in a turn, or a flag shows.', 'No change', 'Attitude indicator and heading indicator', 'Bank 15% of airspeed on the attitude indicator for standard rate.'],
    as: ['Airspeed indicator', 'It reads zero, freezes, or changes with altitude.', 'Attitude indicator, altimeter and vertical speed', 'No change', 'Set known power and attitude for the speed you want. Try pitot heat if you have it. Leave ice.'],
    al: ['Altimeter', 'It freezes while the vertical speed moves, or disagrees with GPS altitude.', 'Attitude indicator, vertical speed and airspeed', 'No change', 'If vertical speed is stuck as well, suspect the static port. Use GPS altitude as a rough guide and tell ATC.'],
    vs: ['Vertical speed indicator', 'It stays off zero in level flight, or sticks.', 'Altimeter and attitude indicator', 'No change', 'Time the altimeter: 100 ft in 12 seconds is 500 ft per minute.']
  };
  W['partial-panel'] = function (el) {
    const st = { k: 'ai' };
    const w = shell(el, 'Fail an instrument', panel('<div class="ht-field"><label>Failed<select data-k="k">' + Object.keys(PP).map(k => '<option value="' + k + '">' + PP[k][0] + '</option>').join('') + '</select></label></div>'));
    const render = () => { const p = PP[st.k]; show(w, tab(['You might see', 'Pitch from', 'Bank from', 'What to do'], p.slice(1))); };
    wire(w, st, render); render();
  };
  W['compass-turns'] = function (el) {
    const id = 'cp' + uid(), st = { to: 'N', dir: 'R', lat: 35, bank: 10 };
    const w = shell(el, 'When do I roll out?', panel(seg('to', 'Turning to', [['N', 'North'], ['E', 'East'], ['S', 'South'], ['W', 'West']], 'N') + seg('dir', 'Turn direction', [['L', 'Left'], ['R', 'Right']], 'R') + range(id, 'lat', 'Your latitude', 25, 48, 1, 35) + range(id, 'bank', 'Bank angle', 6, 20, 2, 10)));
    function render() {
      out(w, 'lat', st.lat + '°'); out(w, 'bank', st.bank + '°');
      const r = L.compassTurn({ to: st.to, lat: st.lat, bank: st.bank, dir: st.dir === 'R' ? 1 : -1 });
      show(w, verdict('Roll out at ' + deg3(r.at) + '°', '', [st.to === 'N' ? 'Undershoot north: ' + st.lat + '° latitude + ' + r.lead + '° lead = <b>' + r.before + '° early</b>.' : st.to === 'S' ? 'Overshoot south: ' + st.lat + '° latitude − ' + r.lead + '° lead = <b>' + -r.before + '° past</b>.' : 'No turning error to allow for on east or west. Just your normal ' + r.lead + '° lead.', 'Prescott is at about 35° north. Level out and let the compass settle before you trust it.']));
    }
    wire(w, st, render); render();
  };

  /* ================= lesson 5 ================= */
  W['service-volume'] = function (el) {
    const id = 'sv' + uid(), st = { h: 6000 }, C = [['T', 'Terminal (T)'], ['L', 'Low (L)'], ['H', 'High (H)'], ['VL', 'VOR low (VL)'], ['VH', 'VOR high (VH)']];
    const w = shell(el, 'How far can I use this VOR?', '<div class="ht-panel">' + range(id, 'h', 'Your height above the station', 500, 20000, 500, 6000) + res + '</div>');
    function render() {
      out(w, 'h', comma(st.h) + ' ft');
      show(w, '<div class="sv">' + C.map(c => { const n = L.sv(c[0], st.h); return '<span>' + c[1] + '</span><span class="sv-b"><i style="width:' + n / 1.3 + '%"></i></span><b>' + (n ? n + ' NM' : 'none') + '</b>'; }).join('') + '</div><p>' + (st.h < 1000 ? 'Below 1,000 ft there is no standard range. Hills and buildings may block the signal.' : 'Mountains can still block a signal inside these distances. Check the Chart Supplement for bad sectors.') + '</p>');
    }
    wire(w, st, render); render();
  };
  W['dme-slant'] = function (el) {
    const id = 'ds' + uid(), st = { nm: 1, h: 6000 };
    const w = shell(el, 'DME slant range', two('<svg viewBox="0 0 320 170" role="img" aria-label="Side view of helicopter, station and slant line"><g class="ds-g"></g></svg><figcaption class="ht-cap">From the side. The magenta line is what DME measures.</figcaption>', range(id, 'nm', 'Distance along the ground', 0, 10, 0.5, 1) + range(id, 'h', 'Height above the station', 1000, 12000, 500, 6000) + res));
    function render() {
      out(w, 'nm', st.nm.toFixed(1) + ' NM'); out(w, 'h', comma(st.h) + ' ft'); const s = L.slant(st.nm, st.h), x = 34 + st.nm * 26, y = 146 - st.h / 12000 * 118;
      w.q('.ds-g').innerHTML = '<rect x="0" y="148" width="320" height="22" class="tl-land"/><path d="M24,148 l10,-16 l10,16 Z" class="tl-fix"/><text x="34" y="164" class="tl-t tl-m">VOR/DME</text><line x1="34" y1="134" x2="' + x + '" y2="' + y + '" class="tl-act"/><line x1="' + x + '" x2="' + x + '" y1="' + y + '" y2="148" class="tl-dash"/><circle cx="' + x + '" cy="' + y + '" r="8" class="tl-me"/>';
      const e = s - st.nm; show(w, verdict('DME reads ' + s.toFixed(1), e > 0.15 ? 'c-teardrop' : 'c-parallel', [st.nm === 0 ? 'You are right over the station. DME shows only your height, in nautical miles.' : 'GPS would read ' + st.nm.toFixed(1) + '. The difference is ' + e.toFixed(2) + ' NM.', st.nm >= st.h / 1000 ? 'You are at least 1 mile away for each 1,000 ft of height, so you can ignore it.' : 'Closer than 1 mile for each 1,000 ft of height, so expect an error.']));
    }
    wire(w, st, render); render();
  };

  /* ================= lesson 7 ================= */
  W['climb-gradient'] = function (el) {
    const id = 'cg' + uid(), st = { g: 200, tas: 65, wind: 0, roc: 700 };
    const w = shell(el, 'Can I make the climb?', panel(range(id, 'g', 'Climb the chart requires', 200, 600, 10, 200) + range(id, 'tas', 'True airspeed in the climb', 50, 90, 5, 65) + range(id, 'wind', 'Tailwind (+) or headwind (−)', -30, 30, 5, 0) + range(id, 'roc', 'Climb rate you expect from the manual', 100, 1200, 50, 700)));
    function render() {
      out(w, 'g', st.g + ' ft/NM'); out(w, 'tas', st.tas + ' kt'); out(w, 'wind', (st.wind > 0 ? '+' : '') + st.wind + ' kt'); out(w, 'roc', st.roc + ' fpm');
      const gs = st.tas + st.wind, n = L.gradient(gs, st.g), ok = st.roc >= n;
      show(w, verdict('Need ' + comma(n) + ' ft/min', ok ? 'c-parallel' : 'c-teardrop', ['Groundspeed ' + gs + ' ÷ 60 × ' + st.g + '.', ok ? 'You have ' + st.roc + '. That is ' + comma(st.roc / (gs / 60)) + ' ft per mile, so it works with ' + comma(st.roc - n) + ' ft/min to spare.' : '<b>You don\'t have it.</b> Pick another departure, wait for cooler air or less tailwind, or carry less.']));
    }
    wire(w, st, render); render();
  };

  /* ================= lesson 16 ================= */
  W['ils-sim'] = function (el) {
    const id = 'il' + uid(), st = { d: 4, x: 300, y: -100, gs: 80 };
    const w = shell(el, 'ILS simulator', two('<svg viewBox="-110 -110 220 220" class="vs-ind" role="img" aria-label="ILS indicator with localizer and glide slope needles"><g class="il-g"></g></svg><figcaption class="ht-cap">A 3° ILS to a 10,000 ft runway.</figcaption>', range(id, 'd', 'Distance to the threshold', 0.5, 10, 0.5, 4) + range(id, 'x', 'Left (−) or right (+) of the centerline', -1500, 1500, 50, 300) + range(id, 'y', 'Below (−) or above (+) the glide slope', -500, 500, 20, -100) + range(id, 'gs', 'Groundspeed', 60, 110, 5, 80) + res));
    w.q('#' + id + 'd').style.direction = 'rtl';
    function render() {
      const r = L.ils(st), c = v => Math.max(-1, Math.min(1, v)), lx = c(r.loc) * 60, gy = -c(r.gs) * 60;
      out(w, 'd', st.d + ' NM'); out(w, 'x', st.x + ' ft'); out(w, 'y', st.y + ' ft'); out(w, 'gs', st.gs + ' kt');
      let g = '<circle r="98" class="ht-fix"/><circle r="6" class="tl-ring"/>'; for (let i = -5; i <= 5; i++) if (i) g += '<circle cx="' + i * 12 + '" r="2.3" class="ht-fixdot"/><circle cy="' + i * 12 + '" r="2.3" class="ht-fixdot"/>';
      w.q('.il-g').innerHTML = g + '<line x1="' + lx + '" x2="' + lx + '" y1="-72" y2="72" class="ht-in"/><line y1="' + gy + '" y2="' + gy + '" x1="-72" x2="72" class="ht-in"/>';
      const lo = Math.abs(r.loc), go = Math.abs(r.gs), full = lo >= 1 || go >= 1, out34 = lo > .75 || go > .75;
      show(w, verdict(full ? 'Full scale' : out34 ? 'Outside ¾ scale' : 'Inside limits', full || out34 ? 'c-teardrop' : 'c-parallel', [
        (Math.abs(st.x) < 25 ? 'On the localizer.' : 'You are ' + (st.x > 0 ? 'right' : 'left') + ' of course and the needle is <b>' + (st.x > 0 ? 'left' : 'right') + '</b>. Turn ' + (st.x > 0 ? 'left' : 'right') + ' a little.') + ' ' + (Math.abs(st.y) < 10 ? 'On the glide slope.' : 'You are ' + (st.y > 0 ? 'above' : 'below') + ' the path and the needle is <b>' + (st.y > 0 ? 'below' : 'above') + '</b> center. Descend ' + (st.y > 0 ? 'a little faster.' : 'more slowly.')),
        'On-path descent rate: about <b>' + comma(st.gs * 5) + ' ft/min</b> (groundspeed × 5).',
        'Full scale here is ' + comma(r.locHalf) + ' ft sideways and ' + comma(r.gsHalf) + ' ft up or down. Move closer and watch both shrink.' + (full ? ' At full scale past the final fix, go missed.' : '')]));
    }
    wire(w, st, render); render();
  };

  /* ================= lesson 17 ================= */
  W['lost-comm'] = function (el) {
    const id = 'lc' + uid(), st = { wx: 'imc', asg: 7000, mea: 8000, exp: 10000, past: 'yes', iaf: 'no', efc: 'yes' };
    const w = shell(el, 'Your radios just quit', panel(seg('wx', 'Outside', [['imc', 'Cloud'], ['vmc', 'VFR conditions']], 'imc') + '<div class="lc-x">' + range(id, 'asg', 'Last assigned altitude', 5000, 14000, 1000, 7000) + range(id, 'mea', 'Minimum IFR altitude on this section', 5000, 14000, 1000, 8000) + range(id, 'exp', 'Altitude you were told to expect', 0, 14000, 1000, 10000) + seg('past', 'Have you reached the time or place to expect it?', [['yes', 'Yes'], ['no', 'Not yet']], 'yes') + seg('iaf', 'Clearance limit is a fix where an approach begins', [['yes', 'Yes'], ['no', 'No']], 'no') + seg('efc', 'You have an EFC time', [['yes', 'Yes'], ['no', 'No']], 'yes') + '</div>'));
    function render() {
      out(w, 'asg', comma(st.asg)); out(w, 'mea', comma(st.mea)); out(w, 'exp', st.exp ? comma(st.exp) : 'none');
      const v = st.wx === 'vmc'; w.q('.lc-x').hidden = v;
      if (v) return show(w, verdict('Stay VFR and land', 'c-parallel', ['Squawk 7600, stay in VFR conditions, and land as soon as practicable. That means a suitable airport, not the nearest field.']));
      const a = L.lostAlt({ asg: st.asg, mea: st.mea, exp: st.past === 'yes' ? st.exp : 0 });
      show(w, verdict('Fly ' + comma(a[1]) + ' ft', '', ['The highest choice right now is <b>' + a[0] + '</b>. Check again at each new section of the route.' + (st.exp > a[1] && st.past === 'no' ? ' Climb to ' + comma(st.exp) + ' when you reach the time or place to expect it.' : ''), '<b>Route:</b> assigned, vectored, expected, filed. Use the first that applies.', '<b>At your clearance limit:</b> ' + L.lostLeave(st.iaf === 'yes', st.efc === 'yes'), 'Squawk 7600 and keep trying to reach someone.']));
    }
    wire(w, st, render); render();
  };

  /* ================= lesson 18 ================= */
  W['ifr-fuel'] = function (el) {
    const id = 'fu' + uid(), st = { nm: 120, alt: 40, gs: 95, burn: 15, extra: 20, have: 40 };
    const w = shell(el, 'Helicopter IFR fuel', panel(range(id, 'nm', 'Distance to the destination', 20, 300, 5, 120) + range(id, 'alt', 'Destination to alternate (0 if none)', 0, 150, 5, 40) + range(id, 'gs', 'Groundspeed', 60, 120, 5, 95) + range(id, 'burn', 'Fuel burn', 10, 20, 0.5, 15) + range(id, 'extra', 'Extra: climb, approach, missed, hold', 0, 60, 5, 20) + range(id, 'have', 'Usable fuel on board', 10, 50, 1, 40)));
    const hm = h => { const m = Math.round(h * 60); return Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0'); };
    function render() {
      out(w, 'nm', st.nm + ' NM'); out(w, 'alt', st.alt + ' NM'); out(w, 'gs', st.gs + ' kt'); out(w, 'burn', st.burn + ' gph'); out(w, 'extra', st.extra + ' min'); out(w, 'have', st.have + ' gal');
      const r = L.fuel(st);
      show(w, verdict(!r.ok ? 'Not legal' : r.comfy ? 'Legal, with your extra' : 'Legal, but thin', r.comfy ? 'c-parallel' : 'c-teardrop', ['<b>Rule:</b> ' + hm(r.h) + ' of flying + 0:30 = ' + hm(r.h + .5) + ', or <b>' + r.legal.toFixed(1) + ' gal</b>.', '<b>With your extra:</b> ' + r.plan.toFixed(1) + ' gal.', 'You have ' + st.have + ' gal. These are example numbers: use your own burn and your manual\'s usable fuel.']));
    }
    wire(w, st, render); render();
  };

  /* ================= lesson 19: scenario games ================= */
  const ILL = [
    ['You level the wings after a long, gentle left bank that you never noticed. Now you feel you\'re banking right, and you want to lean.', 'The leans', 'The slow bank never moved the fluid in your ear. The quick correction did.'],
    ['In a long standard rate turn, you look down to pick up a dropped pen. Suddenly you seem to be tumbling.', 'Coriolis illusion', 'Moving your head set the fluid moving in a new direction.'],
    ['You feel level, but the altimeter is unwinding. You pull back and lose height even faster.', 'Graveyard spiral', 'You\'re in a turn you can\'t feel. Pulling tightens it. Level the bank first.'],
    ['You speed up quickly into cloud after takeoff and feel the nose rising.', 'Somatogravic illusion', 'Your ear can\'t tell speeding up from tilting back. Pushing the nose down here could fly you into the ground.'],
    ['You go quickly from a climb to level flight and feel as if you\'re falling over backward.', 'Inversion illusion', 'An abrupt level-off throws off the crystals in your inner ear.'],
    ['An updraft lifts you, and you want to push the nose down.', 'Elevator illusion', 'The upward push feels like a climb. Check the attitude indicator.'],
    ['At night you line up with a sloping row of lights, and the attitude indicator shows a bank.', 'False horizon', 'The lights aren\'t level. Clouds and shorelines can do it too.'],
    ['You stare at one light in a dark sky and it starts to drift.', 'Autokinesis', 'The light isn\'t moving. Keep your eyes moving and look at other things.']];
  const ATT = [
    ['"The tower\'s always too cautious. I\'ll go without calling."', 'Anti-authority', 'Follow the rules. They are usually right.'],
    ['"The low RPM horn! Pull up, quick!"', 'Impulsivity', 'Not so fast. Think first. Lower the collective.'],
    ['"Other people hit wires. I\'ve flown this canyon a hundred times."', 'Invulnerability', 'It could happen to me.'],
    ['"Bet I can get it into that spot. Watch."', 'Macho', 'Taking chances is foolish.'],
    ['"The weather is what it is. Nothing I can do now."', 'Resignation', 'I\'m not helpless. I can make a difference.'],
    ['"That inspection rule is just paperwork."', 'Anti-authority', 'Follow the rules. They are usually right.'],
    ['"Ice only gets the airplane guys. We\'ll be fine."', 'Invulnerability', 'It could happen to me.'],
    ['"My boss said go, so I guess we go."', 'Resignation', 'I\'m not helpless. I can make a difference.'],
    ['"I\'ve never turned down a flight and I\'m not starting today."', 'Macho', 'Taking chances is foolish.'],
    ['"Just pick a runway and land, now!"', 'Impulsivity', 'Not so fast. Think first.']];
  function spotter(name, title, ask, list, src, lead) {
    W[name] = function (el) {
      const names = Array.from(new Set(list.map(x => x[1]))); let order = [], cur, right = 0, n = 0;
      const w = shell(el, title, '<div class="ht-panel"><p class="tl-q"></p><div class="tl-choices"></div><div class="ht-result" aria-live="polite" hidden></div></div>');
      function next() { if (!order.length) order = shuffle(list); cur = order.pop(); w.q('.tl-q').innerHTML = '<b>' + cur[0] + '</b><br>' + ask; w.q('.tl-choices').innerHTML = shuffle([cur[1]].concat(shuffle(names.filter(x => x !== cur[1])).slice(0, 3))).map(o => '<button type="button" class="opt">' + o + '</button>').join(''); w.q('.ht-result').hidden = true; }
      el.addEventListener('click', e => {
        if (e.target.closest('[data-next]')) return next();
        const b = e.target.closest('.opt'); if (!b || b.disabled) return; const ok = b.textContent === cur[1]; n++; if (ok) right++;
        w.qa('.opt').forEach(x => { x.disabled = true; if (x.textContent === cur[1]) x.classList.add('is-right'); else if (x === b) x.classList.add('is-wrong'); });
        const r = w.q('.ht-result'); r.hidden = false; w.top.textContent = right + ' of ' + n;
        r.innerHTML = '<p class="ht-verdict ' + (ok ? 'ok">Correct.' : 'no">It\'s ' + cur[1] + '.') + '</p><p>' + lead + cur[2] + '</p><p class="small muted">Source: ' + src + '</p><button type="button" class="btn" data-next>Next</button>';
      });
      next();
    };
  }
  spotter('illusion-spotter', 'Name the illusion', 'Which illusion is this?', ILL, 'IFH pp. 3-5 to 3-7', '');
  spotter('attitude-spotter', 'Name the attitude', 'Which hazardous attitude is talking?', ATT, 'PHAK Ch. 2', '<b>Tell yourself:</b> ');

  /* ================= lesson 21 ================= */
  W['cloud-base'] = function (el) {
    const id = 'cb' + uid(), st = { t: 28, td: 12, e: 5000 };
    const w = shell(el, 'How high are the cloud bases?', panel(range(id, 't', 'Surface temperature', -10, 42, 1, 28) + range(id, 'td', 'Dewpoint', -20, 25, 1, 12) + range(id, 'e', 'Airport elevation', 0, 8000, 250, 5000)));
    function render() {
      if (st.td > st.t) { st.td = st.t; w.q('#' + id + 'td').value = st.td; }
      out(w, 't', st.t + '°C'); out(w, 'td', st.td + '°C'); out(w, 'e', comma(st.e) + ' ft'); const b = Math.round(L.cloudBase(st.t, st.td) / 100) * 100, s = st.t - st.td;
      show(w, verdict(b ? 'About ' + comma(b) + ' ft above ground' : 'On the ground: fog', s <= 3 ? 'c-teardrop' : '', ['Spread ' + s + '° ÷ 2.5 × 1,000. Rising air cools 3° per 1,000 ft while its dewpoint falls only 0.5°, so they close by 2.5°.', 'Above sea level: about ' + comma(b + st.e) + ' ft.', s <= 3 ? '<b>Small spread:</b> fog or low cloud is likely if the air cools a little more.' : 'This works for heaped clouds on a day when the ground is heating. It doesn\'t work for layers of cloud.']));
    }
    wire(w, st, render); render();
  };
  W['stability'] = function (el) {
    const id = 'sb' + uid(), st = { r: 2 };
    const w = shell(el, 'Stable or unstable?', panel(range(id, 'r', 'Temperature drop for each 1,000 ft of climb', -2, 5, 0.5, 2)));
    const T = { inversion: ['Inversion: very stable', 'c-parallel', 'It gets warmer as you climb. Smooth, but fog, smoke and haze stay trapped below. Expect a wind change at the top.'], stable: ['Stable', 'c-parallel', 'Lifted air ends up colder than the air around it, so it sinks back. Expect layers of cloud, steady rain and smooth air.'], conditional: ['Depends on moisture', '', 'Dry air will sink back. But once cloud forms, the air cools more slowly and can keep rising. Storms can grow if something lifts moist air.'], unstable: ['Unstable', 'c-teardrop', 'Lifted air stays warmer than its surroundings and keeps going. Expect bumps, heaped clouds and showers.'] };
    const render = () => { out(w, 'r', st.r + '°C'); const t = T[L.stability(st.r)]; show(w, verdict(t[0], t[1], [t[2], 'Compare: dry rising air cools 3°C per 1,000 ft. Air with cloud forming cools about 2°C, as a typical figure.'])); };
    wire(w, st, render); render();
  };

  /* ================= lesson 22 ================= */
  const cl = (x, y, k) => '<g transform="translate(' + x + ',' + y + ') scale(' + (k || 1) + ')" class="cl"><circle cx="-16" r="12"/><circle r="17" cy="-6"/><circle cx="17" r="13"/><rect x="-26" y="0" width="54" height="12" rx="6"/></g>';
  const st8 = (x, y, l) => '<rect x="' + x + '" y="' + y + '" width="' + l + '" height="9" rx="4.5" class="cl"/>';
  const rn = (x, y, n, h) => Array.from({ length: n }, (_, i) => '<line x1="' + (x + i * 9) + '" y1="' + y + '" x2="' + (x + i * 9 - 5) + '" y2="' + (y + h) + '" class="rn"/>').join('');
  const lb = (x, y, t) => '<text x="' + x + '" y="' + y + '" class="tl-t tl-m tl-halo">' + t + '</text>';
  const arr = (x, y, d) => '<path d="M' + x + ',' + y + ' h' + 26 * d + ' m' + -7 * d + ',-6 l' + 7 * d + ',6 l' + -7 * d + ',6" class="tl-line"/>';
  const FR = {
    cold: ['Cold front', '<path d="M0,170 V52 C90,56 165,95 195,170 Z" class="fr-c"/>' + cl(222, 60, 1.5) + cl(226, 100, 1.2) + rn(204, 116, 6, 50) + lb(70, 130, 'Cold air') + lb(305, 120, 'Warm air') + arr(110, 150, 1), ['Steep. Moves about 25 to 30 mph', 'Storms, squall lines, gusts, hail', 'Warm. Wind from the south. Pressure falling', 'A narrow band of heavy showers. Wind shifts and gusts', 'Cooler, drier, clearer. Pressure rising. Wind from the west or northwest', 'Wait it out. It usually passes in a few hours.']],
    warm: ['Warm front', '<path d="M360,170 V44 C260,70 160,120 96,170 Z" class="fr-c"/>' + st8(120, 104, 90) + st8(180, 78, 100) + st8(250, 48, 100) + rn(170, 118, 14, 46) + lb(48, 130, 'Warm air') + lb(300, 132, 'Cold air') + arr(30, 150, 1), ['Gentle. Moves about 10 to 25 mph', 'Low ceilings, fog, freezing rain in winter, hidden storms', 'High thin cloud that thickens and lowers, then steady rain', 'Low cloud, drizzle and fog', 'Warmer, more humid. Wind from the south or southwest', 'Bad weather can cover hundreds of miles. Plan a different day.']],
    stat: ['Stationary front', '<path d="M360,170 V56 C270,76 180,120 130,170 Z" class="fr-c"/>' + st8(150, 104, 90) + st8(215, 76, 100) + rn(195, 116, 11, 48) + lb(60, 130, 'Warm air') + lb(305, 132, 'Cold air') + arr(70, 152, 1) + arr(300, 152, -1), ['Barely moves. It can sit for days', 'Low cloud and rain that won\'t leave', 'Depends which side you\'re on', 'A mix of warm and cold front weather', 'No clear passage', 'Don\'t count on it improving. Look for a way around.']],
    occ: ['Occluded front', '<path d="M0,170 V50 C70,60 130,110 170,170 Z" class="fr-c"/><path d="M360,170 V60 C280,80 215,120 170,170 Z" class="fr-k"/>' + cl(172, 62, 1.4) + st8(200, 90, 100) + rn(140, 104, 14, 58) + lb(56, 136, 'Colder') + lb(312, 136, 'Cool') + lb(172, 26, 'Warm air, lifted') + arr(70, 152, 1), ['A cold front has caught a warm front', 'Both kinds of trouble, with storms hidden in layers', 'Like a warm front: lowering cloud and rain', 'Heavy rain and storms inside layered cloud', 'Like a cold front: clearing and a wind shift', 'Embedded storms make this a no-go without radar.']],
    dry: ['Dryline', '<path d="M0,170 V80 C80,90 140,120 170,170 Z" class="fr-d"/>' + cl(205, 62, 1.5) + cl(210, 104, 1.1) + rn(190, 120, 6, 46) + lb(66, 140, 'Hot, dry') + lb(290, 130, 'Warm, moist') + arr(100, 152, 1), ['Moist air meets hot, dry air. Common on the southern Plains in spring', 'Sudden severe storms on the moist side', 'Humid, wind from the south to southeast. Low cloud at night', 'Storms can build fast in the afternoon', 'Dewpoint drops sharply, sky clears, wind from the west to southwest', 'Be on the ground before the afternoon.']]
  };
  W['front-explorer'] = function (el) {
    const st = { k: 'cold' };
    const w = shell(el, 'Fly through a front', '<div class="tl-pad"><svg viewBox="0 0 360 180" role="img" aria-label="Side view of the front"><g class="fr-g"></g></svg></div>' + panel('<div class="ht-field"><label>Front<select data-k="k">' + Object.keys(FR).map(k => '<option value="' + k + '">' + FR[k][0] + '</option>').join('') + '</select></label></div>'));
    const render = () => { const f = FR[st.k]; w.q('.fr-g').innerHTML = '<rect y="170" width="360" height="10" class="tl-land"/>' + f[1]; show(w, '<p class="ht-entry">' + f[0] + '</p>' + tab(['Shape', 'Main danger', 'Ahead of it', 'As it passes', 'Behind it', 'Helicopter plan'], f[2])); };
    wire(w, st, render); render();
  };
  W['icing-type'] = function (el) {
    const id = 'ic' + uid(), st = { t: -6, big: 'big', wet: 'yes' };
    const w = shell(el, 'Will I get ice, and what kind?', panel(range(id, 't', 'Outside air temperature', -30, 10, 1, -6) + seg('wet', 'In cloud or rain?', [['yes', 'Yes'], ['no', 'No']], 'yes') + seg('big', 'Drops', [['small', 'Small (layered cloud)'], ['big', 'Large (heaped cloud, freezing rain)']], 'big')));
    const T = { none: ['Not expected', 'c-parallel', 'The air is above freezing. Within a couple of degrees of 0°C, be careful: a cold helicopter can still collect ice for a while.'], rare: ['Unlikely', '', 'Below −20°C most of the water is already ice crystals, which don\'t stick. Strong updrafts in storms are the exception.'], clear: ['Clear ice', 'c-teardrop', 'Large drops spread out before they freeze. Heavy, smooth and hard to see.'], mixed: ['Mixed ice', 'c-teardrop', 'Layers of clear and rime, building quickly into rough shapes.'], rime: ['Rime ice', 'c-teardrop', 'Drops freeze the moment they hit. White, rough and brittle.'], 'rime-ish': ['Ice: rime, clear or mixed', 'c-teardrop', 'Small drops often make rime, but at this temperature some spread first. Expect any type.'] };
    function render() {
      out(w, 't', st.t + '°C'); const dry = st.wet === 'no', t = T[L.ice(st.t, st.big === 'big')];
      show(w, dry ? verdict('No visible moisture', 'c-parallel', ['Ice on the structure needs water you can see: cloud, rain or drizzle.']) : verdict(t[0], t[1], [t[2]].concat(st.t <= 0 ? ['<b>In an R44:</b> flight in known icing is prohibited. Get out of the cloud or find warmer air.'] : [])));
    }
    wire(w, st, render); render();
  };

  /* ================= lesson 23 ================= */
  const METARS = [
    [['METAR', 'A routine hourly report.'], ['KPRC', 'The airport: Prescott.'], ['121853Z', 'The 12th of the month at 1853Z. That is 11:53 in the morning in Prescott.'], ['22012G20KT', 'Wind from 220° true at 12 knots, gusting to 20.'], ['10SM', 'Visibility 10 statute miles or more.'], ['FEW080', 'A few clouds (1 to 2 eighths) at 8,000 ft above the ground.'], ['SCT120', 'Scattered cloud (3 to 4 eighths) at 12,000 ft. Not a ceiling.'], ['08/M06', 'Temperature 8°C, dewpoint −6°C. A wide spread, so fog is unlikely.'], ['A3012', 'Altimeter setting 30.12 inches.'], ['RMK', 'Remarks follow.'], ['AO2', 'An automated station that can tell rain from snow.']],
    [['METAR', 'A routine hourly report.'], ['KFLG', 'The airport: Flagstaff.'], ['031256Z', 'The 3rd at 1256Z, or 5:56 in the morning local time.'], ['00000KT', 'Calm wind.'], ['1/4SM', 'Visibility one quarter of a statute mile.'], ['FZFG', 'Freezing fog. It can ice up a parked helicopter.'], ['VV002', 'Sky hidden. You can see 200 ft straight up. This counts as a ceiling.'], ['M03/M03', 'Temperature and dewpoint both −3°C. The air is saturated.'], ['A3024', 'Altimeter setting 30.24 inches.']],
    [['SPECI', 'A special report. Something important changed.'], ['KPHX', 'The airport: Phoenix Sky Harbor.'], ['222317Z', 'The 22nd at 2317Z, or 4:17 in the afternoon local time.'], ['13035G52KT', 'Wind from 130° true at 35 knots, gusting to 52. Severe storm strength.'], ['1/2SM', 'Visibility half a statute mile.'], ['+TSRA', 'Thunderstorm with heavy rain.'], ['BLDU', 'Blowing dust.'], ['BKN040CB', 'Broken cloud at 4,000 ft, with cumulonimbus: storm clouds. This is the ceiling.'], ['OVC090', 'Overcast at 9,000 ft.'], ['27/19', 'Temperature 27°C, dewpoint 19°C.'], ['A2988', 'Altimeter setting 29.88 inches.'], ['RMK', 'Remarks follow.'], ['PK', 'Peak wind: this and the next two groups go together.'], ['WND', 'Peak wind.'], ['13052/2314', 'From 130° at 52 knots, at 2314Z.']],
    [['METAR', 'A routine hourly report.'], ['KSEZ', 'The airport: Sedona.'], ['151835Z', 'The 15th at 1835Z, or 11:35 in the morning local time.'], ['AUTO', 'Fully automated. No person checked it.'], ['VRB04KT', 'Variable wind at 4 knots.'], ['4SM', 'Visibility 4 statute miles.'], ['-RA', 'Light rain.'], ['BR', 'Mist.'], ['SCT011', 'Scattered cloud at 1,100 ft. Not a ceiling.'], ['BKN018', 'Broken cloud at 1,800 ft. This is the ceiling.'], ['OVC030', 'Overcast at 3,000 ft.'], ['06/04', 'Temperature 6°C, dewpoint 4°C. A small spread: watch for fog.'], ['A2979', 'Altimeter setting 29.79 inches.']]];
  const MCAT = ['VFR', 'LIFR', 'LIFR', 'MVFR'];
  LT.METARS = METARS; LT.MCAT = MCAT;
  W['metar-decoder'] = function (el) {
    let i = 0, j = -1;
    const w = shell(el, 'Decode a METAR', '<div class="ht-panel"><p>Guess each group first, then tap it. These reports are made up.</p><div class="mt" role="group" aria-label="METAR groups"></div>' + res + '<div class="tl-btns"><button type="button" class="btn" data-a="cat">What category is it?</button><button type="button" class="btn btn-primary" data-a="next">Next report</button></div></div>');
    function render(msg) { w.top.textContent = (i + 1) + ' / ' + METARS.length; w.q('.mt').innerHTML = METARS[i].map((t, k) => '<button type="button" data-t="' + k + '" aria-pressed="' + (k === j) + '">' + esc(t[0]) + '</button>').join(' '); show(w, msg || (j < 0 ? '<p>Tap a group.</p>' : '<p class="ht-verdict mono">' + esc(METARS[i][j][0]) + '</p><p>' + METARS[i][j][1] + '</p>')); }
    el.addEventListener('click', e => { const b = e.target.closest('[data-t],[data-a]'); if (!b) return; if (b.dataset.t) { j = +b.dataset.t; return render(); } j = -1; if (b.dataset.a === 'next') { i = (i + 1) % METARS.length; render(); } else render(verdict(MCAT[i], '', ['Take the ceiling and the visibility, and use the worse one.'])); });
    render();
  };
  W['flight-category'] = function (el) {
    const id = 'ct' + uid() + 'x', st = { c: 2500, v: 6 };
    const w = shell(el, 'Which category is it?', panel(range(id, 'c', 'Ceiling above the ground', 100, 5000, 100, 2500) + range(id, 'v', 'Visibility', 0.5, 10, 0.5, 6)));
    const T = { VFR: ['c-parallel', 'Ceiling above 3,000 ft and visibility above 5 miles.'], MVFR: ['c-direct', 'Marginal VFR. Ceiling 1,000 to 3,000 ft, or visibility 3 to 5 miles. Legal in many places, but plan a way out.'], IFR: ['c-teardrop', 'Ceiling 500 to below 1,000 ft, or visibility 1 to below 3 miles. Not for an R44.'], LIFR: ['c-teardrop', 'Low IFR. Ceiling below 500 ft, or visibility below 1 mile. Not for an R44.'] };
    const render = () => { out(w, 'c', comma(st.c) + ' ft'); out(w, 'v', st.v + ' SM'); const k = L.category(st.c, st.v); show(w, verdict(k, T[k][0], [T[k][1], L.category(st.c, 10) === k && L.category(9999, st.v) !== k ? 'The <b>ceiling</b> decides it here.' : L.category(9999, st.v) === k && L.category(st.c, 10) !== k ? 'The <b>visibility</b> decides it here.' : 'Ceiling and visibility agree.'])); };
    wire(w, st, render); render();
  };

  /* ================= lesson 24 ================= */
  const TAF = { lines: ['TAF KPRC 121730Z 1218/1318 20010KT P6SM SCT100', 'FM122100 22015G25KT P6SM SCT070 BKN100', 'TEMPO 1221/1224 4SM TSRA BKN040CB', 'FM130200 VRB03KT P6SM SCT120', 'FM130900 VRB03KT P6SM SCT015 BKN100', 'PROB30 1310/1314 1SM BR OVC008', 'FM131600 21008KT P6SM SCT090'], main: [[18, 0], [21, 1], [26, 3], [33, 4], [40, 6]], over: [[21, 24, 2], [34, 38, 5]] };
  const TX = ['Wind 200° true at 10 knots, better than 6 miles, scattered cloud at 10,000 ft.', 'Wind 220° at 15, gusting 25. Better than 6 miles. Ceiling 10,000 ft broken.', '<b>On and off:</b> 4 miles in a thunderstorm with rain, ceiling 4,000 ft with storm clouds.', 'Light, variable wind. Better than 6 miles. Scattered at 12,000 ft.', 'Light, variable wind. Better than 6 miles. Ceiling 10,000 ft broken.', '<b>30% chance:</b> 1 mile in mist, ceiling 800 ft overcast.', 'Wind 210° at 8. Better than 6 miles. Scattered at 9,000 ft.'];
  // h = hours after 0000Z on the 12th
  L.taf = function (h) { let m = 0; TAF.main.forEach(x => { if (h >= x[0]) m = x[1]; }); const o = TAF.over.find(x => h >= x[0] && h < x[1]); return { main: m, over: o ? o[2] : null }; };
  W['taf-reader'] = function (el) {
    const id = 'tf' + uid(), st = { h: 20 };
    const w = shell(el, 'Slide through a TAF', '<div class="ht-panel"><div class="taf mono"></div>' + range(id, 'h', 'Time you\'re interested in', 18, 41, 1, 20) + res + '</div>');
    function render() {
      const z = st.h % 24, day = 12 + Math.floor(st.h / 24), loc = (st.h - 7 + 24) % 24, ld = st.h - 7 >= 24 ? 13 : 12, r = L.taf(st.h);
      out(w, 'h', String(z).padStart(2, '0') + '00Z');
      w.q('.taf').innerHTML = TAF.lines.map((l, i) => '<div class="' + (i === r.main ? 'on' : i === r.over ? 'on ov' : '') + '">' + l + '</div>').join('');
      show(w, '<p class="ht-entry">The ' + day + 'th, ' + String(z).padStart(2, '0') + '00Z</p><p class="small muted">In Prescott: the ' + ld + 'th at ' + (loc % 12 || 12) + (loc < 12 ? ' am' : ' pm') + '. Subtract 7 hours, all year.</p><p>' + TX[r.main] + '</p>' + (r.over !== null ? '<p>' + TX[r.over] + '</p><p>Plan for the worse of the two.</p>' : ''));
    }
    wire(w, st, render); render();
  };

  /* ================= cumulative practice tests ================= */
  // Newest-stage lessons get two shares, earlier ones get one. No question is used twice.
  L.buildTest = function (pools, n, fresh) {
    const left = pools.map(p => shuffle(p.q.map((_, i) => i))), seen = new Set(), got = []; let dry = false;
    while (got.length < n && !dry) {
      dry = true;
      for (const k of shuffle(pools.map((_, i) => i))) for (let r = 0; r < (fresh.includes(pools[k].s) ? 2 : 1) && got.length < n; r++) {
        let i; do { i = left[k].pop(); } while (i !== undefined && seen.has(pools[k].q[i].q));
        if (i === undefined) break; seen.add(pools[k].q[i].q); got.push({ s: pools[k].s, i, o: shuffle(pools[k].q[i].a.map((_, j) => j)), x: null, f: 0 }); dry = false;
      }
    }
    return shuffle(got);
  };
  L.passed = (right, n) => right / n >= 0.7;
  const TK = 'rb-tests-v1'; let tm = {}; try { tm = JSON.parse(localStorage.getItem(TK)) || {}; } catch (_) { /* private mode */ }
  const tsave = () => { try { localStorage.setItem(TK, JSON.stringify(tm)); } catch (_) { /* private mode */ } };
  W.test = function (el, data) {
    const id = data.id, n = data.n, mins = n * 2, pools = data.pools, by = {}; pools.forEach(p => { by[p.s] = p; });
    const size = pools.reduce((a, p) => a + p.q.length, 0); let rec = tm[id] = tm[id] || {}, st = rec.run && rec.run.size === size ? rec.run : null, at = 0, clock = null;
    const w = shell(el, data.t, '<div class="ht-panel qz"></div>'), box = w.q('.qz'), Q = it => by[it.s].q[it.i];
    const keep = () => { rec.run = st; tsave(); };
    const left = () => Math.max(0, Math.round((st.end - Date.now()) / 1000));
    function tick() { if (!el.isConnected) return clearInterval(clock); if (!st || !st.end) return; w.top.textContent = LT.logic.mmss(left()); if (!left()) finish(); }
    function start(timed) { st = { size, items: L.buildTest(pools, n, data.fresh), end: timed ? Date.now() + mins * 60000 : 0 }; at = 0; keep(); run(); }
    function run() { clearInterval(clock); w.top.textContent = ''; if (st.end) { clock = setInterval(tick, 1000); tick(); } if (st) draw(); }
    function intro() {
      w.top.textContent = '';
      box.innerHTML = '<p><b>' + n + ' questions, ' + mins + ' minutes, 70% to pass.</b> You won\'t see any answers until you finish. A new set is drawn each time from ' + size + ' questions.</p>' + (rec.best !== undefined ? '<p>Your best so far: <b>' + rec.best + '%</b></p>' : '') + '<div class="tl-btns">' + (st ? '<button type="button" class="btn btn-primary" data-a="resume">Resume my test</button>' : '') + '<button type="button" class="btn ' + (st ? '' : 'btn-primary') + '" data-a="timed">Start, timed</button><button type="button" class="btn" data-a="free">Start, no clock</button></div>';
    }
    function draw() {
      const it = st.items[at], q = Q(it), done = st.items.filter(x => x.x !== null).length;
      box.innerHTML = '<p class="small muted">Question ' + (at + 1) + ' of ' + st.items.length + ' · ' + done + ' answered</p><p class="tl-q"><b>' + esc(q.q) + '</b></p>' + (q.pre ? '<p class="mono small tl-pre">' + esc(q.pre) + '</p>' : '') + '<div class="tl-choices">' + it.o.map(j => '<button type="button" class="opt' + (it.x === j ? ' is-picked' : '') + '" data-j="' + j + '" aria-pressed="' + (it.x === j) + '">' + esc(q.a[j]) + '</button>').join('') + '</div><div class="tl-btns"><button type="button" class="btn" data-a="prev"' + (at ? '' : ' disabled') + '>Back</button><button type="button" class="btn btn-primary" data-a="next"' + (at + 1 < st.items.length ? '' : ' disabled') + '>Next</button><button type="button" class="btn" data-a="flag" aria-pressed="' + !!it.f + '">' + (it.f ? 'Unflag' : 'Flag') + '</button></div><details class="tgrid"><summary>All questions</summary><div>' + st.items.map((x, k) => '<button type="button" data-g="' + k + '" class="' + (x.x !== null ? 'did ' : '') + (x.f ? 'flg ' : '') + (k === at ? 'cur' : '') + '" aria-label="Question ' + (k + 1) + (x.x !== null ? ', answered' : ', not answered') + (x.f ? ', flagged' : '') + '">' + (k + 1) + '</button>').join('') + '</div></details><button type="button" class="linkish" data-a="end">Finish and see my score</button><div class="t-ask" hidden></div>';
    }
    function finish() {
      clearInterval(clock); const it = st.items, right = it.filter(x => x.x === Q(x).c).length, pc = Math.round(right / it.length * 100), ok = L.passed(right, it.length), late = st.end && !left();
      const g = {}; it.forEach(x => { const y = g[x.s] = g[x.s] || [0, 0]; y[1]++; if (x.x === Q(x).c) y[0]++; });
      const miss = it.filter(x => x.x !== Q(x).c); rec.best = Math.max(rec.best || 0, pc); st = null; keep(); w.top.textContent = '';
      box.innerHTML = verdict(pc + '%: ' + (ok ? 'pass' : 'not yet'), ok ? 'c-parallel' : 'c-teardrop', [right + ' of ' + it.length + ' correct. The FAA pass mark is 70%.' + (late ? ' Time ran out.' : '')]) + '<h3>By lesson</h3><div class="sv t-by">' + Object.keys(g).sort((a, b) => g[a][0] / g[a][1] - g[b][0] / g[b][1]).map(s => '<a href="#' + s + '">' + esc(by[s].t) + '</a><span class="sv-b"><i style="width:' + g[s][0] / g[s][1] * 100 + '%"></i></span><b>' + g[s][0] + '/' + g[s][1] + '</b>').join('') + '</div>' + (miss.length ? '<h3>What you missed</h3>' + miss.map(x => { const q = Q(x); return '<div class="t-miss"><p><b>' + esc(q.q) + '</b></p>' + (q.pre ? '<p class="mono small tl-pre">' + esc(q.pre) + '</p>' : '') + '<p>' + (x.x === null ? 'You didn\'t answer.' : 'You said: ' + esc(q.a[x.x])) + '</p><p class="ht-verdict ok">' + esc(q.a[q.c]) + '</p><p>' + esc(q.why) + '</p><p class="small muted">Source: ' + q.src.map(s => '<a href="' + esc(s.u) + '">' + esc(s.t) + '</a>').join('; ') + '</p></div>'; }).join('') : '') + '<div class="tl-btns"><button type="button" class="btn btn-primary" data-a="again">Take another</button></div>';
      if (el.scrollIntoView && el.isConnected) el.scrollIntoView({ block: 'start' });
    }
    el.addEventListener('click', e => {
      const o = e.target.closest('.opt[data-j]'); if (o && st) { st.items[at].x = +o.dataset.j; keep(); return draw(); }
      const g = e.target.closest('[data-g]'); if (g) { at = +g.dataset.g; return draw(); }
      const b = e.target.closest('[data-a]'); if (!b) return; const a = b.dataset.a;
      if (a === 'timed' || a === 'free') start(a === 'timed'); if (a === 'resume') { at = Math.max(0, st.items.findIndex(x => x.x === null)); if (st.end && !left()) finish(); else run(); }
      if (a === 'prev') { at--; draw(); } if (a === 'next') { at++; draw(); } if (a === 'flag') { st.items[at].f ^= 1; keep(); draw(); }
      if (a === 'end') { const u = st.items.filter(x => x.x === null).length, k = w.q('.t-ask'); k.hidden = false; k.innerHTML = '<p>' + (u ? '<b>' + u + ' not answered.</b> They count as wrong.' : 'All answered.') + '</p><button type="button" class="btn btn-primary" data-a="score">Score it</button>'; }
      if (a === 'score') finish(); if (a === 'again') intro();
    });
    intro();
  };
})(typeof window !== 'undefined' ? window : globalThis);
