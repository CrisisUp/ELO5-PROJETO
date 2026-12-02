// z.elo5/test/helpers.js
class FakeNode {
  constructor(tag = 'div') {
    this.tagName = tag.toUpperCase();
    this.children = [];
    this.attributes = new Map();
    this._html = '';
    this._text = '';
    this.parentNode = null;
    this._listeners = new Map();
    this.id = '';
    this.className = '';
  }
  setAttribute(k, v) { this.attributes.set(k, String(v)); if (k === 'id') this.id = String(v); if (k === 'class') this.className = String(v); }
  getAttribute(k) { return this.attributes.has(k) ? this.attributes.get(k) : null; }
  removeAttribute(k) { this.attributes.delete(k); }
  appendChild(n) { n.parentNode = this; this.children.push(n); return n; }
  removeChild(n) { const i = this.children.indexOf(n); if (i >= 0) this.children.splice(i, 1); n.parentNode = null; return n; }
  get firstChild() { return this.children[0] || null; }
  get lastChild()  { return this.children[this.children.length - 1] || null; }
  set innerHTML(v) { this._html = String(v); this.children = []; }
  get innerHTML()  { return this._html; }
  set textContent(v) { this._text = String(v); }
  get textContent()  { return this._text; }
  addEventListener(ev, fn) { if (!this._listeners.has(ev)) this._listeners.set(ev, new Set()); this._listeners.get(ev).add(fn); }
  removeEventListener(ev, fn) { this._listeners.get(ev)?.delete(fn); }
  dispatch(ev, detail = {}) {
    let atual = this;
    while (atual) {
      const evt = { type: ev, target: this, currentTarget: atual, ...detail };
      for (const fn of atual._listeners.get(ev) || []) fn(evt);
      atual = atual.parentNode;
    }
  }
  contains(n) { if (n === this) return true; return this.children.some((c) => c.contains?.(n)); }
  matches(sel) {
    if (sel.startsWith('#')) return this.id === sel.slice(1);
    if (sel.startsWith('.')) return this.className.split(/\s+/).includes(sel.slice(1));
    return this.tagName === sel.toUpperCase();
  }
  querySelector(sel) { for (const c of this.children) { if (c.matches?.(sel)) return c; const d = c.querySelector?.(sel); if (d) return d; } return null; }
  querySelectorAll(sel) { const out = []; const walk = (n) => { for (const c of n.children) { if (c.matches?.(sel)) out.push(c); walk(c); } }; walk(this); return out; }
  closest(sel) { let n = this; while (n) { if (n.matches?.(sel)) return n; n = n.parentNode; } return null; }
}
export function criarDocumentoFake() {
  const doc = new FakeNode('document');
  doc.createElement = (tag) => new FakeNode(tag);
  doc.createElementNS = (_ns, tag) => new FakeNode(tag);
  doc.getElementById = (id) => doc.querySelector('#' + id);
  return doc;
}
export function instalarDomFake() {
  const doc = criarDocumentoFake();
  const win = { document: doc, location: { href: 'http://localhost/' } };
  const antigos = {};
  for (const [k, v] of Object.entries({ document: doc, window: win, Element: FakeNode, location: win.location })) {
    antigos[k] = globalThis[k];
    globalThis[k] = v;
  }
  return () => { for (const k in antigos) globalThis[k] = antigos[k]; };
}
export { FakeNode };
