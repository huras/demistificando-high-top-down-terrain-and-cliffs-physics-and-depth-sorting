import {
  CAMINHOS,
  CHUNK_XZ,
  CHUNK_Y,
  PASSO_HORIZONTE,
  PASSO_MALHA_SUAVE,
  RAIO_HORIZONTE,
  RAIO_HORIZONTE_MAX,
  RAIO_HORIZONTE_MIN,
  RAIO_STREAM,
  RAIO_STREAM_BOLSO,
  RAIO_STREAM_MAX,
  RAIO_STREAM_MIN,
  RAIO_SUAVE,
  RAIO_SUAVE_MAX,
  RAIO_SUAVE_MIN,
  ZOOM_PASSO,
  USAR_PATCH_DEMO,
} from "./config.js";
import { alturaSobPes } from "./fisica/colisao.js";
import { ligarEdicaoBlocos } from "./entrada/edicaoBlocos.js";
import { atualizarHoverBloco, ligarHoverBloco } from "./entrada/hoverBloco.js";
import { atualizarHoverDetalhe } from "./campo/hoverDetalhe.js";
import {
  botaoDireitoSegurado,
  botaoEsquerdoSegurado,
  consumirMovimentoMouse,
  consumirSolturaDireita,
  consumirSolturaEsquerda,
  definirPredicadoTravaMira,
  desligarPonteiro3d,
  ligarPonteiro3d,
  soltarTravaMira,
} from "./entrada/ponteiro3d.js";
import { cancelarRanged, rangedNaMao, tickRanged } from "./jogo/ranged.js";
import { estaCarregandoForca } from "./forca/sistemaForca.js";
import { iniciarTeclado, teclaAgora } from "./entrada/teclado.js";
import { avancarHora, obterClima, alternarClima } from "./render/3d/ceu/controleCeu.js";
import { forcarClimaPreset } from "./clima/amostra.js";
import { atualizarAgente, criarAgente, resetarNav } from "./fisica/agente.js";
import { atualizarMovimento, criarCorpo } from "./fisica/movimento.js";
import {
  definirCorposAtores,
  definirCorposFixos,
  resolverForaDeObstaculo,
} from "./fisica/obstaculos.js";
import { iniciarStamina } from "./fisica/stamina.js";
import { AGENTE_DIST_SEGUIR, OFFSET_NPC } from "./navegacao/espacoSeguir.js";
import { tickFilaPath } from "./navegacao/filaPath.js";
import { atualizarPasseio, focoPasseio, ligarBotaoPasseio, passeioAtivo } from "./debug/passeioKanto.js";
import { CAPS_PADRAO } from "./navegacao/capacidades.js";
import { carregarCatalogo } from "./mundo/bioma/catalogo.js";
import { carregarDetalhe } from "./mundo/bioma/detalhe.js";
import { carregarKits } from "./mundo/bioma/kits.js";
import { gravarRecorteAoRedor } from "./diagnostico/recorteFaces.js";
import { SPAWN as SPAWN_DEMO } from "./mundo/mapaDemo.js";
import { SPAWN_PALLET } from "./mundo/regiao/spawnKanto.js";
import {
  atualizarStreaming,
  atualizarStreamingDuplo,
  definirRaioStream,
  hidratarEditsDoSave,
  iniciarMundoAoRedor,
  marcarChunkSujo,
  obterRaioStream,
  paraCadaChunk,
} from "./mundo/voxel/storeMundo.js";
import { aplicarCascaNoChunk, carregarCascasCidade } from "./mundo/cidade/cascaCasa.js";
import { indexarColisaoCidade } from "./mundo/cidade/colisaoDecor.js";
import { invalidarNavCache } from "./navegacao/navGrade.js";
import { ligarControleModo, obterModo, alternarModo, aoMudarModo } from "./modoJogo.js";
import { alternarVisual, montarAtlas, usarTiles } from "./render/atlas.js";
import { carregarVisuaisKits } from "./render/visuaisKit.js";
import { carregarAtlasSites } from "./mundo/sites/atlas.js";
import { ajustarZoom, criarCamera } from "./render/camera.js";
import { desenharCena2d, desenharHudSobre3d } from "./render/renderizador2d.js";
import { tickPoeiraPasso } from "./fx/poeiraPasso.js";
import { tickFxAgua } from "./fx/fxAgua.js";
import { carregarCatalogoParticulas } from "./particulas/catalogo.js";
import { tickAguaPulo } from "./jogo/som/aguaPulo.js";
import { tickPassos } from "./jogo/som/passos.js";
import { ligarAjudaAtalhos } from "./ui/ajudaAtalhos.js";
import { ligarMapaKanto, atualizarMapaKanto } from "./ui/mapaKanto.js";
import { ligarMapaMundo, mapaAberto, tickMapaMundo } from "./ui/mapa/mapaMundo.js";
import { ligarDicasPainel } from "./ui/dicasPainel.js";
import { ligarPainelCeu, sincronizarPainelCeu } from "./ui/painelCeu.js";
import { ligarPainelCamera, sincronizarPainelCamera } from "./ui/painelCamera.js";
import { ligarPainelDebug } from "./ui/painelDebug.js";
import { ligarPainelCombate } from "./ui/painelCombate.js";
import {
  ligarHudCompanheiro,
  atualizarHudCompanheiro,
  companheiroLigado,
} from "./ui/hudCompanheiro.js";
import {
  ativarInputRelativoCamera,
  desativarInputRelativoCamera,
} from "./render/3d/adaptadorInput3d.js";
import { definirRaioSuave, obterRaioSuave } from "./render/3d/terrenoSuave.js";
import { definirRaioHorizonte, obterRaioHorizonte } from "./render/3d/terrenoHorizonte.js";
import {
  ajustarZoom3d,
  adiantarMalhaTeleporte,
  atualizarEDesenhar3d,
  aquecerProgramas3d,
  aguardarEdificios3d,
  aplicarCameraSalva,
  definirMira3d,
  entrarVistaCena,
  iniciarCenario3d,
  olharCamera3d,
  obterCenario3d,
  redimensionarCenario3d,
  resetarCamera3d,
} from "./render/3d/cenario3d.js";
import { snapCamera3dAoCorpo } from "./render/3d/camera3d.js";
import {
  concluirCarregamento,
  definirStatus,
  esperarPaint,
  falharCarregamento,
  marcarFase,
} from "./boot/carregamento.js";
import { aplicarScrollCena, enquadrarSelecaoCena } from "./cena/cameraCena.js";
import { alternarModoCena, aoMudarCena, definirModoCena, estaEmCena } from "./cena/modoCena.js";
import { ligarHierarquiaCena, sincronizarHierarquiaCena } from "./ui/cena/hierarquia.js";
import { ligarInspetorCena, sincronizarInspetorCena } from "./ui/cena/inspetor.js";
import { carregarDados } from "./pokemon/dados.js";
import { carregarNinhosAssados } from "./pokemon/ninhosAssados.js";
import { sessaoChronoAtiva } from "./combate/chrono/sessao.js";
import { ligarPokemon, listarSolidosPokemon, tickPokemon } from "./pokemon/sistema.js";
import {
  iniciarNpc,
  listarCivisCidade,
  listarSolidosNpc,
  tickNpc,
} from "./npc/index.js";
import {
  getWorldShrinePlan,
  sincronizarSantuarioPosCatalogo,
} from "./santuario/colocacao.js";
import { ensureShrineArtLoaded } from "./santuario/arte.js";
import { despenetrarCorpos } from "./pokemon/locomocao.js";
import {
  estado as estadoJogo,
  idSaveAtual,
  obterSpawnSalvo,
  registrarCamera,
} from "./jogo/estado.js";
import { jogoTravaMundo, montarJogo, tickJogo } from "./jogo/index.js";
import { ordenarGolpe } from "./pokemon/campo/ordemGolpe.js";
import { pokemonDeployado } from "./pokemon/party.js";
import { cinemaRideAtivo, estaMontado, forcarDesmontar, tickRide } from "./jogo/ride.js";
import {
  cinemaSimbioseAtivo,
  cliqueSimbiose,
  dispararTeclaSimbiose,
  estaEmSimbiose,
  forcarSairSimbiose,
  tickSimbiose,
} from "./jogo/simbiose.js";
import { jogadorMorto } from "./jogo/hud/morte.js";
import {
  focoStreaming,
  teleporteMapaAmpliado,
  teleporteNaOrigem,
  teleporteOcupado,
  tickTeleporte,
} from "./jogo/teleporte.js";
import { tickHistorico, vetorPredicao } from "./jogo/movimento/historicoMovimento.js";
import { tickJornada } from "./jogo/jornada.js";
import { aabbCamera2d, aabbVisivelChao } from "./render/3d/frustumChao.js";
import { definirContextoPrioridade } from "./mundo/voxel/prioridadeChunk.js";
import { rolarCategoria } from "./jogo/roda.js";

const SPAWN = USAR_PATCH_DEMO ? SPAWN_DEMO : SPAWN_PALLET;
const canvas = document.getElementById("canvas");
const canvas3d = document.getElementById("canvas-3d");
const viewport = document.querySelector(".palco__viewport");
const ctx = canvas.getContext("2d", { alpha: true });

let atlas;
let corpo;
let agente;
let camera;
let debug = false;
let ultimo = 0;
let cenario3dPronto = false;

function tamanhoViewport() {
  const rect = viewport?.getBoundingClientRect();
  const w = Math.max(320, Math.floor(rect?.width || window.innerWidth));
  const h = Math.max(240, Math.floor(rect?.height || window.innerHeight));
  return { w, h };
}

function redimensionarCena() {
  const { w, h } = tamanhoViewport();
  if (canvas.width === w && canvas.height === h) return;
  canvas.width = w;
  canvas.height = h;
  canvas3d.width = w;
  canvas3d.height = h;
  if (camera) {
    camera.largura = w;
    camera.altura = h;
  }
  if (cenario3dPronto) redimensionarCenario3d(w, h);
}

export async function iniciar() {
  try {
    await iniciarInterno();
  } catch (erro) {
    console.error(erro);
    falharCarregamento(erro);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = "#200";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#fff";
    ctx.font = "14px monospace";
    ctx.fillText("Falha ao carregar assets. Sirva a pasta via HTTP.", 24, 40);
    ctx.fillText(String(erro), 24, 64);
    throw erro;
  }
}

async function iniciarInterno() {
  iniciarTeclado();
  redimensionarCena();

  definirStatus("Carregando kits de bioma…");
  await carregarKits();
  marcarFase("kits", 1);

  definirStatus("Carregando texturas e sprites…");
  const cargaParticulas = carregarCatalogoParticulas();
  let visuaisFeitos = 0;
  const marcarVisual = () => {
    visuaisFeitos += 1;
    marcarFase("visuais", visuaisFeitos / 5);
  };
  const visuaisKits = await Promise.all([
    montarAtlas(CAMINHOS).then((r) => {
      marcarVisual();
      return r;
    }),
    carregarVisuaisKits().then((r) => {
      marcarVisual();
      return r;
    }),
    carregarCatalogo().then((r) => {
      marcarVisual();
      return r;
    }),
    carregarDetalhe().then((r) => {
      marcarVisual();
      return r;
    }),
    carregarAtlasSites().then((r) => {
      marcarVisual();
      return r;
    }),
    cargaParticulas,
  ]);
  atlas = visuaisKits[0];
  atlas.sprites = visuaisKits[1].sprites;
  atlas.centros = visuaisKits[1].centros;
  atlas.cliffs = visuaisKits[1].cliffs;
  window.__atlas = atlas;
  marcarFase("visuais", 1);

  const spawn = obterSpawnSalvo() || SPAWN;
  // Ninhos antes do mundo: o carimbo de terraço/pedras roda na geração do chunk.
  let ninhosInfo = { overworld: 0, cavernas: 0 };
  let catInfo = { especies: 0, golpes: 0, biomas: 0 };
  try {
    definirStatus("Carregando catálogo Pokémon…");
    catInfo = await carregarDados();
    definirStatus("Lendo ninhos…");
    ninhosInfo = await carregarNinhosAssados();
  } catch (erro) {
    console.error("Catálogo/ninhos não carregou antes do mundo", erro);
  }

  definirStatus("Gerando mundo no spawn…");
  indexarColisaoCidade();
  await hidratarEditsDoSave(idSaveAtual());
  iniciarMundoAoRedor(spawn.x, spawn.y);
  marcarFase("mundo", 1);

  const promessaCascas = carregarCascasCidade().then((ok) => {
    if (!ok) return false;
    paraCadaChunk((chunk) => {
      if (aplicarCascaNoChunk(chunk)) marcarChunkSujo(chunk);
    });
    invalidarNavCache();
    return true;
  });
  // Nav só invalida em edição de bloco — streaming não deve rebuildar (era ~18s).

  corpo = criarCorpo(spawn);
  if (spawn !== SPAWN) {
    corpo.facing = spawn.facing | 0;
    corpo.dirX = spawn.dirX;
    corpo.dirY = spawn.dirY;
    // Recoloca no chão do chunk gerado (save pode ter z antigo).
    corpo._renasceu = true;
  }
  agente = criarAgente({
    x: spawn.x + OFFSET_NPC.x,
    y: spawn.y + OFFSET_NPC.y,
    z: spawn.z,
  });
  // Poste/pedra no offset de spawn — não nasce enfiado.
  resolverForaDeObstaculo(agente);
  definirCorposFixos([corpo]);
  camera = criarCamera(canvas.width, canvas.height);
  redimensionarCena();

  ligarHudCompanheiro(agente, CAPS_PADRAO, (on) => {
    definirCorposFixos(on ? [corpo, agente] : [corpo]);
    if (on) resetarNav(agente);
  });
  ligarRaioStream();
  ligarPainelCeu();
  ligarPainelCamera();
  ligarPainelDebug();
  ligarPainelCombate();
  ligarDicasPainel();
  ligarAjudaAtalhos();
  ligarMapaKanto();
  atualizarMapaKanto(spawn.x, spawn.y);
  ligarMapaMundo();
  ligarHierarquiaCena();
  ligarInspetorCena();
  try {
    if (!(catInfo.especies > 0)) {
      definirStatus("Carregando catálogo Pokémon…");
      catInfo = await carregarDados();
      definirStatus("Lendo ninhos…");
      ninhosInfo = await carregarNinhosAssados();
    }
    ligarPokemon();
    marcarFase("pokemon", 1);

    definirStatus("Colocando santuários…");
    const artePronta = new Promise((resolve) => ensureShrineArtLoaded(resolve));
    const pedras = await sincronizarSantuarioPosCatalogo();
    await artePronta;
    const plan = getWorldShrinePlan();
    let perto = Infinity;
    for (let i = 0; i < plan.slots.length; i++) {
      const m = plan.slots[i];
      const d = Math.hypot(m.x - spawn.x, m.y - spawn.y);
      if (d < perto) perto = d;
    }
    console.info(
      `Pokémon: ${catInfo.especies} espécies, ${catInfo.golpes} golpes, ${catInfo.biomas | 0} biomas de encontro, ${ninhosInfo.overworld} ninhos, ${ninhosInfo.cavernas} na caverna`,
    );
    console.info(
      `Santuários: ${plan.slots.length} no mundo, ${pedras} pedras nos chunks carregados` +
        (Number.isFinite(perto) ? `, mais próximo ~${Math.round(perto)} m do spawn` : ""),
    );
    marcarFase("santuarios", 1);
  } catch (erro) {
    console.error("Pokémon não carregou", erro);
    marcarFase("pokemon", 1);
    marcarFase("santuarios", 1);
  }
  try {
    definirStatus("Carregando NPCs…");
    await iniciarNpc();
    console.info(`NPCs: ${listarCivisCidade().length} civis de cidade`);
  } catch (erroNpc) {
    console.error("NPCs não carregaram", erroNpc);
  }
  ligarControleModo(document.getElementById("btn-modo-3d"));
  ligarBotaoPasseio(document.getElementById("btn-passeio"), corpo);
  aoMudarModo(aoTrocarModo);
  aoMudarCena((ativo) => {
    if (ativo) {
      document.exitPointerLock?.();
      desligarPonteiro3d();
      entrarVistaCena(corpo);
    } else if (obterModo() === "3d") {
      ligarPonteiro3d(canvas3d);
    }
  });
  sincronizarCamadas(obterModo());

  definirStatus("Montando cena 3D e terreno…");
  if (obterModo() === "3d") aoTrocarModo("3d");
  marcarFase("cena3d", 1);

  definirStatus(
    "Carregando modelos da cidade…",
    "Casas, postes, interiores e cascas voxel.",
  );
  await Promise.all([aguardarEdificios3d(), promessaCascas]);
  marcarFase("cidade", 1);

  // Compile fora do 1º frame jogável. Pós-reboot a GPU recompila do zero.
  if (obterModo() === "3d" && corpo) {
    definirStatus(
      "Compilando shaders da GPU…",
      "Só demora de verdade na 1ª abertura após reiniciar o PC.",
    );
    marcarFase("shaders", 0.05);
    await esperarPaint();
    await aquecerProgramas3d(corpo.x, corpo.y);
  }
  if (spawn !== SPAWN) aplicarCameraSalva(spawn);
  marcarFase("shaders", 1);

  const optsPonteiro = {
    canvas2d: canvas,
    canvas3d,
    obterCorpo: () => corpo,
    obterCamera2d: () => camera,
    obterCenario3d: () => (cenario3dPronto ? obterCenario3d() : null),
  };
  ligarEdicaoBlocos(optsPonteiro);
  ligarHoverBloco(optsPonteiro);

  const onWheel = (ev) => {
    ev.preventDefault();
    if (mapaAberto()) return;
    if (rolarCategoria(ev.deltaY)) return;
    if (obterModo() === "3d" && estaEmCena()) {
      aplicarScrollCena(ev.deltaY);
      return;
    }
    const fator = ev.deltaY < 0 ? ZOOM_PASSO : 1 / ZOOM_PASSO;
    if (obterModo() === "3d") ajustarZoom3d(fator);
    else ajustarZoom(camera, fator);
  };
  canvas.addEventListener("wheel", onWheel, { passive: false });
  canvas3d.addEventListener("wheel", onWheel, { passive: false });
  window.addEventListener("resize", redimensionarCena);

  window.__demo = {
    get corpo() {
      return corpo;
    },
    get camera() {
      return camera;
    },
    get modo() {
      return obterModo();
    },
    get agente() {
      return agente;
    },
    teleporte(x, y, z) {
      corpo.x = x;
      corpo.y = y;
      corpo.z = z;
      corpo.elevacao = z;
      corpo.vx = 0;
      corpo.vy = 0;
      corpo.vz = 0;
      corpo.pulo = null;
      corpo.escalada = null;
      corpo.mantle = null;
      corpo.pulando = false;
      corpo.planando = false;
      corpo.escalando = false;
      corpo.voando = false;
      corpo.nadando = false;
      corpo.afogandoT = 0;
      corpo.noChao = true;
      corpo.hopLift = 0;
      corpo.puloCortado = false;
      corpo.coyoteT = 0;
      corpo.puloBufferT = 0;
      corpo.tempoAr = 0;
      iniciarStamina(corpo);
      if (agente) {
        agente.x = x + OFFSET_NPC.x;
        agente.y = y + OFFSET_NPC.y;
        agente.z = z;
        agente.elevacao = z;
        agente.vx = 0;
        agente.vy = 0;
        agente.vz = 0;
        agente.hopLift = 0;
        agente.noChao = true;
        agente.pulando = false;
        agente.planando = false;
        agente.voando = false;
        agente.escalando = false;
        agente.nadando = false;
        agente.afogandoT = 0;
        agente.escalada = null;
        agente.mantle = null;
        agente.puloCortado = false;
        agente.coyoteT = 0;
        agente.tempoAr = 0;
        resetarNav(agente);
      }
      camera.pronta = false;
      resetarCamera3d();
      atualizarStreaming(x, y, undefined, true);
    },
  };

  // 1º render real ainda com a tela de boot — evita canvas preto longo pós-loading.
  if (obterModo() === "3d" && corpo) {
    definirStatus("Preparando 1º quadro…", "Malha e iluminação no ponto de spawn.");
    garantir3d();
    atualizarEDesenhar3d(corpo, 1 / 60, atlas, companheiroLigado() ? agente : null);
  }

  await concluirCarregamento();

  ultimo = performance.now();
  montarJogo({ viewport, corpo });
  requestAnimationFrame(loop);
}

function textoRaioSuave(n) {
  if (n === 0) return "desligado";
  if (n <= obterRaioStream()) return "sem anel";
  return `${n} · ${n * CHUNK_XZ} blocos`;
}

function textoRaioHorizonte(n) {
  if (n === 0) return "desligado";
  return `${n} · ${n * CHUNK_XZ} blocos`;
}

function ligarRaioSuave() {
  const input = document.getElementById("raio-suave");
  const valor = document.getElementById("raio-suave-valor");
  const dica = document.getElementById("raio-suave-dica");
  if (dica) {
    dica.textContent = `Fora dos blocos, uma malha espaçada (vértices a cada ${PASSO_MALHA_SUAVE} blocos) cobre até esse raio.`;
  }
  if (!input) return () => {};
  input.min = String(RAIO_SUAVE_MIN);
  input.max = String(RAIO_SUAVE_MAX);
  input.value = String(obterRaioSuave());

  const aplicar = () => {
    const n = definirRaioSuave(Number(input.value));
    input.value = String(n);
    if (valor) valor.textContent = textoRaioSuave(n);
  };

  input.addEventListener("input", aplicar);
  aplicar();
  return aplicar;
}

function ligarRaioHorizonte() {
  const input = document.getElementById("raio-horizonte");
  const valor = document.getElementById("raio-horizonte-valor");
  const dica = document.getElementById("raio-horizonte-dica");
  if (dica) {
    dica.textContent = `Relevo terraced longe (células a cada ${PASSO_HORIZONTE} blocos), além do disco de blocos.`;
  }
  if (!input) return () => {};
  input.min = String(RAIO_HORIZONTE_MIN);
  input.max = String(RAIO_HORIZONTE_MAX);
  input.value = String(obterRaioHorizonte());

  const aplicar = () => {
    const n = definirRaioHorizonte(Number(input.value));
    input.value = String(n);
    if (valor) valor.textContent = textoRaioHorizonte(n);
  };

  input.addEventListener("input", aplicar);
  aplicar();
  return aplicar;
}

function ligarRaioStream() {
  definirRaioStream(RAIO_STREAM);
  definirRaioSuave(RAIO_SUAVE);
  definirRaioHorizonte(RAIO_HORIZONTE);
  const atualizarSuave = ligarRaioSuave();
  ligarRaioHorizonte();
  const input = document.getElementById("raio-stream");
  const valor = document.getElementById("raio-stream-valor");
  if (!input) return;
  input.min = String(RAIO_STREAM_MIN);
  input.max = String(RAIO_STREAM_MAX);
  input.value = String(obterRaioStream());

  const aplicar = () => {
    const n = definirRaioStream(Number(input.value));
    input.value = String(n);
    if (valor) {
      valor.textContent =
        n === 0 ? "só este chunk" : `${n} · ${n * CHUNK_XZ} blocos`;
    }
    atualizarSuave();
    if (corpo) atualizarStreaming(corpo.x, corpo.y, undefined, true);
  };

  input.addEventListener("input", aplicar);
  aplicar();
}

function garantir3d() {
  if (cenario3dPronto) return obterCenario3d();
  const cen = iniciarCenario3d(canvas3d, atlas);
  cenario3dPronto = true;
  return cen;
}

function aoTrocarModo(modo) {
  if (modo !== "3d") definirModoCena(false);
  sincronizarCamadas(modo);
  if (modo === "3d") {
    const cen = garantir3d();
    resetarCamera3d();
    ativarInputRelativoCamera(() => cen.yaw());
    ligarPonteiro3d(canvas3d);
    definirPredicadoTravaMira(
      () => obterModo() === "3d" && !estaEmCena() && !jogoTravaMundo() && !!rangedNaMao(),
    );
  } else {
    definirPredicadoTravaMira(null);
    desligarPonteiro3d();
    desativarInputRelativoCamera();
    definirMira3d(false);
    cancelarRanged();
    if (corpo) corpo.mirando = false;
    camera.pronta = false;
  }
}

function sincronizarCamadas(modo) {
  const em3d = modo === "3d";
  canvas3d.classList.toggle("palco__camada--ativa", em3d);
  canvas3d.classList.toggle("palco__camada--oculta", !em3d);
  canvas.classList.toggle("palco__camada--hud", em3d);
  canvas.classList.toggle("palco__camada--ativa", !em3d);
  document.body.dataset.modo = modo;
}

function campoFocado() {
  const tag = document.activeElement?.tagName;
  return tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA";
}

function loop(agora) {
  const dt = Math.min(0.05, (agora - ultimo) / 1000);
  ultimo = agora;
  let trava = false;
  try {
    tickJogo(dt, corpo);
    trava = jogoTravaMundo();
  } catch (err) {
    console.error("Erro na interface:", err);
  }

  if (teclaAgora("Backquote")) debug = !debug;
  if (teclaAgora("KeyT")) alternarVisual(atlas);
  if (teclaAgora("Numpad3")) alternarModo();

  const horaMenos = teclaAgora("BracketLeft");
  const horaMais = teclaAgora("BracketRight");
  const climaTecla = teclaAgora("KeyG");

  const modo = obterModo();
  if (modo === "3d") {
    garantir3d();
    if (!campoFocado()) {
      if (horaMenos) avancarHora(-0.5);
      if (horaMais) avancarHora(0.5);
      if (climaTecla) {
        alternarClima();
        forcarClimaPreset(obterClima());
      }
      if ((estaEmSimbiose() || cinemaSimbioseAtivo()) && !jogadorMorto() && !trava) {
        if (estaEmSimbiose() && !sessaoChronoAtiva()) {
          if (teclaAgora("KeyZ")) dispararTeclaSimbiose(0);
          if (teclaAgora("KeyX")) dispararTeclaSimbiose(1);
          if (teclaAgora("KeyC")) dispararTeclaSimbiose(2);
          if (teclaAgora("KeyV")) dispararTeclaSimbiose(3);
        } else {
          // Cinema ou Chrono: engole ZXCV sem disparar.
          teclaAgora("KeyZ");
          teclaAgora("KeyX");
          teclaAgora("KeyC");
          teclaAgora("KeyV");
        }
      } else if (
        pokemonDeployado() &&
        !jogadorMorto() &&
        !trava &&
        !sessaoChronoAtiva()
      ) {
        if (teclaAgora("KeyZ")) ordenarGolpe(0);
        if (teclaAgora("KeyX")) ordenarGolpe(1);
        if (teclaAgora("KeyC")) ordenarGolpe(2);
        if (teclaAgora("KeyV")) ordenarGolpe(3);
      } else if (teclaAgora("KeyC")) alternarModoCena();
      if (estaEmCena() && teclaAgora("Escape")) definirModoCena(false);
      if (estaEmCena() && teclaAgora("KeyF")) enquadrarSelecaoCena();
    }
    const morto = jogadorMorto();
    if (!estaEmCena() && (!trava || morto)) {
      const mouse = consumirMovimentoMouse();
      olharCamera3d(mouse.dx, mouse.dy);
      if (morto || trava) {
        definirMira3d(false);
        cancelarRanged();
        consumirSolturaEsquerda();
        consumirSolturaDireita();
      } else {
        // RMB só mira — soltura não dispara; consome a flag pra não acumular.
        consumirSolturaDireita();
        const soltouEsq = consumirSolturaEsquerda();
        const mirando = !!rangedNaMao() && botaoDireitoSegurado();
        const carregando = !!rangedNaMao() && botaoEsquerdoSegurado();
        // Carga (LMB) / mira (RMB) antes de soltar o lock.
        tickRanged({
          dt,
          corpo,
          camera3d: obterCenario3d()?.camera3d ?? null,
          mirando,
          carregando,
          soltouEsquerdo: soltouEsq,
          bloqueadoPorForca: estaCarregandoForca(),
        });
        const aindaMirando = !!rangedNaMao() && botaoDireitoSegurado();
        definirMira3d(aindaMirando);
        if (!aindaMirando) soltarTravaMira();
        if (soltouEsq && estaEmSimbiose() && !rangedNaMao()) {
          cliqueSimbiose(obterCenario3d());
        }
      }
      if (!trava || morto) {
        if (teclaAgora("Equal") || teclaAgora("NumpadAdd")) ajustarZoom3d(ZOOM_PASSO);
        if (teclaAgora("Minus") || teclaAgora("NumpadSubtract")) {
          ajustarZoom3d(1 / ZOOM_PASSO);
        }
      }
    } else {
      definirMira3d(false);
      cancelarRanged();
      consumirSolturaEsquerda();
      consumirSolturaDireita();
    }
  } else {
    cancelarRanged();
    consumirSolturaEsquerda();
    consumirSolturaDireita();
    if (!trava && (teclaAgora("Equal") || teclaAgora("NumpadAdd"))) ajustarZoom(camera, ZOOM_PASSO);
    if (!trava && (teclaAgora("Minus") || teclaAgora("NumpadSubtract"))) {
      ajustarZoom(camera, 1 / ZOOM_PASSO);
    }
  }

  // Escape fora de UI: cancela mira ranged sem disparar.
  if (modo === "3d" && !trava && !estaEmCena() && teclaAgora("Escape")) {
    cancelarRanged();
    definirMira3d(false);
  }

  const morto = jogadorMorto();
  const rideCinema = cinemaRideAtivo();
  const simbCinema = cinemaSimbioseAtivo();
  // Cinema de montaria ou simbiose conduz o corpo; Chrono estaciona o jogador atrás da linha.
  if (!passeioAtivo() && !trava && !morto && !sessaoChronoAtiva()) {
    if (rideCinema) tickRide(dt, corpo);
    else if (simbCinema) tickSimbiose(dt, corpo);
    else atualizarMovimento(corpo, dt);
  } else if (sessaoChronoAtiva() && corpo) {
    corpo.vx = 0;
    corpo.vy = 0;
    corpo.andando = false;
    corpo.correndo = false;
  }
  tickFilaPath();
  if (passeioAtivo() && !trava && !morto) atualizarPasseio(corpo, dt);
  const comp = companheiroLigado() ? agente : null;
  if (comp) atualizarAgente(comp, corpo, dt, 0, AGENTE_DIST_SEGUIR);

  tickHistorico(corpo, dt);
  const pred = vetorPredicao();
  const elev = corpo.elevacao ?? corpo.z ?? 0;
  const cam3d = obterCenario3d()?.camera3d;
  const aabbTela =
    (modo === "3d" && cam3d ? aabbVisivelChao(cam3d, elev) : null) ||
    aabbCamera2d(camera);
  const foco = focoStreaming();
  const focoX = foco?.x ?? corpo.x;
  const focoY = foco?.y ?? corpo.y;
  definirContextoPrioridade({
    px: focoX,
    py: focoY,
    pcx: Math.floor(focoX / CHUNK_XZ),
    pcy: Math.floor(focoY / CHUNK_XZ),
    predX: pred.x,
    predY: pred.y,
    predLen: pred.len,
    aabbTela,
  });

  const alvoPasseio = focoPasseio();
  const interior = estadoJogo.interior;
  const ancoraOutdoor =
    interior?.sala3d &&
    Number.isFinite(interior.outdoorX) &&
    Number.isFinite(interior.outdoorY)
      ? interior
      : null;
  // Sandbox treinador: congela expansão de stream. Wild Chrono fica no mundo.
  const emBatalhaSandbox =
    estadoJogo.batalhaStage?.kind === "trainer" ||
    !!estadoJogo.batalhaTreinador;
  if (!emBatalhaSandbox) {
    if (ancoraOutdoor) {
      // Casa/lab/santuário: bolso + overworld quente (sem unload na porta).
      const raioBolso =
        interior.papel === "santuario" ? obterRaioStream() : RAIO_STREAM_BOLSO;
      atualizarStreamingDuplo(
        ancoraOutdoor.outdoorX,
        ancoraOutdoor.outdoorY,
        corpo.x,
        corpo.y,
        obterRaioStream(),
        false,
        raioBolso,
      );
    } else if (foco && teleporteNaOrigem()) {
      atualizarStreamingDuplo(corpo.x, corpo.y, foco.x, foco.y);
    } else if (alvoPasseio) {
      atualizarStreamingDuplo(corpo.x, corpo.y, alvoPasseio.x, alvoPasseio.y);
    } else if (foco) {
      atualizarStreaming(foco.x, foco.y);
    } else {
      atualizarStreaming(corpo.x, corpo.y);
    }
  }
  tickJornada(corpo.x, corpo.y, dt);
  definirCorposAtores([...listarSolidosPokemon(), ...listarSolidosNpc()]);
  atualizarMapaKanto(corpo.x, corpo.y);
  tickMapaMundo(corpo.x, corpo.y, dt, corpo);
  tickPokemon(corpo, dt, agente.perfil);
  // Snap do mon no assento depois da IA (cinema já rodou antes do movimento).
  if (!trava) {
    if (morto && (estaMontado() || cinemaRideAtivo())) forcarDesmontar(corpo);
    if (morto && (estaEmSimbiose() || cinemaSimbioseAtivo())) forcarSairSimbiose(corpo);
    else if (!morto && estaMontado() && !cinemaRideAtivo()) tickRide(dt, corpo);
    else if (!morto && estaEmSimbiose() && !cinemaSimbioseAtivo()) tickSimbiose(dt, corpo);
  }
  if (!trava) tickNpc(corpo, dt);
  tickTeleporte(dt, {
    corpo,
    agente: comp,
    camera,
    camera3d: cam3d,
    modo,
  });
  if (!trava) tickPoeiraPasso(dt, corpo, comp);
  if (!trava) tickFxAgua(dt, corpo, comp);
  if (corpo._renasceu) {
    corpo._renasceu = false;
    // Cinto: garante o piso do pouso. Na caverna o teto também é superfície.
    const refZ = estadoJogo.interior?.papel === "caverna" ? corpo.z : CHUNK_Y;
    const zSnap = alturaSobPes(corpo.x, corpo.y, refZ);
    if (zSnap > 0) {
      corpo.z = zSnap;
      corpo.elevacao = zSnap;
    }
    const zAg = alturaSobPes(corpo.x + OFFSET_NPC.x, corpo.y + OFFSET_NPC.y, refZ) || corpo.z;
    agente.x = corpo.x + OFFSET_NPC.x;
    agente.y = corpo.y + OFFSET_NPC.y;
    agente.z = zAg;
    agente.elevacao = zAg;
    agente.vx = 0;
    agente.vy = 0;
    agente.vz = 0;
    agente.hopLift = 0;
    agente.noChao = true;
    agente.pulando = false;
    agente.planando = false;
    agente.voando = false;
    agente.escalando = false;
    agente.nadando = false;
    agente.afogandoT = 0;
    agente.escalada = null;
    agente.mantle = null;
    agente.puloCortado = false;
    agente.coyoteT = 0;
    agente.tempoAr = 0;
    resetarNav(agente);
    camera.pronta = false;
    snapCamera3dAoCorpo(cam3d);
    // Teleporte já drenou o destino em pousarCorpo; evita sync duplo.
    if (!teleporteOcupado()) {
      atualizarStreaming(corpo.x, corpo.y, undefined, true);
    }
  }
  if (!trava) tickPassos(dt, corpo, comp);
  if (!trava) tickAguaPulo(dt, corpo, comp);
  despenetrarCorpos();
  atualizarHudCompanheiro(agente);
  atualizarHoverBloco();
  atualizarHoverDetalhe();
  sincronizarPainelCeu();
  sincronizarPainelCamera();
  sincronizarHierarquiaCena();
  sincronizarInspetorCena(dt);

  try {
    if (modo === "3d" && teleporteMapaAmpliado()) {
      adiantarMalhaTeleporte();
    } else if (modo === "3d") {
      garantir3d();
      const cen = atualizarEDesenhar3d(corpo, dt, atlas, comp);
      const cam3d = obterCenario3d()?.camera3d;
      if (cam3d) {
        registrarCamera({
          yaw: cam3d.yaw,
          pitchOrbita: cam3d.pitchOrbita,
          distancia: cam3d.distancia,
        });
      }
      const modoVisual = usarTiles(atlas) ? "real" : "cubos";
      desenharHudSobre3d(ctx, canvas, {
        corpo,
        camera3d: cen,
        debug,
        modoVisual,
        emCena: estaEmCena(),
      });
    } else {
      desenharCena2d(ctx, canvas, { atlas, corpo, camera, debug, dt, agente: comp });
    }
  } catch (err) {
    console.error("Erro no frame:", err);
  }

  requestAnimationFrame(loop);
}

function ligarBotaoFaces() {
  const link = document.getElementById("btn-faces");
  if (!link) return;
  link.addEventListener("click", (ev) => {
    if (!corpo) return;
    ev.preventDefault();
    gravarRecorteAoRedor(corpo.x, corpo.y, corpo.elevacao ?? corpo.z ?? 0);
    window.location.href = link.getAttribute("href") || "faces.html";
  });
}

ligarBotaoFaces();
