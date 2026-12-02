// z.elo5/js/db/persistencia.js
const CHAVE = 'z.elo5:db:v1';
const CHUNK = 0x8000;
const INTERVALO_MS = 4000;

let _timer = null;
let _sujo = false;
let _ultimoErro = null;

function temStorage() {
  try { return typeof localStorage !== 'undefined' && localStorage !== null; }
  catch { return false; }
}

export function u8ParaBase64(u8) {
  if (!(u8 instanceof Uint8Array)) throw new TypeError('u8ParaBase64: esperado Uint8Array');
  let s = '';
  for (let i = 0; i < u8.length; i += CHUNK) s += String.fromCharCode(...u8.subarray(i, i + CHUNK));
  return btoa(s);
}

export function base64ParaU8(b64) {
  if (typeof b64 !== 'string') throw new TypeError('base64ParaU8: esperado string');
  const bin = atob(b64);
  const u8 = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  return u8;
}

export function carregar() {
  if (!temStorage()) return null;
  try {
    const b64 = localStorage.getItem(CHAVE);
    return b64 ? base64ParaU8(b64) : null;
  } catch (e) { console.warn('persistencia: carregar falhou', e); return null; }
}

export function salvarAgora(u8) {
  if (!temStorage()) return { ok: false, erro: new Error('sem localStorage') };
  try {
    localStorage.setItem(CHAVE, u8ParaBase64(u8));
    _sujo = false; _ultimoErro = null;
    return { ok: true };
  } catch (e) {
    const original = e instanceof Error ? e : new Error(String(e));
    _ultimoErro = original;
    try { console.warn('persistencia: salvar falhou', original); } catch { /* noop */ }
    return { ok: false, erro: original };
  }
}

export function agendar(getU8) {
  _sujo = true;
  if (_timer) return;
  _timer = setInterval(() => { if (_sujo) salvarAgora(getU8()); }, INTERVALO_MS);
}

export function flush(getU8) { if (_sujo) salvarAgora(getU8()); }

export function limparBanco() {
  if (_timer) { clearInterval(_timer); _timer = null; }
  _sujo = false;
  try { if (temStorage()) localStorage.removeItem(CHAVE); }
  catch (e) { console.warn('persistencia: limparBanco falhou', e); }
}

export const ultimoErro = () => _ultimoErro;
export const estaSujo  = () => _sujo;
