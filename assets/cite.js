/* Source notes: dotted underlines in the lessons that open a card with the exact FAA source. Mouse: hover. Touch: tap. Keyboard: Enter, then Escape. */
(function () {
  var card, cur = null, pinned = false, timer = 0;
  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; }
  function build() {
    card = el('div', 'cite-card'); card.id = 'cite-card'; card.hidden = true;
    card.setAttribute('role', 'dialog'); card.setAttribute('aria-label', 'Source');
    card.addEventListener('pointerenter', function () { clearTimeout(timer); });
    card.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse' && !pinned) later(); });
    document.body.appendChild(card);
  }
  function fill(d) {
    card.textContent = '';
    card.setAttribute('aria-label', d.k === 'part' ? d.c : 'Source');
    if (d.k === 'part') {
      card.appendChild(el('span', 'cite-kind', d.tag || 'Part ' + d.n + ' of ' + (d.of || 6)));
      card.appendChild(el('strong', 'cite-ref', d.c));
      card.appendChild(el('p', 'cite-say', d.s));
      var ul = el('ul', 'cite-list');
      d.l.forEach(function (x) { ul.appendChild(el('li', '', x)); });
      card.appendChild(ul); card.tabIndex = -1;
      return;
    }
    card.appendChild(el('span', 'cite-kind cite-' + d.k, d.k === 'reg' ? 'Federal regulation' : d.k === 'poh' ? 'Flight manual' : 'FAA guidance'));
    card.appendChild(el('strong', 'cite-ref', d.c));
    card.appendChild(el('span', 'cite-where', d.w));
    if (d.q) card.appendChild(el('q', 'cite-q', d.q));
    card.appendChild(el('p', 'cite-say', d.s));
    var a = el('a', 'cite-link', 'Read it in the source'); a.href = d.u; a.target = '_blank'; a.rel = 'noopener';
    card.appendChild(a);
  }
  function place(t) {
    var r = t.getClientRects(), m = 12, vw = document.documentElement.clientWidth, line = r[r.length - 1], first = r[0];
    card.style.left = '0px'; card.style.top = '0px';
    var w = card.offsetWidth, h = card.offsetHeight, d = JSON.parse(t.dataset.note);
    if (d.k === 'part') {
      var b = t.parentNode.getBoundingClientRect(), edge = b.top + d.y * b.height;
      card.style.left = Math.max(m, Math.min(vw - w - m, b.left + b.width / 2 - w / 2)) + window.scrollX + 'px';
      card.style.top = (d.at === 'a' ? edge - 10 - h : edge + 10) + window.scrollY + 'px';
      return;
    }
    var x = Math.max(m, Math.min(vw - w - m, line.left + line.width / 2 - w / 2));
    var up = line.bottom + 8 + h > window.innerHeight && first.top - 8 - h > 60;
    card.style.left = x + window.scrollX + 'px';
    card.style.top = (up ? first.top - 8 - h : line.bottom + 8) + window.scrollY + 'px';
  }
  function outline(t) {
    document.querySelectorAll('.plate-box polygon').forEach(function (p) { p.setAttribute('points', ''); });
    if (t && t.classList.contains('plate-n')) t.parentNode.querySelector('.plate-box polygon').setAttribute('points', JSON.parse(t.dataset.note).r);
  }
  function open(t, pin) {
    clearTimeout(timer);
    if (!card) build();
    if (cur && cur !== t) cur.setAttribute('aria-expanded', 'false');
    if (cur !== t) { cur = t; fill(JSON.parse(t.dataset.note)); card.hidden = false; place(t); t.setAttribute('aria-expanded', 'true'); }
    pinned = !!pin;
    outline(t);
    if (pin) { var over = card.getBoundingClientRect().bottom + 10 - window.innerHeight; if (over > 0) window.scrollBy(0, over); var under = 118 - card.getBoundingClientRect().top; if (under > 0) window.scrollBy(0, -under); }
  }
  function close() {
    clearTimeout(timer);
    if (!cur) return;
    outline(null);
    cur.setAttribute('aria-expanded', 'false'); cur = null; pinned = false; card.hidden = true;
  }
  function later() { clearTimeout(timer); timer = setTimeout(close, 250); }
  function hit(e) { return e.target.closest ? e.target.closest('.cite,.plate-n') : null; }
  document.addEventListener('pointerover', function (e) { var t = hit(e); if (t && t.classList.contains('cite') && e.pointerType === 'mouse' && !pinned) open(t, false); });
  document.addEventListener('pointerout', function (e) { if (hit(e) && e.pointerType === 'mouse' && !pinned) later(); });
  document.addEventListener('click', function (e) {
    var t = hit(e);
    if (t) { if (cur === t && pinned) close(); else open(t, true); return; }
    if (cur && !card.contains(e.target)) close();
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && cur) { var back = cur; close(); back.focus(); return; }
    var t = hit(e);
    if (t && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); open(t, true); (card.querySelector('a') || card).focus({ preventScroll: true }); }
  });
  window.addEventListener('hashchange', close);
  window.addEventListener('resize', close);
})();
