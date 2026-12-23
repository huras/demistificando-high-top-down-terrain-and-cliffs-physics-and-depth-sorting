/**
 * Resumo leve gravado junto do registro — o título lê só isto (sem desserializar `dados`).
 * Puro: quem tem o catálogo carregado passa `dexDe` / `localDe`.
 */

/**
 * @param {object | null} dados blob do save (formato de estado.salvar)
 * @param {{
 *   dexDe?: (especieKey: string) => number | null,
 *   localDe?: (dados: object) => { chave: string, nome?: string } | null,
 * }} [ctx]
 */
export function montarResumoSlot(dados, ctx = {}) {
  if (!dados || typeof dados !== "object") return resumoVazio();
  const dexDe = typeof ctx.dexDe === "function" ? ctx.dexDe : () => null;
  const party = (Array.isArray(dados.party) ? dados.party : [])
    .filter((m) => m?.especieKey)
    .slice(0, 6)
    .map((m) => ({
      especieKey: String(m.especieKey),
      dex: dexDe(m.especieKey) || null,
      nivel: m.nivel | 0 || 1,
      shiny: !!m.shiny,
    }));

  const capturados = dados.capturados && typeof dados.capturados === "object"
    ? Object.keys(dados.capturados).length
    : 0;
  const vistos = Array.isArray(dados.vistos) ? dados.vistos.length : 0;

  const porTipo = new Map();
  const els = dados.santuarios?.clearedElements || {};
  for (const id of Object.keys(els)) {
    const tipo = String(els[id] || "normal").toLowerCase();
    porTipo.set(tipo, (porTipo.get(tipo) || 0) + 1);
  }
  const santuarios = [...porTipo.entries()]
    .map(([tipo, qtd]) => ({ tipo, qtd }))
    .sort((a, b) => b.qtd - a.qtd);

  let local = null;
  try {
    local = typeof ctx.localDe === "function" ? ctx.localDe(dados) : null;
  } catch {
    local = null;
  }

  return {
    party,
    capturados,
    vistos,
    dinheiro: dados.dinheiro | 0,
    santuarios,
    estagioHistoria: dados.historia?.opening?.stage || null,
    inicial: dados.historia?.opening?.starterSpecies || null,
    local,
  };
}

export function resumoVazio() {
  return {
    party: [],
    capturados: 0,
    vistos: 0,
    dinheiro: 0,
    santuarios: [],
    estagioHistoria: "visitLab",
    inicial: null,
    local: null,
  };
}
