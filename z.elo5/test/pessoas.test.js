import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PESSOAS, porCartao, podeEntrarSala, podeEntrarRack } from '../js/domain/pessoas.js';
test('porCartao', () => { assert.equal(porCartao('0B:7E:19:AC').n, 'Marchetti'); assert.equal(porCartao('XX'), undefined); });
test('permissões', () => {
  assert.equal(podeEntrarSala(PESSOAS.mar), true);
  assert.equal(podeEntrarSala(PESSOAS.cri), false);
  assert.equal(podeEntrarRack(PESSOAS.adr), false);
  assert.equal(podeEntrarRack(PESSOAS.and), true);
});
