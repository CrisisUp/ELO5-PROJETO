import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fmt, mmss, hms, horaLocal, dataHora, desde, cronometro, esperar } from '../js/util/tempo.js';
test('fmt zero-pad e tolerância a lixo', () => {
  assert.equal(fmt(3), '03'); assert.equal(fmt('7'), '07');
  assert.equal(fmt(NaN), '00'); assert.equal(fmt(Infinity), '00');
});
test('mmss: mesmo formato do cod.html', () => {
  assert.equal(mmss(0), '00:00'); assert.equal(mmss(1234), '20:34');
  assert.equal(mmss(-10), '00:00'); assert.equal(mmss(NaN), '00:00');
});
test('hms', () => { assert.equal(hms(0), '00:00:00'); assert.equal(hms(3723), '01:02:03'); });
test('horaLocal/dataHora toleram inválido', () => {
  assert.equal(horaLocal(NaN), '--:--:--'); assert.equal(dataHora(NaN), '');
});
test('desde com agora injetável', () => {
  const base = new Date('2026-12-02T12:00:00Z').getTime();
  assert.equal(desde(base, base + 2_000), 'agora');
  assert.equal(desde(base, base + 30_000), 'há 30s');
  assert.equal(desde(base, base + 5 * 60_000), 'há 5min');
  assert.equal(desde(base, base + 3 * 3600_000), 'há 3h');
  assert.equal(desde(base, base + 2 * 86400_000), 'há 2d');
  assert.equal(desde('lixo', base), '');
});
test('cronometro', () => {
  const c = cronometro(1_000);
  assert.equal(c.ms(1_500), 500);
  c.stop(2_000); assert.equal(c.ms(9_000), 1_000);
  c.start(5_000); assert.equal(c.ms(5_500), 500);
});
test('esperar resolve e aborta', async () => {
  await esperar(20);
  const ac = new AbortController();
  const p = esperar(50, ac.signal); ac.abort();
  await assert.rejects(p, /abortado/);
});
