/* Site search. Reads data/search.json (built with the lessons), plus the dictionary and tools already on the page. */
(function () {
  'use strict';
  var dlg = document.getElementById('site-search'); if (!dlg || !dlg.showModal) { document.querySelectorAll('[data-search]').forEach(function (b) { b.hidden = true; }); return; }
  var q = document.getElementById('ss-q'), out = document.getElementById('ss-out'), note = document.getElementById('ss-n');
  var idx = null, loading = null, want = null, all = false, vocab = null;
  var B = 'p,li,tr,h3,h4,figcaption,dd,dt,summary';
  var STOP = ' a an and are at be can do does for from how i if in is it my of on or should the to what when where which who why with you your about '.split(' ');
  var ALIAS = { enroute: 'en route', wx: 'weather', comms: 'communications', heli: 'helicopter', copter: 'helicopter', preflight: 'preflight' };
  var PAGES = [
    { h: '#home', t: 'Resume', x: 'Certificates, ratings, flight hours and experience', k: 'pilot robert bettis about flight time logbook' },
    { h: '#home', s: 'contact', t: 'Contact', x: 'Send Robert a message', k: 'email phone message' },
    { h: '#practice', t: 'Practice', x: 'Every flash card and practice question', k: 'flashcards flash cards quiz test questions' },
    { h: '#lessons', t: 'Lessons', x: 'The full list', k: 'all lessons' },
    { h: '#tools', t: 'Practice tools', x: 'Every interactive tool', k: 'simulators trainers' },
    { h: '#dictionary', t: 'Pilot\u2019s Dictionary', x: 'Words and acronyms in plain English', k: 'vocabulary vocab glossary acronyms definitions' }
  ];
  function norm(s) { return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/['\u2019]/g, '').replace(/(\d)\.(?=\d)/g, '$1\u0001').replace(/[^a-z0-9\u0001]+/g, ' ').replace(/\u0001/g, '.').trim(); }
  function el(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }
  function stem(w) { return w.length > 4 && /[^s]s$/.test(w) ? w.slice(0, -1) : w; }
  /* A word matches from its start; a single letter or digit must be the whole word. */
  function has(h, w) { return (' ' + h + ' ').indexOf(' ' + w + (w.length < 2 ? ' ' : '')) > -1; }
  function count(h, w) { return (' ' + h + ' ').split(' ' + w + (w.length < 2 ? ' ' : '')).length - 1; }

  function load() {
    if (loading) return loading;
    loading = fetch('data/search.json', { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }).then(function (d) {
      var tools = [], words = [], seen = {};
      document.querySelectorAll('#view-tools .tool-list a').forEach(function (a) {
        var s = a.querySelector('span'), where = s ? s.textContent : '', t = a.textContent.slice(0, a.textContent.length - where.length);
        tools.push({ h: a.getAttribute('href'), s: a.dataset.scroll, t: t, x: where, nt: norm(t), nx: norm(where) });
      });
      document.querySelectorAll('#view-dictionary .dc').forEach(function (e) {
        var dd = e.querySelector('dd').cloneNode(true), l = dd.querySelector('.dl'); if (l) l.remove();
        var t = e.querySelector('dt').textContent, x = dd.textContent.trim(); words.push({ t: t, x: x, nt: norm(t), nx: norm(x) });
      });
      d.forEach(function (e) { e.nt = norm(e.t); e.nn = norm(e.n); e.nb = e.b.map(norm); e.nc = norm(e.c || ''); e.nk = norm(e.k || ''); });
      PAGES.forEach(function (p) { p.nt = norm(p.t); p.nx = norm(p.x + ' ' + p.k); });
      d.concat(words).forEach(function (e) { (e.nt + ' ' + (e.nx || e.nb.join(' '))).split(' ').forEach(function (w) { if (w.length > 3) seen[w] = (seen[w] || 0) + 1; }); });
      vocab = seen; idx = { lessons: d, tools: tools, words: words };
    }).catch(function (e) { loading = null; throw e; });
    return loading;
  }

  function dist(a, b, max) {
    if (Math.abs(a.length - b.length) > max) return 9;
    var p2, p = [], i, j; for (j = 0; j <= b.length; j++) p[j] = j;
    for (i = 1; i <= a.length; i++) {
      var c = [i];
      for (j = 1; j <= b.length; j++) {
        c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        if (p2 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) c[j] = Math.min(c[j], p2[j - 2] + 1);
      }
      p2 = p; p = c;
    }
    return p[b.length];
  }
  function fix(w) {
    if (w.length < 4 || /\d/.test(w)) return w;
    for (var k in vocab) if (k.indexOf(w) === 0) return w;
    var best = w, bd = w.length > 6 ? 3 : 2, bn = 0;
    for (k in vocab) { var d = dist(w, k, bd); if (d < bd || (d === bd && best !== w && vocab[k] > bn)) { bd = d; best = k; bn = vocab[k]; } }
    return best;
  }
  function parse(s) {
    var t = norm(s).split(' ').filter(Boolean), r = [];
    t.forEach(function (w) { (ALIAS[w] || w).split(' ').forEach(function (x) { r.push(x); }); });
    var k = r.filter(function (w, i) { return STOP.indexOf(w) < 0 && r.indexOf(w) === i; });
    return (k.length ? k : r).map(stem);
  }

  function scoreLesson(e, T, phrase, need) {
    var hit = 0, sc = 0, bi = -1, bs = 0;
    T.forEach(function (w) {
      var n = 0, tf = 0;
      if (has(e.nt, w)) n += 12;
      if (e.i && has(e.nn, w)) n += 3;
      if (e.nc && has(e.nc, w)) n += 5;
      if (e.nk && has(e.nk, w)) n += 8;
      e.nb.forEach(function (b) { tf += count(b, w); });
      n += Math.min(tf, 5);
      if (n) hit++; sc += n;
    });
    if (hit < need) return null;
    if (T.length > 1 && (has(e.nt, phrase) || has(e.nk, phrase))) sc += 12;
    e.nb.forEach(function (b, i) {
      var s = 0; T.forEach(function (w) { if (has(b, w)) s += 2; });
      if (s === 2 * T.length) s += 2; if (T.length > 1 && has(b, phrase)) s += 4;
      if (s > bs) { bs = s; bi = i; }
    });
    sc += bs; if (!e.i && has(e.nt, phrase)) sc += 10;
    if (/-words$/.test(e.i || '')) sc *= .6; if (/-ride$/.test(e.i || '')) sc *= .5;
    return { e: e, s: sc * (1 + hit), b: bi };
  }
  function find(T, need) {
    var ph = T.join(' '), ok = function (a) { return T.every(function (w) { return has(a, w); }); };
    var by = function (a, b) { return b.s - a.s; };
    var words = idx.words.map(function (w) {
      var s = w.nt === ph ? 9 : has(w.nt, ph) ? 5 : ok(w.nx) && T.length > 1 ? 3 : 0; if (w.nx.indexOf(ph) === 0) s = Math.max(s, 7); return { e: w, s: s };
    }).filter(function (r) { return r.s; }).sort(by);
    /* Spelled-out acronym: also look for the short form, which is what the lessons use. */
    var ac = T.length > 1 && words.filter(function (r) { return r.e.nx.indexOf(ph) === 0 && /^[a-z]{2,6}$/.test(r.e.nt); })[0], got = {}, less = [];
    function addAll(T2, ph2, n2, up) { idx.lessons.forEach(function (e) { var h = scoreLesson(e, T2, ph2, n2), k = e.l + (e.i || ''); if (!h) return; h.s *= up; if (got[k]) { if (h.s > got[k].s) { got[k].s = h.s; got[k].b = h.b; } } else { got[k] = h; less.push(h); } }); }
    addAll(T, ph, need, 1); if (ac) addAll([ac.e.nt], ac.e.nt, 1, 3);
    return {
      pages: PAGES.filter(function (p) { return ok(p.nt) || (ok(p.nx) && T.join('').length > 3); }),
      words: words,
      tools: idx.tools.filter(function (t) { return ok(t.nt); }),
      mark: ac ? T.concat(ac.e.nt) : T, lessons: less.sort(by)
    };
  }
  function total(r) { return r.pages.length + r.words.length + r.tools.length + r.lessons.length; }

  /* Write text with the matched words marked. */
  function mark(node, text, T) {
    var re = new RegExp('(^|[^A-Za-z0-9])(' + T.slice().sort(function (a, b) { return b.length - a.length; }).map(function (w) { return w.replace(/\./g, '\\.'); }).join('|') + ')([A-Za-z0-9]*)', 'gi'), at = 0, m;
    while ((m = re.exec(text))) { var s = m.index + m[1].length, e = m.index + m[0].length; node.appendChild(document.createTextNode(text.slice(at, s))); node.appendChild(el('mark', '', text.slice(s, e))); at = e; }
    node.appendChild(document.createTextNode(text.slice(at))); return node;
  }
  function cut(text, T) {
    if (text.length < 170) return text;
    var re = new RegExp('(^|[^A-Za-z0-9])(' + T.join('|').replace(/\./g, '\\.') + ')', 'i'), m = re.exec(text), a = m ? Math.max(0, m.index - 60) : 0;
    if (a) a = text.indexOf(' ', a) + 1; var z = a + 160; if (z < text.length) z = text.lastIndexOf(' ', z); else z = text.length;
    return (a ? '\u2026 ' : '') + text.slice(a, z) + (z < text.length ? ' \u2026' : '');
  }
  function group(name, rows) { if (!rows.length) return; var s = el('section', 'ss-g'); s.appendChild(el('h2', 'label', name)); var u = el('ul'); rows.forEach(function (r) { var li = el('li'); li.appendChild(r); u.appendChild(li); }); s.appendChild(u); out.appendChild(s); }
  function row(href, scroll, title, sub, text, T) {
    var a = el('a', 'ss-r'); a.href = href; if (scroll) a.dataset.scroll = scroll;
    a.appendChild(mark(el('b'), title, T)); if (sub) a.appendChild(el('span', 'ss-s', sub)); if (text) a.appendChild(mark(el('span', 'ss-t'), cut(text, T), T)); return a;
  }
  function draw() {
    var s = q.value.trim(); out.textContent = '';
    if (!s || !norm(s)) {
      note.textContent = 'Try one of these:'; var c = el('div', 'tool-jump');
      ['lost communications', 'MDA', 'teardrop entry', '91.171', 'icing'].forEach(function (w) { var b = el('button', '', w); b.type = 'button'; b.addEventListener('click', function () { q.value = w; all = false; draw(); }); c.appendChild(b); });
      out.appendChild(c); return;
    }
    if (!idx) { note.textContent = 'Loading\u2026'; load().then(draw, function () { note.textContent = 'Search didn\u2019t load. Check your connection, then try again.'; }); return; }
    var T = parse(s), r = find(T, T.length), lead = '';
    if (!total(r)) { var F = T.map(fix), g = find(F, F.length); if (F.join() !== T.join() && total(g)) { T = F; r = g; lead = 'Showing results for \u201c' + F.join(' ') + '\u201d. '; } }
    if (!total(r) && T.length > 1) { r = find(T, Math.ceil(T.length / 2)); if (r.lessons.length) lead = 'No page has all those words. Closest matches: '; }
    var n = total(r); T = r.mark;
    note.textContent = n ? lead + n + (n === 1 ? ' result' : ' results') : 'Nothing found for \u201c' + s + '\u201d. Try fewer words, or the acronym.';
    group('Pages', r.pages.slice(0, 2).map(function (p) { return row(p.h, p.s, p.t, '', p.x, T); }));
    group('Dictionary', r.words.slice(0, all ? 20 : 2).map(function (w) { var a = row('#dictionary', '', w.e.t, '', w.e.x, T); a.dataset.word = w.e.t; return a; }));
    group('Tools', r.tools.slice(0, all ? 20 : 3).map(function (t) { return row(t.h, t.s, t.t, t.x, '', T); }));
    var max = all ? 60 : 10;
    group('Lessons', r.lessons.slice(0, max).map(function (h) {
      var e = h.e, a = row('#' + e.l, e.i, e.t, e.i ? e.n : 'Lesson', h.b < 0 ? '' : e.b[h.b].replace(/^\d(?=[A-Z"])/, ''), T);
      if (h.b >= 0 && e.i) a.dataset.find = e.nb[h.b].slice(0, 80); return a;
    }));
    if (!all && (r.lessons.length > 10 || r.words.length > 2 || r.tools.length > 3)) {
      var m = el('button', 'ss-more', 'Show more results'); m.type = 'button'; m.addEventListener('click', function () { var at = out.querySelectorAll('a').length; all = true; draw(); var l = out.querySelectorAll('a'); (l[at] || l[l.length - 1]).focus({ preventScroll: true }); }); out.appendChild(m);
    }
  }

  function open() { if (dlg.open) return; document.documentElement.classList.add('ss-on'); dlg.showModal(); load().catch(function () {}); draw(); q.focus(); q.select(); }
  function close() { if (dlg.open) dlg.close(); }
  dlg.addEventListener('close', function () { document.documentElement.classList.remove('ss-on'); });
  document.querySelectorAll('[data-search]').forEach(function (b) { b.addEventListener('click', open); });
  dlg.querySelector('.ss-x').addEventListener('click', close);
  dlg.addEventListener('click', function (e) { if (e.target === dlg) close(); });
  q.addEventListener('input', function () { all = false; draw(); out.scrollTop = 0; });
  dlg.querySelector('form').addEventListener('submit', function (e) { e.preventDefault(); if (window.matchMedia && matchMedia('(pointer: coarse)').matches) { q.blur(); return; } var a = out.querySelector('a'); if (a) a.focus(); });
  dlg.addEventListener('keydown', function (e) {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    var l = Array.prototype.slice.call(out.querySelectorAll('a,button')), i = l.indexOf(document.activeElement) + (e.key === 'ArrowDown' ? 1 : -1);
    if (!l.length) return; e.preventDefault(); if (i < 0) q.focus(); else if (l[i]) l[i].focus();
  });
  document.addEventListener('keydown', function (e) { if (e.key === '/' && !dlg.open && !e.metaKey && !e.ctrlKey && !e.altKey && !/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) { e.preventDefault(); open(); } });
  /* Runs before the page's own link handler, so the dialog is shut before it scrolls. */
  out.addEventListener('click', function (e) {
    var a = e.target.closest('a'); if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    want = a.dataset.find ? { id: a.dataset.scroll, x: a.dataset.find } : null;
    if (a.dataset.word) { var d = document.getElementById('dict-q'), k = document.querySelector('[data-dk="all"]'); d.value = a.dataset.word; k.click(); }
    close();
  });

  window.SiteSearch = { land: function (id) {
    var w = want; want = null; if (!w || w.id !== id) return null;
    var sec = document.getElementById(id), best = null; if (!sec) return null;
    sec.querySelectorAll(B).forEach(function (e) {
      if (e.closest('[data-widget],svg')) return;
      var t = norm(e.tagName === 'TR' ? Array.prototype.map.call(e.cells, function (c) { return c.textContent; }).join(' ') : e.textContent);
      if (t.indexOf(w.x.trim()) === 0 && (!best || t.length <= best.n)) best = { e: e, n: t.length };
    });
    if (!best) return null;
    for (var d = best.e.closest('details'); d; d = d.parentElement.closest('details')) d.open = true;
    /* If the page shifts while the rest of the lesson loads, bring the match back, unless the reader has started scrolling. */
    var moved = false, stop = function () { moved = true; }; ['wheel', 'touchstart', 'keydown'].forEach(function (k) { window.addEventListener(k, stop, { once: true, passive: true }); });
    [150, 500, 1000].forEach(function (ms) { setTimeout(function () { var r = best.e.getBoundingClientRect(); if (!moved && best.e.isConnected && (r.top < 60 || r.top > innerHeight - 60)) best.e.scrollIntoView({ block: 'center' }); }, ms); });
    best.e.classList.add('ss-hit'); setTimeout(function () { best.e.classList.remove('ss-hit'); }, 4000); return best.e;
  } };
})();
