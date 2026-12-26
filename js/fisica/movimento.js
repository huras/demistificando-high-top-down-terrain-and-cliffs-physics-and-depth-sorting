import {
  ALTURA_SPRITE_JOGADOR,
  ASA_DELTA_CORRIDA_MUL,
  POKEMON,
  VELOCIDADE_MAX,
  VELOCIDADE_SPRINT,
  VEL_AR_PULO_MUL,
} from "../config.js";
import { conterNoInterior } from "../jogo/pisoInterior.js";
import {
  teclaAgora,
  teclaBaixa,
  teclaEscaladaAgora,
  vetorMovimento,
} from "../entrada/teclado.js";
import {
  atualizarAsaDelta,
  atualizarCorridaAsaDelta,
  estaPlanando,
  tratarInputAsaDelta,
} from "./asaDelta.js";
import { aplicarDeslizeVelocidade } from "./deslizeDisco.js";
import { moverAereo, moverComColisao } from "./colisao.js";
import {
  aplicarCorrenteChao,
  atualizarNado,
  chaoComVado,
  fimPassoChao,
  inicioPassoChao,
  tentarBracada,
  tickFluido,
} from "./agua.js";
import { aplicarMulPalha } from "./palha.js";
import { avaliarVault } from "../construir/cerca/vault.js";
import { atualizarCorrida } from "./corrida.js";
import { ritmoAndar } from "./ritmoAndar.js";
import {
  anexarEscalada,
  atualizarEscalada,
  atualizarMantle,
  soltarEscalada,
  tentarEscalar,
} from "./escalada.js";
import {
  atualizarAereo,
  iniciarPulo,
  iniciarQueda,
  podeIniciarPulo,
  registrarBufferPulo,
} from "./pulo.js";
import { armarTimingTrampolim, tentarTimingTrampolim } from "./trampolim.js";
import { iniciarStamina, regenerarStamina } from "./stamina.js";
import { resolverMovimentoPosMantle } from "./travaInputEscalada.js";
import { atualizarVoo, entrarVoo, estaVoando, sairVoo } from "./voo.js";
import { entradaJogadorSuspensa } from "../cena/modoCena.js";
import { combateChronoSeguraEntrada } from "../combate/chrono/sessao.js";

export function criarCorpo(spawn) {
  const corpo = {
    x: spawn.x,
    y: spawn.y,
    z: spawn.z,
    elevacao: spawn.z,
    vx: 0,
    vy: 0,
    vz: 0,
    dirX: 0,
    dirY: 1,
    facing: 0,
    noChao: true,
    pulando: false,
    planando: false,
    escalando: false,
    voando: false,
    nadando: false,
    /** Usado pelo nado: metade do corpo fica fora d'água. */
    alturaCorpo: ALTURA_SPRITE_JOGADOR,
    aguaSegura: null,
    afogandoT: 0,
    aguaProf: 0,
    aguaCaindo: 0,
    pulo: null,
    escalada: null,
    mantle: null,
    travaEscalada: null,
    travaPosMantle: null,
    hopLift: 0,
    puloCortado: false,
    segurarPulo: false,
    coyoteT: 0,
    puloBufferT: 0,
    tempoAr: 0,
    _glideTempo: 0,
    _glideYaw: 0,
    _glideBank: 0,
    ancora: true,
    acao: "parado",
    animT: 0,
    andando: false,
    correndo: false,
    stamina: 0,
    staminaMax: 0,
  };
  iniciarStamina(corpo);
  return corpo;
}

/**
 * Pipeline de locomoção com vetor externo (teclado ou passeio).
 * opts: correndo, apertouPulo, querEscalar, podeSoltarEscala, autoEscalar, desceAsa
 */
export function atualizarMovimentoDirecionado(corpo, dxIn, dyIn, dt, opts = {}) {
  tickFluido(corpo, dt);
  let dx = dxIn;
  let dy = dyIn;
  const apertouPulo = !!opts.apertouPulo;
  const querEscalar = !!opts.querEscalar;
  const podeSoltarEscala = opts.podeSoltarEscala !== false;
  const autoEscalar = !!opts.autoEscalar;
  const desceAsa = !!opts.desceAsa;
  const sobeVoo = !!opts.sobeVoo;
  const forcarCorrida = !!opts.correndo;

  if (estaVoando(corpo)) {
    if (dx !== 0 || dy !== 0) {
      if (dx !== 0) corpo.dirX = Math.sign(dx);
      if (dy !== 0) corpo.dirY = Math.sign(dy);
      if (dx !== 0 && dy === 0) corpo.dirY = 0;
      if (dy !== 0 && dx === 0) corpo.dirX = 0;
      corpo.facing = facingDeDir(corpo.dirX || dx, corpo.dirY || dy);
    }
    corpo.correndo = forcarCorrida;
    const velVoo =
      (corpo.correndo ? VELOCIDADE_MAX * ASA_DELTA_CORRIDA_MUL : VELOCIDADE_MAX) *
      mulGraca(corpo);
    const aindaVoo = atualizarVoo(corpo, dx, dy, sobeVoo, desceAsa, dt, velVoo);
    if (aindaVoo && corpo.correndo && desceAsa) corpo.acao = "voando sprint+desce";
    else if (aindaVoo && corpo.correndo) corpo.acao = "voando sprint";
    else if (aindaVoo && desceAsa) corpo.acao = "voando desce";
    conterNoInterior(corpo);
    regenerarStamina(corpo, dt);
    return;
  }

  // —— Mantle: arco pro topo (bloqueia resto do input) ——
  if (corpo.mantle) {
    const ainda = atualizarMantle(corpo, dt);
    corpo.andando = false;
    if (ainda) return;
  }

  // —— Escalando: WASD na face; Space/E soltam só se permitido ——
  if (corpo.escalando && corpo.escalada) {
    if (podeSoltarEscala && (apertouPulo || querEscalar)) {
      soltarEscalada(corpo, {
        impulso: true,
        motivo: querEscalar ? "escala" : "space",
      });
    } else {
      corpo.hopLift = atualizarEscalada(corpo, dt, dx, dy);
      if (corpo.escalando || corpo.mantle) {
        corpo.andando = false;
        corpo.vx = 0;
        corpo.vy = 0;
        if (dx !== 0 || dy !== 0) corpo.animT += dt;
        return;
      }
    }
  }

  // pós-mantle: tecla segurada → dentro do platô até soltar
  if (!corpo.escalando) {
    ({ dx, dy } = resolverMovimentoPosMantle(corpo, dx, dy));
  }

  if (corpo.puloBufferT > 0) corpo.puloBufferT = Math.max(0, corpo.puloBufferT - dt);

  registrarBufferPulo(corpo, apertouPulo);

  // Space: chão = hop Mario; nado = braçada; 2º toque no ar = asa-delta
  if (corpo.nadando && apertouPulo) {
    tentarBracada(corpo);
  } else if (estaPlanando(corpo)) {
    tratarInputAsaDelta(corpo, apertouPulo);
  } else if (tentarTimingTrampolim(corpo, apertouPulo)) {
    // 3× vira 6× na janela do chapéu
  } else if ((apertouPulo || corpo.puloBufferT > 0) && podeIniciarPulo(corpo)) {
    iniciarPulo(corpo);
  } else if (apertouPulo && !corpo.noChao && !corpo.nadando) {
    if (!armarTimingTrampolim(corpo)) tratarInputAsaDelta(corpo, true);
  }

  // E: gruda na face (auto-escala só em colisão / ar — ver abaixo)
  if (querEscalar && !corpo.escalando) {
    const res = tentarEscalar(corpo);
    if (res?.ok) {
      anexarEscalada(corpo, res, dx, dy);
      corpo.hopLift = atualizarEscalada(corpo, 0, dx, dy);
      return;
    }
    corpo.acao = res?.motivo ? `escala bloqueada (${res.motivo})` : "escala bloqueada";
  }

  if (dx !== 0 || dy !== 0) {
    if (dx !== 0) corpo.dirX = Math.sign(dx);
    if (dy !== 0) corpo.dirY = Math.sign(dy);
    if (dx !== 0 && dy === 0) corpo.dirY = 0;
    if (dy !== 0 && dx === 0) corpo.dirX = 0;
    corpo.facing = facingDeDir(corpo.dirX || dx, corpo.dirY || dy);
  }

  const planando = estaPlanando(corpo);
  corpo.correndo =
    forcarCorrida &&
    !corpo.escalando &&
    !corpo.mantle &&
    (planando || (corpo.noChao && (dx !== 0 || dy !== 0)));

  if (corpo.nadando && !corpo.escalando && !corpo.voando) {
    atualizarNado(corpo, dx, dy, dt);
    return;
  }

  if (corpo.noChao) atualizarNoChao(corpo, dx, dy, dt, autoEscalar);
  else {
    if (!planando) corpo.correndo = false;
    atualizarNoAr(corpo, dx, dy, dt, desceAsa, forcarCorrida);
    if (autoEscalar && !corpo.escalando && !corpo.mantle) {
      const res = tentarEscalar(corpo);
      if (res?.ok) {
        anexarEscalada(corpo, res, dx, dy);
        corpo.hopLift = atualizarEscalada(corpo, 0, dx, dy);
      }
    }
  }

  conterNoInterior(corpo);
  regenerarStamina(corpo, dt);
}

export function atualizarMovimento(corpo, dt) {
  if (entradaJogadorSuspensa() || combateChronoSeguraEntrada()) {
    tickFluido(corpo, dt);
    simularSemInput(corpo, dt);
    return;
  }
  let { dx, dy } = vetorMovimento();

  // Fly-ride: mantém voo sustentado (cruzeiro fino fica em tickRide).
  if (corpo.rideAtivo && corpo.rideModo === "fly") {
    corpo.nadando = false;
    if (!estaVoando(corpo)) entrarVoo(corpo);
  }

  // F: toggle fly (não drena stamina). Bloqueado enquanto montado.
  if (teclaAgora("KeyF") && !corpo.rideAtivo) {
    if (estaVoando(corpo)) sairVoo(corpo, { pousar: false });
    else {
      corpo.nadando = false;
      entrarVoo(corpo);
    }
  }

  const shift = teclaBaixa("ShiftLeft") || teclaBaixa("ShiftRight");
  const sobe = teclaBaixa("Space");
  const desce = teclaBaixa("ControlLeft");
  // Marca controle manual de altitude no fly-ride (Space/Ctrl).
  if (corpo.rideAtivo && corpo.rideModo === "fly") {
    corpo._rideFlyManual = sobe || desce;
  } else if (corpo._rideFlyManual) {
    delete corpo._rideFlyManual;
  }

  atualizarMovimentoDirecionado(corpo, dx, dy, dt, {
    correndo: shift,
    apertouPulo: teclaAgora("Space"),
    querEscalar: teclaEscaladaAgora(),
    podeSoltarEscala: true,
    sobeVoo: sobe,
    desceAsa: desce,
  });
}

function simularSemInput(corpo, dt) {
  if (estaVoando(corpo)) {
    corpo.correndo = false;
    atualizarVoo(corpo, 0, 0, false, false, dt, VELOCIDADE_MAX * mulGraca(corpo));
    regenerarStamina(corpo, dt);
    return;
  }

  if (corpo.mantle) {
    const ainda = atualizarMantle(corpo, dt);
    corpo.andando = false;
    if (ainda) return;
  }

  if (corpo.escalando && corpo.escalada) {
    corpo.hopLift = atualizarEscalada(corpo, dt, 0, 0);
    if (corpo.escalando || corpo.mantle) {
      corpo.andando = false;
      corpo.vx = 0;
      corpo.vy = 0;
      return;
    }
  }

  let dx = 0;
  let dy = 0;
  if (!corpo.escalando) {
    ({ dx, dy } = resolverMovimentoPosMantle(corpo, dx, dy));
  }
  if (corpo.puloBufferT > 0) corpo.puloBufferT = Math.max(0, corpo.puloBufferT - dt);
  corpo.correndo = false;

  if (corpo.nadando && !corpo.escalando && !corpo.voando) {
    atualizarNado(corpo, dx, dy, dt);
    return;
  }

  if (corpo.noChao) atualizarNoChao(corpo, dx, dy, dt, false);
  else atualizarNoAr(corpo, dx, dy, dt, false);
  regenerarStamina(corpo, dt);
}

function atualizarNoChao(corpo, dx, dy, dt, autoEscalar = false) {
  corpo.planando = false;
  corpo.tempoAr = 0;
  const mulForca = Number(corpo.forcaVelMul);
  const velMax = velMaxNoChao(corpo, corpo.correndo, mulForca);
  const fase = inicioPassoChao(corpo, velMax);
  if (fase === "nado") {
    atualizarNado(corpo, dx, dy, dt);
    return;
  }
  if (fase === "queda") {
    iniciarQueda(corpo);
    atualizarAereo(corpo, dt);
    corpo.andando = false;
    corpo.correndo = false;
    return;
  }

  aplicarMulPalha(corpo);
  const vel = corpo._velAgua ?? velMax;
  const comCorrente = aplicarCorrenteChao(corpo, dx, dy, dt);
  const movendo =
    comCorrente == null
      ? atualizarCorrida(corpo, dx, dy, dt, true, vel)
      : comCorrente;
  const passoX = corpo.vx * dt;
  const passoY = corpo.vy * dt;
  let novo = moverComColisao(corpo, passoX, passoY, "andar");

  if ((novo.bloqueouX || novo.bloqueouY) && (passoX || passoY)) {
    const tx = corpo.x + Math.sign(passoX || corpo.vx || 0) * 0.85;
    const ty = corpo.y + Math.sign(passoY || corpo.vy || 0) * 0.85;
    const vault = avaliarVault(corpo, tx, ty);
    if (vault.vault && Number.isFinite(vault.landX)) {
      novo = {
        x: vault.landX,
        y: vault.landY,
        bloqueouX: false,
        bloqueouY: false,
        deslizou: false,
        vault: true,
        n: 0,
      };
      corpo.vz = Math.max(corpo.vz || 0, 4.2);
      corpo.hopLift = Math.max(corpo.hopLift || 0, 0.45);
    }
  }

  if (!novo.vault) aplicarDeslizeVelocidade(corpo, novo);
  if (novo.bloqueouX && !novo.deslizou) corpo.vx = 0;
  if (novo.bloqueouY && !novo.deslizou) corpo.vy = 0;

  corpo.x = novo.x;
  corpo.y = novo.y;

  // Parede na frente: tenta grudar (passeio / stress test).
  if (autoEscalar && (novo.bloqueouX || novo.bloqueouY) && !corpo.escalando) {
    const res = tentarEscalar(corpo);
    if (res?.ok) {
      anexarEscalada(corpo, res, dx, dy);
      corpo.hopLift = atualizarEscalada(corpo, 0, dx, dy);
      return;
    }
  }

  const depois = fimPassoChao(corpo);
  if (depois === "nado") {
    atualizarNado(corpo, dx, dy, dt);
    return;
  }

  const zChao = chaoComVado(corpo.x, corpo.y, corpo.z);

  if (zChao <= 0 || zChao < corpo.z - 1e-3) {
    iniciarQueda(corpo);
    corpo.elevacao = corpo.z;
    atualizarAereo(corpo, dt);
    corpo.andando = false;
    corpo.correndo = false;
    return;
  }

  corpo.z = zChao;
  corpo.elevacao = zChao;
  corpo.hopLift = 0;
  corpo.vz = 0;

  corpo.andando = movendo && (dx !== 0 || dy !== 0);
  if (corpo.andando) {
    corpo.animT += dt * ritmoAndar(Math.hypot(corpo.vx, corpo.vy), VELOCIDADE_MAX);
  }
  if (corpo.aguaProf > 0.15) {
    corpo.correndo = false;
    corpo.acao = corpo.andando ? "vadeando" : "vado";
  } else if (corpo.andando) {
    corpo.acao = corpo.correndo ? "sprint" : "correndo";
  } else if (
    !corpo.acao.startsWith("escala") &&
    !corpo.acao.startsWith("pousou") &&
    !corpo.acao.startsWith("mantle") &&
    !corpo.acao.startsWith("soltou") &&
    !corpo.acao.startsWith("desceu") &&
    !corpo.acao.startsWith("stamina")
  ) {
    corpo.acao = "parado";
  }
}

function velMaxNoChao(corpo, correndo, mulForca = Number(corpo.forcaVelMul)) {
  let velBase = correndo ? VELOCIDADE_SPRINT : VELOCIDADE_MAX;
  if (corpo.simbioseAtivo && correndo) velBase = VELOCIDADE_MAX * 1.7;
  return velBase * (Number.isFinite(mulForca) && mulForca > 0 ? mulForca : 1) * mulGraca(corpo);
}

function atualizarNoAr(corpo, dx, dy, dt, desceAsa = false, correndo = false) {
  const planando = estaPlanando(corpo);
  if (planando) {
    atualizarCorridaAsaDelta(corpo, dx, dy, dt, corpo.correndo);
  } else {
    corpo.correndo = false;
    atualizarCorrida(corpo, dx, dy, dt, false, velMaxNoChao(corpo, correndo) * VEL_AR_PULO_MUL);
  }

  const passoX = corpo.vx * dt;
  const passoY = corpo.vy * dt;
  const pos = moverAereo(corpo, passoX, passoY, corpo.elevacao);

  if (pos.bloqueouX) corpo.vx = 0;
  if (pos.bloqueouY) corpo.vy = 0;

  corpo.x = pos.x;
  corpo.y = pos.y;

  if (planando) {
    atualizarAsaDelta(corpo, dt, desceAsa);
  } else {
    atualizarAereo(corpo, dt);
  }

  corpo.andando = false;
  if (Math.hypot(corpo.vx, corpo.vy) > 0.4) corpo.animT += dt * 0.6;
}

function mulGraca(corpo) {
  return (corpo?.gracaEncontro || 0) > 0 ? POKEMON.MUL_VEL_GRACA : 1;
}

function facingDeDir(dx, dy) {
  if (Math.abs(dx) > Math.abs(dy)) return dx < 0 ? 1 : 2;
  return dy < 0 ? 3 : 0;
}
