/**
 * Identidade de personagem entre vários arquivos de save.
 * Mesmo idPersonagem = mesmo treinador, snapshots diferentes.
 */

function idAleatorio() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function gerarIdPersonagem() {
  return idAleatorio();
}

/** Namespace dos edits de voxel de um slot novo. */
export function gerarNamespaceEdits(slot) {
  return `slot-${slot | 0}-${idAleatorio().slice(0, 8)}`;
}

export function resolverIdPersonagem(registro) {
  const bruto = registro?.idPersonagem;
  if (typeof bruto === "string" && bruto.trim()) return bruto.trim();
  return `legado-slot-${registro?.slot | 0}`;
}

/**
 * Agrupa metadados por personagem. Mais recente primeiro; `indiceSave` 1 = mais antigo.
 * @param {object[]} metas
 * @returns {{ idPersonagem: string, saves: object[], ultimo: object | null }[]}
 */
export function agruparPorPersonagem(metas) {
  const mapa = new Map();
  for (const meta of metas || []) {
    if (!meta) continue;
    const id = resolverIdPersonagem(meta);
    let grupo = mapa.get(id);
    if (!grupo) {
      grupo = { idPersonagem: id, saves: [], ultimo: null };
      mapa.set(id, grupo);
    }
    grupo.saves.push(meta);
  }
  const grupos = [...mapa.values()];
  for (const grupo of grupos) {
    const cronologico = [...grupo.saves].sort(
      (a, b) => (a.salvoEm || 0) - (b.salvoEm || 0) || (a.slot || 0) - (b.slot || 0),
    );
    cronologico.forEach((s, i) => {
      s.indiceSave = i + 1;
    });
    grupo.saves.sort((a, b) => (b.salvoEm || 0) - (a.salvoEm || 0) || (b.slot || 0) - (a.slot || 0));
    grupo.ultimo = grupo.saves[0] || null;
  }
  grupos.sort((a, b) => (b.ultimo?.salvoEm || 0) - (a.ultimo?.salvoEm || 0));
  return grupos;
}
