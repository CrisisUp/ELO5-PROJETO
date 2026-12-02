// z.elo5/test/persistencia.test.js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  u8ParaBase64, base64ParaU8,
  carregar, salvarAgora, agendar, flush, limparBanco, ultimoErro,
} from '../js/db/persistencia.js';

class LS {
  constructor() { this.m = new Map(); }
  getItem(k)    { return this.m.has(k) ? this.m.get(k) : null; }
  setItem(k, v) { this.m.set(k, String(v)); }
  removeItem(k) { this.m.delete(k); }
}
globalThis.localStorage = new LS();
globalThis.btoa = (s) => Buffer.from(s, 'binary').toString('base64');
globalThis.atob = (b) => Buffer.from(b, 'base64').toString('binary');

test('u8 <-> base64 > 32 KiB (não estoura a pilha)', () => {
  const u8 = new Uint8Array(80_000);
  for (let i = 0; i < u8.length; i++) u8[i] = i % 256;
  const volta = base64ParaU8(u8ParaBase64(u8));
  assert.equal(volta.length, u8.length);
  assert.deepEqual(Array.from(volta), Array.from(u8));
});

test('u8ParaBase64 rejeita não-Uint8Array', () => {
  assert.throws(() => u8ParaBase64([1, 2, 3]), TypeError);
});

test('salvar / carregar / limpar', () => {
  limparBanco();
  assert.equal(carregar(), null);
  assert.deepEqual(salvarAgora(new TextEncoder().encode('{"x":1}')), { ok: true });
  assert.equal(new TextDecoder().decode(carregar()), '{"x":1}');
  limparBanco();
  assert.equal(carregar(), null);
  assert.equal(ultimoErro(), null);
});

test('salvarAgora preserva erro original (QuotaExceededError)', () => {
  limparBanco();
  const orig = localStorage.setItem.bind(localStorage);
  localStorage.setItem = () => {
    const e = new Error('cheio');
    e.name = 'QuotaExceededError';
    throw e;
  };
  const r = salvarAgora(new Uint8Array([1]));
  assert.equal(r.ok, false);
  assert.equal(r.erro.name, 'QuotaExceededError');
  assert.equal(ultimoErro().name, 'QuotaExceededError');
  localStorage.setItem = orig;
  limparBanco();
});

test('flush só grava se houver sujeira pendente', () => {
  limparBanco();
  flush(() => new Uint8Array([7]));
  assert.equal(carregar(), null);
  agendar(() => new Uint8Array([42]));
  flush(() => new Uint8Array([42]));
  const volta = carregar();
  assert.ok(volta, 'carregar devolveu null');
  assert.equal(volta[0], 42);
  limparBanco();
});

test('agendar é idempotente', () => {
  limparBanco();
  let chamadas = 0;
  const snap = () => { chamadas++; return new Uint8Array([chamadas]); };
  agendar(snap);
  agendar(snap);
  agendar(snap);
  flush(snap);
  assert.ok(carregar());
  limparBanco();
});
