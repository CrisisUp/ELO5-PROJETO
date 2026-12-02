// z.elo5/js/state/store.js
// Store mínimo: getState / setState(fn) / subscribe(fn)
export function criarStore(inicial) {
  let estado = inicial;
  const ouvintes = new Set();
  return {
    get: () => estado,
    set(proximoOuFn) {
      const proximo =
        typeof proximoOuFn === "function" ? proximoOuFn(estado) : proximoOuFn;
      if (proximo === estado) return;
      estado = proximo;
      for (const f of ouvintes) f(estado);
    },
    subscribe(fn) {
      ouvintes.add(fn);
      return () => ouvintes.delete(fn);
    },
  };
}
