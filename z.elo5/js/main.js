// z.elo5/js/main.js — bootstrap do gêmeo digital
import { carregar } from "./db/persistencia.js";
import { criarSimulacao } from "./state/simulacao.js";
import { montarInfra } from "./ui/infra.js";
import { montarIot } from "./ui/iot.js";
import { $$, byId, on } from "./util/dom.js";

const codificar = (obj) => new TextEncoder().encode(JSON.stringify(obj));
const decodificar = (u8) => JSON.parse(new TextDecoder().decode(u8));

// "publicador" que a UI de IoT vai preencher depois de montar.
let publicarMqtt = () => {};

const sim = criarSimulacao({
  pub: (...a) => publicarMqtt(...a),
  alertBox: (m, c) => {
    const a = byId("al");
    a.textContent = m;
    a.className = c;
    setTimeout(() => (a.className = ""), 4500);
  },
});

const iot = montarIot({
  sim,
  alertBox: (m, c) => {
    const a = byId("al");
    a.textContent = m;
    a.className = c;
    setTimeout(() => (a.className = ""), 4500);
  },
});
publicarMqtt = iot.publicar;

// estado inicial dos eventos
publicarMqtt(
  "elo5/sistema",
  { pronto: true },
  "SISTEMA",
  "ok",
  "Sensores e leitores NFC online. Escolha um cenário ou use o modo livre",
);

// hidratação opcional (por enquanto o estado da simulação é volátil;
// quando quiser persistir, use carregar()/agendar() com o JSON do store)
const u8 = carregar();
if (u8) {
  try {
    /* sim.hidratar(decodificar(u8)) */
  } catch (e) {
    console.warn("hidratar falhou", e);
  }
}

// abas
on(byId("tabs"), "click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  const l = b.dataset.l;
  $$("#tabs button").forEach((x) => x.classList.toggle("on", x === b));
  document.body.classList.toggle("infra", l === "infra");
  byId("app").hidden = l === "infra";
  byId("Linfra").hidden = l !== "infra";
  byId("tb").innerHTML = "";
});

// camada infra
montarInfra();
