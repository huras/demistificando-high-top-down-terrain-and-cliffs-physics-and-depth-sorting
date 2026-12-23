/** Fachada que o loop chama. Trava o mundo quando a interface ou a sala está aberta. */

import { teclaAgora, teclaBaixa } from "../entrada/teclado.js";
import { obterClimaJogo } from "../clima/amostra.js";
import { lerMixClima } from "../render/3d/ceu/clima.js";
import { obterHora } from "../render/3d/ceu/controleCeu.js";
import { zonaNoMundo } from "../mundo/regiao/grafoKanto.js";
import {
  definirGateEvolucao,
  evolucaoAberta,
  tratarTeclaEvolucao,
} from "../pokemon/evolucaoCinema.js";
import {
  aprenderGolpeAberto,
  aprenderGolpePendente,
  definirGateAprenderGolpe,
  tratarTeclaAprenderGolpe,
} from "../pokemon/aprenderGolpeCinema.js";
import {
  alternarMudo,
  atualizarAudio,
  definirBgm,
  destravarAudio,
  estaMudo,
  sincronizarBgm,
  temTrilha,
} from "./audio.js";
import { bgmHistoria } from "../historia/bgmHistoria.js";
import { tickInundar } from "../mundo/agua/inundar.js";
import { flushEditsIdb } from "../mundo/voxel/storeMundo.js";
import { tickBlocos } from "./blocos.js";
import { atualizarBillboardsBerry } from "./billboards.js";
import {
  celulaAlvo,
  dicaFerramenta,
  entradaPerto,
  plantarOuColher,
  colherSilvestre,
  colherCanteiro,
  checarEscadasCondominio,
  checarSaidaSala,
  entrarApartamentoCondominio,
  restaurarInteriorSalvo,
  sairInterior,
  tentarEntrar,
  tickCampo,
  trocarAndarCondominio,
} from "./campo.js";
import {
  abrirPainel,
  alternarSlot,
  aoMudar,
  avisar,
  carregar,
  contarTempoJogo,
  estado,
  fecharTopo,
  registrarParty,
  registrarPosicao,
  salvar,
  soltarSlotVazio,
  uiAberta,
} from "./estado.js";
import { aoFalharGravacao, dadosDaSessao, gravarPendenteSincrono } from "../save/sessao.js";
import { ligarRoda, tickRoda } from "./roda.js";
import {
  bootHistoria,
  tickHistoria,
  interagirHistoria,
  historiaBloqueiaMovimento,
} from "../historia/index.js";
import { desenharSala, ligarSala, moverSala, pertoDe, redimensionarSala } from "./sala.js";
import { alvoLaboratorio, executarAlvoLaboratorio } from "./laboratorio.js";
import { alvoDoHub, executarAlvoHub, promptDoHub } from "./hub.js";
import { alvoMovelCasa, executarMovelCasa } from "./moveisCasa.js";
import { atualizarCuraMaquina, curaOcupada } from "./maquinaCura.js";
import { promptDoLaboratorio } from "../mundo/cidade/laboratorio.js";
import { fecharCartaGanho, tickGanho } from "./ganhoItem.js";
import { acaoContexto, acaoConsomeE } from "./acaoContexto.js";
import {
  definirAvisarDesbloqueioNinho,
  depositarNoNinho,
  dicaDesafioNinho,
} from "../pokemon/desafioNinho/index.js";
import { tentarEntrarSantuario } from "../santuario/entrar.js";
import { reclamarTotem } from "../santuario/gemas.js";
import { tickFeixe, feixeAtivo } from "../santuario/feixe.js";
import { atualizarBussolaSantuario } from "../santuario/bussolaHud.js";
import { puzzleSantuarioAberto } from "../santuario/puzzleModal.js";
import { tickDescobertaMapa } from "../mapa/descoberta.js";
import { avancarDialogo, atualizarLeve, definirCorpo, falarCom, falarNpcMundo, lerPlaca, ligarUi, pintar, promptDe } from "./ui.js";
import { npcPertoDe } from "../npc/index.js";
import {
  batalhaTreinadorAtiva,
  tickBatalhaViajante,
} from "../npc/viajantes/batalha.js";
import { stageSandboxAtivo } from "../combate/stage/sessao.js";
import {
  abrirMapa,
  cancelarConfirmacaoMapa,
  fecharMapa,
  mapaAberto,
  mapaViajando,
  zoomMapa,
} from "../ui/mapa/mapaMundo.js";
import { teleporteOcupado } from "./teleporte.js";
import { portaOcupada, tickPortaTransicao } from "./portaTransicao.js";
import { tentarEntrarCaverna, tickCaverna } from "../caverna/entrar.js";
import { tentarChutarPedra } from "../caverna/puzzle/runtime.js";
import { toggleMenu, semearDexParty } from "./apiHud.js";
import { bootHudCompleto, tickHudCampo } from "./hud/bootHud.js";
import { apiQuestBoard } from "./hud/questBoard/janela.js";
import { jogadorMorto } from "./hud/morte.js";
import { tickMissoesQuadro } from "../quests/runtime.js";
import { FORCA } from "../config.js";
import {
  iniciarForca,
  tickForca,
  promptForca,
  tentarPegarComE,
} from "../forca/tickForca.js";
import { tickEncaixeLetras } from "../letras/runtime.js";
import { t } from "./i18n.js";
import { tickConstrucao, definirMiraConstrucao } from "../construir/tick.js";
import { obterCenario3d } from "../render/3d/cenario3d.js";

let viewport = null;
let toastAte = 0;

function campoFocado() {
  const el = document.activeElement;
  if (el?.tagName === "TEXTAREA") return true;
  if (el?.tagName !== "INPUT") return false;
  const tipo = el.type;
  return tipo === "text" || tipo === "search" || tipo === "number" || tipo === "password";
}

export function jogoTravaMundo() {
  // uiAberta() já inclui menu/dex/status/aprenderGolpe
  return (
    uiAberta() ||
    mapaAberto() ||
    teleporteOcupado() ||
    portaOcupada() ||
    evolucaoAberta() ||
    aprenderGolpeAberto() ||
    batalhaTreinadorAtiva() ||
    !!estado.batalhaTreinador ||
    stageSandboxAtivo() ||
    historiaBloqueiaMovimento()
  );
}

function pintarBotaoSom(botao) {
  const off = estaMudo();
  botao.setAttribute("aria-pressed", off ? "true" : "false");
  botao.setAttribute(
    "aria-label",
    off ? "Ligar música e efeitos sonoros" : "Desligar música e efeitos sonoros",
  );
  botao.title = off ? "Som desligado" : "Música e efeitos";
}

function ligarBotaoSom() {
  const botao = document.getElementById("btn-som");
  if (!botao) return;
  pintarBotaoSom(botao);
  botao.addEventListener("pointerdown", (ev) => ev.stopPropagation());
  botao.addEventListener("click", () => {
    alternarMudo();
    pintarBotaoSom(botao);
  });
}

export function montarJogo(opts) {
  viewport = opts.viewport;
  const overlay = document.getElementById("jogo-hud");
  ligarUi(overlay);
  ligarRoda();
  ligarSala(document.getElementById("jogo-sala"));
  bootHudCompleto();
  definirGateAprenderGolpe(
    () => !uiAberta() && !jogadorMorto() && !mapaAberto() && !evolucaoAberta(),
  );
  definirGateEvolucao(
    () =>
      !uiAberta() &&
      !jogadorMorto() &&
      !mapaAberto() &&
      !aprenderGolpePendente(),
  );
  carregar();
  bootHistoria(dadosDaSessao());
  // Mundo já streamou no outdoor; se o save estava dentro, entra no bolso agora.
  if (opts.corpo) restaurarInteriorSalvo(opts.corpo);
  semearDexParty();
  iniciarForca(FORCA);
  aoMudar(pintar);
  pintar();
  ligarBotaoSom();
  window.addEventListener("pointerdown", destravarAudio, { once: true });
  window.addEventListener("keydown", destravarAudio, { once: true });
  window.addEventListener("beforeunload", () => {
    salvar({ silencioso: true });
    gravarPendenteSincrono();
    void flushEditsIdb();
  });
  aoFalharGravacao(() => {
    estado.itemGet = t("titulo.erroGravar");
    avisar();
  });
  const rect = viewport?.getBoundingClientRect();
  redimensionarSala(Math.floor(rect?.width || 960), Math.floor(rect?.height || 540));
}

export function tickJogo(dt, corpo) {
  contarTempoJogo(dt);
  atualizarCuraMaquina(dt);
  tickGanho(dt);
  definirCorpo(corpo);
  registrarPosicao(corpo);
  if (batalhaTreinadorAtiva() || estado.batalhaTreinador) {
    tickBatalhaViajante(dt);
    return;
  }
  tickHudCampo(dt, corpo);
  tickHistoria(corpo, dt);
  if (!estado.questBoardOpen && !jogadorMorto()) {
    tickMissoesQuadro(corpo, dt);
  }
  registrarParty();
  soltarSlotVazio();
  tickCampo(dt);
  if (!estado.interior) {
    const mira = celulaAlvo(corpo);
    if (mira) definirMiraConstrucao(mira.x + 0.5, mira.y + 0.5);
    else definirMiraConstrucao(corpo.x, corpo.y);
    try {
      tickConstrucao(corpo, dt, obterCenario3d());
    } catch {
      tickConstrucao(corpo, dt, null);
    }
  }
  if (!campoFocado() && !jogadorMorto()) {
    tickForca(dt, corpo, { trava: jogoTravaMundo() || !!estado.interior });
  }
  tickEncaixeLetras(dt);
  tickDescobertaMapa(corpo, { interior: !!estado.interior });
  tickBlocos(corpo, dt);
  tickInundar(dt);
  if (!campoFocado()) {
    tickRoda();
    lerTeclas(corpo);
  }
  if (
    !estado.interior &&
    !estado.dialogo &&
    !estado.painel &&
    !jogadorMorto() &&
    !mapaAberto()
  ) {
    tentarEntrarCaverna(corpo);
  }
  tickCaverna(dt, corpo);
  if (estado.interior?.sala3d) {
    checarSaidaSala(corpo);
    if (estado.interior.papel === "condominio") checarEscadasCondominio(corpo);
  } else if (
    estado.interior &&
    !estado.dialogo &&
    !estado.painel &&
    !estado.construir &&
    !estado.craft &&
    !mapaAberto()
  ) {
    moverSala(dt);
    if (estado.interior?.saindo) sairInterior(corpo);
  }
  let porta = null;
  const livre =
    !estado.interior &&
    !estado.dialogo &&
    !estado.painel &&
    !estado.construir &&
    !estado.craft &&
    !corpo.escalando &&
    !corpo.voando;
  if (livre && !campoFocado()) porta = entradaPerto(corpo.x, corpo.y);
  const alvo = estado.interior && !estado.interior.sala3d ? pertoDe(estado.interior) : null;
  const ferramenta = dicaFerramenta();
  const noLab = estado.interior?.sala3d && estado.interior.papel === "lab";
  const papelHub = estado.interior?.sala3d ? estado.interior.papel : "";
  const alvoLab = noLab && !estado.dialogo && !estado.painel && !estado.ganhoAberto ? alvoLaboratorio(corpo.x, corpo.y) : null;
  const alvoHub =
    (papelHub === "centro" ||
      papelHub === "loja" ||
      papelHub === "ginasio" ||
      papelHub === "mansao" ||
      papelHub === "condominio") &&
    !estado.dialogo &&
    !estado.painel &&
    !estado.ganhoAberto
      ? alvoDoHub(papelHub, corpo.x, corpo.y)
      : null;
  const alvoCasa =
    papelHub === "casa" &&
    !estado.dialogo &&
    !estado.painel &&
    !estado.construir &&
    !estado.craft &&
    !estado.ganhoAberto
      ? alvoMovelCasa(corpo.x, corpo.y)
      : null;
  const curaPerto =
    (alvoLab?.tipo === "cura" || alvoHub?.tipo === "cura") && !curaOcupada();
  const entrarPorta = !!porta && !estado.interior && !(estado.saidaGrace > 0);
  const acao = acaoContexto({
    corpo,
    entrarPorta,
    curaPerto,
    alvoLab,
    alvoHub,
    alvoCasa,
    papelHub,
    interior: estado.interior,
  });
  const pf = !jogadorMorto() ? promptForca(corpo) : null;
  const npcFalar =
    !jogadorMorto() && !alvoLab && !alvoHub && !alvoCasa
      ? npcPertoDe(corpo.x, corpo.y)
      : null;
  if (jogadorMorto()) {
    estado.promptEntrar = false;
    estado.promptRotulo = "";
    estado.promptTecla = "e";
    estado.promptAncora = null;
    estado.prompt = "";
  } else if (acao) {
    // Mesmo chip do Escalar / Entrar / Colher.
    estado.promptEntrar = true;
    estado.promptRotulo = acao.rotulo || "Entrar";
    estado.promptTecla = "e";
    estado.promptAncora = acao.ancora || null;
  } else if (pf?.kind === "grab" || pf?.kind === "place") {
    estado.promptEntrar = true;
    estado.promptRotulo = pf.kind === "place" ? "Soltar" : "Pegar";
    estado.promptTecla = "e";
    const alvo = pf.target?.prop || pf.target?.enemy || null;
    estado.promptAncora = alvo
      ? { x: alvo.x, y: alvo.y, z: alvo.z ?? corpo.z ?? 0 }
      : null;
  } else if (npcFalar) {
    // Falar (R): mesmo chip visual do E, tecla R ativa.
    estado.promptEntrar = true;
    estado.promptRotulo = npcFalar.nome || "Falar";
    estado.promptTecla = "r";
    estado.promptAncora = {
      x: npcFalar.x,
      y: npcFalar.y,
      z: Number.isFinite(npcFalar.z) ? npcFalar.z : corpo.z ?? 0,
    };
  } else {
    estado.promptEntrar = false;
    estado.promptRotulo = "";
    estado.promptTecla = "e";
    estado.promptAncora = null;
  }
  const livreDeMenu =
    !estado.painel &&
    !estado.roda &&
    !estado.construir &&
    !estado.craft &&
    !estado.ganhoAberto &&
    !jogadorMorto();
  if (!mapaAberto() && !campoFocado() && !jogadorMorto() && estado.dialogo && teclaAgora("KeyE")) {
    avancarDialogo();
  } else if (
    !mapaAberto() &&
    !campoFocado() &&
    !puzzleSantuarioAberto() &&
    !feixeAtivo() &&
    !portaOcupada() &&
    livreDeMenu
  ) {
    // Escalar/soltar NÃO pode chamar teclaAgora aqui — senão o edge some
    // antes de atualizarMovimento() e o climb nunca gruda.
    if (acaoConsomeE(acao)) {
      if (teclaAgora("KeyE")) executarAcaoE(acao, corpo, porta, alvoLab, alvoHub);
    } else if (!acao && (pf?.kind === "grab" || pf?.kind === "place")) {
      if (teclaAgora("KeyE")) tentarPegarComE(corpo);
    }
  }
  tickFeixe(dt);
  tickPortaTransicao(dt);
  atualizarBussolaSantuario(corpo, !!estado.interior);
  if (!jogadorMorto()) {
    // Chip de ação (Pegar/Soltar) já cuida do feedback principal.
    // Texto secundário: pesado / laboratório / hub / ferramenta.
    let texto = "";
    if (pf?.kind === "place" && pf.mobility?.kind === "heavy") {
      texto = t("forca.pesado");
    } else if (!estado.promptEntrar) {
      texto = alvoLab
        ? promptDoLaboratorio(alvoLab)
        : alvoHub
          ? promptDoHub(papelHub, alvoHub)
          : promptDe(alvo, ferramenta);
    }
    estado.prompt = acaoConsomeE(acao) ? "" : texto;
  }
  const trilhaHistoria = bgmHistoria();
  if (trilhaHistoria && temTrilha(trilhaHistoria)) {
    definirBgm(trilhaHistoria);
  } else {
    sincronizarBgm({
      dt,
      x: corpo.x,
      y: corpo.y,
      interior: estado.interior,
      zona: zonaNoMundo(corpo.x, corpo.y),
      hora: obterHora(),
      climaJogo: obterClimaJogo(),
    });
  }
  atualizarAudio(dt, lerMixClima(), !!estado.interior);
  atualizarBillboardsBerry();
  if (estado.itemGet) {
    if (toastAte <= 0) toastAte = 2.4;
    toastAte -= dt;
    if (toastAte <= 0) {
      estado.itemGet = "";
      toastAte = 0;
    }
  }
  atualizarLeve(dt);
  const rect = viewport?.getBoundingClientRect();
  const w = Math.floor(rect?.width || 960);
  const h = Math.floor(rect?.height || 540);
  const sala = document.getElementById("jogo-sala");
  if (sala && (sala.width !== w || sala.height !== h)) redimensionarSala(w, h);
  desenharSala(w, h);
}

function executarAcaoE(acao, corpo, porta, alvoLab, alvoHub) {
  if (acao.id === "entrar") tentarEntrar(corpo, porta);
  else if (acao.id === "entrarArmazem" || acao.id === "falarHistoria") {
    interagirHistoria(corpo);
  } else if (acao.id === "falarSantuario" || acao.id === "entrarSantuario") {
    tentarEntrarSantuario(corpo, acao.stone);
  } else if (acao.id === "chutarPedra") {
    tentarChutarPedra(corpo);
  } else if (acao.id === "totemSantuario") {
    if (acao.totem?.cleared) mostrar("O totem já entregou sua gema.");
    else {
      const r = reclamarTotem();
      if (r.msg) mostrar(r.msg);
    }
  } else if (acao.id === "cura") {
    if (alvoHub?.tipo === "cura") executarAlvoHub(alvoHub);
    else executarAlvoLaboratorio(alvoLab);
  } else if (
    acao.id === "curaCasa" ||
    acao.id === "pcCasa" ||
    acao.id === "craftCasa" ||
    acao.id === "camaCasa"
  ) {
    executarMovelCasa(acao.alvoCasa);
  } else if (acao.id === "pc") executarAlvoHub(alvoHub);
  else if (acao.id === "pcLab") executarAlvoLaboratorio(alvoLab);
  else if (acao.id === "loja") executarAlvoHub(alvoHub);
  else if (acao.id === "hubFalar") executarAlvoHub(alvoHub);
  else if (acao.id === "condoEscada" && alvoHub?.tipo === "escada") {
    trocarAndarCondominio(corpo, alvoHub.dir || 1);
  } else if (acao.id === "condoApto" && alvoHub?.tipo === "apartamento") {
    entrarApartamentoCondominio(corpo, alvoHub);
  } else if (acao.id === "capsula") executarAlvoLaboratorio(alvoLab);
  else if (acao.id === "inicial") executarAlvoLaboratorio(alvoLab);
  else if (acao.id === "placa") lerPlaca(acao.placa);
  else if (acao.id === "colher") {
    const msg = colherSilvestre(acao.arbusto);
    if (msg) mostrar(msg);
  } else if (acao.id === "colherCanteiro") {
    const msg = colherCanteiro(acao.plot);
    if (msg) mostrar(msg);
  } else if (acao.id === "desafioNinhoDepositar") {
    const r = depositarNoNinho(acao.lar);
    if (r?.msg) mostrar(r.msg);
  } else if (acao.id === "desafioNinhoInfo") {
    const msg = dicaDesafioNinho(acao.lar);
    if (msg) mostrar(msg);
  }
}

function lerTeclas(corpo) {
  if (jogadorMorto()) return;
  if (aprenderGolpeAberto()) {
    const codes = [
      "Escape",
      "Enter",
      "Space",
      "KeyZ",
      "KeyX",
      "ArrowLeft",
      "ArrowRight",
      "KeyA",
      "KeyD",
      "Digit1",
      "Digit2",
      "Digit3",
      "Digit4",
      "Numpad1",
      "Numpad2",
      "Numpad3",
      "Numpad4",
    ];
    for (let i = 0; i < codes.length; i++) {
      if (teclaAgora(codes[i]) && tratarTeclaAprenderGolpe(codes[i])) return;
    }
    return;
  }
  if (evolucaoAberta()) {
    const codes = [
      "Escape",
      "Enter",
      "Space",
      "KeyZ",
      "KeyX",
      "KeyN",
      "KeyB",
    ];
    for (let i = 0; i < codes.length; i++) {
      if (teclaAgora(codes[i]) && tratarTeclaEvolucao(codes[i])) return;
    }
    return;
  }
  if (mapaAberto()) {
    if (mapaViajando()) {
      teclaAgora("Escape");
      teclaAgora("KeyM");
      teclaAgora("Equal");
      teclaAgora("NumpadAdd");
      teclaAgora("Minus");
      teclaAgora("NumpadSubtract");
      return;
    }
    if (teclaAgora("Escape")) {
      if (!cancelarConfirmacaoMapa()) fecharMapa();
    } else if (teclaAgora("KeyM")) fecharMapa();
    if (teclaAgora("Equal") || teclaAgora("NumpadAdd")) zoomMapa(1.18);
    if (teclaAgora("Minus") || teclaAgora("NumpadSubtract")) zoomMapa(1 / 1.18);
    return;
  }
  if (estado.ganhoAberto && teclaAgora("Escape")) {
    fecharCartaGanho();
    return;
  }
  if (estado.questBoardOpen && teclaAgora("Escape")) {
    apiQuestBoard()?.handleKey("Escape");
    return;
  }
  if (
    (estado.painel ||
      estado.menuAberto ||
      estado.dexAberta ||
      estado.capsulaAberta ||
      estado.statusAberto ||
      estado.skillAberto ||
      estado.statusMonAberto ||
      estado.dialogo ||
      estado.roda ||
      estado.construir ||
      estado.craft) &&
    teclaAgora("Escape")
  ) {
    fecharTopo();
  }
  if (estado.ganhoAberto) return;
  if (estado.questBoardOpen) return;

  if (teclaAgora("Tab")) {
    toggleMenu();
    return;
  }
  if (teclaAgora("KeyP")) {
    toggleMenu("party");
    return;
  }
  if (teclaAgora("KeyI") || teclaAgora("KeyB")) {
    if (estado.dialogo || estado.roda) return;
    toggleMenu("bag");
    return;
  }
  if (teclaAgora("KeyR") && !estado.roda) interagir(corpo);
  if (
    estado.painel ||
    estado.menuAberto ||
    estado.dexAberta ||
    estado.capsulaAberta ||
    estado.statusAberto ||
    estado.skillAberto ||
    estado.statusMonAberto ||
    estado.dialogo ||
    estado.roda ||
    estado.construir ||
    estado.craft
  ) {
    return;
  }
  if (teleporteOcupado()) teclaAgora("KeyM");
  else if (teclaAgora("KeyM")) abrirMapa(corpo.x, corpo.y);
}

function interagir(corpo) {
  destravarAudio();
  if (estado.dialogo) {
    avancarDialogo();
    return;
  }
  if (estado.painel || estado.construir || estado.craft || estado.roda) return;
  if (interagirHistoria(corpo)) return;
  if (estado.interior?.sala3d && estado.interior.papel === "lab") {
    const perto = alvoLaboratorio(corpo.x, corpo.y);
    if (perto) executarAlvoLaboratorio(perto);
    return;
  }
  if (
    estado.interior?.sala3d &&
    (estado.interior.papel === "centro" ||
      estado.interior.papel === "loja" ||
      estado.interior.papel === "ginasio" ||
      estado.interior.papel === "mansao" ||
      estado.interior.papel === "condominio")
  ) {
    const perto = alvoDoHub(estado.interior.papel, corpo.x, corpo.y);
    if (perto?.tipo === "escada") {
      trocarAndarCondominio(corpo, perto.dir || 1);
      return;
    }
    if (perto?.tipo === "apartamento") {
      entrarApartamentoCondominio(corpo, perto);
      return;
    }
    if (perto) executarAlvoHub(perto);
    return;
  }
  if (estado.interior?.sala3d && estado.interior.papel === "casa") {
    const npcCasa = npcPertoDe(corpo.x, corpo.y);
    if (npcCasa) {
      falarNpcMundo(npcCasa);
      return;
    }
  }
  if (estado.interior) {
    const perto = pertoDe(estado.interior);
    if (perto) {
      falarCom(perto);
      return;
    }
    return;
  }
  const npc = npcPertoDe(corpo.x, corpo.y);
  if (npc) {
    falarNpcMundo(npc);
    return;
  }
  const madura = plantarOuColher(celulaAlvo(corpo), null);
  if (madura) mostrar(madura);
}

function mostrar(msg) {
  estado.itemGet = msg;
  toastAte = 2.4;
  atualizarLeve();
}

definirAvisarDesbloqueioNinho(mostrar);

export function teclaBaixaJogo(codigo) {
  return teclaBaixa(codigo);
}
