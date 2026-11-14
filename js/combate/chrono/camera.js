/**
 * Câmera Chrono no OW: órbita no mid da luta (mesmo MMB/yaw do overworld).
 * Engate começa no flanco natural; entrada/saída interpolam; yaw OW volta ao sair.
 */
import {
  ALTURA_BLOCO,
  CAMERA3D_ALTURA,
  CAMERA3D_PITCH_MAX,
  CAMERA3D_PITCH_MIN,
  CHRONO,
} from "../../config.js";
import { aplicarProjecao, yawDeCameraThree } from "../../render/3d/camera3d.js";
import { primeiroTiro } from "../../pokemon/combate/projeteis.js";
import { CAM_CHRONO } from "../cameraTurno.js";
import { observarTiro, poseDisparo, poseImpacto } from "../impacto.js";
import { enquadramentoTurno } from "../turnos.js";

/** @type {"off"|"luta"|"saida"} */
let modo = "off";
/** Eixo de enfrentamento travado no início (foe − party). */
let faceX = 1;
let faceY = 0;
let facePronta = false;
/** Flanco inicial: +1 = (−faceY, faceX), −1 = oposto. Só semente do yaw. */
let ladoSinal = 1;
let zoomAtual = 1;
/** Yaw do overworld antes do Chrono (restaurado na saída). */
let yawAntes = NaN;
/** Yaw de luta já germinado a partir do flanco (MMB mexe a partir daí). */
let yawLutaPronto = false;
let saidaT = 0;
/** Tempo desde o engate — entrada usa lerp mais lento. */
let entradaT = 0;

const look = { x: 0, y: 0, z: 0 };
const cam = { x: 0, y: 0, z: 0 };

function resetTotal() {
  modo = "off";
  facePronta = false;
  faceX = 1;
  faceY = 0;
  ladoSinal = 1;
  zoomAtual = 1;
  yawAntes = NaN;
  yawLutaPronto = false;
  saidaT = 0;
  entradaT = 0;
}

/**
 * Encerra a luta: inicia blend de volta ao yaw/órbita do overworld.
 * Sem sessão, `aplicarCameraChrono` ainda precisa rodar até a saída terminar.
 */
export function limparCameraChrono() {
  if (modo === "luta") {
    modo = "saida";
    saidaT = 0;
    facePronta = false;
    zoomAtual = 1;
    return;
  }
  resetTotal();
}

function elevDe(ator) {
  return ((ator?.elevacao ?? ator?.z ?? 0) + (ator?.hopLift || 0)) * ALTURA_BLOCO;
}

function vivoCampo(ator) {
  return !!(ator && !ator.morto && !ator.capturado && (ator.hp == null || ator.hp > 0));
}

function primeiroVivo(lista) {
  if (!lista) return null;
  for (let i = 0; i < lista.length; i++) {
    if (vivoCampo(lista[i])) return lista[i];
  }
  return null;
}

function poseDoQuadro() {
  const impacto = poseImpacto();
  if (impacto) return impacto;
  const tiro = primeiroTiro();
  if (tiro) {
    observarTiro(tiro);
    const disparo = poseDisparo();
    if (disparo) return disparo;
  }
  return enquadramentoTurno();
}

function normalizar(dx, dy) {
  const len = Math.hypot(dx, dy);
  if (len < 1e-4) return { x: 1, y: 0, len: 0 };
  return { x: dx / len, y: dy / len, len };
}

/**
 * Trava face + flanco. `camPos` = posição Three da câmera OW no engate (x/z mundo).
 * @param {object|null} party
 * @param {object|null} foe
 * @param {object|null} sess
 * @param {{ x?: number, z?: number }|null} [camPos]
 */
function travarFace(party, foe, sess, camPos = null) {
  if (facePronta) return;
  let dx = 0;
  let dy = 0;
  if (party && foe) {
    dx = foe.x - party.x;
    dy = foe.y - party.y;
  } else if (sess) {
    const ox = sess.origemX ?? 0;
    const oy = sess.origemY ?? 0;
    if (party) {
      dx = ox - party.x;
      dy = oy - party.y;
    } else if (foe) {
      dx = foe.x - ox;
      dy = foe.y - oy;
    }
  }
  const n = normalizar(dx, dy);
  faceX = n.x;
  faceY = n.y;

  const px = party?.x ?? foe?.x ?? 0;
  const py = party?.y ?? foe?.y ?? 0;
  const fx = foe?.x ?? px + faceX * 4;
  const fy = foe?.y ?? py + faceY * 4;
  const midX = (px + fx) * 0.5;
  const midZ = (py + fy) * 0.5;

  let cx = midX;
  let cz = midZ;
  if (camPos && Number.isFinite(camPos.x) && Number.isFinite(camPos.z)) {
    cx = camPos.x;
    cz = camPos.z;
  } else if (Number.isFinite(yawAntes)) {
    // Sem pos: estima o lado da órbita OW (cam atrás no yaw).
    cx = midX + Math.sin(yawAntes);
    cz = midZ + Math.cos(yawAntes);
  }
  // Lateral canônica (+): (−faceY, faceX). Mantém o flanco onde a cam já estava.
  const lx = -faceY;
  const ly = faceX;
  const dot = (cx - midX) * lx + (cz - midZ) * ly;
  ladoSinal = dot >= 0 ? 1 : -1;

  facePronta = true;
}

function zoomAlvoDaPose(pose) {
  if (!pose) return 1;
  if (pose.tipo === "impacto") return CHRONO.CAM_ZOOM_IMPACTO ?? CAM_CHRONO.zoomImpacto;
  if (pose.tipo === "tiro") return CHRONO.CAM_ZOOM_TIRO ?? CAM_CHRONO.zoomTiro;
  if (pose.perto || pose.tipo === "foco") return CHRONO.CAM_ZOOM_FOCO ?? CAM_CHRONO.zoomFoco;
  return 1;
}

/** Yaw OW-compatível do flanco travado: cam = mid + (sin yaw, cos yaw) * dist. */
function yawDoFlanco() {
  const sinal = ladoSinal >= 0 ? 1 : -1;
  const lx = -faceY * sinal;
  const ly = faceX * sinal;
  return Math.atan2(lx, ly);
}

/**
 * Órbita no mid da luta via `camera3d.yaw` (MMB igual ao OW).
 * Altura/zoom Chrono; yaw germinado no flanco do engate.
 */
function destinoLateral(party, foe, pose, dt, camera3d) {
  const cfgLado = CHRONO.CAM_LADO ?? CAM_CHRONO.lado;
  const cfgAlt = CHRONO.CAM_ALTURA ?? CAM_CHRONO.altura;
  const cfgOlhar = CHRONO.CAM_OLHAR_Y ?? CAM_CHRONO.olharY;
  const porSep = CHRONO.CAM_LADO_POR_SEP ?? CAM_CHRONO.ladoPorSep;

  const px = party?.x ?? foe?.x ?? 0;
  const py = party?.y ?? foe?.y ?? 0;
  const fx = foe?.x ?? px + faceX * 4;
  const fy = foe?.y ?? py + faceY * 4;

  const midX = (px + fx) * 0.5;
  const midZ = (py + fy) * 0.5;
  const midY = (elevDe(party) + elevDe(foe || party)) * 0.5 + cfgOlhar;

  const sep = Math.max(
    CAM_CHRONO.sepMin,
    Math.abs((fx - px) * faceX + (fy - py) * faceY),
  );

  const alvoZoom = zoomAlvoDaPose(pose);
  const kZoom = 1 - Math.exp(-(CAM_CHRONO.zoomLerp || 7.5) * Math.max(0, dt));
  zoomAtual += (alvoZoom - zoomAtual) * kZoom;

  const dist = (cfgLado + sep * porSep) * zoomAtual;
  const yaw = Number.isFinite(camera3d?.yaw) ? camera3d.yaw : yawDoFlanco();
  const sinY = Math.sin(yaw);
  const cosY = Math.cos(yaw);

  cam.x = midX + sinY * dist;
  cam.y = midY + cfgAlt - cfgOlhar;
  cam.z = midZ + cosY * dist;
  look.x = midX;
  look.y = midY;
  look.z = midZ;
}

/** Destino de órbita OW com o yaw salvo (mesma convenção de poseOrbita). */
function destinoOrbitaOw(camera3d, corpo) {
  const elev = corpo?.elevacao ?? corpo?.z ?? 0;
  const tx = corpo?.x ?? look.x;
  const tz = corpo?.y ?? look.z;
  const tyBase = elev * ALTURA_BLOCO + (camera3d.alturaPivo || 1);
  const yaw = Number.isFinite(yawAntes) ? yawAntes : camera3d.yaw || 0;
  let pitch = Number.isFinite(camera3d.pitchOrbita) ? camera3d.pitchOrbita : 0;
  pitch = Math.max(CAMERA3D_PITCH_MIN, Math.min(CAMERA3D_PITCH_MAX, pitch));
  const dist = Math.max(0.5, camera3d.distancia || 12);
  const cosP = Math.cos(pitch);
  const sinP = Math.sin(pitch);
  const sinY = Math.sin(yaw);
  const cosY = Math.cos(yaw);
  const alturaOmbro = CAMERA3D_ALTURA * 0.35;
  const olharCima = sinP < 0 ? -sinP * dist : 0;
  const olharBaixo = sinP > 0 ? sinP * dist : 0;
  const distH = dist * Math.max(0.15, cosP);

  cam.x = tx + sinY * distH;
  cam.y = tyBase + alturaOmbro + olharBaixo;
  cam.z = tz + cosY * distH;
  look.x = tx;
  look.y = tyBase + olharCima;
  look.z = tz;
}

function taxaLerp(passo, luta) {
  const entrada = CHRONO.CAM_ENTRADA_LERP ?? CAM_CHRONO.entradaLerp ?? 4.2;
  const saida = CHRONO.CAM_SAIDA_LERP ?? CAM_CHRONO.saidaLerp ?? 5.0;
  const normal = CAM_CHRONO.posLerp || 9;
  const janelaEntrada = CHRONO.CAM_ENTRADA_DUR ?? CAM_CHRONO.entradaDur ?? 0.55;
  let taxa = saida;
  if (luta) taxa = entradaT < janelaEntrada ? entrada : normal;
  return 1 - Math.exp(-taxa * Math.max(0, passo));
}

function aplicarPose(camera3d, passo, luta) {
  if (!camera3d?._pos || !camera3d.cam) return;
  const t = taxaLerp(passo, luta);
  if (!camera3d.pronta) {
    camera3d._pos.set(cam.x, cam.y, cam.z);
    if (camera3d._look) camera3d._look.set(look.x, look.y, look.z);
    camera3d.pronta = true;
  } else {
    camera3d._pos.x += (cam.x - camera3d._pos.x) * t;
    camera3d._pos.y += (cam.y - camera3d._pos.y) * t;
    camera3d._pos.z += (cam.z - camera3d._pos.z) * t;
    if (!camera3d._look) {
      camera3d.cam.lookAt(look.x, look.y, look.z);
    } else {
      camera3d._look.x += (look.x - camera3d._look.x) * t;
      camera3d._look.y += (look.y - camera3d._look.y) * t;
      camera3d._look.z += (look.z - camera3d._look.z) * t;
    }
  }
  camera3d.cam.position.copy(camera3d._pos);
  if (camera3d._look) camera3d.cam.lookAt(camera3d._look);
  else camera3d.cam.lookAt(look.x, look.y, look.z);
  camera3d.cam.updateMatrixWorld(true);
  camera3d.pivo?.set(look.x, look.y, look.z);
  aplicarProjecao(camera3d, passo);
}

/**
 * Sobrescreve a câmera do mundo com órbita Chrono (ou blend de saída).
 * @param {object} camera3d
 * @param {number} dt
 * @param {object|null} sess sessão Chrono ativa (`obterSessaoChrono()`)
 * @param {object|null} [corpo] treinador — necessário na saída pra órbita OW
 * @returns {boolean} true se aplicou (pular seguirAlvo3d).
 */
export function aplicarCameraChrono(camera3d, dt, sess, corpo = null) {
  const passo = Math.min(0.05, dt || 0.016);

  if (sess) {
    if (modo !== "luta") {
      if (Number.isFinite(camera3d?.yaw)) yawAntes = camera3d.yaw;
      facePronta = false;
      yawLutaPronto = false;
      zoomAtual = 1;
      entradaT = 0;
      modo = "luta";
    }
    entradaT += passo;

    const pose = poseDoQuadro();
    const party =
      primeiroVivo(sess.aliados) ||
      (pose?.a && vivoCampo(pose.a) ? pose.a : null) ||
      (pose?.de && pose.de.faccao === "party" ? pose.de : null);
    const foe =
      primeiroVivo(sess.foes) ||
      (pose?.b && vivoCampo(pose.b) ? pose.b : null) ||
      (pose?.para && pose.para.faccao === "selvagem" ? pose.para : null);

    if (!party && !foe) {
      return modo === "saida";
    }

    travarFace(party, foe, sess, camera3d?._pos || camera3d?.cam?.position || null);
    // Semente do yaw no flanco do engate — depois o MMB orbita livre (não sobrescrever).
    if (!yawLutaPronto && camera3d) {
      camera3d.yaw = yawDoFlanco();
      yawLutaPronto = true;
    }
    destinoLateral(party || foe, foe || party, pose, passo, camera3d);
    aplicarPose(camera3d, passo, true);
    return true;
  }

  if (modo === "saida") {
    if (Number.isFinite(yawAntes) && camera3d) camera3d.yaw = yawAntes;
    destinoOrbitaOw(camera3d, corpo);
    aplicarPose(camera3d, passo, false);
    if (camera3d) {
      // Mantém yaw OW durante o blend (não herda o yaw lateral da luta).
      if (Number.isFinite(yawAntes)) camera3d.yaw = yawAntes;
      else camera3d.yaw = yawDeCameraThree(camera3d.cam);
    }

    saidaT += passo;
    const dur = CHRONO.CAM_SAIDA_DUR ?? CAM_CHRONO.saidaDur ?? 0.7;
    const dx = (camera3d?._pos?.x ?? cam.x) - cam.x;
    const dy = (camera3d?._pos?.y ?? cam.y) - cam.y;
    const dz = (camera3d?._pos?.z ?? cam.z) - cam.z;
    const perto = dx * dx + dy * dy + dz * dz < 0.04;
    if (saidaT >= dur || perto) {
      if (camera3d && Number.isFinite(yawAntes)) camera3d.yaw = yawAntes;
      resetTotal();
      return false;
    }
    return true;
  }

  return false;
}

export function cameraChronoAtiva() {
  return modo === "luta" || modo === "saida";
}

/** Face travada do enfrentamento (útil pro fade / debug). */
export function faceCameraChrono() {
  return facePronta && modo === "luta" ? { x: faceX, y: faceY } : null;
}
