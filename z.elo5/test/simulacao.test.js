// z.elo5/test/simulacao.test.js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { criarSimulacao } from '../js/state/simulacao.js';
import { PESSOAS } from '../js/domain/pessoas.js';
import { TOPICO } from '../js/domain/eventos.js';

function novaSim() {
  const publicados = [], alertas = [];
  const sim = criarSimulacao({
    pub: (topico, payload, tag, cls, msg) => publicados.push({ topico, payload, tag, cls, msg }),
    alertBox: (msg, cls) => alertas.push({ msg, cls }),
  });
  return { sim, publicados, alertas };
}
const acha = (a, t) => a.filter((e) => e.topico === t);

test('entrada válida', async () => {
  const { sim, publicados } = novaSim();
  assert.equal(await sim.passarCartaoSala('and'), true);
  assert.equal(acha(publicados, TOPICO.acesso).at(-1).payload.resultado, 'autorizado');
});

test('cartão desativado é negado', async () => {
  const { sim, publicados } = novaSim();
  assert.equal(await sim.passarCartaoSala('cri'), false);
  assert.equal(acha(publicados, TOPICO.acesso).at(-1).payload.resultado, 'negado');
});

test('saída normal e bloqueada por rack aberto', async () => {
  const { sim } = novaSim();
  await sim.passarCartaoSala('and');
  await sim.passarCartaoSala('and');
  assert.equal(sim.get().saidaPendente, 'and');
  await sim.apertarBotaoSaida('and');
  assert.equal(sim.get().dentro.has('and'), false);

  await sim.passarCartaoSala('and');
  await sim.passarCartaoRack('and');
  assert.equal(await sim.passarCartaoSala('and'), false, 'saída negada com rack aberto');
  assert.equal(sim.get().dentro.has('and'), true);
});

test('rack exige permissão e registro na sala', async () => {
  const { sim } = novaSim();
  await sim.passarCartaoSala('adr');
  await sim.passarCartaoRack('adr');
  assert.equal(sim.get().rackAbertoPor, null);
  await sim.passarCartaoSala('and');
  await sim.passarCartaoRack('and');
  assert.equal(sim.get().rackAbertoPor, 'and');
});

test('fecharRack limpa estado', async () => {
  const { sim } = novaSim();
  await sim.passarCartaoSala('and');
  await sim.passarCartaoRack('and');
  sim.fecharRack();
  assert.equal(sim.get().rackAbertoPor, null);
});

test('tick esquenta o rack', async () => {
  const { sim } = novaSim();
  await sim.passarCartaoSala('and');
  await sim.passarCartaoRack('and');
  const t0 = sim.get().temp;
  for (let i = 0; i < 20; i++) sim.tick();
  assert.ok(sim.get().temp > t0);
});

test('superaquecimento gera alerta', () => {
  const { sim, publicados } = novaSim();
  sim.setAquecendo(true);
  for (let i = 0; i < 15; i++) sim.tick();
  assert.ok(acha(publicados, TOPICO.rackClima).some((e) => e.tag === 'OCORRÊNCIA'));
});

test('carona vira crítica após a graça', async () => {
  const { sim } = novaSim();
  await sim.entrarCarona('cri');
  for (let i = 0; i < 31; i++) sim.tick();
  assert.ok(sim.get().criticoDesde);
});

test('reiniciar reseta', async () => {
  const { sim } = novaSim();
  await sim.passarCartaoSala('and');
  await sim.passarCartaoRack('and');
  sim.reiniciar();
  assert.equal(sim.get().dentro.size, 0);
  assert.equal(sim.get().rackAbertoPor, null);
  assert.equal(sim.get().temp, 24);
});

test('setPermissao altera PESSOAS e publica', () => {
  const { sim, publicados } = novaSim();
  const antes = PESSOAS.adr.rack;
  sim.setPermissao('adr', 'rack', true);
  assert.equal(PESSOAS.adr.rack, 1);
  assert.equal(acha(publicados, TOPICO.admin).at(-1).payload.rack, 1);
  sim.setPermissao('adr', 'rack', antes);
});
