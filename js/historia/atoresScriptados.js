/** NPCs e props de história no mundo (soft list para tick/render/interação). */

import { CHUNK_Y } from "../config.js";
import { alturaSobPes } from "../fisica/colisao.js";
import { avancarAnimPeople } from "../npc/render/peopleAnim.js";

/** @type {object[]} */
let atores = [];
/** @type {object[]} pessoas visíveis com folha 4x4 (cache por frame para o render) */
const pessoas = [];

export function listarAtoresScriptados() {
  return atores;
}

/** Pessoas (folha 4x4) prontas para o render de NPC. */
export function listarPessoasScriptadas() {
  return pessoas;
}

export function obterAtorScriptado(id) {
  for (let i = 0; i < atores.length; i++) if (atores[i].id === id) return atores[i];
  return null;
}

export function limparAtoresScriptados(predicado) {
  if (!predicado) {
    atores = [];
    pessoas.length = 0;
    return;
  }
  atores = atores.filter((a) => !predicado(a));
}

export function adicionarAtorScriptado(ator) {
  if (!ator?.id) return null;
  const i = atores.findIndex((a) => a.id === ator.id);
  if (i >= 0) atores[i] = ator;
  else atores.push(ator);
  if (ator.folha4x4) {
    ator.facing ||= { x: 0, y: 1 };
    ator.frame = ator.frame | 0;
    ator.andando = false;
  }
  return ator;
}

export function removerAtorScriptado(id) {
  atores = atores.filter((a) => a.id !== id);
}

export function atorScriptadoPerto(x, y, raio = 1.6) {
  let melhor = null;
  let melhorD = raio * raio;
  for (let i = 0; i < atores.length; i++) {
    const a = atores[i];
    if (!a || a.despawn || a.oculto || a.semInteracao) continue;
    const dx = a.x - x;
    const dy = a.y - y;
    const d = dx * dx + dy * dy;
    if (d <= melhorD) {
      melhorD = d;
      melhor = a;
    }
  }
  return melhor;
}

/**
 * Pé no chão + animação parada das pessoas que a cena não moveu neste frame;
 * remonta a lista de render.
 */
export function tickAtoresScriptados(dt) {
  pessoas.length = 0;
  for (let i = 0; i < atores.length; i++) {
    const a = atores[i];
    if (!a.folha4x4 || a.oculto) continue;
    if (!a._movidoPorCena) {
      a.andando = false;
      avancarAnimPeople(a, dt);
      if (!a._noChao) {
        const z = alturaSobPes(a.x, a.y, CHUNK_Y);
        if (z > 0) {
          a.z = z;
          a.elevacao = z;
          a._noChao = true;
        }
      }
    } else {
      a._noChao = true;
    }
    a._movidoPorCena = false;
    pessoas.push(a);
  }
}
