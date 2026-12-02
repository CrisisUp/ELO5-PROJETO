-- ============================================================
-- ELO5 System · schema v2.0 · Fase 2
-- Regras: eventos são append-only; telemetria é série temporal;
-- VLAN é da PORTA do switch, não do dispositivo.
-- ============================================================

PRAGMA foreign_keys = ON;

-- ---------- 1. IDENTIDADE ----------
CREATE TABLE IF NOT EXISTS pessoas (
  id     TEXT PRIMARY KEY,
  nome   TEXT NOT NULL,
  cargo  TEXT,
  cor    TEXT
);

CREATE TABLE IF NOT EXISTS cartoes (
  uid       TEXT PRIMARY KEY,
  pessoa_id TEXT NOT NULL REFERENCES pessoas(id),
  ativo     INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS permissoes (
  pessoa_id     TEXT NOT NULL REFERENCES pessoas(id),
  recurso       TEXT NOT NULL,           -- 'sala', 'rack1'
  permitido     INTEGER NOT NULL DEFAULT 0,
  concedido_por TEXT,
  concedido_em  TEXT DEFAULT (datetime('now')),
  PRIMARY KEY (pessoa_id, recurso)
);

-- ---------- 2. EVENTOS (append-only) ----------
CREATE TABLE IF NOT EXISTS eventos (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  ts          TEXT NOT NULL DEFAULT (datetime('now')),
  tipo        TEXT NOT NULL,             -- acesso_sala | acesso_rack | saida | botao_saida
                                         -- porta_rack | ocorrencia | admin_perm | sistema
  pessoa_id   TEXT REFERENCES pessoas(id),
  cartao_uid  TEXT,
  recurso     TEXT,
  resultado   TEXT,                      -- autorizado | negado | ok | critica | encerrada ...
  payload     TEXT,                      -- JSON livre (o mesmo que ia pro pub)
  topico_mqtt TEXT
);
CREATE INDEX IF NOT EXISTS idx_ev_ts   ON eventos(ts DESC);
CREATE INDEX IF NOT EXISTS idx_ev_tipo ON eventos(tipo, ts DESC);
CREATE INDEX IF NOT EXISTS idx_ev_pes  ON eventos(pessoa_id, ts DESC);

-- View "quem está na sala agora": última entrada (acesso_sala/carona)
-- sem saída posterior. Não usamos HAVING com subquery para manter
-- compatibilidade ampla com sql.js.
CREATE VIEW IF NOT EXISTS v_presentes AS
SELECT e.pessoa_id, MAX(e.ts) AS desde
FROM eventos e
WHERE e.tipo IN ('acesso_sala','carona','saida')
GROUP BY e.pessoa_id
HAVING (
  SELECT e2.tipo FROM eventos e2
  WHERE e2.pessoa_id = e.pessoa_id AND e2.tipo IN ('acesso_sala','carona','saida')
  ORDER BY e2.id DESC LIMIT 1
) IN ('acesso_sala','carona');

-- ---------- 3. OCORRÊNCIAS ----------
CREATE TABLE IF NOT EXISTS ocorrencias (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  tipo      TEXT NOT NULL,               -- carona | superaquecimento | saida_bloqueada
  inicio    TEXT NOT NULL DEFAULT (datetime('now')),
  fim       TEXT,
  duracao_s INTEGER,
  pessoa_id TEXT REFERENCES pessoas(id),
  detalhe   TEXT
);
CREATE INDEX IF NOT EXISTS idx_oc_aberta ON ocorrencias(fim) WHERE fim IS NULL;

-- ---------- 4. TELEMETRIA ----------
CREATE TABLE IF NOT EXISTS leituras (
  id      INTEGER PRIMARY KEY AUTOINCREMENT,
  ts      TEXT NOT NULL DEFAULT (datetime('now')),
  sensor  TEXT NOT NULL,                 -- dht22_temp | dht22_umid | ultrassonico_cm | ...
  valor   REAL NOT NULL,
  unidade TEXT
);
CREATE INDEX IF NOT EXISTS idx_lt_sensor ON leituras(sensor, ts DESC);

-- ---------- 5. REDE ----------
CREATE TABLE IF NOT EXISTS sites (
  id   TEXT PRIMARY KEY,
  nome TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS vlans (
  id       INTEGER PRIMARY KEY,
  site_id  TEXT NOT NULL REFERENCES sites(id),
  nome     TEXT NOT NULL,
  faixa_ip TEXT,
  dhcp     INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (id, site_id)
);

CREATE TABLE IF NOT EXISTS portas_switch (
  site_id TEXT NOT NULL REFERENCES sites(id),
  numero  INTEGER NOT NULL,
  vlan_id INTEGER NOT NULL,
  rotulo  TEXT,                          -- 'trunk→FW', 'ESXi', 'livre'
  PRIMARY KEY (site_id, numero)
);

CREATE TABLE IF NOT EXISTS dispositivos (
  id       TEXT PRIMARY KEY,
  site_id  TEXT NOT NULL REFERENCES sites(id),
  andar    INTEGER,
  tipo     TEXT,
  mac      TEXT,
  porta_sw INTEGER,
  vlan_id  INTEGER
);

CREATE TABLE IF NOT EXISTS politicas (
  id    INTEGER PRIMARY KEY,
  nome  TEXT NOT NULL,
  ativo INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS politica_vlan_origem (
  politica_id INTEGER REFERENCES politicas(id),
  vlan_id     INTEGER,
  PRIMARY KEY (politica_id, vlan_id)
);
CREATE TABLE IF NOT EXISTS politica_destino (
  politica_id INTEGER REFERENCES politicas(id),
  destino     TEXT NOT NULL,             -- gw | ad | esxi | deb | fw | net | rem | aws | mqtt
  PRIMARY KEY (politica_id, destino)
);

CREATE TABLE IF NOT EXISTS firewall_log (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  ts             TEXT NOT NULL DEFAULT (datetime('now')),
  dispositivo_id TEXT REFERENCES dispositivos(id),
  ip_origem      TEXT,
  destino        TEXT,
  acao           TEXT NOT NULL,          -- ACCEPT | DENY
  politica_id    INTEGER REFERENCES politicas(id)   -- NULL = negação implícita (#0)
);
CREATE INDEX IF NOT EXISTS idx_fw_ts ON firewall_log(ts DESC);