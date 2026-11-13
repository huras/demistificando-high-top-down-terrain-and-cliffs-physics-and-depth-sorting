/**
 * Toco 3D low-poly — só depois do corte (caindo / toco / tocoQueimado).
 * Árvore em pé continua billboard PNG completo.
 * Crédito: "Tree Trunk - Low poly" por lightguard, CC-BY-4.0 (ver license.txt da pasta).
 */
import { RAIO_BASE_ARVORE } from "../../config.js";

export const BASE_TRONCO = "assets/models/overworld/tree-trunk/scene.gltf";

/**
 * Diâmetro do toco. Colisão do stump é ~0.18 → diam ~0.36;
 * um pouco maior que o disco pra casar com a arte.
 */
export const TRONCO_DIAMETRO_ALVO = Math.max(0.36, RAIO_BASE_ARVORE);

/** Altura do toco em blocos (modelo já é stump, não tronco alto). */
export const TRONCO_ALTURA_ALVO = 0.48;

/** Folga pra não z-fightar com o chão voxel. */
export const TRONCO_LIFT_Y = 0.03;

/** Variação de escala por árvore (±). */
export const TRONCO_JITTER_ESCALA = 0.08;

/** Instâncias no raio de stream (tocos cortados). */
export const TRONCO_CAP = 1024;

/** Tint do toco queimado (instanceColor). */
export const TRONCO_COR_QUEIMADO = Object.freeze({ r: 0.22, g: 0.16, b: 0.13 });

/** Tint padrão da casca. */
export const TRONCO_COR_VIVO = Object.freeze({ r: 1, g: 1, b: 1 });
