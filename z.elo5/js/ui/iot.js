// z.elo5/js/ui/iot.js
import { byId, $$, on } from '../util/dom.js';
import { horaLocal } from '../util/tempo.js';
import { PESSOAS } from '../domain/pessoas.js';
import { resumoPessoas } from '../domain/estado.js';

const NOS_REDE = [
  ['ESP32', '172.20.10.2–3'],
  ['Roteador TP-Link', 'LAN 172.20.10.0/28 · WAN 172.23.46.98/30'],
  ['SW-MATRIZ', 'VLAN 10 · IoT'],
  ['Firewall Matriz', 'políticas e NAT'],
  ['Servidor Debian 12', 'Mosquitto (MQTT) + API · VLAN 3'],
  ['VPN com a AWS', 'túnel seguro'],
  ['Banco de dados', 'AWS (simulado no Docker)'],
];

const POS_INICIAL = {
  mar: [1.8, 9.0], and: [3.0, 9.0], adr: [4.2, 9.0],
  tha: [1.8, 8.2], pac: [3.0, 8.2], cri: [4.2, 8.2],
};

const POS_DENTRO = {
  mar: [1.8, 4.8], and: [3.0, 4.8], adr: [4.2, 4.8],
  tha: [1.8, 3.8], pac: [3.0, 3.8], cri: [4.2, 3.8],
};

const POS_FORA = {
  mar: [1.8, 9.0], and: [3.0, 9.0], adr: [4.2, 9.0],
  tha: [1.8, 8.2], pac: [3.0, 8.2], cri: [4.2, 8.2],
};

export function montarIot({ sim, alertBox }) {
  const ch = byId('ch');
  if (ch) ch.innerHTML = NOS_REDE
    .map(([b, s]) => `<div class="nd"><b>${b}</b><small>${s}</small></div>`)
    .join('<span class="ar">➜</span>');

  const hud = byId('hud');
  if (hud) hud.innerHTML = `
    <div><small>Temperatura do rack (DHT22)</small><b data-k="temperatura"></b></div>
    <div><small>Umidade</small><b data-k="umidade"></b></div>
    <div><small>Porta do rack (MC-38)</small><b data-k="porta"></b></div>
    <div><small>Presença na sala (PIR)</small><b data-k="presenca"></b></div>
    <div><small>Perto do rack (ultrassônico)</small><b data-k="ultrassonico"></b></div>
    <div><small>Buzzer</small><b data-k="buzzer"></b></div>
    <div data-crit hidden><b data-k="critico"></b></div>`;

  const CENARIOS = {
    ent: 'Entrada autorizada',
    neg: 'Cartão recusado',
    rack: 'Abrir o rack',
    sai: 'Saída bloqueada',
    int: 'Carona sem cartão',
    hot: 'Superaquecimento',
  };
  const cs = byId('cs');
  if (cs) cs.innerHTML = Object.entries(CENARIOS)
    .map(([k, t]) => `<button data-s="${k}" class="p">${t}</button>`).join('')
    + '<button id="rs" class="d">Reiniciar</button>';

  const sb = byId('sb');
  if (sb) sb.innerHTML = '<span>Livre:</span>' + Object.entries(PESSOAS)
    .map(([id, p]) => `<button data-p="${id}">${p.n}</button>`).join('')
    + '<label>Ações:</label>'
    + '<button data-a="t">Passar cartão na porta</button>'
    + '<button data-a="x">Botão de saída</button>'
    + '<button data-a="r">Cartão no rack</button>'
    + '<button data-a="c">Fechar rack</button>'
    + '<button data-a="g">Entrar de carona</button>'
    + '<button data-a="h">Aquecer rack</button>';

  const adm = byId('adm');
  if (adm) {
    adm.innerHTML = '<tr><th>Pessoa</th><th>Sala</th><th>Rack 1</th></tr>'
      + Object.entries(PESSOAS).map(([id, p]) => `
        <tr><td>${p.n}</td>
        <td><input type="checkbox" data-i="${id}" data-f="sala" ${p.sala ? 'checked' : ''}></td>
        <td><input type="checkbox" data-i="${id}" data-f="rack" ${p.rack ? 'checked' : ''}></td></tr>`).join('');
    on(adm, 'change', (e) => {
      const i = e.target.dataset.i, f = e.target.dataset.f;
      if (i) sim.setPermissao(i, f, e.target.checked);
    });
  }

  const log = byId('L');
  function animarCadeia() {
    if (!ch) return;
    const nos = $$('.nd', ch);
    nos.forEach((n, i) => {
      setTimeout(() => n.classList.add('on'), i * 230);
      setTimeout(() => n.classList.remove('on'), i * 230 + 520);
    });
  }
  function publicar(topic, payload, tag, cls, msg) {
    if (!log) return;
    const li = document.createElement('li');
    li.className = cls;
    li.innerHTML = `<time>${horaLocal()}</time><b>${tag}</b><span>${msg}</span><code>${topic} ${JSON.stringify(payload)}</code>`;
    log.prepend(li);
    while (log.children.length > 60) log.lastChild.remove();
    animarCadeia();
  }

  const sv = byId('sv');
  if (sv) sv.innerHTML = cenaSvg();

  // porta
  const pl = byId('pl');
  const pr = byId('pr');
  function abrirPorta() {
    if (pl) pl.classList.add('open');
    if (pr) pr.classList.add('open');
  }
  function fecharPorta() {
    if (pl) pl.classList.remove('open');
    if (pr) pr.classList.remove('open');
  }
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  const AV = {};
  function criarAvatares() {
    if (!sv) return;
    let grupo = sv.querySelector('#av');
    if (!grupo) {
      grupo = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      grupo.setAttribute('id', 'av');
      sv.appendChild(grupo);
    }
    Object.entries(PESSOAS).forEach(([id, p]) => {
      const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      g.setAttribute('data-avatar', id);
      g.setAttribute('style', 'cursor:pointer;transition:opacity .2s');
      g.innerHTML =
        `<ellipse rx="13" ry="6" fill="#0006"/>` +
        `<rect x="-8" y="-40" width="16" height="30" rx="8" fill="${p.c}"/>` +
        `<circle cy="-46" r="9" fill="#f2d3b3"/>` +
        `<text class="nm" y="-62" text-anchor="middle">${p.n}</text>`;
      g.addEventListener('click', () => { sel = id; marcar(); });
      grupo.appendChild(g);
      const [x, y] = POS_INICIAL[id] || [2, 8.5];
      AV[id] = { g, x, y, tx: x, ty: y, r: null, on: false };
      renderAvatar(id);
    });
  }
  function renderAvatar(id) {
    const a = AV[id];
    if (!a) return;
    const [sx, sy] = projetar(a.x, a.y, 0);
    a.g.setAttribute('transform', `translate(${sx.toFixed(1)},${sy.toFixed(1)})`);
    a.g.style.opacity = a.on ? '1' : '0';
  }
  function moverPara(id, x, y) {
    const a = AV[id];
    if (!a) return Promise.resolve();
    a.tx = x; a.ty = y;
    return new Promise((r) => { a.r = r; });
  }
  let ultimoT = performance.now();
  let rafId = null;
  function loop(t) {
    const dt = Math.min(0.05, (t - ultimoT) / 1000);
    ultimoT = t;
    for (const id in AV) {
      const a = AV[id];
      if (!a.on) continue;
      const dx = a.tx - a.x, dy = a.ty - a.y, d = Math.hypot(dx, dy), sp = 2.6 * dt;
      if (d > sp) { a.x += (dx/d)*sp; a.y += (dy/d)*sp; }
      else { a.x = a.tx; a.y = a.ty; if (a.r) { const f = a.r; a.r = null; f(); } }
      renderAvatar(id);
    }
    rafId = requestAnimationFrame(loop);
  }

  async function animarEntrada(id) {
    const a = AV[id];
    if (!a) return;
    // anda até a porta (fora)
    await moverPara(id, 2.5, 7.1);
    // abre a porta
    abrirPorta();
    await sleep(300);
    // atravessa
    await moverPara(id, ...(POS_DENTRO[id] || [2.5, 4.8]));
    // fecha a porta
    fecharPorta();
  }
  async function animarSaida(id) {
    const a = AV[id];
    if (!a) return;
    // anda até a porta (de dentro)
    await moverPara(id, 2.5, 5.2);
    // abre a porta
    abrirPorta();
    await sleep(300);
    // atravessa pra fora
    await moverPara(id, ...(POS_FORA[id] || [2.5, 7.3]));
    // fecha a porta
    fecharPorta();
  }

  const render = () => {
    const v = sim.hud();
    if (hud) {
      const set = (k, texto, estado) => {
        const b = hud.querySelector(`[data-k="${k}"]`);
        if (!b) return;
        b.textContent = texto;
        const box = b.parentElement;
        if (estado != null) box.className = estado;
      };
      set('temperatura', v.temperatura, v.estadoTemp);
      set('umidade', v.umidade);
      set('porta', v.porta, v.portaEstado);
      set('presenca', v.presenca);
      set('ultrassonico', v.ultrassonico);
      set('buzzer', v.buzzer, v.criticoSeg ? 'er' : v.graca != null ? 'wa' : '');
      const c = hud.querySelector('[data-crit]');
      if (c) {
        c.hidden = v.criticoSeg == null && v.graca == null;
        c.className = v.criticoSeg ? 'er' : 'wa';
        const alvo = c.querySelector('[data-k="critico"]');
        if (alvo) alvo.textContent = v.criticoSeg
          ? `Ocorrência crítica ativa · ${v.criticoSeg}`
          : v.graca != null ? `Verificando presença sem cartão · ${v.graca} s` : '';
      }
    }
    const wh = byId('wh');
    if (wh) wh.textContent = `Na sala · registradas ${sim.get().registrados.size} · detectadas ${sim.get().dentro.size}`;
    const who = byId('who');
    if (who) who.innerHTML = resumoPessoas(sim.get())
      .map(({ pessoa: p, texto }) => `<div style="border-color:${p.c}"><span>${p.n} <em>${p.r}</em></span><em>${texto}</em></div>`)
      .join('');
    const ck = byId('ck');
    if (ck) ck.textContent = horaLocal();

    // animação: entrada (porta abre → atravessa → porta fecha) e saída (mesmo esquema)
    for (const id in AV) {
      const a = AV[id];
      const dentro = sim.get().dentro.has(id);
      if (dentro && !a.on) {
        a.on = true;
        animarEntrada(id);
      } else if (!dentro && a.on) {
        a.on = false;
        animarSaida(id);
      }
    }
  };
  sim.subscribe(render);

  const cenarioFns = {
    ent: () => sim.passarCartaoSala('and'),
    neg: () => sim.passarCartaoSala('cri'),
    rack: async () => {
      if (!sim.get().dentro.has('and')) await sim.passarCartaoSala('and');
      await sim.passarCartaoRack('and');
      setTimeout(() => sim.fecharRack(), 2500);
    },
    sai: async () => {
      if (!sim.get().dentro.has('and')) await sim.passarCartaoSala('and');
      if (!sim.get().dentro.has('adr')) await sim.passarCartaoSala('adr');
      await sim.passarCartaoRack('and'); await new Promise(r => setTimeout(r, 1500));
      await sim.passarCartaoSala('and'); await new Promise(r => setTimeout(r, 2000));
      await sim.passarCartaoSala('adr'); await sim.apertarBotaoSaida('adr');
      await new Promise(r => setTimeout(r, 1500)); sim.fecharRack();
      await sim.passarCartaoSala('and'); await sim.apertarBotaoSaida('and');
    },
    int: async () => {
      await sim.passarCartaoSala('pac', 'cri');
      await new Promise(r => setTimeout(r, 31000));
      await sim.passarCartaoSala('mar'); await new Promise(r => setTimeout(r, 800));
      sim.fecharRack();
    },
    hot: async () => { sim.setAquecendo(true); setTimeout(() => sim.setAquecendo(false), 8000); },
  };

  let sel = 'and';
  const marcar = () => sb && $$('[data-p]', sb).forEach((b) => b.classList.toggle('sel', b.dataset.p === sel));
  marcar();

  if (cs) cs.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.s) cenarioFns[b.dataset.s]?.();
    else if (b.id === 'rs') sim.reiniciar();
  });

  if (sb) sb.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.p) { sel = b.dataset.p; marcar(); return; }
    const a = b.dataset.a;
    if (a === 't') sim.passarCartaoSala(sel);
    else if (a === 'x') sim.apertarBotaoSaida(sel);
    else if (a === 'r') sim.passarCartaoRack(sel);
    else if (a === 'c') sim.fecharRack();
    else if (a === 'g') sim.entrarCarona(sel);
    else if (a === 'h') sim.setAquecendo(!sim.get().aquecendo);
  });

  setInterval(() => sim.tick(), 1000);
  criarAvatares();
  render();
  rafId = requestAnimationFrame(loop);

  return { publicar, avatares: AV, moverPara };
}

const K = 50, OX = 340, OY = 210, H = 130;
function projetar(x, y, z = 0) { return [OX + (x - y) * K, OY + (x + y) * K / 2 - z]; }
function pontos(a) { return a.map((p) => projetar(...p).map((n) => n.toFixed(1)).join(',')).join(' '); }
function poly(a, c) { return `<polygon class="${c}" points="${pontos(a)}"/>`; }
function circ(x, y, z, r, c, extra = '') {
  const [a, b] = projetar(x, y, z);
  return `<circle class="${c}" ${extra} cx="${a}" cy="${b}" r="${r}"/>`;
}
function txt(x, y, z, s) {
  const [a, b] = projetar(x, y, z);
  return `<text x="${a}" y="${b}" text-anchor="middle">${s}</text>`;
}

function cenaSvg() {
  let g = '';
  g += poly([[0, 0], [8, 0], [8, 6], [0, 6]], 'fl');
  for (let i = 1; i < 8; i++) g += `<polyline class="gr" fill="none" points="${pontos([[i, 0], [i, 6]])}"/>`;
  for (let i = 1; i < 6; i++) g += `<polyline class="gr" fill="none" points="${pontos([[0, i], [8, i]])}"/>`;
  g += poly([[0, 0, 0], [8, 0, 0], [8, 0, H], [0, 0, H]], 'wl');
  g += poly([[0, 0, 0], [0, 6, 0], [0, 6, H], [0, 0, H]], 'wl2');
  g += poly([[5.2, 1, 110], [6.4, 1, 110], [6.4, 2.2, 110], [5.2, 2.2, 110]], 'rT');
  g += poly([[6.4, 1, 0], [6.4, 2.2, 0], [6.4, 2.2, 110], [6.4, 1, 110]], 'rR');
  g += poly([[5.2, 2.2, 0], [6.4, 2.2, 0], [6.4, 2.2, 110], [5.2, 2.2, 110]], 'rF');
  g += `<g id="rkO" style="display:none">`
    + poly([[5.25, 2.2, 5], [6.35, 2.2, 5], [6.35, 2.2, 105], [5.25, 2.2, 105]], 'in')
    + poly([[5.5, 2.2, 30], [6.1, 2.2, 30], [6.1, 2.2, 44], [5.5, 2.2, 44]], 'dev')
    + txt(5.8, 2.2, 22, 'DHT22')
    + poly([[5.5, 2.2, 68], [6.1, 2.2, 68], [6.1, 2.2, 88], [5.5, 2.2, 88]], 'dev')
    + txt(5.8, 2.2, 95, 'ESP32 em case')
    + poly([[6.4, 2.2, 5], [6.4, 3.3, 5], [6.4, 3.3, 105], [6.4, 2.2, 105]], 'rD')
    + `</g>`
    + `<g id="rkC">`
    + poly([[5.25, 2.2, 5], [6.35, 2.2, 5], [6.35, 2.2, 105], [5.25, 2.2, 105]], 'rD')
    + `</g>`
    + poly([[5.3, 2.2, 55], [5.58, 2.2, 55], [5.58, 2.2, 80], [5.3, 2.2, 80]], 'dev')
    + circ(5.44, 2.2, 47, 4, 'led', 'id="ledR"')
    + txt(5.44, 2.2, 86, 'NFC')
    + circ(5.6, 2.2, 100, 5, 'dev')
    + circ(6.05, 2.2, 100, 5, 'dev')
    + txt(5.82, 2.2, 112, 'Ultrassônico')
    + poly([[6.2, 2.2, 50], [6.36, 2.2, 50], [6.36, 2.2, 64], [6.2, 2.2, 64]], 'wh')
    + `<text x="${projetar(6.5, 2.2, 57)[0] + 2}" y="${projetar(6.5, 2.2, 57)[1]}">MC-38</text>`
    + txt(5.8, 2.2, -12, 'Rack 1');
  g += poly([[0, 6, 0], [8, 6, 0], [8, 6, H], [0, 6, H]], 'gls');
  g += poly([[8, 0, 0], [8, 6, 0], [8, 6, H], [8, 0, H]], 'gls');
  for (let i = 2; i < 8; i += 2) g += `<polyline class="gr" stroke="#8cd2ff44" fill="none" points="${pontos([[i, 6, 0], [i, 6, H]])}"/>`;
  g += `<g id="pl">${poly([[1.6, 6, 0], [2.5, 6, 0], [2.5, 6, 118], [1.6, 6, 118]], 'pane')}</g>`;
  g += `<g id="pr">${poly([[2.5, 6, 0], [3.4, 6, 0], [3.4, 6, 118], [2.5, 6, 118]], 'pane')}</g>`;
  g += circ(2.5, 6, 128, 8, 'wh') + txt(2.5, 6, 142, 'Sensor PIR');
  g += poly([[4.5, 6, 52], [4.85, 6, 52], [4.85, 6, 82], [4.5, 6, 82]], 'dev')
    + circ(4.67, 6, 46, 4, 'led', 'id="ledD"')
    + txt(4.67, 6, 88, 'Leitor NFC');
  g += poly([[4.45, 6, 20], [4.9, 6, 20], [4.9, 6, 38], [4.45, 6, 38]], 'dev')
    + txt(4.67, 6, 8, 'ESP32 da sala');
  g += circ(1.1, 6, 60, 7, 'led r', 'id="btn"')
    + txt(1.1, 6, 74, 'Saída');
  g += `<g id="av"></g>`;
  return g;
}
