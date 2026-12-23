/** Local legível do save (cartão do título): cidade mais próxima, rota ou interior. */

import { dentroDoKanto, paraLocalKanto } from "../mundo/bounds.js";
import { CIDADES_KANTO } from "../mundo/regiao/kantoCidades.js";

const LADO_AREA = 128;
/** Até quantas áreas do centro ainda conta como "na cidade". */
const RAIO_CIDADE_AREAS = 1.25;

/**
 * @param {object} dados blob do save
 * @returns {{ chave: string, nome?: string, papel?: string } | null}
 */
export function localDoSave(dados) {
  const pos = dados?.posicao;
  const papel = dados?.interior?.papel || null;
  if (!pos || !Number.isFinite(pos.x) || !Number.isFinite(pos.y)) {
    return papel ? { chave: "interior", papel } : null;
  }
  if (!dentroDoKanto(pos.x, pos.y)) return { chave: "selvagem", papel: papel || undefined };
  const local = paraLocalKanto(pos.x, pos.y);
  const ax = local.x / LADO_AREA - 0.5;
  const ay = local.y / LADO_AREA - 0.5;
  let melhor = null;
  let melhorD = Infinity;
  for (let i = 0; i < CIDADES_KANTO.length; i++) {
    const c = CIDADES_KANTO[i];
    const d = Math.hypot(c.ax - ax, c.ay - ay);
    if (d < melhorD) {
      melhorD = d;
      melhor = c;
    }
  }
  if (melhor && melhorD <= RAIO_CIDADE_AREAS) {
    return { chave: "cidade", nome: melhor.nome, papel: papel || undefined };
  }
  return {
    chave: "perto",
    nome: melhor?.nome,
    papel: papel || undefined,
  };
}
