// z.elo5/js/util/tempo.js
/** Zero-pad 2 dígitos */
export const fmt = (x) => {
  const n = Number(x);
  return String(Number.isFinite(n) ? Math.floor(n) : 0).padStart(2, "0");
};

const seg = (x) => Math.max(0, Math.floor(Number(x) || 0));

/** 1234 -> "20:34" (o cod.html usava isso para duração em segundos) */
export function mmss(totalSeg) {
  const s = seg(totalSeg);
  return `${fmt(Math.floor(s / 60))}:${fmt(s % 60)}`;
}

/** 3723 -> "01:02:03" */
export function hms(totalSeg) {
  const s = seg(totalSeg);
  return `${fmt(Math.floor(s / 3600))}:${fmt(Math.floor((s % 3600) / 60))}:${fmt(s % 60)}`;
}

/** HH:MM:SS local de um Date/epoch (usado no relógio e nos logs) */
export function horaLocal(ts = Date.now()) {
  const d = ts instanceof Date ? ts : new Date(ts);
  if (Number.isNaN(d.getTime())) return "--:--:--";
  return d.toLocaleTimeString("pt-BR");
}

/** "03/12/2026 14:07" */
export function dataHora(ts = Date.now()) {
  const d = ts instanceof Date ? ts : new Date(ts);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
}

export function desde(ts, agora = Date.now()) {
  const d = ts instanceof Date ? ts : new Date(ts);
  if (Number.isNaN(d.getTime())) return "";
  const diff = Math.max(0, Math.floor((agora - d.getTime()) / 1000));
  if (diff < 5) return "agora";
  if (diff < 60) return `há ${diff}s`;
  if (diff < 3600) return `há ${Math.floor(diff / 60)}min`;
  if (diff < 86400) return `há ${Math.floor(diff / 3600)}h`;
  return `há ${Math.floor(diff / 86400)}d`;
}

/** Cronômetro pausável, útil para contagem de ocorrência crítica */
export function cronometro(inicioMs = Date.now()) {
  let inicio = inicioMs,
    paradoEm = null;
  return {
    start(q = Date.now()) {
      inicio = q;
      paradoEm = null;
    },
    stop(q = Date.now()) {
      if (paradoEm == null) paradoEm = q;
      return this.seg(q);
    },
    reset() {
      inicio = Date.now();
      paradoEm = null;
    },
    ms(q = Date.now()) {
      return Math.max(0, (paradoEm ?? q) - inicio);
    },
    seg(q = Date.now()) {
      return Math.floor(this.ms(q) / 1000);
    },
  };
}

/** Espera cancelável (o cod.html tinha wait() sensível a `gen`) */
export function esperar(ms, sinal) {
  return new Promise((resolve, reject) => {
    if (sinal?.aborted)
      return reject(new DOMException("abortado", "AbortError"));
    const t = setTimeout(resolve, ms);
    sinal?.addEventListener(
      "abort",
      () => {
        clearTimeout(t);
        reject(new DOMException("abortado", "AbortError"));
      },
      { once: true },
    );
  });
}
