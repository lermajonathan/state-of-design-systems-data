// Runs inside the documentation page, in two phases with a real keyboard press
// between them, because several libraries only paint the focus ring after a
// key press (focus-visible). Collects computed styles only;
// scripts/lib/rendered.mjs does the arithmetic. Pages are read in light mode.
//
//   sodsStart(elementOrSelector, label)   records the resting styles and focuses the element
//   (press Shift+Tab, then Tab, with the real keyboard)
//   sodsEnd()                             records the focused styles and returns the reading
window.sodsStart = async function (target, label) {
  const el = typeof target === 'string' ? document.querySelector(target) : target;
  if (!el) return { label, found: false };
  if (document.activeElement) document.activeElement.blur();
  el.scrollIntoView({ block: 'center' });
  // Libraries that keep focus in component state repaint a frame later.
  await new Promise((r) => setTimeout(r, 150));
  const cs = (node, pseudo) => getComputedStyle(node, pseudo || null);
  const opaque = (c) => c.startsWith('rgb(') || /,\s*1\)$/.test(c);
  const layers = (node) => {
    const out = [];
    for (let n = node; n && n.nodeType === 1; n = n.parentElement) {
      const c = cs(n).backgroundColor;
      out.push(c);
      if (opaque(c)) break;
    }
    return out;
  };
  const ring = (node, pseudo) => {
    const s = cs(node, pseudo);
    return { outlineStyle: s.outlineStyle, outlineWidth: s.outlineWidth, outlineColor: s.outlineColor, boxShadow: s.boxShadow, borderColor: s.borderTopColor, borderStyle: s.borderTopStyle, borderWidth: s.borderTopWidth, ...(pseudo ? { content: s.content } : {}) };
  };
  // A node is also hidden when one of its wrappers is (visually hidden native inputs).
  const clipped = (st) => st.opacity === '0' || st.visibility === 'hidden' || /rect\(0/.test(st.clip) || /inset\(50%/.test(st.clipPath);
  const tiny = (n) => { const r = n.getBoundingClientRect(); return r.width <= 1 || r.height <= 1; };
  const offPage = (n) => n.getBoundingClientRect().right <= 0;
  const hidden = (n) => {
    if (clipped(cs(n)) || tiny(n) || offPage(n)) return true;
    for (let p = n.parentElement; p && p.nodeType === 1; p = p.parentElement) {
      const st = cs(p);
      if (clipped(st) || (st.overflow === 'hidden' && tiny(p))) return true;
    }
    return false;
  };
  // Checkboxes and radios: the text is the label's.
  const textRoot = (el.matches('input[type=checkbox], input[type=radio], [role=checkbox], [role=radio]') && (el.closest('label') || (el.id && document.querySelector('label[for="' + el.id + '"]')))) || el;
  const textNode = [textRoot, ...textRoot.querySelectorAll('*')].find((n) => [...n.childNodes].some((c) => c.nodeType === 3 && c.textContent.trim())) || textRoot;
  const t = cs(textNode);
  const places = [
    ['element', el], ['element::before', el, '::before'], ['element::after', el, '::after'],
    ['parent', el.parentElement], ['grandparent', el.parentElement?.parentElement],
    ['great-grandparent', el.parentElement?.parentElement?.parentElement], ['next', el.nextElementSibling], ['next::before', el.nextElementSibling, '::before'],
    ['next::after', el.nextElementSibling, '::after'], ['previous', el.previousElementSibling],
    ['previous::before', el.previousElementSibling, '::before'], ['previous::after', el.previousElementSibling, '::after'],
    ['parent-next', el.parentElement?.nextElementSibling], ['parent-next-child', el.parentElement?.nextElementSibling?.firstElementChild || el.parentElement?.nextElementSibling?.children?.[0]],
    ['child', el.firstElementChild],
  ].filter(([, n]) => n);
  window.__sods = {
    el, label, ring, layers, places, hidden,
    before: places.map(([, n, p]) => ring(n, p)),
    text: { color: t.color, backgrounds: layers(textNode), fontSize: parseFloat(t.fontSize), fontWeight: parseInt(t.fontWeight, 10), sample: textNode.textContent.trim().slice(0, 40) },
  };
  el.focus();
  return { label, found: true, focused: document.activeElement === el, sample: window.__sods.text.sample, url: location.href };
};

window.sodsEnd = async function () {
  await new Promise((r) => setTimeout(r, 150));
  const { el, label, ring, layers, places, before, text, hidden } = window.__sods;
  const focus = places.map(([where, n, p], i) => ({ where, hidden: hidden(n), before: before[i], after: ring(n, p), outer: layers(n.parentElement || n) }))
    .filter((c, i) => i === 0 || JSON.stringify(c.before) !== JSON.stringify(c.after));
  return JSON.stringify({ label, url: location.href, tag: el.tagName.toLowerCase(), focused: document.activeElement === el, text, focus });
};

// First visible element after the page's h1 that matches `sel` (and `test`).
window.sodsAfterH1 = function (sel, test) {
  const h = document.querySelector('main h1, h1');
  return [...document.querySelectorAll(sel)].filter((e) => (!h || (h.compareDocumentPosition(e) & 4)) && e.getClientRects().length && (!test || test(e)));
};
