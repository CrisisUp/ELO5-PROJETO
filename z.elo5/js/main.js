// z.elo5/js/main.js
import { agendar, carregar, flush } from "./db/persistencia.js";
import { criarSimulacao } from "./state/simulacao.js";
import { montarInfra } from "./ui/infra.js";
import { montarIot } from "./ui/iot.js";
import { $$, byId, on } from "./util/dom.js";

const codificar = (o) => new TextEncoder().encode(JSON.stringify(o));
const decodificar = (u8) => JSON.parse(new TextDecoder().decode(u8));

const alertBox = (m, c) => {
  const a = byId("al");
  if (!a) return;
  a.textContent = m;
  a.className = c;
  setTimeout(() => {
    a.className = "";
  }, 4500);
};

let publicarMqtt = () => {};
const sim = criarSimulacao({
  pub: (...args) => publicarMqtt(...args),
  alertBox,
});

const iot = montarIot({ sim, alertBox });
publicarMqtt = iot.publicar;

// pré-popula a sala para ver os NPCs de cara (comente para começar vazio)
for (const id of ['mar', 'and', 'adr', 'tha', 'pac']) sim.entrarCarona(id);

const u8 = carregar();
if (u8) {
  try {
    sim.hidratar?.(decodificar(u8));
  } catch (e) {
    console.warn("hidratar falhou", e);
  }
}

agendar(() => codificar(sim.get()));
addEventListener("beforeunload", () => flush(() => codificar(sim.get())));

montarInfra();

on(byId("tabs"), "click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  const l = b.dataset.l;
  $$("#tabs button").forEach((x) => x.classList.toggle("on", x === b));
  document.body.classList.toggle("infra", l === "infra");
});

publicarMqtt(
  "elo5/sistema",
  { pronto: true },
  "SISTEMA",
  "ok",
  "UI montada. Escolha um cenário.",
);
