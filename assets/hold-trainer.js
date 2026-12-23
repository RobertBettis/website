/* Hold-entry trainer for the lesson library.
   Picks the FAA entry (AIM 5-3-8) from the inbound course, turn direction and heading at the fix,
   draws the entry sectors north-up, and runs a drill with random VOR holding clearances. */
(function (root) {
  'use strict';

  const rad = d => d * Math.PI / 180;
  const n360 = a => ((a % 360) + 360) % 360;
  const n180 = a => { const x = n360(a); return x > 180 ? x - 360 : x; };
  const deg3 = a => { const v = Math.round(n360(a)); return String(v === 0 ? 360 : v).padStart(3, '0'); };
  const fmt = a => deg3(a) + '°';
  const f = n => String(Math.round(n * 10) / 10);
  const CARD = ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest'];
  const card8 = b => CARD[Math.round(n360(b) / 45) % 8];
  const NAMES = { direct: 'Direct', teardrop: 'Teardrop', parallel: 'Parallel' };

  /* t is the heading's offset from the outbound course: positive = swung toward the holding side.
     Teardrop 0..70, parallel -110..0, direct everything else. */
  function solve(C, turns, H) {
    const s = turns === 'L' ? -1 : 1;
    C = n360(C); H = n360(H);
    const O = n360(C + 180);
    const t = -s * n180(H - O);
    const entry = (t >= 0 && t <= 70) ? 'teardrop' : (t < 0 && t >= -110) ? 'parallel' : 'direct';
    let near = null;
    [[0, 'teardrop', 'parallel'], [70, 'teardrop', 'direct'], [-110, 'parallel', 'direct']].forEach(([at, a, b]) => {
      if (Math.abs(n180(t - at)) <= 5) near = [a, b];
    });
    return { C, O, H, s, t, entry, near, T: n360(O - s * 30) };
  }

  function turnPhrase(from, to) {
    const delta = n180(to - from);
    if (Math.abs(delta) < 3) return 'stay on ' + fmt(to);
    return 'turn ' + (delta > 0 ? 'right' : 'left') + ' to ' + fmt(to);
  }

  function steps(r) {
    const dir = r.s === 1 ? 'right' : 'left';
    const opp = r.s === 1 ? 'left' : 'right';
    if (r.entry === 'direct') return [
      'Cross the fix and turn ' + dir + ' to the outbound heading, ' + fmt(r.O) + '.',
      'Start the clock abeam the fix and fly 1 minute outbound.',
      'Turn ' + dir + ' to intercept the inbound course, ' + fmt(r.C) + ', and fly the pattern.'
    ];
    if (r.entry === 'teardrop') return [
      'At the fix, ' + turnPhrase(r.H, r.T) + ', 30° off the outbound course toward the holding side.',
      'Fly 1 minute.',
      'Turn ' + dir + ' (the holding direction) to intercept the inbound course, ' + fmt(r.C) + '.'
    ];
    return [
      'At the fix, ' + turnPhrase(r.H, r.O) + ' to parallel the inbound course on the non-holding side.',
      'Fly 1 minute.',
      'Turn ' + opp + ' (toward the holding side) through more than 180° to intercept ' + fmt(r.C) + ' or fly to the fix.'
    ];
  }

  function why(r) {
    const a = Math.round(Math.abs(r.t));
    const base = 'Outbound course ' + fmt(r.O) + '. ';
    const hdg = 'Your heading, ' + fmt(r.H) + ', ';
    if (a === 0) return base + hdg + 'is the outbound course itself, on the line between teardrop and parallel.';
    const toward = r.t > 0 ? 'toward the holding side' : 'toward the non-holding side';
    if (r.entry === 'teardrop') return base + hdg + 'is ' + a + '° off it ' + toward + ', inside the 70° teardrop sector.';
    if (r.entry === 'parallel') return base + hdg + 'is ' + a + '° off it ' + toward + ', inside the 110° parallel sector.';
    if (a >= 175) return base + hdg + 'is the inbound course, straight into the 180° direct sector.';
    return base + hdg + 'is ' + a + '° off it ' + toward + ', past the ' + (r.t > 0 ? 'teardrop' : 'parallel') + ' sector and into the 180° direct sector.';
  }

  /* Drill problems: choose the entry first so all three come up, keep 10° clear of every boundary. */
  function pickT(kind, rand) {
    const pool = [];
    if (kind === 'teardrop') for (let t = 10; t <= 60; t += 5) pool.push(t);
    else if (kind === 'parallel') for (let t = -100; t <= -10; t += 5) pool.push(t);
    else { for (let t = 80; t <= 180; t += 5) pool.push(t); for (let t = -175; t <= -120; t += 5) pool.push(t); }
    return pool[Math.floor(rand() * pool.length)];
  }
  function makeDrill(rand) {
    rand = rand || Math.random;
    const kind = ['direct', 'teardrop', 'parallel'][Math.floor(rand() * 3)];
    const C = 10 * Math.floor(rand() * 36);
    const turns = rand() < 0.7 ? 'R' : 'L';
    const s = turns === 'R' ? 1 : -1;
    const H = n360(n360(C + 180) - s * pickT(kind, rand));
    return { C, turns, H, kind };
  }
  function clearance(d) {
    const radial = n360(d.C + 180);
    return '"Hold ' + card8(radial) + ' of the VOR on the ' + deg3(radial) + ' radial' + (d.turns === 'L' ? ', left turns' : '') + '." You cross the fix heading ' + fmt(d.H) + '.';
  }

  /* ---------- drawing (local frame: inbound course points up, right turns; mirrored for left) ---------- */
  const RS = 150;                    // sector radius
  const L = 92, D = 58, RT = D / 2;  // 1-minute leg and turn diameter, to scale for ~90 kt
  const pt = (b, r) => [r * Math.sin(rad(b)), -r * Math.cos(rad(b))];
  function wedge(b1, b2, r) {
    const [x1, y1] = pt(b1, r), [x2, y2] = pt(b2, r);
    const large = n360(b2 - b1) > 180 ? 1 : 0;
    return 'M0,0 L' + f(x1) + ',' + f(y1) + ' A' + r + ',' + r + ' 0 ' + large + ' 1 ' + f(x2) + ',' + f(y2) + ' Z';
  }
  const HOLD = 'M0,' + L + ' L0,0 A' + RT + ',' + RT + ' 0 0 1 ' + D + ',0 L' + D + ',' + L + ' A' + RT + ',' + RT + ' 0 0 1 0,' + L + ' Z';
  // teardrop: 1 min at 30° off the outbound course, then a right turn that rolls out on the inbound course
  const tEx = L * 0.5, tEy = L * Math.cos(rad(30)), tR = tEx / (1 + Math.cos(rad(30)));
  // parallel: outbound just on the non-holding side, then a left turn of ~210° that points back at the fix
  const pc = { x: -8 + RT, y: L };
  const ph = Math.atan2(pc.y, pc.x) - Math.acos(-RT / Math.hypot(pc.x, pc.y));
  const pEnd = { x: pc.x + RT * Math.cos(ph), y: pc.y + RT * Math.sin(ph) };
  const PATHS = {
    direct: 'M0,0 A' + RT + ',' + RT + ' 0 0 1 ' + D + ',0 L' + D + ',' + L + ' A' + RT + ',' + RT + ' 0 0 1 0,' + L + ' L0,8',
    teardrop: 'M0,0 L' + f(tEx) + ',' + f(tEy) + ' A' + f(tR) + ',' + f(tR) + ' 0 1 1 0,' + L + ' L0,8',
    parallel: 'M0,0 L-8,16 L-8,' + L + ' A' + RT + ',' + RT + ' 0 1 0 ' + f(pEnd.x) + ',' + f(pEnd.y) + ' L' + f(pEnd.x * 0.14) + ',' + f(pEnd.y * 0.14)
  };
  const SECTORS = [
    { name: 'parallel', b1: 0, b2: 110, mid: 52, r: 88, deg: 110 },
    { name: 'teardrop', b1: 290, b2: 360, mid: 326, r: 92, deg: 70 },
    { name: 'direct', b1: 110, b2: 290, mid: 245, r: 95, deg: 180 }
  ];

  let RING = '';
  function ring() {
    if (RING) return RING;
    let s = '<g class="ht-ring" aria-hidden="true"><circle r="192" class="ht-ringc"/>';
    for (let b = 0; b < 360; b += 10) {
      const major = b % 30 === 0;
      const [x1, y1] = pt(b, major ? 180 : 185), [x2, y2] = pt(b, 192);
      s += '<line x1="' + f(x1) + '" y1="' + f(y1) + '" x2="' + f(x2) + '" y2="' + f(y2) + '"' + (major ? ' class="maj"' : '') + '/>';
    }
    ['N', '3', '6', 'E', '12', '15', 'S', '21', '24', 'W', '30', '33'].forEach((lab, i) => {
      const [x, y] = pt(i * 30, 166);
      s += '<text x="' + f(x) + '" y="' + f(y) + '" class="ht-card' + (i % 3 === 0 ? ' ht-cardinal' : '') + '">' + lab + '</text>';
    });
    return (RING = s + '</g>');
  }

  function draw(r, reveal, uid) {
    const s = r.s, C = r.C, c = Math.cos(rad(C)), sn = Math.sin(rad(C));
    const real = (x, y) => { const xs = s * x; return [xs * c - y * sn, xs * sn + y * c]; };
    let out = ring();
    if (reveal) {
      out += '<g transform="rotate(' + C + ') scale(' + s + ',1)">';
      SECTORS.forEach(q => { out += '<path d="' + wedge(q.b1, q.b2, RS) + '" class="ht-sec ht-sec-' + q.name + (q.name === r.entry ? ' is-on' : '') + '"/>'; });
      const [ax, ay] = pt(0, RS), [bx, by] = pt(110, RS), [cx, cy] = pt(290, RS);
      out += '<path d="M0,0 L' + f(ax) + ',' + f(ay) + ' M' + f(bx) + ',' + f(by) + ' L' + f(cx) + ',' + f(cy) + '" class="ht-bound"/>';
      out += '<path d="' + HOLD + '" class="ht-hold"/>';
      out += '<path d="M0,' + L + ' L0,8" class="ht-in"/>';
      out += '<path d="M-5,' + (L / 2 + 5) + ' L0,' + (L / 2 - 4) + ' L5,' + (L / 2 + 5) + '" class="ht-chev"/>';
      out += '<path d="' + PATHS[r.entry] + '" class="ht-path" marker-end="url(#' + uid + '-arr)"/>';
      out += '</g>';
      SECTORS.forEach(q => {
        const [lx, ly] = real(...pt(q.mid, q.r));
        out += '<text class="ht-sl' + (q.name === r.entry ? ' is-on' : '') + '" x="' + f(lx) + '" y="' + f(ly) + '"><tspan x="' + f(lx) + '" dy="-0.45em">' + NAMES[q.name].toUpperCase() + '</tspan><tspan x="' + f(lx) + '" dy="1.2em">' + q.deg + '°</tspan></text>';
      });
      const [ix, iy] = real(-32, L * 0.56);
      out += '<text class="ht-inl" x="' + f(ix) + '" y="' + f(iy) + '">IN ' + deg3(C) + '</text>';
    }
    const [tx1, ty1] = pt(r.H + 180, 126), [tx2, ty2] = pt(r.H + 180, 13);
    out += '<line x1="' + f(tx1) + '" y1="' + f(ty1) + '" x2="' + f(tx2) + '" y2="' + f(ty2) + '" class="ht-track"/>';
    const [hx, hy] = pt(r.H + 180, 142);
    out += '<g class="ht-ac" transform="translate(' + f(hx) + ',' + f(hy) + ') rotate(' + r.H + ')"><circle r="13" class="ht-disc"/><line x1="-13" y1="0" x2="13" y2="0" class="ht-blade"/><ellipse cx="0" cy="1" rx="4.2" ry="6.5" class="ht-body"/><path d="M0,7 L0,21 M-3.5,20 L3.5,20" class="ht-boom"/></g>';
    out += '<path d="M7,0 L3.5,6.06 L-3.5,6.06 L-7,0 L-3.5,-6.06 L3.5,-6.06 Z" class="ht-fix"/><circle r="1.7" class="ht-fixdot"/>';
    return out;
  }

  /* ---------- widget ---------- */
  function dial(uid, key, label, value) {
    return '<div class="ht-field">' +
      '<label for="' + uid + '-' + key + '">' + label + '</label>' +
      '<div class="ht-dial">' +
      '<button type="button" class="ht-step" data-step="' + key + '" data-by="-10" aria-label="' + label + ' minus 10 degrees">−10</button>' +
      '<output id="' + uid + '-' + key + 'o" for="' + uid + '-' + key + '" class="ht-out">' + fmt(value) + '</output>' +
      '<button type="button" class="ht-step" data-step="' + key + '" data-by="10" aria-label="' + label + ' plus 10 degrees">+10</button>' +
      '</div>' +
      '<input type="range" id="' + uid + '-' + key + '" min="0" max="355" step="5" value="' + value + '" data-key="' + key + '">' +
      '</div>';
  }

  function template(uid, st) {
    return '' +
      '<div class="ht-top">' +
        '<p class="ht-title">Entry trainer</p>' +
        '<div class="seg" role="group" aria-label="Trainer mode">' +
          '<button type="button" data-mode="explore" aria-pressed="true">Explore</button>' +
          '<button type="button" data-mode="drill" aria-pressed="false">Drill</button>' +
        '</div>' +
      '</div>' +
      '<div class="ht-body">' +
        '<figure class="ht-fig">' +
          '<svg viewBox="-200 -200 400 400" role="img" aria-labelledby="' + uid + '-t">' +
            '<title id="' + uid + '-t">Hold entry diagram</title>' +
            '<defs><marker id="' + uid + '-arr" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0,0 L10,5 L0,10 Z" class="ht-arrow"/></marker></defs>' +
            '<g class="ht-g"></g>' +
          '</svg>' +
          '<figcaption class="ht-cap">North up. Shaded wedges are the entry sectors. The dashed magenta line is the entry you fly.</figcaption>' +
        '</figure>' +
        '<div class="ht-panel">' +
          '<div class="ht-explore">' +
            dial(uid, 'C', 'Inbound course', st.C) +
            '<fieldset class="ht-field"><legend>Turns · right is standard</legend>' +
              '<div class="seg seg-wide" role="group" aria-label="Turn direction">' +
                '<button type="button" data-turns="R" aria-pressed="true">Right</button>' +
                '<button type="button" data-turns="L" aria-pressed="false">Left</button>' +
              '</div>' +
            '</fieldset>' +
            dial(uid, 'H', 'Heading at the fix', st.H) +
          '</div>' +
          '<div class="ht-drill" hidden>' +
            '<p class="ht-clearance" id="' + uid + '-q"></p>' +
            '<div class="ht-choices" role="group" aria-label="Pick the entry">' +
              '<button type="button" class="c-direct" data-pick="direct">Direct</button>' +
              '<button type="button" class="c-teardrop" data-pick="teardrop">Teardrop</button>' +
              '<button type="button" class="c-parallel" data-pick="parallel">Parallel</button>' +
            '</div>' +
            '<p class="ht-score"></p>' +
          '</div>' +
          '<div class="ht-result" aria-live="polite">' +
            '<p class="ht-verdict" hidden></p>' +
            '<p class="ht-entry"></p>' +
            '<p class="ht-why"></p>' +
            '<ol class="ht-steps"></ol>' +
            '<p class="ht-near" hidden></p>' +
            '<button type="button" class="btn ht-next" hidden>Next clearance</button>' +
          '</div>' +
        '</div>' +
      '</div>';
  }

  let count = 0;
  function mount(el) {
    const uid = 'ht' + (++count);
    const st = { mode: 'explore', C: 0, turns: 'R', H: 140, drill: null, answered: false, pick: null, right: 0, tries: 0 };
    el.classList.add('ht');
    el.innerHTML = template(uid, st);
    const q = sel => el.querySelector(sel);
    const qa = sel => Array.prototype.slice.call(el.querySelectorAll(sel));
    const g = q('.ht-g'), title = q('#' + uid + '-t');

    function newDrill() { st.drill = makeDrill(); st.answered = false; st.pick = null; }

    function render() {
      const drill = st.mode === 'drill';
      qa('[data-mode]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mode === st.mode)));
      qa('[data-turns]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.turns === st.turns)));
      q('.ht-explore').hidden = drill;
      q('.ht-drill').hidden = !drill;
      q('#' + uid + '-Co').textContent = fmt(st.C);
      q('#' + uid + '-Ho').textContent = fmt(st.H);
      q('input[data-key="C"]').value = st.C;
      q('input[data-key="H"]').value = st.H;

      const p = drill ? st.drill : st;
      const r = solve(p.C, p.turns, p.H);
      const reveal = !drill || st.answered;
      g.innerHTML = draw(r, reveal, uid);
      title.textContent = reveal
        ? NAMES[r.entry] + ' entry. Inbound course ' + fmt(r.C) + ', ' + (r.s === 1 ? 'right' : 'left') + ' turns, heading ' + fmt(r.H) + ' at the fix.'
        : 'Drill. The helicopter crosses the fix heading ' + fmt(r.H) + '. The hold stays hidden until you answer.';

      if (drill) {
        q('.ht-clearance').textContent = clearance(p);
        qa('[data-pick]').forEach(b => {
          b.disabled = st.answered;
          b.classList.toggle('is-right', st.answered && b.dataset.pick === r.entry);
          b.classList.toggle('is-wrong', st.answered && b.dataset.pick === st.pick && st.pick !== r.entry);
        });
        q('.ht-score').textContent = st.tries ? st.right + ' of ' + st.tries + ' correct' : 'Picture the hold first, then pick.';
      }

      q('.ht-result').hidden = !reveal;
      if (!reveal) return;
      const v = q('.ht-verdict');
      v.hidden = !drill;
      if (drill) {
        const ok = st.pick === r.entry;
        v.className = 'ht-verdict ' + (ok ? 'ok' : 'no');
        v.textContent = (ok ? 'Correct. ' : 'Not quite. This one is a ' + r.entry + ' entry. ') +
          'The inbound course is ' + fmt(r.C) + ', the reciprocal of the ' + deg3(r.C + 180) + ' radial.';
      }
      const e = q('.ht-entry');
      e.textContent = NAMES[r.entry];
      e.className = 'ht-entry c-' + r.entry;
      q('.ht-why').textContent = why(r);
      q('.ht-steps').innerHTML = steps(r).map(x => '<li>' + x + '</li>').join('');
      const near = q('.ht-near');
      near.hidden = !r.near;
      if (r.near) near.textContent = 'Within 5° of the ' + r.near[0] + '/' + r.near[1] + ' boundary, so either entry is acceptable. Take the simpler one.';
      q('.ht-next').hidden = !drill;
    }

    qa('input[type=range]').forEach(inp => inp.addEventListener('input', () => { st[inp.dataset.key] = Number(inp.value); render(); }));
    qa('.ht-step').forEach(b => b.addEventListener('click', () => { const k = b.dataset.step; st[k] = n360(st[k] + Number(b.dataset.by)); render(); }));
    qa('[data-turns]').forEach(b => b.addEventListener('click', () => { st.turns = b.dataset.turns; render(); }));
    qa('[data-mode]').forEach(b => b.addEventListener('click', () => {
      st.mode = b.dataset.mode;
      if (st.mode === 'drill' && !st.drill) newDrill();
      render();
    }));
    qa('[data-pick]').forEach(b => b.addEventListener('click', () => {
      if (st.answered) return;
      const r = solve(st.drill.C, st.drill.turns, st.drill.H);
      st.answered = true; st.pick = b.dataset.pick; st.tries++;
      if (st.pick === r.entry) st.right++;
      render();
      try { q('.ht-next').focus({ preventScroll: true }); } catch (_) { /* older browsers */ }
    }));
    q('.ht-next').addEventListener('click', () => {
      newDrill(); render();
      try { q('[data-pick]').focus({ preventScroll: true }); } catch (_) { /* older browsers */ }
    });
    render();
  }

  const api = { solve, steps, why, fmt, card8, makeDrill, clearance, mount };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.HoldTrainer = api;
})(typeof window !== 'undefined' ? window : globalThis);
