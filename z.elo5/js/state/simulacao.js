// z.elo5/js/state/simulacao.js
import { PESSOAS, podeEntrarSala, podeEntrarRack } from '../domain/pessoas.js';
import { estadoInicial, LIMITE_TEMP, GRACE_CRITICO_S } from '../domain/estado.js';
import { TOPICO } from '../domain/eventos.js';
import { criarStore } from './store.js';
import { mmss } from '../util/tempo.js';

const agora = () => Date.now();

export function criarSimulacao({ pub, alertBox }) {
  if (typeof pub !== 'function')      throw new TypeError('criarSimulacao: pub deve ser função');
  if (typeof alertBox !== 'function') throw new TypeError('criarSimulacao: alertBox deve ser função');

  const store = criarStore(estadoInicial());
  const get = () => store.get();

  const entrarSala = (id, { follow } = {}) => store.set((s) => {
    const dentro = new Set(s.dentro);
    const reg    = new Set(s.registrados);
    dentro.add(id); reg.add(id);
    if (follow) { dentro.add(follow); reg.add(follow); }
    return { ...s, dentro, registrados: reg, saidaPendente: null };
  });

  const sairSala = (id) => store.set((s) => {
    const dentro = new Set(s.dentro);
    const reg    = new Set(s.registrados);
    dentro.delete(id); reg.delete(id);
    return { ...s, dentro, registrados: reg, saidaPendente: null };
  });

  async function passarCartaoSala(id, follow) {
    const p = PESSOAS[id];
    if (!p) throw new Error(`pessoa desconhecida: ${id}`);
    if (get().dentro.has(id)) {
      if (get().rackAbertoPor === id) {
        pub(TOPICO.saida, { cartao: p.k, resultado: 'negado' }, 'OCORRÊNCIA', 'er',
          `Saída negada a ${p.n}: porta do rack aberta`);
        alertBox(`Saída negada: ${p.n} deixou o rack aberto`, 'er');
        return false;
      }
      store.set((s) => ({ ...s, saidaPendente: id }));
      pub(TOPICO.saida, { cartao: p.k, resultado: 'liberado' }, 'SAÍDA', 'in',
        `${p.n} passou o cartão para sair. Falta apertar o botão de saída`);
      return true;
    }
    if (!podeEntrarSala(p)) {
      pub(TOPICO.acesso, { cartao: p.k, resultado: 'negado' }, 'ACESSO', 'wa',
        `Entrada negada a ${p.n}: ${p.off ? 'cartão desativado pelo admin' : 'sem permissão para a sala'}`);
      alertBox(`Cartão recusado: ${p.n}`, 'wa');
      return false;
    }
    entrarSala(id, { follow });
    pub(TOPICO.acesso, { cartao: p.k, resultado: 'autorizado' }, 'ACESSO', 'ok', `${p.n} entrou na sala`);
    return true;
  }

  async function apertarBotaoSaida(id) {
    if (get().saidaPendente !== id) {
      pub(TOPICO.botao, { cartao: PESSOAS[id]?.k ?? null }, 'SAÍDA', 'wa',
        'Botão de saída ignorado: o cartão não foi passado');
      return false;
    }
    sairSala(id);
    pub(TOPICO.botao, { cartao: PESSOAS[id].k, confirmado: true }, 'SAÍDA', 'ok',
      `${PESSOAS[id].n} saiu da sala`);
    return true;
  }

  async function passarCartaoRack(id) {
    const p = PESSOAS[id];
    if (!p) throw new Error(`pessoa desconhecida: ${id}`);
    if (get().criticoDesde) {
      pub(TOPICO.rackAcesso, { cartao: p.k, resultado: 'bloqueado' }, 'RACK', 'er',
        'Leitor do rack em bloqueio: ocorrência crítica ativa');
      return false;
    }
    if (!get().dentro.has(id)) { alertBox('Entre na sala primeiro', 'wa'); return false; }
    if (!get().registrados.has(id)) {
      pub(TOPICO.rackAcesso, { cartao: p.k, resultado: 'negado' }, 'OCORRÊNCIA', 'er',
        `Cartão de ${p.n} no rack sem registro de entrada na sala`);
      return false;
    }
    if (!podeEntrarRack(p)) {
      pub(TOPICO.rackAcesso, { cartao: p.k, resultado: 'negado' }, 'RACK', 'wa',
        `Acesso ao rack negado a ${p.n}: sem permissão`);
      return false;
    }
    pub(TOPICO.rackAcesso, { cartao: p.k, resultado: 'autorizado' }, 'RACK', 'ok',
      `Acesso ao rack liberado a ${p.n}`);
    store.set((s) => ({ ...s, rackAbertoPor: id }));
    pub(TOPICO.rackPorta, { aberta: true, cartao: p.k }, 'RACK', 'wa', `Porta do rack aberta por ${p.n}`);
    return true;
  }

  function fecharRack() {
    const id = get().rackAbertoPor;
    if (!id) return false;
    store.set((s) => ({ ...s, rackAbertoPor: null }));
    pub(TOPICO.rackPorta, { aberta: false }, 'RACK', 'ok', 'Porta do rack fechada');
    return true;
  }

  async function entrarCarona(id) {
    if (!PESSOAS[id]) throw new Error(`pessoa desconhecida: ${id}`);
    store.set((s) => {
      const dentro = new Set(s.dentro);
      dentro.add(id);
      return { ...s, dentro };
    });
    return true;
  }

  function setAquecendo(on) { store.set((s) => ({ ...s, aquecendo: !!on })); }

  function reiniciar() {
    store.set(() => estadoInicial());
    pub(TOPICO.sistema, { reiniciado: true }, 'SISTEMA', 'in', 'Simulação reiniciada no estado padrão');
  }

  function setPermissao(id, campo, valor) {
    const p = PESSOAS[id];
    if (!p) throw new Error(`pessoa desconhecida: ${id}`);
    p[campo] = valor ? 1 : 0;
    pub(TOPICO.admin, { cartao: p.k, [campo]: p[campo] }, 'ADMIN', 'wa',
      `Marchetti ${valor ? 'liberou' : 'removeu'} o acesso de ${p.n} ${campo === 'sala' ? 'à sala' : 'ao rack 1'}`);
  }

  function tick() {
    store.set((s) => {
      const tick = s.tick + 1;
      let temp = s.aquecendo ? s.temp + 0.7 : s.rackAbertoPor ? s.temp + 0.12 : Math.max(24, s.temp - 0.12);
      temp = Math.min(temp, 40);
      const umid = 50 + (temp - 24) * -0.4 + Math.sin(tick / 5);

      let alertaTemp = s.alertaTemp;
      if (temp >= LIMITE_TEMP && !alertaTemp) {
        alertaTemp = true;
        pub(TOPICO.rackClima, { temp: +temp.toFixed(1) }, 'OCORRÊNCIA', 'er',
          'Temperatura acima do limite de 30 °C');
      }
      if (temp < 28) alertaTemp = false;

      if (tick % 6 === 0) {
        pub(TOPICO.rackClima, { temp: +temp.toFixed(1), umid: Math.round(umid) }, 'SENSOR', 'in',
          `Clima do rack: ${temp.toFixed(1).replace('.', ',')} °C · ${Math.round(umid)} %`);
      }

      const pirAgora = s.dentro.size > 0;
      if (pirAgora !== !!s.pirAntes) {
        pub(TOPICO.pir, { presenca: pirAgora }, 'SENSOR', 'in',
          pirAgora ? 'PIR: presença detectada na sala' : 'PIR: sala vazia');
      }

      let criticoDesde = s.criticoDesde;
      let graca = s.graca;
      const soSemCartao = s.dentro.size > 0 && s.registrados.size === 0;
      if (soSemCartao) {
        if (graca == null) graca = GRACE_CRITICO_S;
        else if (graca > 0) graca -= 1;
        if (graca === 0 && !criticoDesde) {
          criticoDesde = agora();
          pub(TOPICO.ocorrencia, { nivel: 'critica', inicio: new Date(criticoDesde).toISOString() },
            'OCORRÊNCIA', 'er',
            'Crítica: presença na sala sem cartão registrado. Leitores do rack bloqueados');
        }
      } else {
        if (criticoDesde) {
          const dur = Math.round((agora() - criticoDesde) / 1000);
          pub(TOPICO.ocorrencia, { nivel: 'critica', duracao_s: dur }, 'OCORRÊNCIA', 'ok',
            'Ocorrência crítica encerrada · duração ' + mmss(dur));
        }
        graca = null; criticoDesde = null;
      }

      return {
        ...s, tick, temp, umid,
        pertoRackCm: pirAgora ? 85 : null,
        alertaTemp, criticoDesde, graca, pirAntes: pirAgora,
      };
    });
  }

  function hud() {
    const s = get();
    const temp = s.temp.toFixed(1).replace('.', ',');
    const dentro = s.dentro.size;
    return {
      temperatura: `${temp} °C`,
      estadoTemp:  s.temp >= LIMITE_TEMP ? 'er' : s.temp >= 27 ? 'wa' : '',
      umidade:     `${Math.round(s.umid)} %`,
      porta:       s.rackAbertoPor ? 'Aberta' : 'Fechada',
      portaEstado: s.rackAbertoPor ? 'wa' : '',
      presenca:    dentro ? `${dentro} pessoa${dentro > 1 ? 's' : ''}` : 'Vazia',
      ultrassonico: s.pertoRackCm != null ? `${Math.round(s.pertoRackCm)} cm` : 'Ninguém',
      buzzer:      s.criticoDesde ? 'Crítico' : s.graca != null ? 'Verificando' : 'Silencioso',
      criticoSeg:  s.criticoDesde ? mmss(Math.round((agora() - s.criticoDesde) / 1000)) : null,
      graca:       s.graca,
    };
  }

  return {
    get, subscribe: store.subscribe, store, hud,
    passarCartaoSala, apertarBotaoSaida, passarCartaoRack,
    fecharRack, entrarCarona, setAquecendo, reiniciar, tick, setPermissao,
  };
}
