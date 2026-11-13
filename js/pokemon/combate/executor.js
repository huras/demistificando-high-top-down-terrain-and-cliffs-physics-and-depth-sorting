import { atoresPerto } from "../grade.js";
import { saoInimigos } from "../faccao.js";
import {
  alturaPe,
  comecarAvanco,
  cruzaAltura,
  emAvanco,
  emEsquiva,
  emRecuo,
  emRolamentoAtivo,
  gapVertical,
  golpeBasico,
  recargaDoGolpe,
} from "../ator.js";
import { acertoCorpo, alcanceCorpo, alcanceTiro } from "../ia/espaco.js";
import { ALCANCE_TIRO_MAX } from "../ia/constantes.js";
import { definirEmocao, EMOCAO, EMOCAO_ANIM } from "../emocoes.js";
import { calcularDano, COR_TIPO } from "../tipos.js";
import { abrirKi, fecharKi, pulsarKi } from "./ki.js";
import { puloNoGolpe } from "./pulo.js";
import { soltarProjetil } from "./projeteis.js";
import { angulosLeque, desvioJato, receitaRajada } from "./rajadas.js";
import { efeitoDe } from "../../efeitos/catalogo.js";
import { folhaGolpe } from "./folhasGolpe.js";
import { dispararGolpeFx } from "./fx/index.js";
import {
  aplicarAilmentGolpe,
  aplicarDanoConfusao,
  estaConfuso,
  imuneAStatus,
  limparConfusao,
  limparStatus,
  podeAgir,
  tentarDerreter,
} from "./status.js";
import { agendarDesmaio, marcarPose, tempoClipGolpe } from "../sprites.js";
import { bloqueioNoTrecho, cortaVisada } from "../../combate/arenas.js";
import { RAIO_PROJETIL } from "../ia/constantes.js";
import { tocarGrito } from "../../jogo/som/gritos.js";
import { tocarAcerto, tocarErro, tocarNocaute } from "../../jogo/som/combateSfx.js";
import { acertaClassico } from "./acertoClassico.js";
import { marcarEstagioAte } from "./estagios.js";
import { gastarPp, podeGastarPp } from "../pp.js";
import { beginMeleeApproach, isCombatMotionLocked } from "./meleeApproach.js";
import { marcarAtacante, marcarTiroRanged } from "../campo/retaliacao.js";
import { modoChronoCampo } from "../../combate/chrono/modo.js";
import { filarEngateChronoHit } from "../../combate/chrono/engateFila.js";

const CURA = /recover|synthesis|roost|softboiled|milkdrink|slackoff|heal|moonlight|rest/i;

/** CD extra dos golpes equipados (Investida/básico fica de fora). */
export const CD_GOLPE_S = 2;

const CAMPO_ESTAGIO = {
  atk: "estagioAtk",
  def: "estagioDef",
  spa: "estagioSpa",
  spd: "estagioSpd",
  spe: "estagioSpe",
  accuracy: "estagioPrecisao",
  evasion: "estagioEvasao",
};

const ROTULO_ESTAGIO = {
  atk: "Ataque",
  def: "Defesa",
  spa: "Atq. Esp.",
  spd: "Def. Esp.",
  spe: "Velocidade",
  accuracy: "Precisão",
  evasion: "Evasão",
};

function dist(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function usaCorpo(ator) {
  return ator.usaCorpo !== false;
}

function usaDistancia(ator) {
  return ator.usaDistancia !== false;
}

/** Trava no lugar e depois desliza. 0,1 s e 0,7 m no toque; 1 s e 4,2 m quando o dano cobre a vida inteira. */
function iniciarRecuo(alvo, atacante, dano, agora) {
  const hp = Math.max(1, alvo.hpMax || 1);
  const fracao = Math.min(1, Math.max(0, dano) / hp);
  const tempo = 0.1 + fracao * 0.9;
  const trava = 0.08 + fracao * 0.1;
  let dx = alvo.x - (atacante?.x ?? alvo.x);
  let dy = alvo.y - (atacante?.y ?? alvo.y);
  let len = Math.hypot(dx, dy);
  if (len < 0.05) {
    dx = -(atacante?.dirX || 0);
    dy = -(atacante?.dirY || 1);
    len = Math.hypot(dx, dy) || 1;
  }
  alvo.recuoDur = tempo;
  alvo.recuoRestante = tempo;
  alvo.recuoTrava = trava;
  alvo.recuoDist = 0.7 + fracao * 3.5;
  alvo.recuoDirX = dx / len;
  alvo.recuoDirY = dy / len;
  alvo.vx = 0;
  alvo.vy = 0;
  alvo.andando = false;
  alvo.avancoRestante = 0;
  alvo.poseAte = agora + trava + tempo;
  cancelarGolpe(alvo);
  if (alvo.visual) {
    alvo.visual.anim = "Hurt";
    alvo.visual.frame = 0;
    alvo.visual.t = 0;
  }
  return { tempo, dist: alvo.recuoDist };
}

function notar(efeitos, item) {
  if (efeitos && efeitos.anotar) efeitos.anotar(item);
}

function inimigo(a, b) {
  return saoInimigos(a, b);
}

function resultadoTravado(atacante, alvo) {
  const r = atacante?.resultadoTurno;
  if (!r || (r.alvo && r.alvo !== alvo)) return null;
  return r;
}

function aplicarTravado(atacante, alvo, agora, efeitos, travado) {
  if (!alvo || alvo.morto || alvo.capturado || alvo.hp <= 0) return;
  if (!inimigo(atacante, alvo)) return;
  travado.gasto = true;
  if (travado.imune) {
    efeitos.flutuar(alvo, "imune", "#94a3b8");
    alvo.iframe = 0.2;
    notar(efeitos, { tipo: "imune", alvo });
    return;
  }
  if (!travado.acertou) {
    efeitos.flutuar(alvo, "errou", "#cbd5e1");
    tocarErro(alvo);
    notar(efeitos, { tipo: "erro", ator: atacante, alvo });
    return;
  }
  const defGolpe = atacante.golpeSlot?.def || travado.def || null;
  if (defGolpe?.tipo) tentarDerreter(alvo, defGolpe.tipo, efeitos);
  const dano = travado.dano | 0;
  const efet = travado.efet || 1;
  const crit = !!travado.crit;
  alvo.hp -= dano;
  if (alvo.sonoNatural) alvo.sonoNatural = false;
  if ((alvo.dormindo || 0) > 0 && alvo.status !== "sleep") alvo.dormindo = 0;
  alvo.iframe = 0.15;
  alvo.iframeRajada = 0;
  if (alvo.hp > 0) subirFuria(alvo, efeitos, agora);
  if (alvo.hp > 0 && defGolpe?.ailment && dano > 0) {
    aplicarAilmentGolpe(defGolpe, alvo, efeitos, {
      secundario: true,
      modoTurnos: true,
      agora,
    });
  }
  marcarPose(alvo, "Hurt", agora);
  const recuo = iniciarRecuo(alvo, atacante, dano, agora);
  const destaque = crit || efet > 1;
  efeitos.flutuar(
    alvo,
    String(dano) + (crit ? "!" : ""),
    destaque ? "#fbbf24" : "#f8fafc",
    destaque ? { efeito: "super" } : {}
  );
  tocarAcerto(alvo, efet, {
    dano,
    basico: golpeEhBasico(atacante, defGolpe),
    crit,
  });
  if (efeitos.aoImpacto) efeitos.aoImpacto(alvo, "", efet);
  notar(efeitos, {
    tipo: "dano",
    alvo,
    dano,
    efet,
    crit,
    recuo: recuo.tempo,
    dist: recuo.dist,
  });
  if (alvo.faccao === "selvagem") {
    marcarAtacante(alvo, atacante);
    if (atacante.faccao === "party") alvo.participantes.add(atacante.id);
  } else if (alvo.faccao === "party") {
    marcarAtacante(alvo, atacante);
  }
  if (alvo.hp > 0) return;
  derrubar(alvo, atacante, agora, efeitos);
}

function emGracaTreinador(alvo) {
  return alvo?.faccao === "treinador" && (alvo.gracaEncontro || 0) > 0;
}

function errouGolpe(acerto) {
  if (acerto == null) return false;
  const p = Number(acerto);
  if (!Number.isFinite(p) || p >= 100) return false;
  if (p <= 0) return true;
  return Math.floor(Math.random() * 100) + 1 > p;
}

/** Dano fora de golpe (ex.: flecha do treinador). Forma projectile, acerto garantido. */
export function aplicarDanoLivre(atacante, alvo, poder, tipo, categoria, agora, efeitos) {
  if (
    !alvo ||
    alvo.morto ||
    alvo.capturado ||
    alvo.hp <= 0 ||
    alvo.iframe > 0 ||
    alvo.invulneravel ||
    emGracaTreinador(alvo)
  ) {
    return false;
  }
  if (!inimigo(atacante, alvo)) return false;
  const hpAntes = alvo.hp;
  aplicarDano(atacante, alvo, poder, tipo, categoria, agora, efeitos, 100, "projectile");
  return alvo.hp < hpAntes || alvo.hp <= 0 || !!alvo.morto;
}

function aplicarDano(atacante, alvo, poder, tipo, categoria, agora, efeitos, acerto, forma, rajada, defGolpe) {
  const travado = resultadoTravado(atacante, alvo);
  if (travado) {
    if (!travado.gasto) aplicarTravado(atacante, alvo, agora, efeitos, travado);
    return;
  }
  const mesmaRajada = rajada && alvo?.iframeRajada === rajada;
  if (
    !alvo ||
    alvo.morto ||
    alvo.capturado ||
    alvo.hp <= 0 ||
    (alvo.iframe > 0 && !mesmaRajada) ||
    alvo.invulneravel ||
    emGracaTreinador(alvo)
  ) {
    return;
  }
  if (!inimigo(atacante, alvo)) return;
  if (forma !== "projectile" && forma !== "arc" && !cruzaAltura(atacante, alvo, forma === "radius" ? 0.55 : 0.35)) return;
  if (emRolamentoAtivo(alvo) && forma !== "contact") {
    efeitos.flutuar(alvo, "rolou", "#67e8f9");
    notar(efeitos, { tipo: "dodge", ator: atacante, alvo });
    return;
  }
  if ((forma === "contact" || forma === "radius") && cortaVisada(atacante.x, atacante.y, alvo.x, alvo.y)) {
    efeitos.flutuar(alvo, "cobriu", "#cbd5e1");
    return;
  }
  if (errouGolpe(acerto)) {
    efeitos.flutuar(alvo, "errou", "#cbd5e1");
    tocarErro(alvo);
    notar(efeitos, { tipo: "erro", ator: atacante, alvo });
    return;
  }
  tentarDerreter(alvo, tipo, efeitos);
  const { dano, efet, crit } = calcularDano(atacante, alvo, poder, tipo, categoria);
  if (efet === 0 || dano <= 0) {
    efeitos.flutuar(alvo, "imune", "#94a3b8");
    alvo.iframe = 0.2;
    notar(efeitos, { tipo: "imune", alvo });
    return;
  }
  alvo.hp -= dano;
  if (alvo.sonoNatural) alvo.sonoNatural = false;
  if ((alvo.dormindo || 0) > 0 && alvo.status !== "sleep") alvo.dormindo = 0;
  if (rajada) {
    alvo.iframe = 0.02;
    alvo.iframeRajada = rajada;
  } else {
    alvo.iframe = 0.15;
    alvo.iframeRajada = 0;
  }
  if (alvo.hp > 0) subirFuria(alvo, efeitos, agora);
  marcarPose(alvo, "Hurt", agora);
  const recuo = iniciarRecuo(alvo, atacante, dano, agora);
  const destaque = crit || efet > 1;
  efeitos.flutuar(
    alvo,
    String(dano) + (crit ? "!" : ""),
    destaque ? "#fbbf24" : "#f8fafc",
    destaque ? { efeito: "super" } : {}
  );
  const def = defGolpe || atacante?.golpeSlot?.def;
  tocarAcerto(alvo, efet, {
    dano,
    basico: golpeEhBasico(atacante, def),
    crit: !!crit,
  });
  if (efeitos.aoImpacto) efeitos.aoImpacto(alvo, tipo, efet);
  notar(efeitos, {
    tipo: "dano",
    alvo,
    dano,
    efet,
    crit: !!crit,
    recuo: recuo.tempo,
    dist: recuo.dist,
  });
  if (alvo.hp > 0 && def?.ailment) {
    aplicarAilmentGolpe(def, alvo, efeitos, {
      secundario: true,
      modoTurnos: !!atacante?.resultadoTurno,
      agora,
    });
  }
  // Party/selvagem: quem bateu. Investigação de tiro ranged (com origem) fica no impactoProjetil.
  if (alvo.faccao === "selvagem") {
    marcarAtacante(alvo, atacante);
    if (atacante.faccao === "party") alvo.participantes.add(atacante.id);
  } else if (alvo.faccao === "party") {
    marcarAtacante(alvo, atacante);
  } else if (alvo.faccao === "treinador") {
    anotarHitTreinador(alvo, atacante, def, dano);
  }
  // Chrono OW: 1º hit (contato ou ranged) enfileira engate — flush no tick do campo.
  if (modoChronoCampo() && !atacante?.resultadoTurno) {
    filarEngateChronoHit(atacante, alvo);
  }
  if (alvo.hp > 0) return;
  derrubar(alvo, atacante, agora, efeitos);
}

function anotarHitTreinador(alvo, atacante, def, dano) {
  if (!alvo || alvo.morto) return;
  const agora = new Date();
  const hh = String(agora.getHours()).padStart(2, "0");
  const mm = String(agora.getMinutes()).padStart(2, "0");
  const snap = {
    causa: "combate",
    dano: Math.max(0, dano | 0),
    golpeKey: def?.key || "",
    golpeNome: def?.nome || "",
    matadorNome:
      atacante?.especie?.nome ||
      atacante?.especie?.name ||
      atacante?.especie?.key ||
      "",
    matadorDex: atacante?.especie?.dex | 0,
    matadorShiny: !!atacante?.shiny,
    x: alvo.x || 0,
    y: alvo.y || 0,
    z: alvo.elevacao ?? alvo.z ?? 0,
    horaIso: agora.toISOString(),
    horaRotulo: `${hh}:${mm}`,
  };
  alvo.relatorioMorte = snap;
  alvo.ultimoDano = snap.dano;
  alvo.ultimoGolpe = snap.golpeKey;
  alvo.ultimoAtacanteId = atacante?.id ?? null;
}

function marcarFuria(ator, def) {
  ator.furia = def?.key === "rage";
}

/** Rage: cada golpe que acerta enche um tubo de ataque, até +6. */
function subirFuria(alvo, efeitos, agora) {
  if (!alvo?.furia) return;
  const atual = alvo.estagioAtk || 0;
  if (atual >= 6) return;
  alvo.estagioAtk = atual + 1;
  marcarEstagioAte(alvo, "estagioAtk", agora);
  efeitos.flutuar(alvo, `Ataque +${alvo.estagioAtk}`, "#f87171");
  notar(efeitos, { tipo: "ataque", alvo, estagio: alvo.estagioAtk });
}

function golpeEhBasico(atacante, def) {
  const key = def?.key || "";
  return (
    !!atacante?.golpeSlot?.basico ||
    key === "basico" ||
    key === "basicAttack"
  );
}

/** HP a zero: Hurt na folha, depois morto / Sleep / faint. */
function derrubar(alvo, atacante, agora, efeitos) {
  alvo.hp = 0;
  tocarNocaute(alvo);
  if (alvo.faccao === "treinador") {
    alvo.morto = true;
    efeitos.aoDerrotar(alvo, atacante);
    notar(efeitos, { tipo: "queda", alvo });
    return;
  }
  if (!agendarDesmaio(alvo, agora)) {
    alvo.morto = true;
    atorMorreu(alvo, agora);
  }
  efeitos.aoDerrotar(alvo, atacante);
  notar(efeitos, { tipo: "queda", alvo });
}

function atorMorreu(alvo, agora) {
  alvo.morreuEm = agora;
  alvo.mortoAte = agora + 60;
  alvo.desmaioEm = 0;
  alvo.andando = false;
  alvo.furia = false;
  limparStatus(alvo);
  limparConfusao(alvo);
  alvo.alvo = null;
  alvo.pose = "Idle";
  alvo.poseSeguinte = "";
  cancelarGolpe(alvo);
  // Um ciclo de suor (sem presa): presa + loop em colunaEmocao deixava a emoção infinita no cadáver.
  definirEmocao(alvo, EMOCAO.SUOR, { duracao: EMOCAO_ANIM });
}

function campoEstagio(stat) {
  return CAMPO_ESTAGIO[stat] || "";
}

function aplicarDebuff(def, ator, alvo, efeitos, agora) {
  const d = def?.debuff;
  if (!d?.stat) return false;
  const campo = campoEstagio(d.stat);
  if (!campo) return false;
  const quem = d.target === "self" ? ator : alvo;
  if (!quem || quem.morto || quem.capturado || quem.hp <= 0) return false;
  const atual = quem[campo] || 0;
  const novo = Math.max(-6, Math.min(6, atual + (d.delta | 0)));
  if (novo === atual) {
    if (efeitos?.flutuar) efeitos.flutuar(quem, "já no limite", "#94a3b8");
    return true;
  }
  quem[campo] = novo;
  marcarEstagioAte(quem, campo, agora);
  const delta = novo - atual;
  const sinal = delta > 0 ? "+" : "−";
  const rotulo = ROTULO_ESTAGIO[d.stat] || d.stat;
  if (efeitos?.flutuar) efeitos.flutuar(quem, `${rotulo} ${sinal}${Math.abs(delta)}`, "#fbbf24");
  notar(efeitos, { tipo: "estagio", alvo: quem, stat: d.stat, estagio: novo, delta });
  return true;
}

function aplicarAilment(def, alvo, efeitos, opts = {}) {
  return aplicarAilmentGolpe(def, alvo, efeitos, opts);
}

function tiroNoArcoVertical(ator, alvo, alcance) {
  if (!alvo) return true;
  const lim = Math.max(2.2, (alcance || 0) * 0.85);
  return gapVertical(ator, alvo) <= lim;
}

function statusEmAlcance(ator, def, d, alvo) {
  if (!def) return false;
  if (def.debuff?.target === "self" && !def.ailment) return true;
  const forma = def.forma;
  if (forma === "contact") {
    return usaCorpo(ator) && (!alvo || cruzaAltura(ator, alvo)) && d <= alcanceCorpo(def);
  }
  if (forma === "radius") {
    return usaCorpo(ator) && (!alvo || cruzaAltura(ator, alvo)) && d <= Math.max(2.2, def.alcance || 2.2);
  }
  if (forma === "projectile" || forma === "arc") {
    return (
      usaDistancia(ator) &&
      d <= alcanceTiro(def) &&
      tiroNoArcoVertical(ator, alvo, alcanceTiro(def))
    );
  }
  return d <= (def.alcance || 10);
}

function escolhaStatusUtil(prontos, ator, alvo, d) {
  for (let i = 0; i < prontos.length; i++) {
    const g = prontos[i];
    const def = g.def;
    if ((def.poder || 0) > 0) continue;
    if (!statusEmAlcance(ator, def, d, alvo)) continue;
    if (def.debuff) {
      const campo = campoEstagio(def.debuff.stat);
      if (!campo) continue;
      const quem = def.debuff.target === "self" ? ator : alvo;
      const atual = quem?.[campo] || 0;
      const delta = def.debuff.delta | 0;
      if (delta < 0 && atual <= -4) continue;
      if (delta > 0 && atual >= 4) continue;
      return g;
    }
    if (def.ailment?.id) {
      const ail = def.ailment.id;
      if (ail === "confusion") {
        if (!estaConfuso(alvo)) return g;
      } else if (!alvo?.status && !imuneAStatus(alvo, ail, def)) {
        return g;
      }
    }
  }
  return null;
}

/** Fecha o desmaio quando o Hurt acabou. Chamado do tick passivo. */
export function tickDesmaio(ator, agora) {
  if (!ator || ator.morto || ator.capturado) return;
  if (ator.hp > 0 || !(ator.desmaioEm > 0) || agora < ator.desmaioEm) return;
  ator.morto = true;
  atorMorreu(ator, agora);
}

function gastar(ator, slot, agora) {
  if (slot?.basico || slot?.def?.key === "basico") {
    ator.cdBasico = recargaDoGolpe(ator, slot.def || golpeBasico());
    slot.usadoEm = agora;
    return;
  }
  gastarPp(ator, slot.def);
  slot.cd = CD_GOLPE_S;
  slot.usadoEm = agora;
}

/** Filler corpo a corpo enquanto golpes estão sem PP / fora de alcance. */
function escolherBasico(ator, alvo, d) {
  if (!usaCorpo(ator) || !alvo) return null;
  if ((ator.cdBasico || 0) > 0) return null;
  if (!cruzaAltura(ator, alvo)) return null;
  const base = golpeBasico();
  if (d > alcanceCorpo(base)) return null;
  const tipo = ator.tipos?.[0] || base.tipo;
  return {
    chave: "basico",
    basico: true,
    def: tipo === base.tipo ? base : { ...base, tipo },
  };
}

function miraDoTiro(ator, alvo) {
  if (Number.isFinite(ator.miraX) && Number.isFinite(ator.miraY)) return { x: ator.miraX, y: ator.miraY };
  return { x: alvo.x, y: alvo.y };
}

function tiroLimpo(ator, alvo) {
  if (!alvo) return true;
  const mira = miraDoTiro(ator, alvo);
  return !bloqueioNoTrecho(ator.x, ator.y, mira.x, mira.y, RAIO_PROJETIL);
}

function escolher(ator, alvo, d) {
  const prontos = [];
  for (let i = 0; i < ator.golpes.length; i++) {
    const g = ator.golpes[i];
    if ((g.cd || 0) > 0) continue;
    if (!podeGastarPp(ator, g.def)) continue;
    prontos.push(g);
  }
  const corpo = usaCorpo(ator);
  const distancia = usaDistancia(ator);
  const noPlano = !alvo || cruzaAltura(ator, alvo);
  const linhaLivre = tiroLimpo(ator, alvo);
  for (let i = 0; i < prontos.length; i++) {
    const g = prontos[i];
    if ((g.def.poder || 0) <= 0) continue;
    if (corpo && noPlano && g.def.forma === "contact" && d <= alcanceCorpo(g.def)) return g;
  }
  for (let i = 0; i < prontos.length; i++) {
    const g = prontos[i];
    if ((g.def.poder || 0) <= 0) continue;
    if (
      distancia &&
      linhaLivre &&
      (g.def.forma === "projectile" || g.def.forma === "arc") &&
      d <= alcanceTiro(g.def) &&
      tiroNoArcoVertical(ator, alvo, alcanceTiro(g.def))
    ) {
      return g;
    }
  }
  for (let i = 0; i < prontos.length; i++) {
    const g = prontos[i];
    if (corpo && noPlano && g.def.forma === "radius" && g.def.poder > 0 && d <= Math.max(2.2, g.def.alcance)) return g;
  }
  const status = escolhaStatusUtil(prontos, ator, alvo, d);
  if (status) return status;
  // Pokemon AI: basic melee enquanto moves estão em CD / sem PP / fora de alcance.
  return escolherBasico(ator, alvo, d);
}

/** Preparação. Corpo a corpo sai mais cedo que o tiro. O poder alonga os dois. */
export function tempoPreparacao(def) {
  const poder = Math.max(0, def?.poder || 0);
  if (poder <= 0) return 0.16;
  const base = 0.2 + Math.min(0.32, poder / 240);
  if (def?.forma === "contact" || def?.forma === "radius") return Math.max(0.12, base * 0.72);
  return base;
}

/** Cauda depois que o golpe sai. O rolamento com a barra cheia corta a recuperação. */
export function tempoRecuperacao(def) {
  const prep = tempoPreparacao(def);
  if (def?.forma === "contact" || def?.forma === "radius") return Math.max(0.22, Math.min(0.32, prep * 0.9));
  return Math.max(0.12, Math.min(0.24, prep * 0.48));
}

export function tempoConjuracao(def) {
  return tempoPreparacao(def);
}

export function emConjuracao(ator) {
  return (ator?.conjuroRestante || 0) > 0;
}

function pararNoLugar(ator) {
  if (ator?.pulando) {
    ator.andando = false;
    return;
  }
  ator.vx = 0;
  ator.vy = 0;
  ator.andando = false;
}

export function cancelarGolpe(ator) {
  if (!ator) return;
  ator.conjuroRestante = 0;
  ator.conjuroDur = 0;
  ator.conjuroSlot = null;
  ator.golpeRecRestante = 0;
  ator.golpeRecDur = 0;
  ator.golpeSlot = null;
  ator.golpePose = "";
  ator.golpeClip = 0;
  ator.poseSeguinte = "";
  ator.jatoDur = 0;
  ator.jatoTempo = 0;
  ator.jatoProx = 0;
  ator.jatoFila = 0;
  ator.jatoSlot = null;
  ator.jatoId = 0;
  fecharKi(ator);
}

export function cancelarConjuracao(ator) {
  cancelarGolpe(ator);
}

function miraDoGolpe(ator, slot, alvo) {
  const def = slot.def;
  let mx = alvo?.x ?? ator.x;
  let my = alvo?.y ?? ator.y;
  if ((def.forma === "projectile" || def.forma === "arc") && Number.isFinite(ator.miraX) && Number.isFinite(ator.miraY)) {
    mx = ator.miraX;
    my = ator.miraY;
  }
  return { mx, my };
}

function apontar(ator, mx, my) {
  const dx = mx - ator.x;
  const dy = my - ator.y;
  const len = Math.hypot(dx, dy) || 1;
  ator.dirX = dx / len;
  ator.dirY = dy / len;
}

function comecarPreparacao(ator, slot, mx, my, agora, efeitos) {
  const def = slot.def;
  const dur = tempoPreparacao(def);
  const distancia = def.forma === "projectile" || def.forma === "arc";
  const pose = distancia ? "Shoot" : "Attack";
  const clip = distancia ? 0 : tempoClipGolpe(ator, "Attack");
  const rec = distancia ? tempoRecuperacao(def) : Math.max(tempoRecuperacao(def), Math.max(0, clip - dur));
  ator.conjuroRestante = dur;
  ator.conjuroDur = dur;
  ator.conjuroSlot = slot;
  ator.conjuroMx = mx;
  ator.conjuroMy = my;
  ator.golpeRecDur = rec;
  ator.golpeRecRestante = 0;
  ator.golpeSlot = null;
  ator.golpeClip = distancia ? dur + rec : 0;
  const id = ator.id;
  puloNoGolpe(ator, !(typeof id === "string" && id.startsWith("arena-")));
  pararNoLugar(ator);
  marcarPose(ator, pose, agora);
  ator.golpePose = ator.pose;
  const ate = agora + (distancia ? dur + rec : Math.max(dur + rec, clip));
  if (ate > ator.poseAte) ator.poseAte = ate;
  if (distancia && def.poder > 0) abrirKi(ator, def.tipo);
  if (efeitos?.flutuar) efeitos.flutuar(ator, def.nome, COR_TIPO[def.tipo] || "#e2e8f0");
}

function abrirRecuperacao(ator, slot) {
  ator.golpeSlot = slot;
  ator.golpeRecRestante = ator.golpeRecDur || tempoRecuperacao(slot.def);
  ator.conjuroRestante = 0;
  ator.conjuroSlot = null;
  fecharKi(ator);
  if (!emAvanco(ator)) pararNoLugar(ator);
}

let rajadaSeq = 1;

function soltarTiro(ator, slot, ang, extra) {
  const def = slot.def;
  const dirX = Math.cos(ang);
  const dirY = Math.sin(ang);
  const vel = extra.vel || def.vel || 14;
  const travado = ator.resultadoTurno;
  const longe = travado?.alvo
    ? Math.hypot(travado.alvo.x - ator.x, travado.alvo.y - ator.y) + 1.5
    : 0;
  let garantir = travado?.alvo || null;
  // false = pellet lateral do leque; true/undefined = herda travado do turno.
  if (extra.garantirAlvo === false) garantir = null;
  else if (extra.garantirAlvo && extra.garantirAlvo !== true) garantir = extra.garantirAlvo;
  soltarProjetil({
    x: ator.x + dirX * 0.4,
    y: ator.y + dirY * 0.4,
    z: alturaPe(ator),
    vx: dirX * vel,
    vy: dirY * vel,
    dono: ator,
    faccao: ator.faccao,
    poder: extra.poder ?? def.poder,
    tipo: def.tipo,
    categoria: def.categoria,
    defGolpe: def,
    acerto: extra.acerto != null ? extra.acerto : def.acerto,
    forma: def.forma,
    raio: extra.raio || def.raio,
    max: Math.min(ALCANCE_TIRO_MAX, Math.max(alcanceTiro(def), longe)),
    garantirAlvo: garantir,
    ensaio: !!extra.ensaio,
    arco: !!extra.arco,
    rajada: extra.rajada || 0,
    giro: extra.giro || 0,
    amp: extra.amp || 0,
    freq: extra.freq || 0,
    fase: extra.fase || 0,
    cresce: extra.cresce || 0,
    distCresce: extra.distCresce || 7,
    escala: extra.escala || 0,
    folha: extra.folha || "",
    rastroEspaco:
      extra.rastroEspaco != null
        ? extra.rastroEspaco
        : def.key === "ember" || def.key === "waterGun" || def.key === "swift" || def.key === "flamethrower"
          ? 0.12
          : folhaGolpe(def.key)
            ? 0.16
            : 0,
  });
}

function miraViva(ator, alvo) {
  const mx = (alvo?.x ?? ator.x) + (ator.leadX || 0);
  const my = (alvo?.y ?? ator.y) + (ator.leadY || 0);
  ator.miraX = mx;
  ator.miraY = my;
  return { mx, my };
}

function soltarLeque(ator, slot, receita) {
  const base = Math.atan2(ator.dirY, ator.dirX);
  const angs = angulosLeque(receita.n, receita.graus);
  const id = rajadaSeq++;
  const poder = (slot.def.poder || 0) / receita.n;
  const velocidade = receita.vel || slot.def.vel || 14;
  // Só o pellet central carrega garantirAlvo do turno — os laterais podem
  // acertar outros na trajetória sem re-travar a resolução do golpe.
  const meio = angs.length > 0 ? (angs.length - 1) >> 1 : 0;
  for (let i = 0; i < angs.length; i++) {
    const folga = receita.vel ? 0.85 + Math.random() * 0.2 : 1;
    soltarTiro(ator, slot, base + angs[i], {
      vel: velocidade * folga,
      poder,
      rajada: id,
      giro: receita.giro || 0,
      amp: receita.amp || 0,
      freq: receita.freq || 0,
      fase: (i / Math.max(1, receita.n)) * Math.PI * 2,
      escala: folhaGolpe(slot.def.key)?.escalaVoo || efeitoDe(slot.def.key)?.orbe?.escala || 0.4,
      folha: slot.def.key,
      raio: receita.amp ? 0.36 : 0.32,
      garantirAlvo: i === meio,
    });
  }
}

function dispararJato(ator, slot) {
  const receita = receitaRajada(slot.def.key);
  if (!receita) return;
  const alvo = ator.alvo;
  const mira = miraViva(ator, alvo);
  apontar(ator, mira.mx, mira.my);
  const base = Math.atan2(ator.dirY, ator.dirX);
  soltarTiro(ator, slot, base + desvioJato(receita.graus), {
    vel: receita.vel,
    poder: (slot.def.poder || 0) / receita.n,
    rajada: ator.jatoId,
    cresce: receita.cresce,
    distCresce: receita.distCresce,
    escala: folhaGolpe(slot.def.key)?.escalaVoo || efeitoDe(slot.def.key)?.orbe?.escala || 0.28,
    folha: slot.def.key,
    raio: 0.34,
  });
}

function abrirJato(ator, slot) {
  const receita = receitaRajada(slot.def.key);
  ator.jatoSlot = slot;
  ator.jatoDur = receita.dur;
  ator.jatoTempo = 0;
  ator.jatoProx = receita.intervalo;
  ator.jatoFila = receita.n - 1;
  ator.jatoId = rajadaSeq++;
  ator.conjuroRestante = 0;
  ator.conjuroSlot = null;
  ator.golpePose = "Shoot";
  dispararJato(ator, slot);
}

function encerrarJato(ator, slot) {
  ator.jatoDur = 0;
  ator.jatoTempo = 0;
  ator.jatoProx = 0;
  ator.jatoFila = 0;
  ator.jatoSlot = null;
  ator.jatoId = 0;
  abrirRecuperacao(ator, slot);
}

function tickJato(ator, dt, agora) {
  const slot = ator.jatoSlot;
  const alvo = ator.alvo;
  if (!slot || !alvo || alvo.morto) {
    cancelarGolpe(ator);
    return;
  }
  ator.jatoTempo += dt;
  while (ator.jatoFila > 0 && ator.jatoTempo >= ator.jatoProx && ator.jatoTempo < ator.jatoDur) {
    dispararJato(ator, slot);
    ator.jatoProx += receitaRajada(slot.def.key).intervalo;
    ator.jatoFila -= 1;
  }
  const mira = miraViva(ator, alvo);
  apontar(ator, mira.mx, mira.my);
  manterPoseGolpe(ator, agora);
  if (ator.jatoTempo < ator.jatoDur) return;
  encerrarJato(ator, slot);
}

function soltarGolpe(ator, slot, alvo, agora, efeitos) {
  const def = slot.def;
  apontar(ator, ator.conjuroMx, ator.conjuroMy);
  gastar(ator, slot, agora);
  marcarFuria(ator, def);
  if (efeitos.aoGolpe) efeitos.aoGolpe(ator, def);
  notar(efeitos, { tipo: "golpe", ator, def });

  if (def.poder <= 0) {
    const travado = resultadoTravado(ator, alvo);
    if (travado && (!travado.acertou || travado.imune)) {
      if (!travado.gasto) aplicarTravado(ator, alvo, agora, efeitos, travado);
      abrirRecuperacao(ator, slot);
      return;
    }
    if (travado) travado.gasto = true;
    else if (
      !CURA.test(def.key || "") &&
      alvo &&
      (def.ailment || (def.debuff && def.debuff.target !== "self")) &&
      !acertaClassico(ator, alvo, def)
    ) {
      if (efeitos?.flutuar) efeitos.flutuar(alvo, "errou", "#cbd5e1");
      notar(efeitos, { tipo: "erro", ator, alvo });
      abrirRecuperacao(ator, slot);
      return;
    }
    if (CURA.test(def.key || "")) {
      const antes = ator.hp;
      ator.hp = Math.min(ator.hpMax, ator.hp + Math.ceil(ator.hpMax * 0.22));
      efeitos.flutuar(ator, "cura", "#4ade80");
      notar(efeitos, { tipo: "cura", ator, ganho: ator.hp - antes });
    } else {
      let feito = false;
      if (def.debuff) feito = aplicarDebuff(def, ator, alvo, efeitos, agora) || feito;
      if (def.ailment) {
        aplicarAilment(def, alvo, efeitos, {
          modoTurnos: !!ator.resultadoTurno,
          agora,
        });
        feito = true;
      }
      if (!feito) {
        ator.velMul = 1.25;
        ator.velMulAte = agora + 4;
        efeitos.flutuar(ator, def.nome, "#93c5fd");
      } else {
        dispararGolpeFx(ator, alvo, def);
      }
    }
    abrirRecuperacao(ator, slot);
    return;
  }

  dispararGolpeFx(ator, alvo, def);

  if (def.forma === "projectile" || def.forma === "arc") {
    const receita = def.forma === "projectile" ? receitaRajada(def.key) : null;
    if (receita?.tipo === "jato") {
      abrirJato(ator, slot);
      return;
    }
    if (receita?.tipo === "leque") soltarLeque(ator, slot, receita);
    else {
      const vel = receita?.vel || def.vel || 14;
      const folha = folhaGolpe(def.key);
      const ef = efeitoDe(def.key);
      const temVisual = !!(folha || ef?.visual || ef?.orbe);
      soltarTiro(ator, slot, Math.atan2(ator.dirY, ator.dirX), {
        vel,
        arco: def.forma === "arc",
        folha: temVisual ? def.key : "",
        escala: folha?.escalaVoo || ef?.orbe?.escala || 0,
      });
    }
    abrirRecuperacao(ator, slot);
    return;
  }

  if (def.forma === "radius") {
    avancarNoGolpe(ator, alvo);
    const raio = Math.max(2.2, def.alcance || 2.2);
    const perto = atoresPerto(ator.x, ator.y, raio);
    for (let i = 0; i < perto.length; i++) {
      aplicarDano(ator, perto[i], def.poder, def.tipo, def.categoria, agora, efeitos, def.acerto, def.forma, 0, def);
    }
    if (ator.resultadoTurno && !ator.resultadoTurno.gasto && alvo) {
      aplicarDano(ator, alvo, def.poder, def.tipo, def.categoria, agora, efeitos, def.acerto, def.forma, 0, def);
    }
    abrirRecuperacao(ator, slot);
    return;
  }

  const alcance = alcanceCorpo(def);
  const d = alvo ? dist(ator, alvo) : Infinity;
  const travado = ator.resultadoTurno && !ator.resultadoTurno.gasto;
  // Simbiose: corpo do jogador manda — impacto imediato (snap cancela lunge).
  const fusao = !!ator.simbioseAtivo;

  // Turnos / fusão: impacto imediato. Tempo real fora da fusão: lunge controlado.
  if (travado || fusao) {
    if (alvo && !alvo._pontoOrdem && (d <= alcance * (fusao ? 1.12 : 1) || travado)) {
      if (!fusao) avancarNoGolpe(ator, alvo);
      ator.hopLift = Math.max(ator.hopLift || 0, fusao ? 0.22 : 0.28);
      aplicarDano(
        ator,
        alvo,
        def.poder,
        def.tipo,
        def.categoria,
        agora,
        efeitos,
        acertoCorpo(def.acerto, d, alcance),
        def.forma,
        0,
        def,
      );
    } else if (efeitos?.flutuar) {
      efeitos.flutuar(ator, "errou", "#cbd5e1");
      notar(efeitos, { tipo: "erro", ator, alvo });
    }
    abrirRecuperacao(ator, slot);
    return;
  }

  const aplicarHit = () => {
    const dNow = alvo ? dist(ator, alvo) : Infinity;
    if (alvo && dNow <= alcance * (1 + 0.12)) {
      ator.hopLift = Math.max(ator.hopLift || 0, 0.22);
      aplicarDano(
        ator,
        alvo,
        def.poder,
        def.tipo,
        def.categoria,
        agora,
        efeitos,
        acertoCorpo(def.acerto, dNow, alcance),
        def.forma,
        0,
        def,
      );
    } else if (efeitos?.flutuar) {
      efeitos.flutuar(ator, "errou", "#cbd5e1");
      notar(efeitos, { tipo: "erro", ator, alvo });
    }
    abrirRecuperacao(ator, slot);
  };

  if (!alvo) {
    aplicarHit();
    return;
  }
  if (!beginMeleeApproach(ator, def, alvo, aplicarHit)) {
    // Já em lunge — não empilha outro hit.
    return;
  }
}

function manterPoseGolpe(ator, agora) {
  if (!ator.golpePose) return;
  ator.pose = ator.golpePose;
  const ate = agora + Math.max(ator.conjuroRestante || 0, ator.golpeRecRestante || 0, 0.05);
  if (ate > (ator.poseAte || 0)) ator.poseAte = ate;
}

export function tickConjuracao(ator, dt, agora, efeitos) {
  if (ator.morto || ator.capturado || emRecuo(ator) || emEsquiva(ator)) {
    if (emConjuracao(ator) || (ator.golpeRecRestante || 0) > 0 || (ator.jatoDur || 0) > 0) cancelarGolpe(ator);
    return;
  }
  if ((ator.jatoDur || 0) > 0) {
    tickJato(ator, dt, agora);
    return;
  }
  if (emConjuracao(ator)) {
    const slot = ator.conjuroSlot;
    const alvo = ator.alvo;
    if (!slot || !alvo || alvo.morto) {
      cancelarGolpe(ator);
      return;
    }
    const mira = miraDoGolpe(ator, slot, alvo);
    ator.conjuroMx = mira.mx;
    ator.conjuroMy = mira.my;
    apontar(ator, mira.mx, mira.my);
    pararNoLugar(ator);
    ator.conjuroRestante -= dt;
    const dur = ator.conjuroDur || tempoPreparacao(slot.def);
    const u = 1 - Math.max(0, ator.conjuroRestante) / dur;
    if (slot.def.forma === "projectile" || slot.def.forma === "arc") pulsarKi(ator, u, dt);
    manterPoseGolpe(ator, agora);
    if (ator.conjuroRestante > 0) return;
    soltarGolpe(ator, slot, alvo, agora, efeitos);
    return;
  }
  if ((ator.golpeRecRestante || 0) <= 0) return;
  if (!emAvanco(ator)) pararNoLugar(ator);
  ator.golpeRecRestante = Math.max(0, ator.golpeRecRestante - dt);
  manterPoseGolpe(ator, agora);
  if (ator.golpeRecRestante > 0) return;
  ator.golpeSlot = null;
  ator.golpePose = "";
  ator.golpeClip = 0;
}

function avancarNoGolpe(ator, alvo) {
  const dx = (alvo?.x ?? ator.x + ator.dirX) - ator.x;
  const dy = (alvo?.y ?? ator.y + ator.dirY) - ator.y;
  const len = Math.hypot(dx, dy) || 1;
  const dist = Math.min(0.72, Math.max(0.18, len - 0.58));
  comecarAvanco(ator, dx / len, dy / len, dist);
}

function executar(ator, slot, alvo, agora, efeitos) {
  tocarGrito(ator, { x: ator.x, y: ator.y, importante: true });
  const mira = miraDoGolpe(ator, slot, alvo);
  comecarPreparacao(ator, slot, mira.mx, mira.my, agora, efeitos);
}

function soltarImediato(ator, slot, alvo, agora, efeitos) {
  tocarGrito(ator, { x: ator.x, y: ator.y, importante: true });
  const mira = miraDoGolpe(ator, slot, alvo);
  ator.conjuroMx = mira.mx;
  ator.conjuroMy = mira.my;
  apontar(ator, mira.mx, mira.my);
  const distancia = slot.def.forma === "projectile" || slot.def.forma === "arc";
  const pose = distancia ? "Shoot" : "Attack";
  marcarPose(ator, pose, agora);
  ator.golpePose = ator.pose;
  const clip = distancia ? Math.max(0.4, tempoClipGolpe(ator, "Shoot")) : tempoClipGolpe(ator, "Attack");
  ator.golpeRecDur = Math.max(0.16, clip);
  ator.golpeClip = 0;
  if (ator.poseAte < agora + clip) ator.poseAte = agora + clip;
  if (efeitos?.flutuar) efeitos.flutuar(ator, slot.def.nome, COR_TIPO[slot.def.tipo] || "#e2e8f0");
  soltarGolpe(ator, slot, alvo, agora, efeitos);
}

function slotEnsaio(ator, alvo, d) {
  const golpes = ator?.golpes;
  if (!golpes || !alvo) return null;
  const evitar = ator.ensaioEvitar || "";
  let reserva = null;
  for (let i = 0; i < golpes.length; i++) {
    const g = golpes[i];
    const def = g.def;
    if (!def || (def.poder || 0) <= 0) continue;
    if (def.key && def.key === evitar) {
      if (!reserva) reserva = g;
      continue;
    }
    if (serveEnsaio(ator, alvo, def, d)) return g;
  }
  if (reserva && serveEnsaio(ator, alvo, reserva.def, d)) return reserva;
  return null;
}

function serveEnsaio(ator, alvo, def, d) {
  const forma = def.forma;
  if ((forma === "projectile" || forma === "arc") && usaDistancia(ator)) {
    return d <= alcanceTiro(def) && tiroLimpo(ator, alvo);
  }
  if (!usaCorpo(ator)) return false;
  if (forma === "contact") return d <= alcanceCorpo(def);
  if (forma === "radius") return d <= Math.max(2.2, def.alcance || 2.2);
  return false;
}

/** Golpe de mentira entre os turnos. Não gasta PP e o acerto sai zerado. */
export function ensaiarGolpe(ator, agora, efeitos) {
  if (!ator || ator.ensaioFeito) return;
  if (emConjuracao(ator) || (ator.golpeRecRestante || 0) > 0 || (ator.jatoDur || 0) > 0) return;
  if (ator.morto || ator.capturado || emRecuo(ator) || emAvanco(ator) || emEsquiva(ator)) return;
  const alvo = ator.alvo;
  if (!alvo || alvo.morto) return;
  const d = dist(ator, alvo);
  const slot = slotEnsaio(ator, alvo, d);
  if (!slot) return;
  ator.ensaioFeito = true;
  ator.resultadoTurno = null;
  const mira = miraDoGolpe(ator, slot, alvo);
  ator.conjuroMx = mira.mx;
  ator.conjuroMy = mira.my;
  ator.miraX = mira.mx;
  ator.miraY = mira.my;
  apontar(ator, mira.mx, mira.my);
  const def = slot.def;
  const distancia = def.forma === "projectile" || def.forma === "arc";
  const pose = distancia ? "Shoot" : "Attack";
  marcarPose(ator, pose, agora);
  ator.golpePose = ator.pose;
  const clip = distancia ? 0.35 : tempoClipGolpe(ator, "Attack");
  ator.golpeRecDur = Math.max(0.14, clip);
  ator.golpeClip = 0;
  if (ator.poseAte < agora + clip) ator.poseAte = agora + clip;
  tocarGrito(ator, { x: ator.x, y: ator.y, importante: false });
  if (efeitos?.flutuar) efeitos.flutuar(ator, def.nome, COR_TIPO[def.tipo] || "#e2e8f0");
  if (efeitos?.aoGolpe) efeitos.aoGolpe(ator, def);
  if (distancia) {
    soltarTiro(ator, slot, Math.atan2(ator.dirY, ator.dirX), {
      vel: def.vel || 14,
      arco: def.forma === "arc",
      acerto: 0,
      ensaio: true,
    });
    abrirRecuperacao(ator, slot);
    return;
  }
  if (def.forma === "radius") {
    avancarNoGolpe(ator, alvo);
    const raio = Math.max(2.2, def.alcance || 2.2);
    const perto = atoresPerto(ator.x, ator.y, raio);
    for (let i = 0; i < perto.length; i++) {
      aplicarDano(ator, perto[i], def.poder, def.tipo, def.categoria, agora, efeitos, 0, def.forma, 0, def);
    }
    abrirRecuperacao(ator, slot);
    return;
  }
  avancarNoGolpe(ator, alvo);
  ator.hopLift = Math.max(ator.hopLift || 0, 0.28);
  aplicarDano(ator, alvo, def.poder, def.tipo, def.categoria, agora, efeitos, 0, def.forma, 0, def);
  abrirRecuperacao(ator, slot);
}

/** Slot Z/X/C/V da simbiose. O alvo já está em ator.alvo. */
export function dispararSlotSimbiose(ator, indice, agora, efeitos) {
  const slot = ator?.golpes?.[indice | 0];
  if (!slot?.def) return false;
  if (!podeGastarPp(ator, slot.def)) return false;
  return dispararGolpeTurno(ator, slot, agora, efeitos);
}

/** Slot pedido pela ordem de campo. Não passa por escolher(). */
export function dispararSlotOrdenado(ator, indice, alvo, agora, efeitos) {
  const slot = ator?.golpes?.[indice | 0];
  if (!slot?.def || !alvo || alvo.morto) return false;
  if (!podeGastarPp(ator, slot.def)) return false;
  ator.alvo = alvo;
  ator.miraX = alvo.x;
  ator.miraY = alvo.y;
  return dispararGolpeTurno(ator, slot, agora, efeitos);
}

/** Básico se o alvo marcado está no alcance. */
export function dispararBasicoSimbiose(ator, agora, efeitos) {
  const alvo = ator?.alvo;
  if (!ator || !alvo || alvo.morto || alvo.capturado) return false;
  const slot = escolherBasico(ator, alvo, dist(ator, alvo));
  if (!slot) return false;
  return dispararGolpeTurno(ator, slot, agora, efeitos);
}

export function dispararGolpeTurno(ator, slot, agora, efeitos) {
  if (!ator || !slot) return false;
  if ((slot.cd || 0) > 0 && !(slot.basico || slot.def?.key === "basico")) return false;
  if (emConjuracao(ator) || (ator.golpeRecRestante || 0) > 0 || (ator.jatoDur || 0) > 0) return false;
  if (!(slot.basico || slot.def?.key === "basico") && !podeGastarPp(ator, slot.def)) return false;
  const alvo = ator.alvo;
  if (!alvo || alvo.morto) return false;
  soltarImediato(ator, slot, alvo, agora, efeitos);
  return true;
}

export function tentarGolpe(ator, agora, efeitos) {
  if (emConjuracao(ator) || (ator.golpeRecRestante || 0) > 0 || (ator.jatoDur || 0) > 0) return;
  if (isCombatMotionLocked(ator)) return;
  const recuoHerdado = ator.recuoNoTick == null ? emRecuo(ator) : ator.recuoNoTick > 0;
  if (ator.morto || ator.capturado || ator.dormindo > 0 || recuoHerdado || emAvanco(ator) || emEsquiva(ator)) return;
  if (ator.status === "freeze") return;
  const acao = podeAgir(ator);
  if (!acao.ok) {
    if (acao.aviso && acao.motivo === "paralysis" && efeitos?.flutuar) {
      efeitos.flutuar(ator, "paralisado", "#facc15");
    }
    return;
  }
  // Tempo real: ~1/3 de chance de se bater quando confuso.
  if (estaConfuso(ator) && Math.random() < 0.33) {
    if (efeitos?.flutuar) efeitos.flutuar(ator, "confuso!", "#e9d5ff");
    marcarPose(ator, "Hurt", agora);
    aplicarDanoConfusao(ator, efeitos);
    ator.golpeRecRestante = Math.max(ator.golpeRecRestante || 0, 0.55);
    return;
  }
  const alvo = ator.alvo;
  if (!alvo || alvo.morto || alvo.capturado) return;
  if (alvo.hp <= 0 && alvo.faccao === "treinador") return;
  const d = dist(ator, alvo);
  const slot = escolher(ator, alvo, d);
  if (!slot) return;
  executar(ator, slot, alvo, agora, efeitos);
}

export function impactoProjetil(projetil, alvo, agora, efeitos) {
  const dono = projetil.dono;
  aplicarDano(
    dono,
    alvo,
    projetil.poder,
    projetil.tipo,
    projetil.categoria,
    agora,
    efeitos,
    projetil.acerto,
    projetil.forma,
    projetil.rajada,
    projetil.defGolpe || dono?.golpeSlot?.def,
  );
  // Origem do tiro (baseX/Y) — party investiga se ainda não via o atirador.
  if (alvo?.faccao === "party" && dono && !alvo.morto) {
    marcarTiroRanged(alvo, dono, {
      x: projetil.baseX ?? dono.x,
      y: projetil.baseY ?? dono.y,
      z: dono.elevacao ?? dono.z ?? projetil.z,
    });
  }
}

export { atorMorreu };
