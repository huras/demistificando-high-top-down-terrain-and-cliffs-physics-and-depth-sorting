import { ALTURA_BLOCO, USAR_PATCH_DEMO } from "../config.js";
import { SPAWN as SPAWN_DEMO } from "../mundo/mapaDemo.js";
import { SPAWN_PALLET } from "../mundo/regiao/spawnKanto.js";
import { tickPassivo, aplicarNivel } from "./ator.js";
import { tickStatus } from "./combate/status.js";
import { atualizarCaptura } from "./captura.js";
import {
  aplicarDanoLivre,
  impactoProjetil,
  tickConjuracao,
  tickDesmaio,
} from "./combate/executor.js";
import { impactoFx, tickFx } from "./combate/fx/index.js";
import { tickParticulas } from "./combate/particulas.js";
import { atualizarProjeteis } from "./combate/projeteis.js";
import { dadosProntos } from "./dados.js";
import { tocarLevelUp } from "../jogo/som/mundoSfx.js";
import { atualizarDrops, soltarDrop } from "./drops.js";
import { carregarEmocoes, sincronizarEmocaoEstado, tickEmocoes } from "./emocoes.js";
import { ganhoAoDerrotar, NIVEL_MAX, totalParaNivel } from "./experiencia.js";
import { flutuar, tickFlutuantes } from "./flutuantes.js";
import { atoresPerto, montarGrade } from "./grade.js";
import { atualizarRoamSelvagens } from "./ia.js";
import {
  tickGolpesCampo,
  tickPartyCampo,
  tickSonoSelvagem,
  tickWildCampo,
} from "./campo/tickCampo.js";
import {
  atualizarParty,
  iniciarParty,
  listaParty,
  pokemonDeployado,
  pokemonNoCampo,
} from "./party.js";
import { definirCorposAtores } from "../fisica/obstaculos.js";
import { atualizarPopulacao, selvagensAtivos } from "./populacao.js";
import { registrarGuardiaoRemovido } from "./desafioNinho/index.js";
import { tickVisual } from "./sprites.js";
import { tickFxBola } from "../fx/fxBola.js";
import { aoLiberarSom } from "../jogo/audio.js";
import { aquecerGrito, tickGritosAmbiente } from "../jogo/som/gritos.js";
import { markSpeciesSeen } from "../jogo/pokedex/progresso.js";
import { entrarMorte, jogadorMorto } from "../jogo/hud/morte.js";
import { enfileirarEvolucao, tickEvolucaoCinema } from "./evolucaoCinema.js";
import { golpesNoNivel } from "./aprenderGolpe.js";
import {
  enfileirarAprenderGolpe,
  tickAprenderGolpe,
} from "./aprenderGolpeCinema.js";
import { modoChronoCampo } from "../combate/chrono/modo.js";
import { tickContatoChrono } from "../combate/chrono/contato.js";
import { consumirEngateChronoHit } from "../combate/chrono/engateFila.js";
import { tentarEngateChronoPorHit } from "../combate/chrono/tiro.js";
import {
  ligarHooksChrono,
  sessaoChronoAtiva,
  stageSandboxAtivo,
  tickSessaoChrono,
} from "../combate/chrono/sessao.js";
import { estado as estadoJogo } from "../jogo/estado.js";
import { atorOcultoNoOw } from "../combate/stage/park.js";

aoLiberarSom(() => {
  aquecerGrito(pokemonNoCampo());
});

let hooksChronoLigados = false;
/** Corpo físico do jogador (atualizado a cada tick). */
let corpoAtual = null;

function garantirHooksChrono() {
  if (hooksChronoLigados) return;
  hooksChronoLigados = true;
  ligarHooksChrono({
    obterTreinador: () => treinador,
    obterCorpo: () => corpoAtual,
    aplicarIframe: (seg) => {
      treinador.iframe = Math.max(treinador.iframe || 0, seg);
    },
  });
}

/** Efeitos compartilhados (XP/drops/FX) — Chrono e OW. */
export function efeitosPokemon() {
  return efeitos;
}

let agora = 0;
let ligado = false;
const RESPAWN = USAR_PATCH_DEMO ? SPAWN_DEMO : SPAWN_PALLET;

const treinador = {
  faccao: "treinador",
  hp: 120,
  hpMax: 120,
  tipos: [],
  morto: false,
  iframe: 0,
  x: 0,
  y: 0,
  z: 0,
  elevacao: 0,
};

const efeitos = {
  flutuar,
  aoGolpe() {},
  aoImpacto(alvo, tipo, efet) {
    impactoFx(alvo, tipo, efet);
  },
  aoDerrotar(alvo) {
    if (alvo.faccao === "party") {
      // Hurt → atorMorreu; atualizarParty recolhe pela bola via morreuEm (não revive).
      return;
    }
    if (alvo?.guardiaoDesafio) registrarGuardiaoRemovido(alvo);
    if (alvo.faccao !== "selvagem" || alvo.dropou) return;
    alvo.dropou = true;
    soltarDrop(alvo);
    const ganho = ganhoAoDerrotar(alvo.especie.baseExp, alvo.nivel);
    const quem = listaParty();
    for (let i = 0; i < quem.length; i++) {
      const p = quem[i];
      if (!alvo.participantes?.has(p.id)) continue;
      p.exp += ganho;
      flutuar(p, `+${ganho} XP`, "#86efac");
      while (p.nivel < NIVEL_MAX && p.exp >= totalParaNivel(p.nivel + 1, p.crescimento)) {
        aplicarNivel(p, p.nivel + 1);
        flutuar(p, `Nv ${p.nivel}`, "#fde68a");
        tocarLevelUp(p);
        const novos = golpesNoNivel(p.especie, p.nivel);
        for (let g = 0; g < novos.length; g++) {
          enfileirarAprenderGolpe(p, novos[g]);
        }
        enfileirarEvolucao(p);
      }
    }
  },
};

export function definirInvulneravel(ativo) {
  treinador.invulneravel = !!ativo;
  if (!ativo) return;
  treinador.morto = false;
  if (treinador.hp <= 0) treinador.hp = treinador.hpMax;
  treinador.relatorioMorte = null;
}

export function pokemonLigado() {
  return ligado;
}

export function relogioPokemon() {
  return agora;
}

export function obterTreinador() {
  return treinador;
}

export function pontoRespawn() {
  return RESPAWN;
}

/**
 * Flecha do arco no ponto mundo (x,y horizontal; zAltura em unidades Three).
 * Só selvagens. Retorna true se aplicou dano.
 */
export function tentarAcertoFlecha(x, y, zAltura, forca = 1) {
  if (!ligado) return false;
  const perto = atoresPerto(x, y, 0.65);
  let melhor = null;
  let melhorD = 0.65 * 0.65;
  for (let i = 0; i < perto.length; i++) {
    const a = perto[i];
    if (!a || a.faccao !== "selvagem" || a.morto || a.capturado || a.hp <= 0) continue;
    const elev = (a.elevacao ?? a.z ?? 0) * ALTURA_BLOCO + (a.hopLift || 0);
    const centro = elev + 0.55;
    if (Math.abs(zAltura - centro) > 0.85 && Math.abs(zAltura - elev) > 0.85) continue;
    const dx = a.x - x;
    const dy = a.y - y;
    const d2 = dx * dx + dy * dy;
    if (d2 > melhorD) continue;
    melhorD = d2;
    melhor = a;
  }
  if (!melhor) return false;
  const t = Math.min(1, Math.max(0, forca));
  const poder = 28 + Math.round(36 * t);
  const ok = aplicarDanoLivre(treinador, melhor, poder, "normal", "physical", agora, efeitos);
  if (ok) {
    const engate = consumirEngateChronoHit();
    if (engate) tentarEngateChronoPorHit(engate.atacante, engate.alvo, efeitos);
  }
  return ok;
}

export function ligarPokemon() {
  if (!dadosProntos() || ligado) return ligado;
  garantirHooksChrono();
  carregarEmocoes();
  iniciarParty();
  ligado = true;
  return true;
}

export function tickPokemon(corpo, dt, perfilSeguidor) {
  if (!ligado || !corpo) return;
  garantirHooksChrono();
  corpoAtual = corpo;
  const passo = Math.min(0.05, dt);
  agora += passo;
  treinador.x = corpo.x;
  treinador.y = corpo.y;
  treinador.z = corpo.elevacao ?? corpo.z ?? 0;
  treinador.elevacao = treinador.z;
  treinador.voando = !!corpo.voando;
  treinador.planando = !!corpo.planando;
  if (treinador.iframe > 0) treinador.iframe = Math.max(0, treinador.iframe - passo);
  if ((corpo.gracaEncontro || 0) > 0) {
    corpo.gracaEncontro = Math.max(0, corpo.gracaEncontro - passo);
  }

  const morto = jogadorMorto() || (treinador.morto && treinador.hp <= 0);
  const chrono = modoChronoCampo();
  // Pode virar true no meio do tick (contato/hit) — reconsultar após engate.
  let emChrono = sessaoChronoAtiva();
  // Sandbox treinador: sem sim OW. Wild Chrono roda no mundo.
  if (stageSandboxAtivo() || estadoJogo.batalhaTreinador) {
    tickAprenderGolpe();
    tickEvolucaoCinema();
    return;
  }

  atualizarPopulacao(corpo, passo, agora);
  treinador.gracaEncontro = corpo.gracaEncontro || 0;
  definirCorposAtores(listarSolidosPokemon());
  const mon = pokemonDeployado();
  const monCampo = pokemonNoCampo();
  const monNoMundo = monCampo && !monCampo.capturado ? monCampo : null;
  const selvagens = selvagensAtivos();
  aquecerGrito(monCampo);
  tickGritosAmbiente(passo, corpo, selvagens);

  if (!morto) {
    if (chrono) {
      if (emChrono) {
        for (let i = 0; i < selvagens.length; i++) {
          const w = selvagens[i];
          if (!w || w._chronoHold || w.combatHold) continue;
          if (w.modo === "agro") {
            w.modo = "roam";
            w.alvo = null;
            w.agroPersistente = false;
          }
        }
      }
      // Chrono não chama tickWildCampo — ainda precisa decair sono de spawn / noite.
      for (let i = 0; i < selvagens.length; i++) {
        const w = selvagens[i];
        if (!w || w.forcaCarregado || w._forcaSendoLevantado) continue;
        tickSonoSelvagem(w, passo);
      }
      atualizarRoamSelvagens(selvagens, mon, treinador, passo);
      if (!emChrono) {
        tickContatoChrono(corpo, selvagens, mon, passo, efeitos);
        emChrono = sessaoChronoAtiva();
        // Fora de sessão: party ainda persegue / ZXCV no OW; wild só bump→Chrono.
        if (
          !emChrono &&
          mon &&
          !mon.forcaCarregado &&
          !mon._forcaCanalLock &&
          !mon._simbioseFreeze &&
          !mon.simbioseAtivo
        ) {
          mon._emLutaCampo = tickPartyCampo(mon, selvagens, treinador, passo);
        }
      }
    } else {
      for (let i = 0; i < selvagens.length; i++) {
        const w = selvagens[i];
        if (w.forcaCarregado || w._forcaSendoLevantado) continue;
        tickWildCampo(w, mon, treinador, passo);
      }
      if (
        mon &&
        !mon.forcaCarregado &&
        !mon._forcaCanalLock &&
        !mon._simbioseFreeze &&
        !mon.simbioseAtivo
      ) {
        mon._emLutaCampo = tickPartyCampo(mon, selvagens, treinador, passo);
      }
      atualizarRoamSelvagens(selvagens, mon, treinador, passo);
    }
  }

  if (emChrono) {
    tickSessaoChrono(passo, agora, efeitos);
  } else {
    atualizarParty(corpo, passo, agora, perfilSeguidor);
  }

  const atores = monNoMundo ? selvagens.concat(monNoMundo) : selvagens;
  if (!emChrono) {
    for (let i = 0; i < atores.length; i++) tickPassivo(atores[i], passo, agora);
    for (let i = 0; i < atores.length; i++) tickStatus(atores[i], agora, efeitos, "real");
    for (let i = 0; i < atores.length; i++) tickDesmaio(atores[i], agora);
    montarGrade(atores.concat(treinador));
    if (!morto) {
      // Chrono OW fora de sessão: sem golpes realtime (evita spray em nest/agro).
      // Engate = contato corporal ou hit → abrirSessaoChrono.
      if (!chrono) {
        for (let i = 0; i < atores.length; i++) tickConjuracao(atores[i], passo, agora, efeitos);
        tickGolpesCampo(atores, agora, efeitos);
        atualizarProjeteis(passo, atores.concat(treinador), (p, alvo) => {
          impactoProjetil(p, alvo, agora, efeitos);
        });
      } else {
        // Simbiose: ZXCV é do jogador — precisa decair recovery/jato mesmo no modo Chrono OW.
        if (mon?.simbioseAtivo) tickConjuracao(mon, passo, agora, efeitos);
        // Projéteis órfãos (pré-Chrono) ainda precisam tickar/morrer.
        atualizarProjeteis(passo, atores.concat(treinador), (p, alvo) => {
          impactoProjetil(p, alvo, agora, efeitos);
        });
        const engate = consumirEngateChronoHit();
        if (engate) {
          tentarEngateChronoPorHit(engate.atacante, engate.alvo, efeitos);
          emChrono = sessaoChronoAtiva();
          if (emChrono) tickSessaoChrono(passo, agora, efeitos);
        }
      }
    }
    if (!emChrono && !morto) atualizarCaptura(corpo, passo, agora, efeitos);
  }

  tickFxBola(passo);
  atualizarDrops(corpo, passo, flutuar);
  const visiveis = atoresVisiveis();
  for (let i = 0; i < visiveis.length; i++) {
    const a = visiveis[i];
    if (a?.faccao === "selvagem" && a.especie?.key && !a.morto && !a.capturado) {
      markSpeciesSeen(a.especie.key);
    }
  }
  for (let i = 0; i < visiveis.length; i++) {
    const a = visiveis[i];
    if (a && !a.morto && !a.capturado) sincronizarEmocaoEstado(a);
  }
  tickEmocoes(visiveis, passo);
  for (let i = 0; i < visiveis.length; i++) {
    const a = visiveis[i];
    if (emChrono && a && (a._chronoHold || a.combatHold)) continue;
    tickVisual(a, passo, agora);
  }
  tickAprenderGolpe();
  tickEvolucaoCinema();
  tickFlutuantes(passo);
  if (!emChrono) {
    tickParticulas(passo);
    tickFx(passo);
  }

  if (treinador.hp <= 0 && !treinador.invulneravel && !jogadorMorto()) {
    entrarMorte(corpo, treinador);
  }
}

export function listarSolidosPokemon() {
  if (!ligado) return [];
  const saida = [];
  const selvagens = selvagensAtivos();
  for (let i = 0; i < selvagens.length; i++) {
    const a = selvagens[i];
    if (atorOcultoNoOw(a)) continue;
    if (!a.morto && !a.capturado && !a.forcaCarregado) saida.push(a);
  }
  const mon = pokemonNoCampo();
  // Montaria: mon não é sólido (cola no jogador; senão despenetrar empurra pra sempre).
  if (
    mon &&
    !atorOcultoNoOw(mon) &&
    !mon.morto &&
    !mon.capturado &&
    !mon.forcaCarregado &&
    !mon.rideAtivo &&
    !mon._rideFreeze &&
    !mon._simbioseFreeze &&
    !mon.simbioseAtivo
  ) {
    saida.push(mon);
  }
  return saida;
}

export function atoresVisiveis() {
  if (!ligado) return [];
  const lista = [];
  const selvagens = selvagensAtivos();
  for (let i = 0; i < selvagens.length; i++) {
    const a = selvagens[i];
    // forcaCarregado: ainda desenha (anexo na cabeça / arremesso); sólidos/IA já filtram.
    if (a.capturado || atorOcultoNoOw(a)) continue;
    lista.push(a);
  }
  const mon = pokemonNoCampo();
  if (mon && !mon.capturado && !atorOcultoNoOw(mon)) lista.push(mon);
  return lista;
}
