import { test } from 'node:test';
import assert from 'node:assert/strict';
import { estadoInicial, presentes, soSemCartao, resumoPessoas } from '../js/domain/estado.js';
test('estadoInicial', () => { const s = estadoInicial(); assert.equal(presentes(s), 0); assert.equal(soSemCartao(s), false); });
test('presentes/soSemCartao', () => {
  const s = estadoInicial(); s.dentro.add('and');
  assert.equal(presentes(s), 1); assert.equal(soSemCartao(s), true);
  s.registrados.add('and'); assert.equal(soSemCartao(s), false);
});
test('resumoPessoas', () => {
  const s = estadoInicial(); s.dentro.add('and'); s.registrados.add('and'); s.rackAbertoPor = 'and';
  assert.equal(resumoPessoas(s).find((x) => x.id === 'and').texto, 'mexendo no rack');
});
