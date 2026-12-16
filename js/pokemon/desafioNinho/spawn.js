/**
 * Planejamento de membros do lar sob o modo desafio (guardiões / vazio / normal).
 */
import { POKEMON } from "../../config.js";
import {
  cfgPack,
  escolherMate,
  linhaDaEspecie,
  planPackDoLar,
  resolverEspecieNoNivel,
} from "../pack.js";
import { desafioDaEspecie } from "./resolver.js";
import {
  garantirEntrada,
  ninhoDesbloqueado,
  patchEntrada,
} from "./estadoDesafio.js";
import { STATUS_NINHO, TIPO_DESAFIO } from "./tipos.js";

function unidade(h) {
  return (h >>> 0) / 4294967296;
}

/**
 * Forma de guardião: espécie do ninho ou pré-evo da linha (nível do lar).
 * @param {string} chaveLar
 * @param {number} nivel
 * @param {boolean} incluirPreEvo
 */
export function chaveGuardiao(chaveLar, nivel, incluirPreEvo) {
  const chave =
    resolverEspecieNoNivel(chaveLar, nivel) || chaveLar;
  if (!incluirPreEvo) return chave;
  const linha = linhaDaEspecie(chaveLar);
  if (linha.length <= 1) return chave;
  // Prefere a forma mais baixa ainda válida no nível.
  for (let i = 0; i < linha.length; i++) {
    const k = linha[i];
    const ok = resolverEspecieNoNivel(k, nivel);
    if (ok) return ok;
  }
  return chave;
}

/**
 * @param {object} lar
 * @param {{ cx: number, cy: number, indice: number, shiny?: boolean }} pin
 * @param {(a: number, b: number, c?: number) => number} hashFn
 */
export function planejarMembrosNormais(lar, pin, hashFn) {
  const cx = pin.cx | 0;
  const cy = pin.cy | 0;
  const indice = pin.indice | 0;
  const nivel = lar.nivel | 0 || 1;
  const packSize = planPackDoLar(
    unidade(hashFn(cx, cy, 70 + indice)),
    hashFn(cx, cy, 71 + indice),
    cfgPack(),
  );
  const membros = [
    {
      slot: 0,
      chave: lar.chave,
      nivel,
      shiny: !!pin.shiny,
    },
  ];
  for (let s = 1; s < packSize; s++) {
    let sal = 80 + s * 10;
    const mate = escolherMate(
      { chave: lar.chave, nivel },
      () => {
        const u = unidade(hashFn(cx, cy, sal));
        sal += 1;
        return u;
      },
    );
    membros.push({
      slot: s,
      chave: mate.chave,
      nivel: mate.nivel,
      shiny: unidade(hashFn(cx, cy, 50 + indice + s * 17)) < POKEMON.SHINY,
    });
  }
  lar.packSize = packSize;
  lar.membros = membros;
  lar.modoGuardiao = false;
  lar.shiny = membros[0].shiny;
}

/**
 * @param {object} lar
 * @param {{ cx: number, cy: number, indice: number }} pin
 * @param {(a: number, b: number, c?: number) => number} hashFn
 */
export function planejarMembrosGuardioes(lar, pin, hashFn) {
  const des = desafioDaEspecie(lar.chave);
  const qtd = des.quantidade | 0;
  const entrada = garantirEntrada(lar.id);
  if (!entrada.metaGuardioes) {
    patchEntrada(lar.id, { metaGuardioes: qtd });
  }
  const meta = entrada.metaGuardioes || qtd;
  const ja = entrada.guardioesDerrotados | 0;
  const restam = Math.max(0, meta - ja);
  const cx = pin.cx | 0;
  const cy = pin.cy | 0;
  const indice = pin.indice | 0;
  const nivel = lar.nivel | 0 || 1;
  const chave = chaveGuardiao(lar.chave, nivel, des.incluirPreEvo !== false);
  const membros = [];
  for (let s = 0; s < restam; s++) {
    membros.push({
      slot: s,
      chave,
      nivel,
      shiny: unidade(hashFn(cx, cy, 90 + indice + s * 13)) < POKEMON.SHINY,
      guardiao: true,
    });
  }
  lar.packSize = membros.length;
  lar.membros = membros;
  lar.modoGuardiao = true;
  lar.shiny = membros[0]?.shiny || false;
}

/** @param {object} lar */
export function planejarLarVazio(lar) {
  lar.packSize = 0;
  lar.membros = [];
  lar.modoGuardiao = false;
}

/**
 * Aplica o modo correto ao materializar / rearmar um lar.
 * @param {object} lar
 * @param {{ cx: number, cy: number, indice: number, shiny?: boolean }} pin
 * @param {(a: number, b: number, c?: number) => number} hashFn
 * @returns {"normal"|"guardioes"|"vazio"}
 */
export function aplicarModoDesafioNoLar(lar, pin, hashFn) {
  if (!lar?.id) return "vazio";
  if (ninhoDesbloqueado(lar.id)) {
    planejarMembrosNormais(lar, pin, hashFn);
    return "normal";
  }
  const des = desafioDaEspecie(lar.chave);
  if (des.tipo === TIPO_DESAFIO.DERROTAR_GUARDIOES) {
    const entrada = garantirEntrada(lar.id);
    if (entrada.status === STATUS_NINHO.DESBLOQUEADO) {
      planejarMembrosNormais(lar, pin, hashFn);
      return "normal";
    }
    planejarMembrosGuardioes(lar, pin, hashFn);
    return "guardioes";
  }
  planejarLarVazio(lar);
  return "vazio";
}
