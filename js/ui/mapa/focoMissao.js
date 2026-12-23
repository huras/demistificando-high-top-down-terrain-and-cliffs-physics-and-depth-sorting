/**
 * Minimap à la BOTW: quando surge um marcador de missão novo, a vista desliza
 * até ele, segura um instante e volta para o jogador.
 */

import { pinMissaoAtiva } from "../../quests/pins.js";

const IDA_MS = 900;
const PAUSA_MS = 1500;
const VOLTA_MS = 900;
const TOTAL_MS = IDA_MS + PAUSA_MS + VOLTA_MS;
/** Ao carregar o save o marcador já existe: não é "novo". */
const CARENCIA_INICIAL_MS = 2500;
/** Um salto maior que isso no mesmo marcador conta como marcador novo. */
const SALTO_NOVO = 40;

let inicio = 0;
let ultimo = null;
let foco = null;

function suave(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function mudouMarcador(pin) {
  if (!pin) return false;
  if (!ultimo) return true;
  if (pin.questId !== ultimo.questId || pin.kind !== ultimo.kind) return true;
  return Math.hypot(pin.x - ultimo.x, pin.y - ultimo.y) > SALTO_NOVO;
}

/**
 * Centro do minimap neste frame.
 * @param {{ x: number, y: number }} jogador
 * @param {number} agora performance.now()
 */
export function centroMinimap(jogador, agora) {
  if (!inicio) inicio = agora;
  const pin = pinMissaoAtiva();
  const valido = pin && Number.isFinite(pin.x) && Number.isFinite(pin.y);
  if (valido && mudouMarcador(pin) && agora - inicio > CARENCIA_INICIAL_MS) {
    foco = { x: pin.x, y: pin.y, t0: agora };
  }
  ultimo = valido ? { questId: pin.questId, kind: pin.kind, x: pin.x, y: pin.y } : null;
  if (!foco) return jogador;
  const dt = agora - foco.t0;
  if (dt >= TOTAL_MS) {
    foco = null;
    return jogador;
  }
  let k;
  if (dt < IDA_MS) k = suave(dt / IDA_MS);
  else if (dt < IDA_MS + PAUSA_MS) k = 1;
  else k = 1 - suave((dt - IDA_MS - PAUSA_MS) / VOLTA_MS);
  return {
    x: jogador.x + (foco.x - jogador.x) * k,
    y: jogador.y + (foco.y - jogador.y) * k,
  };
}
