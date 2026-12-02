import { test } from 'node:test';
import assert from 'node:assert/strict';
import { instalarDomFake } from './helpers.js';
const cleanup = instalarDomFake();
const { $, $$, byId, on, el, limpar, delegar, html, texto } = await import('../js/util/dom.js');
test.after(() => cleanup());
test('$ e $$ aceitam raiz', () => {
  const raiz = document.createElement('div');
  const filho = document.createElement('span'); filho.setAttribute('class', 'x'); raiz.appendChild(filho);
  const neto = document.createElement('b'); neto.setAttribute('id', 'alvo'); filho.appendChild(neto);
  assert.equal($('#alvo', raiz), neto);
  assert.deepEqual($$('.x', raiz), [filho]);
});
test('el trata true/false/null', () => {
  const e = el('input', { type: 'checkbox', checked: true, disabled: false, 'data-x': 7, title: null });
  assert.equal(e.getAttribute('checked'), ''); assert.equal(e.getAttribute('disabled'), null);
  assert.equal(e.getAttribute('data-x'), '7'); assert.equal(e.getAttribute('title'), null);
});
test('on devolve cleanup', () => {
  const b = document.createElement('button'); let n = 0;
  const off = on(b, 'click', () => n++);
  b.dispatch('click'); b.dispatch('click'); assert.equal(n, 2);
  off(); b.dispatch('click'); assert.equal(n, 2);
});
test('delegar filtra pelo seletor', () => {
  const raiz = document.createElement('div');
  const ok = document.createElement('button'); ok.setAttribute('class', 'ok');
  const nao = document.createElement('button');
  raiz.appendChild(ok); raiz.appendChild(nao);
  let n = 0; const off = delegar(raiz, 'click', '.ok', () => n++);
  nao.dispatch('click'); ok.dispatch('click'); assert.equal(n, 1);
  off(); ok.dispatch('click'); assert.equal(n, 1);
});
test('limpar', () => { const p = document.createElement('div'); p.appendChild(document.createElement('a')); limpar(p); assert.equal(p.firstChild, null); });
test('byId', () => { const e = document.createElement('div'); e.setAttribute('id', 'z'); document.appendChild(e); assert.equal(byId('z'), e); });
