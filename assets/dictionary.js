/* Pilot's Dictionary: search and filter. */
(function () {
  'use strict';
  var root = document.getElementById('view-dictionary'); if (!root) return;
  var q = document.getElementById('dict-q'), n = document.getElementById('dict-n'), kind = 'all';
  var all = Array.prototype.map.call(root.querySelectorAll('.dc'), function (e) {
    var t = e.querySelector('dt').textContent.toLowerCase(), d = e.querySelector('dd').cloneNode(true), l = d.querySelector('.dl'); if (l) l.remove();
    return { e: e, t: t, d: d.textContent.toLowerCase(), k: e.dataset.k };
  });
  function run() {
    var s = q.value.trim().toLowerCase(), c = 0, in_ = function (x) { return kind === 'all' || x.k === kind; };
    var head = s && s.length < 5 && all.some(function (x) { return in_(x) && x.t.indexOf(s) === 0; });
    all.forEach(function (x) { var on = in_(x) && (!s || (head ? x.t.indexOf(s) === 0 : x.t.indexOf(s) > -1 || x.d.indexOf(s) > -1)); x.e.hidden = !on; if (on) c++; });
    root.querySelectorAll('.dict-l').forEach(function (g) { g.hidden = !g.querySelector('.dc:not([hidden])'); });
    n.textContent = !s && kind === 'all' ? '' : c ? c + (c === 1 ? ' match' : ' matches') : 'No match. Try a shorter word, or tap All.';
  }
  q.addEventListener('input', run);
  root.querySelectorAll('[data-dk]').forEach(function (b) { b.addEventListener('click', function () {
    kind = b.dataset.dk; root.querySelectorAll('[data-dk]').forEach(function (o) { o.setAttribute('aria-pressed', String(o === b)); }); run();
  }); });
})();
