/**
 * Executor de roteiro de cena baseado em dt (substitui cadeias de setTimeout).
 * Uma cena é uma lista de passos; cada passo vira um executor com tick(dt) → terminou?
 *
 * Passos:
 *   { falar: { nome, linhas, retrato?, escolhas?, aoEscolher? } }
 *   { andar: "ator" | "jogador", para: { x, y } | pontos: [{ x, y }], vel?, maxS?, olhar?: { x, y } }
 *   { virar: "ator" | "jogador", para: { x, y } | "ator", dir?: { x, y } }
 *   { camera: { x, y, dist, dur, modo? }, esperar?: boolean }
 *   { esperar: segundos }
 *   { paralelo: [passos] }
 *   { sequencia: [passos] }                                  (útil dentro de paralelo)
 *   { sfx: () => void }
 *   { bgm: chave | null }
 *   { chamar: (ctx) => void | Promise }
 *   { fase: "nome" }                                         (persistida via aoFase)
 *
 * O tick da história não avança cenas com painel/menu aberto.
 */

import { alturaSobPes } from "../fisica/colisao.js";
import { avancarAnimPeople } from "../npc/render/peopleAnim.js";
import { abrirDialogoHistoria } from "./sequenciador.js";
import { beginCamTween } from "./cameraEvento.js";
import { obterAtorScriptado } from "./atoresScriptados.js";
import { definirBgmHistoria } from "./bgmHistoria.js";

const VEL_ANDAR = 2.6;
const CHEGOU = 0.12;

/** @type {Set<ReturnType<typeof criarCena>>} */
const cenas = new Set();

function resolverAtor(ref, ctx) {
  if (ref === "jogador") return ctx.corpo;
  return typeof ref === "string" ? obterAtorScriptado(ref) : ref;
}

function facingJogador(dx, dy) {
  if (Math.abs(dx) > Math.abs(dy)) return dx < 0 ? 1 : 2;
  return dy < 0 ? 3 : 0;
}

/** Vira o ator para (dx, dy). Jogador usa índice de direção; NPC usa vetor cardinal. */
export function virarPara(ator, dx, dy, ehJogador) {
  if (!ator || (Math.abs(dx) < 1e-5 && Math.abs(dy) < 1e-5)) return;
  if (ehJogador) {
    ator.dirX = Math.abs(dx) > Math.abs(dy) ? Math.sign(dx) : 0;
    ator.dirY = Math.abs(dx) > Math.abs(dy) ? 0 : Math.sign(dy);
    ator.facing = facingJogador(dx, dy);
    return;
  }
  if (!ator.facing || typeof ator.facing !== "object") ator.facing = { x: 0, y: 1 };
  if (Math.abs(dx) >= Math.abs(dy)) {
    ator.facing.x = Math.sign(dx);
    ator.facing.y = 0;
  } else {
    ator.facing.x = 0;
    ator.facing.y = Math.sign(dy);
  }
}

function pararAtor(ator, ehJogador) {
  ator.andando = false;
  if (ehJogador) {
    ator.vx = 0;
    ator.vy = 0;
  }
}

/** Caminhada autoral em linha reta com pé no voxel (cenas não usam pathfinding). */
function executorAndar(passo, ctx) {
  const ehJogador = passo.andar === "jogador";
  const ator = resolverAtor(passo.andar, ctx);
  const vel = passo.vel || VEL_ANDAR;
  const maxS = passo.maxS || 14;
  const pontos = passo.pontos || [passo.para];
  let alvoI = 0;
  let t = 0;
  return {
    tick(dt) {
      if (!ator || alvoI >= pontos.length) return true;
      t += dt;
      let alvo = pontos[alvoI];
      if (t >= maxS) {
        alvo = pontos[pontos.length - 1];
        ator.x = alvo.x;
        ator.y = alvo.y;
        alvoI = pontos.length;
      }
      const dx = alvo.x - ator.x;
      const dy = alvo.y - ator.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= CHEGOU) {
        alvoI += 1;
        if (alvoI < pontos.length) return false;
        if (passo.olhar) virarPara(ator, passo.olhar.x, passo.olhar.y, ehJogador);
        pararAtor(ator, ehJogador);
        if (!ehJogador) avancarAnimPeople(ator, dt);
        return true;
      }
      const passoLen = Math.min(dist, vel * dt);
      const nx = dx / dist;
      const ny = dy / dist;
      ator.x += nx * passoLen;
      ator.y += ny * passoLen;
      const ref = (ator.z ?? ator.elevacao ?? 0) + 1.2;
      const z = alturaSobPes(ator.x, ator.y, ref);
      if (z > 0) {
        ator.z = z;
        ator.elevacao = z;
      }
      virarPara(ator, nx, ny, ehJogador);
      ator.andando = true;
      if (ehJogador) {
        ator.vx = nx * vel;
        ator.vy = ny * vel;
        ator.animT = (ator.animT || 0) + dt;
      } else {
        ator._movidoPorCena = true;
        avancarAnimPeople(ator, dt);
      }
      return false;
    },
  };
}

function executor(passo, ctx) {
  if (passo.falar) {
    let fim = false;
    const f = passo.falar;
    abrirDialogoHistoria({
      ...f,
      aoEscolher: f.escolhas
        ? (id) => {
            ctx.escolha = id;
            f.aoEscolher?.(id, ctx);
            fim = true;
          }
        : null,
      onClose: () => {
        fim = true;
      },
    });
    return { tick: () => fim };
  }
  if (passo.andar) return executorAndar(passo, ctx);
  if (passo.virar) {
    const ehJogador = passo.virar === "jogador";
    const ator = resolverAtor(passo.virar, ctx);
    if (ator && passo.dir) virarPara(ator, passo.dir.x, passo.dir.y, ehJogador);
    const alvo = typeof passo.para === "string" ? resolverAtor(passo.para, ctx) : passo.para;
    if (ator && alvo) virarPara(ator, alvo.x - ator.x, alvo.y - ator.y, ehJogador);
    return { tick: () => true };
  }
  if (passo.camera) {
    const c = passo.camera;
    beginCamTween(ctx.corpo, c.x, c.y, c.dist, c.dur, c.modo || "tween");
    let t = 0;
    const esperar = passo.esperar !== false;
    return {
      tick(dt) {
        t += dt;
        return !esperar || t >= c.dur;
      },
    };
  }
  if (Number.isFinite(passo.esperar)) {
    let t = 0;
    return {
      tick(dt) {
        t += dt;
        return t >= passo.esperar;
      },
    };
  }
  if (passo.paralelo) {
    const filhos = passo.paralelo.map((p) => ({ ex: executor(p, ctx), fim: false }));
    return {
      tick(dt) {
        let todos = true;
        for (const f of filhos) {
          if (!f.fim) f.fim = f.ex.tick(dt);
          if (!f.fim) todos = false;
        }
        return todos;
      },
    };
  }
  if (passo.sequencia) {
    const lista = passo.sequencia;
    let i = 0;
    let atual = null;
    return {
      tick(dt) {
        while (i < lista.length) {
          if (!atual) atual = executor(lista[i], ctx);
          if (!atual.tick(dt)) return false;
          atual = null;
          i += 1;
          dt = 0;
        }
        return true;
      },
    };
  }
  if (passo.sfx) {
    passo.sfx();
    return { tick: () => true };
  }
  if ("bgm" in passo) {
    definirBgmHistoria(passo.bgm);
    return { tick: () => true };
  }
  if (passo.chamar) {
    const r = passo.chamar(ctx);
    if (r && typeof r.then === "function") {
      let fim = false;
      r.then(
        () => (fim = true),
        (erro) => {
          console.error("[roteiro] passo falhou", erro);
          fim = true;
        },
      );
      return { tick: () => fim };
    }
    return { tick: () => true };
  }
  if (passo.fase) {
    ctx.aoFase?.(passo.fase);
    return { tick: () => true };
  }
  console.warn("[roteiro] passo desconhecido", passo);
  return { tick: () => true };
}

/**
 * @param {object[]} passos
 * @param {{ corpo: object, aoFase?: (nome: string) => void, aoFim?: (ctx: object) => void, id?: string }} ctx
 */
export function criarCena(passos, ctx) {
  let i = 0;
  let atual = null;
  let encerrada = false;
  const cena = {
    id: ctx.id || "",
    ctx,
    /** @returns {boolean} true quando terminou */
    tick(dt) {
      if (encerrada) return true;
      while (i < passos.length) {
        if (!atual) atual = executor(passos[i], ctx);
        if (!atual.tick(dt)) return false;
        atual = null;
        i += 1;
        dt = 0;
      }
      encerrada = true;
      ctx.aoFim?.(ctx);
      return true;
    },
    cancelar() {
      encerrada = true;
    },
  };
  return cena;
}

/** Começa uma cena (substitui outra com o mesmo id). */
export function rodarCena(passos, ctx) {
  if (ctx.id) {
    for (const c of cenas) if (c.id === ctx.id) cenas.delete(c);
  }
  const cena = criarCena(passos, ctx);
  cenas.add(cena);
  return cena;
}

export function cenaRodando(id) {
  for (const c of cenas) if (!id || c.id === id) return true;
  return false;
}

export function cancelarCenas(predicado) {
  for (const c of [...cenas]) {
    if (!predicado || predicado(c)) {
      c.cancelar();
      cenas.delete(c);
    }
  }
}

/** Chamar no tick da história. */
export function tickCenas(dt) {
  if (!cenas.size) return;
  for (const c of [...cenas]) {
    if (c.tick(dt)) cenas.delete(c);
  }
}
