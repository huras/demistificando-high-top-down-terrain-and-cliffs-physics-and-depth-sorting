/** Tick unificado da história. */

import { estado } from "../jogo/estado.js";
import { t } from "../jogo/i18n.js";
import { garantirHistoria, registrarEstadoHistoria, hidratarHistoria } from "./persistencia.js";
import { historiaTravaMovimento } from "./travas.js";
import { tickOpening, interagirAtorOpening } from "./opening/flow.js";
import { garantirGuardsWarehouses, garantirJennyViridian, interagirGuard } from "./warehouses/guards.js";
import { falarJenny } from "./warehouses/quest.js";
import { checarSaidaArmazem, interagirTrainerArmazem, promptArmazem, tentarEntrarArmazem } from "./warehouses/entrar.js";
import { tickOverhearViridian } from "./warehouses/overhear.js";
import { atorScriptadoPerto, tickAtoresScriptados } from "./atoresScriptados.js";
import { tickCenas } from "./roteiro.js";

let bootFeito = false;

/**
 * @param {object | null} [bruto] blob do save do slot ativo (null = novo jogo)
 */
export function bootHistoria(bruto = null) {
  registrarEstadoHistoria(() => estado);
  if (bruto?.historia) {
    hidratarHistoria(bruto.historia, { partyLen: (bruto.party || []).length });
  } else {
    garantirHistoria();
  }
  garantirGuardsWarehouses();
  garantirJennyViridian();
  bootFeito = true;
}

export function tickHistoria(corpo, dt) {
  if (!bootFeito) bootHistoria();
  garantirHistoria();
  if (!estado.painel && !estado.menuAberto) tickCenas(dt);
  tickAtoresScriptados(dt);
  tickOpening(corpo, dt);
  if (!estado.interior) {
    garantirGuardsWarehouses();
    tickOverhearViridian(corpo, dt);
  } else if (estado.interior.papel === "armazem") {
    checarSaidaArmazem(corpo);
  }
}

export function historiaBloqueiaMovimento() {
  return historiaTravaMovimento();
}

/**
 * Interação E/R com atores de história.
 * @param {object} corpo
 */
export function interagirHistoria(corpo) {
  const ator = atorScriptadoPerto(corpo.x, corpo.y, 1.8);
  if (!ator) {
    if (promptArmazem(corpo)?.entrar) return tentarEntrarArmazem(corpo);
    return false;
  }
  if (ator.role === "officerJenny") return falarJenny();
  if (ator.role?.startsWith("guard")) return interagirGuard(ator);
  if (ator.role === "warehouseTrainer") return interagirTrainerArmazem(ator);
  if (ator.openingActor) return interagirAtorOpening(ator);
  return false;
}

export function promptHistoria(corpo) {
  const ator = atorScriptadoPerto(corpo.x, corpo.y, 1.8);
  if (ator) {
    return { rotulo: t("historia.opening.prompt.falar"), tecla: "e", ator };
  }
  return promptArmazem(corpo);
}
