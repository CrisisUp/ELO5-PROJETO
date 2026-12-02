// z.elo5/js/domain/eventos.js
// Catálogo de tópicos MQTT publicados pela simulação. Mantém o backend
// (elo5/mqtt-bridge.js) e o front falando o mesmo vocabulário.
export const TOPICO = {
  sistema: "elo5/sistema",
  acesso: "elo5/sala/acesso",
  saida: "elo5/sala/saida",
  botao: "elo5/sala/botao",
  pir: "elo5/sala/pir",
  ocorrencia: "elo5/sala/ocorrencia",
  rackPorta: "elo5/rack1/porta",
  rackAcesso: "elo5/rack1/acesso",
  rackClima: "elo5/rack1/clima",
  rackUltra: "elo5/rack1/ultrassonico",
  admin: "elo5/admin/permissoes",
};
