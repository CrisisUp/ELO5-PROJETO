// z.elo5/js/ui/infra.js
// Camada de infraestrutura: topologia Matriz/Filial, switch, firewall,
// servidores, VPN/AWS. Mantém o comportamento do cod.html, mas em módulo.
import { byId, delegar } from "../util/dom.js";

const VLAN_COR = { 3: "#19d3b0", 5: "#4aa8ff", 8: "#b58cff", 10: "#ffb347" };

function initInfra() {
  const DEV = [];
  [
    ["M", "TI", 3, 8, 0],
    ["M", "COL", 4, 4, 1],
    ["F", "TI", 2, 8, 0],
    ["F", "COL", 2, 4, 1],
  ].forEach(([s, n, c, p0, fl]) => {
    for (let i = 1; i <= c; i++)
      DEV.push({ id: `${s}-${n}-${i}`, s, fl, n: i, port: p0 + i - 1 });
  });
  return { DEV, POL: politicas(), VPN: 1, FWL: [], DB: [] };
}

function politicas() {
  const raw = [
    [1, "TI → Servidores (ESXi, AD e Debian)", [8], ["ad", "esxi", "deb"]],
    [2, "Colaboradores → AD e arquivos (SMB 445)", [5], ["ad"]],
    [3, "TI → Console do firewall", [8], ["fw"]],
    [4, "TI e colaboradores → Gateway (ICMP e DNS)", [5, 8], ["gw"]],
    [5, "TI e colaboradores → Internet (filtro web)", [5, 8], ["net"]],
    [6, "TI matriz ↔ TI filial (RDP 3389 e SSH 22)", [8], ["rem"]],
    [7, "Servidores → AWS (VPN IPsec, endpoint privado)", [3], ["aws"]],
    [
      8,
      "IoT → Debian (MQTT 1883), sem internet e sem outras VLANs",
      [10],
      ["mqtt"],
    ],
  ];
  return raw.map(([id, n, v, d]) => ({ id, n, v, d, h: 0, on: 1 }));
}

export function montarInfra() {
  const st = initInfra();
  const NETS = {
    M: {
      3: ["172.23.46.", 0],
      5: ["172.23.46.", 32],
      8: ["172.23.46.", 64],
      10: ["172.23.46.", 96],
    },
    F: { 5: ["172.23.16.", 0], 8: ["172.23.16.", 32], 10: ["172.23.16.", 64] },
  };
  const vlanOf = (d) =>
    d.port <= 3
      ? d.s === "M"
        ? 3
        : 0
      : d.port <= 7
        ? 5
        : d.port <= 10
          ? 8
          : d.port === 11
            ? 10
            : 0;
  const lease = (d) => {
    const v = vlanOf(d);
    if (v === 5 || v === 8) {
      const n = NETS[d.s][v];
      return n[0] + (n[1] + 10 + d.n);
    }
    return null;
  };

  const pop = (html) => {
    const p = byId("pop");
    p.hidden = false;
    p.innerHTML = html;
  };
  const closePop = () => {
    byId("pop").hidden = true;
  };

  const renderTopo = () => {
    byId("Linfra").innerHTML = `
      <svg viewBox="0 0 800 620" style="width:100%;height:100%">
        <text x="400" y="40" text-anchor="middle" class="bt">Topologia · Matriz ↔ Filial ↔ AWS</text>
        <g style="cursor:pointer" id="aws">
          <rect x="290" y="55" width="220" height="76" rx="38" fill="#17244a" stroke="#19d3b0" stroke-width="2"/>
          <text x="400" y="88" text-anchor="middle" class="bt">AWS</text>
          <text x="400" y="110" text-anchor="middle" class="ft">VPC · endpoint · banco NoSQL</text>
        </g>
        <path class="vpn" d="M210 316 Q 215 130 300 105"/>
        <path class="vpn" d="M590 316 Q 585 130 500 105"/>
        <path class="vpn" d="M342 346 L458 346"/>
        <text x="400" y="338" text-anchor="middle" class="ft">VPN IPsec Matriz ↔ Filial</text>
        ${bld(210, 430, "M", "Matriz")}
        ${bld(590, 430, "F", "Filial")}
      </svg>`;
  };

  function bld(ox, oy, id, name) {
    const FLN = [
      ["1º andar · TI", "#b58cff"],
      ["2º andar · Colaboradores", "#4aa8ff"],
      ["3º andar · Servidores", "#19d3b0"],
    ];
    const q = (x, y, z = 0) => [ox + (x - y) * 44, oy + (x + y) * 22 - z];
    const pp = (a) =>
      a
        .map((p) =>
          q(...p)
            .map((v) => v.toFixed(1))
            .join(","),
        )
        .join(" ");
    let s = `<text x="${ox}" y="${oy - 205}" text-anchor="middle" class="bt">${name}</text>`;
    for (let f = 0; f < 3; f++) {
      const z0 = f * 60,
        z1 = z0 + 56,
        c = FLN[f][1],
        t = q(1.5, 3, z0 + 30);
      s += `<g class="flr" data-b="${id}" data-f="${f}">
        <polygon points="${pp([
          [0, 3, z0],
          [3, 3, z0],
          [3, 3, z1],
          [0, 3, z1],
        ])}" fill="${c}33" stroke="${c}"/>
        <polygon points="${pp([
          [3, 0, z0],
          [3, 3, z0],
          [3, 3, z1],
          [3, 0, z1],
        ])}" fill="${c}1a" stroke="${c}"/>
        <polygon points="${pp([
          [0, 0, z1],
          [3, 0, z1],
          [3, 3, z1],
          [0, 3, z1],
        ])}" fill="${c}22" stroke="${c}"/>
        <text x="${t[0]}" y="${t[1]}" text-anchor="middle" class="ft">${f === 2 ? name : FLN[f][0]}</text>
      </g>`;
    }
    return s;
  }

  renderTopo();

  delegar(byId("Linfra"), "click", ".flr", (_, a) => {
    const b = a.dataset.b,
      n = +a.dataset.f;
    if (n === 2) abrirSwitch(b);
    else
      pop(`<button class="x" onclick="document.getElementById('pop').hidden=true">✕</button>
      <h2>${n ? "2º andar · Colaboradores" : "1º andar · TI"} · ${b === "M" ? "Matriz" : "Filial"}</h2>
      <p class="mu">Clique em um PC no switch (3º andar) para trocar a VLAN. (detalhe de UI a portar do cod.html)</p>`);
  });
  delegar(byId("Linfra"), "click", "#aws", () => {
    pop(`<button class="x" onclick="document.getElementById('pop').hidden=true">✕</button>
      <h2>VPN e AWS</h2>
      <p>Túneis IPsec: <b class="${st.VPN ? "ok" : "no"}">${st.VPN ? "2 de 2 ativos" : "fora do ar"}</b></p>`);
  });

  function abrirSwitch(site) {
    const linhas = st.DEV.filter((d) => d.s === site)
      .map((d) => {
        const v = vlanOf(d);
        return `<tr><td>${d.id}</td><td><select data-d="${d.id}">
        ${Array.from({ length: 9 }, (_, i) => i + 2)
          .map(
            (p) =>
              `<option value="${p}" ${p === d.port ? "selected" : ""}>Porta ${p}</option>`,
          )
          .join("")}
      </select></td><td>VLAN ${v || "—"} · ${lease(d) || "sem IP"}</td></tr>`;
      })
      .join("");
    pop(`<button class="x" onclick="document.getElementById('pop').hidden=true">✕</button>
      <h2>Switch · ${site === "M" ? "Matriz" : "Filial"}</h2>
      <table>${linhas}</table>
      <p class="mu">Trocar o cabo muda a VLAN e o IP reservado.</p>`);
    delegar(byId("pop"), "change", "select[data-d]", (e) => {
      const d = st.DEV.find((x) => x.id === e.target.dataset.d);
      if (d) {
        d.port = +e.target.value;
        abrirSwitch(site);
      }
    });
  }

  return { state: st, abrirSwitch, closePop };
}
