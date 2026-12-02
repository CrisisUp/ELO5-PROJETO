// z.elo5/js/domain/estado.js
// Estado observável da simulação + helpers puros.
import { PESSOAS } from "./pessoas.js";

export const LIMITE_TEMP = 30;
export const GRACE_CRITICO_S = 30;

export function estadoInicial() {
  return {
    dentro: new Set(), // ids na sala (PIR)
    registrados: new Set(), // ids que passaram cartão válido
    rackAbertoPor: null, // id de quem abriu o rack
    saidaPendente: null, // id que passou cartão p/ sair e aguarda botão
    temp: 24,
    umid: 50,
    aquecendo: false,
    alertaTemp: false,
    criticoDesde: null, // ms; null = sem ocorrência crítica
    graca: null, // segundos restantes p/ virar crítica
    pertoRackCm: null,
    ocorrencias: 0,
    tick: 0,
  };
}

export const presentes = (s) => s.dentro.size;
export const soSemCartao = (s) => s.dentro.size > 0 && s.registrados.size === 0;

export function resumoPessoas(s) {
  return Object.entries(PESSOAS).map(([id, p]) => ({
    id,
    pessoa: p,
    naSala: s.dentro.has(id),
    registrado: s.registrados.has(id),
    noRack: s.rackAbertoPor === id,
    texto:
      s.rackAbertoPor === id
        ? "mexendo no rack"
        : s.dentro.has(id)
          ? s.registrados.has(id)
            ? "na sala"
            : "na sala, sem registro"
          : "fora",
  }));
}
