/** Serializa / hidrata estado de história no save. */

import {
  OPENING_STAGE,
  ROCKET_CLEANUP,
  VIRIDIAN_ROCKET,
  criarHistoriaState,
  criarOpeningState,
} from "./flags.js";
import { cameraEventoAtiva } from "./cameraEvento.js";

/** @type {() => object} */
let obterEstado = null;

/** Evita ciclo com jogo/estado.js — registrar no boot. */
export function registrarEstadoHistoria(fn) {
  obterEstado = fn;
}

function est() {
  if (!obterEstado) throw new Error("historia: estado não registrado");
  return obterEstado();
}

export function historiaPodeSalvar() {
  const e = obterEstado?.();
  return !cameraEventoAtiva() && !e?.historia?.cinemaAtiva && !e?.historia?.batalhaAtiva;
}

export function serializarHistoria() {
  const h = est().historia || criarHistoriaState();
  const op = h.opening || {};
  return {
    opening: {
      ...criarOpeningState(),
      ...op,
      active: !!op.active,
      stage: op.stage || OPENING_STAGE.COMPLETE,
      claimedLabStarters: [...(op.claimedLabStarters || [])],
    },
    rocketCleanupQuestStatus: h.rocketCleanupQuestStatus || ROCKET_CLEANUP.IDLE,
    rocketCleanupTurnedIn: [...(h.rocketCleanupTurnedIn || [])],
    discoveredWarehouses: [...(h.discoveredWarehouses || [])],
    clearedWarehouses: [...(h.clearedWarehouses || [])],
    unlockedEntrances: [...(h.unlockedEntrances || [])],
    warehouseGuardsDefeated: [...(h.warehouseGuardsDefeated || [])],
    viridianRocketScene: h.viridianRocketScene || VIRIDIAN_ROCKET.IDLE,
  };
}

export function hidratarHistoria(bruto, { partyLen = 0 } = {}) {
  const e = est();
  const base = criarHistoriaState();
  if (!bruto || typeof bruto !== "object") {
    if (partyLen > 0) {
      base.opening = {
        ...criarOpeningState(),
        active: false,
        stage: OPENING_STAGE.LEGACY,
      };
    }
    e.historia = base;
    return;
  }
  const op = bruto.opening || {};
  const stage = Object.values(OPENING_STAGE).includes(op.stage) ? op.stage : OPENING_STAGE.VISIT_LAB;
  base.opening = {
    ...criarOpeningState(),
    ...op,
    active: op.active !== false && stage !== OPENING_STAGE.COMPLETE && stage !== OPENING_STAGE.LEGACY,
    stage,
    // Cena interrompida recomeça do início: fases são efêmeras.
    encounterPhase: null,
    trioCinemaPhase: null,
    claimedLabStarters: Array.isArray(op.claimedLabStarters) ? [...op.claimedLabStarters] : [],
  };
  // Saves antigos que pararam no meio da batalha voltam para a escolha na rota.
  if (stage === OPENING_STAGE.RESCUE_BATTLE && partyLen === 0) {
    base.opening.stage = OPENING_STAGE.RESCUE_ROUTE;
  }
  if (
    base.opening.stage === OPENING_STAGE.COMPLETE ||
    base.opening.stage === OPENING_STAGE.LEGACY
  ) {
    base.opening.active = false;
  }
  base.rocketCleanupQuestStatus = bruto.rocketCleanupQuestStatus || ROCKET_CLEANUP.IDLE;
  base.rocketCleanupTurnedIn = Array.isArray(bruto.rocketCleanupTurnedIn)
    ? [...bruto.rocketCleanupTurnedIn]
    : [];
  base.discoveredWarehouses = Array.isArray(bruto.discoveredWarehouses)
    ? [...bruto.discoveredWarehouses]
    : [];
  base.clearedWarehouses = Array.isArray(bruto.clearedWarehouses)
    ? [...bruto.clearedWarehouses]
    : [];
  base.unlockedEntrances = Array.isArray(bruto.unlockedEntrances)
    ? [...bruto.unlockedEntrances]
    : [];
  base.warehouseGuardsDefeated = Array.isArray(bruto.warehouseGuardsDefeated)
    ? [...bruto.warehouseGuardsDefeated]
    : [];
  base.viridianRocketScene = bruto.viridianRocketScene || VIRIDIAN_ROCKET.IDLE;
  e.historia = base;
}

export function garantirHistoria() {
  const e = est();
  if (!e.historia) e.historia = criarHistoriaState();
  return e.historia;
}
