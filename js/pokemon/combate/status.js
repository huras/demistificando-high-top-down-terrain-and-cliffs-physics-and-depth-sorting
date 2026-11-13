/** Status major: sleep, paralysis, poison, burn, freeze.
 * Confusão é volátil (coexiste com major) — ver aplicarConfusao. */

import { calcularDano } from "../tipos.js";

export const STATUS = Object.freeze({
  poison: "poison",
  burn: "burn",
  paralysis: "paralysis",
  sleep: "sleep",
  freeze: "freeze",
});

/** Id de ailment volátil (não entra em `ator.status`). */
export const VOLATIL = Object.freeze({
  confusion: "confusion",
});

const PO = Object.freeze({
  sleepPowder: true,
  stunSpore: true,
  poisonPowder: true,
  spore: true,
  cottonSpore: true,
});

const COR = Object.freeze({
  sleep: "#c4b5fd",
  paralysis: "#facc15",
  burn: "#f97316",
  freeze: "#67e8f9",
  poison: "#a855f7",
  confusion: "#e9d5ff",
});

const ROTULO = Object.freeze({
  sleep: "dormindo",
  paralysis: "paralisado",
  burn: "queimado",
  freeze: "congelado",
  poison: "envenenado",
  confusion: "confuso",
});

const JA = Object.freeze({
  sleep: "já dormindo",
  paralysis: "já paralisado",
  burn: "já queimado",
  freeze: "já congelado",
  poison: "já envenenado",
  confusion: "já confuso",
});

function temTipo(ator, tipo) {
  const tipos = ator?.tipos || [];
  for (let i = 0; i < tipos.length; i++) {
    if (tipos[i] === tipo) return true;
  }
  return false;
}

function notar(efeitos, item) {
  if (efeitos?.anotar) efeitos.anotar(item);
}

export function corStatus(id) {
  return COR[id] || "#e2e8f0";
}

export function rotuloStatus(id) {
  return ROTULO[id] || id || "";
}

/** Imunidades por tipo / pó. */
export function imuneAStatus(alvo, id, def) {
  if (!alvo || !id) return true;
  if (def?.key && PO[def.key]) {
    if (temTipo(alvo, "grass") || temTipo(alvo, "flying")) return true;
  }
  if (id === STATUS.poison && (temTipo(alvo, "poison") || temTipo(alvo, "steel"))) return true;
  if (id === STATUS.burn && temTipo(alvo, "fire")) return true;
  if (id === STATUS.paralysis && temTipo(alvo, "electric")) return true;
  if (id === STATUS.freeze && temTipo(alvo, "ice")) return true;
  return false;
}

export function limparStatus(alvo) {
  if (!alvo) return;
  const eraSleep = alvo.status === STATUS.sleep;
  alvo.status = null;
  alvo.statusTurnos = 0;
  alvo.venenoAte = 0;
  alvo.queimaAte = 0;
  alvo.geloAte = 0;
  alvo.paraTrava = 0;
  if (eraSleep || (alvo.dormindo || 0) > 0.5) {
    alvo.dormindo = 0;
    alvo.sonoNatural = false;
  }
}

export function estaConfuso(alvo) {
  if (!alvo) return false;
  if ((alvo.confusaoTurnos | 0) > 0) return true;
  const ate = Number(alvo.confusaoAte) || 0;
  // -1 = armado (ainda não recebeu deadline no tick); >0 = até esse instante.
  return ate !== 0;
}

export function limparConfusao(alvo) {
  if (!alvo) return;
  alvo.confusaoTurnos = 0;
  alvo.confusaoAte = 0;
}

/**
 * Confusão volátil (2–5 turnos / ~4–8s no tempo real).
 * @returns {"ok"|"ja"|"falhou"|false}
 */
export function aplicarConfusao(alvo, efeitos, opts = {}) {
  if (!alvo || alvo.morto || alvo.capturado || alvo.hp <= 0) return false;
  const rng = opts.rng || Math.random;
  if (estaConfuso(alvo)) {
    if (efeitos?.flutuar) efeitos.flutuar(alvo, JA.confusion, COR.confusion);
    return "ja";
  }
  const chance = Number.isFinite(opts.chance) ? opts.chance : 100;
  if (rng() * 100 >= chance) {
    if (efeitos?.flutuar && opts.mostrarFalha !== false) {
      efeitos.flutuar(alvo, "falhou", "#94a3b8");
    }
    return "falhou";
  }
  alvo.confusaoTurnos = 2 + Math.floor(rng() * 4);
  const agora = Number(opts.agora);
  // -1 = arma duração no 1º tickStatus (tempo real sem `agora` na aplicação).
  alvo.confusaoAte = Number.isFinite(agora) ? agora + 4 + rng() * 4 : -1;
  if (efeitos?.flutuar) efeitos.flutuar(alvo, ROTULO.confusion, COR.confusion);
  notar(efeitos, { tipo: "status", alvo, status: VOLATIL.confusion, aplicado: true });
  return "ok";
}

/** Autohit tipeless (poder 40) — confusão. */
export function aplicarDanoConfusao(ator, efeitos) {
  if (!ator || ator.morto || ator.hp <= 0) return 0;
  const { dano } = calcularDano(ator, ator, 40, "typeless", "physical");
  const hit = Math.max(1, dano | 0);
  ator.hp = Math.max(0, ator.hp - hit);
  if (efeitos?.flutuar) efeitos.flutuar(ator, String(hit), COR.confusion);
  notar(efeitos, { tipo: "dano", alvo: ator, dano: hit, efet: 1, confusao: true });
  return hit;
}

function tickFimConfusao(ator, efeitos) {
  if (!estaConfuso(ator)) return;
  ator.confusaoTurnos = Math.max(0, (ator.confusaoTurnos | 0) - 1);
  if ((ator.confusaoTurnos | 0) > 0) return;
  limparConfusao(ator);
  if (efeitos?.flutuar) efeitos.flutuar(ator, "sã", COR.confusion);
  notar(efeitos, { tipo: "status", alvo: ator, status: "snap", aplicado: false });
}

/**
 * @returns {"ok"|"imune"|"ja"|"falhou"|"ocupado"|false}
 */
export function aplicarStatus(alvo, id, efeitos, opts = {}) {
  if (!alvo || !id || !STATUS[id]) return false;
  if (alvo.morto || alvo.capturado || alvo.hp <= 0) return false;
  const def = opts.def || null;
  const rng = opts.rng || Math.random;
  if (imuneAStatus(alvo, id, def)) {
    if (efeitos?.flutuar) efeitos.flutuar(alvo, "imune", "#94a3b8");
    notar(efeitos, { tipo: "imune", alvo });
    return "imune";
  }
  if (alvo.status === id) {
    if (efeitos?.flutuar) efeitos.flutuar(alvo, JA[id] || "já", COR[id]);
    return "ja";
  }
  if (alvo.status) {
    if (efeitos?.flutuar) efeitos.flutuar(alvo, "falhou", "#94a3b8");
    return "ocupado";
  }
  const chance = Number.isFinite(opts.chance) ? opts.chance : 100;
  if (rng() * 100 >= chance) {
    if (efeitos?.flutuar && opts.mostrarFalha !== false) {
      efeitos.flutuar(alvo, "falhou", "#94a3b8");
    }
    return "falhou";
  }

  alvo.status = id;
  alvo.venenoAte = 0;
  alvo.queimaAte = 0;
  alvo.geloAte = 0;
  alvo.statusTurnos = 0;

  if (id === STATUS.sleep) {
    const turnos = 1 + Math.floor(rng() * 3);
    alvo.statusTurnos = turnos;
    alvo.dormindo = opts.modoTurnos ? 99 : 2.5 + rng() * 4;
  } else if (id === STATUS.freeze) {
    alvo.statusTurnos = 99;
    alvo.geloAte = 0;
  } else if (id === STATUS.paralysis) {
    alvo.statusTurnos = 99;
  } else if (id === STATUS.poison || id === STATUS.burn) {
    alvo.statusTurnos = 99;
  }

  if (efeitos?.flutuar) efeitos.flutuar(alvo, ROTULO[id], COR[id]);
  notar(efeitos, { tipo: "status", alvo, status: id, aplicado: true });
  return "ok";
}

/** Aplica ailment de um golpe (status ou secundário). */
export function aplicarAilmentGolpe(def, alvo, efeitos, opts = {}) {
  const a = def?.ailment;
  if (!a?.id || !alvo) return false;
  if (a.id === VOLATIL.confusion || a.id === "confusion") {
    const r = aplicarConfusao(alvo, efeitos, {
      chance: Number.isFinite(a.chance) ? a.chance : 100,
      rng: opts.rng,
      agora: opts.agora,
      mostrarFalha: opts.secundario ? false : true,
    });
    return r === "ok" || r === "ja" || r === "falhou";
  }
  if (!STATUS[a.id]) return false;
  const r = aplicarStatus(alvo, a.id, efeitos, {
    def,
    chance: Number.isFinite(a.chance) ? a.chance : 100,
    rng: opts.rng,
    modoTurnos: opts.modoTurnos,
    mostrarFalha: opts.secundario ? false : true,
  });
  return r === "ok" || r === "imune" || r === "ja" || r === "ocupado" || r === "falhou";
}

export function multiplicadorAtkQueimado(ator) {
  return ator?.status === STATUS.burn ? 0.5 : 1;
}

export function multiplicadorVelParalisado(ator) {
  return ator?.status === STATUS.paralysis ? 0.5 : 1;
}

/**
 * Sleep/freeze bloqueiam; para 25% full para.
 * @returns {{ ok: boolean, motivo?: string }}
 */
export function podeAgir(ator, rng = Math.random) {
  if (!ator || ator.morto || ator.capturado || ator.hp <= 0) {
    return { ok: false, motivo: "morto" };
  }
  if (ator.status === STATUS.sleep || (ator.dormindo || 0) > 0) {
    return { ok: false, motivo: "sleep" };
  }
  if (ator.status === STATUS.freeze) {
    return { ok: false, motivo: "freeze" };
  }
  if (ator.status === STATUS.paralysis) {
    if ((ator.paraTrava || 0) > 0) return { ok: false, motivo: "paralysis" };
    if (rng() < 0.25) {
      ator.paraTrava = 0.85;
      return { ok: false, motivo: "paralysis", aviso: true };
    }
  }
  return { ok: true };
}

/** Fogo em alvo congelado derrete. */
export function tentarDerreter(alvo, tipoGolpe, efeitos) {
  if (!alvo || alvo.status !== STATUS.freeze) return false;
  if (tipoGolpe !== "fire") return false;
  limparStatus(alvo);
  if (efeitos?.flutuar) efeitos.flutuar(alvo, "derreteu", "#fdba74");
  notar(efeitos, { tipo: "status", alvo, status: "thaw", aplicado: false });
  return true;
}

function danoResidual(ator, fracao, efeitos, cor, rotulo) {
  const dano = Math.max(1, Math.floor((ator.hpMax || 1) * fracao));
  ator.hp = Math.max(0, ator.hp - dano);
  if (efeitos?.flutuar) efeitos.flutuar(ator, String(dano), cor);
  notar(efeitos, { tipo: "status", alvo: ator, status: rotulo, dano, residual: true });
  return dano;
}

/** Residual de fim de turno (1/8 poison, 1/16 burn). */
export function residualTurno(ator, efeitos) {
  if (!ator || ator.morto || ator.hp <= 0) {
    limparConfusao(ator);
    return 0;
  }
  tickFimConfusao(ator, efeitos);
  if (ator.status === STATUS.poison) return danoResidual(ator, 1 / 8, efeitos, COR.poison, "poison");
  if (ator.status === STATUS.burn) return danoResidual(ator, 1 / 16, efeitos, COR.burn, "burn");
  return 0;
}

/**
 * Início do turno: sleep/freeze/para.
 * @returns {{ pulou: boolean, motivo?: string }}
 */
export function processarInicioTurno(ator, efeitos, rng = Math.random) {
  if (!ator || ator.morto || ator.hp <= 0) return { pulou: true, motivo: "morto" };

  // Sono de campo (ninho) sem status major — passa o turno e acorda na luta.
  if (ator.status !== STATUS.sleep && (ator.sonoNatural || (ator.dormindo || 0) > 0)) {
    ator.sonoNatural = false;
    ator.dormindo = 0;
    if (efeitos?.flutuar) efeitos.flutuar(ator, "dormindo", COR.sleep);
    notar(efeitos, { tipo: "status", alvo: ator, status: "sleep", skip: true });
    return { pulou: true, motivo: "sleep" };
  }

  if (ator.status === STATUS.sleep) {
    if ((ator.statusTurnos | 0) <= 0) {
      limparStatus(ator);
      if (efeitos?.flutuar) efeitos.flutuar(ator, "acordou", "#c4b5fd");
      notar(efeitos, { tipo: "status", alvo: ator, status: "wake" });
      return { pulou: false };
    }
    ator.statusTurnos = Math.max(0, (ator.statusTurnos | 0) - 1);
    if (efeitos?.flutuar) efeitos.flutuar(ator, "dormindo", COR.sleep);
    notar(efeitos, { tipo: "status", alvo: ator, status: "sleep", skip: true });
    return { pulou: true, motivo: "sleep" };
  }

  if (ator.status === STATUS.freeze) {
    if (rng() < 0.2) {
      limparStatus(ator);
      if (efeitos?.flutuar) efeitos.flutuar(ator, "descongelou", COR.freeze);
      notar(efeitos, { tipo: "status", alvo: ator, status: "thaw" });
      return { pulou: false };
    }
    if (efeitos?.flutuar) efeitos.flutuar(ator, "congelado", COR.freeze);
    return { pulou: true, motivo: "freeze" };
  }

  if (ator.status === STATUS.paralysis && rng() < 0.25) {
    if (efeitos?.flutuar) efeitos.flutuar(ator, "paralisado", COR.paralysis);
    notar(efeitos, { tipo: "status", alvo: ator, status: "paralysis", skip: true });
    return { pulou: true, motivo: "paralysis" };
  }

  // Confusão: 50% se machuca e perde o turno.
  if (estaConfuso(ator)) {
    if ((ator.confusaoTurnos | 0) <= 0) {
      limparConfusao(ator);
      if (efeitos?.flutuar) efeitos.flutuar(ator, "sã", COR.confusion);
      return { pulou: false };
    }
    if (rng() < 0.5) {
      if (efeitos?.flutuar) efeitos.flutuar(ator, "confuso!", COR.confusion);
      aplicarDanoConfusao(ator, efeitos);
      // Duração cai no residualTurno (evita tick duplo no mesmo turno).
      notar(efeitos, { tipo: "status", alvo: ator, status: VOLATIL.confusion, skip: true });
      return { pulou: true, motivo: "confusion" };
    }
  }

  return { pulou: false };
}

/**
 * Tempo real: chips de poison/burn, wake sleep, thaw freeze.
 * @param {"real"|"turnos"} modo
 */
export function tickStatus(ator, agora, efeitos, modo = "real") {
  if (!ator || ator.morto || ator.capturado || ator.hp <= 0) {
    limparConfusao(ator);
    return;
  }
  if (modo === "turnos") return;

  if (estaConfuso(ator)) {
    if (ator.confusaoAte < 0) ator.confusaoAte = agora + 5 + Math.random() * 3;
    else if ((ator.confusaoAte || 0) > 0 && agora >= ator.confusaoAte) {
      limparConfusao(ator);
      if (efeitos?.flutuar) efeitos.flutuar(ator, "sã", COR.confusion);
    }
  }

  if (ator.status === STATUS.sleep) {
    if ((ator.dormindo || 0) <= 0) {
      limparStatus(ator);
      if (efeitos?.flutuar) efeitos.flutuar(ator, "acordou", "#c4b5fd");
      notar(efeitos, { tipo: "status", alvo: ator, status: "wake" });
    }
    return;
  }

  if (ator.status === STATUS.freeze) {
    if (!(ator.geloAte > 0)) ator.geloAte = agora + 3;
    if (agora >= ator.geloAte) {
      ator.geloAte = agora + 3;
      if (Math.random() < 0.2) {
        limparStatus(ator);
        if (efeitos?.flutuar) efeitos.flutuar(ator, "descongelou", COR.freeze);
      }
    }
    return;
  }

  if (ator.status === STATUS.poison) {
    if (!(ator.venenoAte > 0)) ator.venenoAte = agora + 4;
    if (agora >= ator.venenoAte) {
      ator.venenoAte = agora + 4;
      danoResidual(ator, 1 / 8, efeitos, COR.poison, "poison");
    }
    return;
  }

  if (ator.status === STATUS.burn) {
    if (!(ator.queimaAte > 0)) ator.queimaAte = agora + 4;
    if (agora >= ator.queimaAte) {
      ator.queimaAte = agora + 4;
      danoResidual(ator, 1 / 16, efeitos, COR.burn, "burn");
    }
  }
}
