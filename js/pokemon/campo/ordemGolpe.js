/**
 * Ordem Z/X/C/V com o treinador no corpo e um Pokémon fora.
 * O alvo trava no aperto: marcado, hover, bloco, chão.
 */
import { alcanceEngajavel, cruzaAltura, distEspaco, velocidadeDe } from "../ator.js";
import { dispararSlotOrdenado, emConjuracao } from "../combate/executor.js";
import { isCombatMotionLocked } from "../combate/meleeApproach.js";
import { irPara } from "../ia/locomocaoCampo.js";
import { pokemonDeployado } from "../party.js";
import { podeGastarPp } from "../pp.js";
import { efeitosPokemon, relogioPokemon } from "../sistema.js";
import { alcanceDaOrdem, materializarPonto, resolverDestinoCampo } from "./miraCampo.js";

function ordemDe(mon) {
  let o = mon.ordemGolpe;
  if (!o) {
    o = { ativa: false, slot: 0, alvo: null, x: 0, y: 0, z: 0 };
    mon.ordemGolpe = o;
  }
  return o;
}

function encerrar(ordem) {
  ordem.ativa = false;
  ordem.alvo = null;
}

/**
 * Grava a ordem no mon deployado. Um objeto só, reescrito no lugar.
 * Cancela a ordem de prop pra não brigarem.
 */
export function ordenarGolpe(indice) {
  const mon = pokemonDeployado();
  if (!mon || mon.simbioseAtivo || mon._simbioseFreeze) return false;
  const slot = mon.golpes?.[indice | 0];
  if (!slot?.def) return false;
  const destino = resolverDestinoCampo(mon);
  if (!destino) return false;

  mon.ordemCampo = null;
  const ordem = ordemDe(mon);
  ordem.ativa = true;
  ordem.slot = indice | 0;
  ordem.alvo = destino.alvo;
  ordem.x = destino.x;
  ordem.y = destino.y;
  ordem.z = destino.z;
  if (destino.alvo) {
    mon.ordemAlvo = destino.alvo;
    mon.alvo = destino.alvo;
    mon.modo = "agro";
  }
  return true;
}

function encarar(mon, x, y) {
  const dx = x - mon.x;
  const dy = y - mon.y;
  const len = Math.hypot(dx, dy);
  if (len < 1e-4) return;
  mon.dirX = dx / len;
  mon.dirY = dy / len;
}

function parar(mon) {
  mon.vx = 0;
  mon.vy = 0;
  mon.andando = false;
  mon.correndo = false;
}

function miraViva(ordem) {
  const alvo = ordem.alvo;
  if (!alvo) {
    return materializarPonto(ordem.x, ordem.y, ordem.z);
  }
  ordem.x = alvo.x;
  ordem.y = alvo.y;
  ordem.z = alvo.elevacao ?? alvo.z ?? ordem.z;
  return alvo;
}

/**
 * Aproxima, solta o slot uma vez e encerra.
 * @returns {boolean} true enquanto a ordem ainda manda no mon
 */
export function tickOrdemGolpe(mon, dt) {
  const ordem = mon?.ordemGolpe;
  if (!ordem?.ativa) return false;
  if (!mon || mon.morto || mon.capturado || !(mon.hp > 0)) {
    encerrar(ordem);
    return false;
  }

  const slot = mon.golpes?.[ordem.slot];
  if (!slot?.def) {
    encerrar(ordem);
    return false;
  }
  if (ordem.alvo && (ordem.alvo.morto || ordem.alvo.capturado || !(ordem.alvo.hp > 0))) {
    if (mon.alvo === ordem.alvo) mon.alvo = null;
    encerrar(ordem);
    return false;
  }
  if (!podeGastarPp(mon, slot.def)) {
    encerrar(ordem);
    return false;
  }

  const mira = miraViva(ordem);
  const ocupado =
    emConjuracao(mon) ||
    (mon.golpeRecRestante || 0) > 0 ||
    (mon.jatoDur || 0) > 0 ||
    isCombatMotionLocked(mon);

  const alcance = alcanceDaOrdem(slot.def);
  const parada = alcance <= 0 ? 0 : Math.max(0.45, alcance * 0.85);
  const dist = distEspaco(mon, mira);
  const forma = slot.def.forma;
  const precisaPlano = forma === "contact" || forma === "radius";
  const engaja =
    !ordem.alvo ||
    !precisaPlano ||
    cruzaAltura(mon, mira) ||
    alcanceEngajavel(mon, mira);

  if (!ocupado && alcance > 0 && (dist > parada + 0.12 || (precisaPlano && !cruzaAltura(mon, mira) && alcanceEngajavel(mon, mira)))) {
    if (!engaja) {
      parar(mon);
      encarar(mon, mira.x, mira.y);
      return true;
    }
    mon.correndo = true;
    irPara(mon, mira.x, mira.y, ordem.z, velocidadeDe(mon, true), dt, parada);
    return true;
  }

  if (precisaPlano && ordem.alvo && !cruzaAltura(mon, mira)) {
    parar(mon);
    encarar(mon, mira.x, mira.y);
    return true;
  }

  parar(mon);
  encarar(mon, mira.x, mira.y);
  if (ocupado || (slot.cd || 0) > 0) return true;

  const ok = dispararSlotOrdenado(mon, ordem.slot, mira, relogioPokemon(), efeitosPokemon());
  if (!ok) return true;
  encerrar(ordem);
  if (mon.alvo?._pontoOrdem) mon.alvo = null;
  return false;
}
