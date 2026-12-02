// z.elo5/js/domain/pessoas.js
export const PESSOAS = {
  mar: {
    n: "Marchetti",
    c: "#7cf0c4",
    sala: 1,
    rack: 0,
    k: "0B:7E:19:AC",
    r: "admin · gerência",
  },
  and: {
    n: "André",
    c: "#4aa8ff",
    sala: 1,
    rack: 1,
    k: "5A:11:C3:01",
    r: "TI · rack temporário",
  },
  adr: {
    n: "Adriel",
    c: "#ff9f5a",
    sala: 1,
    rack: 0,
    k: "7F:22:90:B4",
    r: "ajudante · só sala",
  },
  tha: {
    n: "Thiago",
    c: "#b58cff",
    sala: 1,
    rack: 0,
    k: "3C:48:E1:6D",
    r: "só sala",
  },
  pac: {
    n: "Pacheco",
    c: "#ffd166",
    sala: 1,
    rack: 1,
    k: "91:0A:5E:27",
    r: "TI · sala e rack",
  },
  cri: {
    n: "Cristiano",
    c: "#ff6b81",
    sala: 0,
    rack: 0,
    k: "D4:63:BB:F8",
    r: "cartão desativado",
    off: 1,
  },
};

export const porCartao = (k) => Object.values(PESSOAS).find((p) => p.k === k);
export const podeEntrarSala = (p) => !!p.sala && !p.off;
export const podeEntrarRack = (p) => !!p.rack && !p.off;
