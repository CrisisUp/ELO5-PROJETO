// z.elo5/js/util/dom.js
export const $ = (s, raiz = document) => raiz.querySelector(s);
export const $$ = (s, raiz = document) => Array.from(raiz.querySelectorAll(s));
export const byId = (id) => document.getElementById(id);

export function on(el, ev, fn, opcoes) {
  if (!el) throw new Error(`on: elemento nulo para "${ev}"`);
  el.addEventListener(ev, fn, opcoes);
  return () => el.removeEventListener(ev, fn, opcoes);
}

export function el(tag, attrs = {}, html = "") {
  const e = document.createElement(tag);
  for (const k in attrs) {
    const v = attrs[k];
    if (v == null || v === false) continue;
    e.setAttribute(k, v === true ? "" : String(v));
  }
  if (html) e.innerHTML = html;
  return e;
}

export function limpar(no) {
  while (no && no.firstChild) no.removeChild(no.firstChild);
  return no;
}

/** Delegação; fn recebe (evento, alvo) */
export function delegar(raiz, ev, seletor, fn) {
  const h = (e) => {
    const alvo = e.target instanceof Element ? e.target.closest(seletor) : null;
    if (alvo && raiz.contains(alvo)) fn(e, alvo);
  };
  raiz.addEventListener(ev, h);
  return () => raiz.removeEventListener(ev, h);
}

export function html(node, conteudo) {
  node.innerHTML = conteudo;
  return node;
}
export function texto(node, t) {
  node.textContent = t;
  return node;
}
