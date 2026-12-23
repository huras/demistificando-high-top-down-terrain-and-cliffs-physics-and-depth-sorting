import { CHUNK_XZ, CHUNK_Y } from "../../config.js";
import {
  alturaDoRelevo,
  nivelMarBlocos,
  plantaDoRelevo,
  superficieDoRelevo,
} from "../bioma/catalogo.js";
import { amostraKanto, dentroDoKanto } from "../regiao/amostraKanto.js";
import { aplicarDeckPonteCelula } from "../autor/ponte.js";
import { aplicarCascaNoChunk, cascasProntas } from "../cidade/cascaCasa.js";
import { aplicarSalaNoChunk } from "../cidade/sala3d.js";
import { aplicarLaboratorioNoChunk, dentroDoTerrenoLaboratorio } from "../cidade/laboratorio.js";
import { aplicarCentroNoChunk, plantaCentro } from "../cidade/centro.js";
import { aplicarLojaNoChunk, plantaLoja } from "../cidade/loja.js";
import { aplicarGinasioNoChunk, plantaGinasio } from "../cidade/ginasio.js";
import { aplicarMansaoNoChunk, plantaMansao } from "../cidade/mansao.js";
import {
  aplicarCondominioNoChunk,
  dentroDoTerrenoCondominio,
} from "../cidade/condominio.js";
import { aplicarSantuarioNoChunk } from "../../santuario/carimbar.js";
import { aplicarBocasNoChunk, celulaBocaLimpa } from "../../caverna/bocas.js";
import { aplicarCavernaNoChunk } from "../../caverna/interior/carimbar.js";
import { dentroDoBolsoCaverna } from "../bounds.js";
import { dentroDoTerrenoHub } from "../cidade/plantaHub.js";
import { definirPropsChunk } from "../bioma/propsBioma.js";
import { aplicarNaLista } from "../../campo/estadoProps.js";
import { arbustoNaCelula, MAX_ARBUSTO_CHUNK, spriteBerry } from "../bioma/berriesBioma.js";
import {
  celulasSantuarioChunk,
  propsSantuarioChunk,
} from "../../santuario/colocacao.js";
import { dentroDoTerrenoSantuario } from "../../santuario/interior.js";
import {
  celulasLetrasChunk,
  propsLetrasChunk,
} from "../../letras/colocacao.js";
import {
  celulasPlazaLetrasChunk,
  celulasSitioLetrasChunk,
} from "../../letras/plaza.js";
import {
  celulasSitioLarChunk,
  garantirLaresNoChunk,
  propsLarChunk,
} from "../../pokemon/laresSitio.js";
import {
  celulasAradoSiteChunk,
  celulasSiteChunk,
  propsSiteChunk,
} from "../sites/colocacao.js";
import { COLUNAS, LINHAS } from "../regioes/mapaDemoPatch.js";
import { carimbarCorpos } from "../agua/carimbar.js";
import { FLUIDO } from "../agua/fluidos.js";
import { definirLocal, preencherColunaSolida, recalcularSuperficies } from "./chunk.js";
import { valueNoise3 } from "./ruido.js";
import { BLOCO, ehSolido } from "./tiposBloco.js";
import {
  cronometroFatia,
  medir,
  sessaoAtiva,
} from "../../diagnostico/perfChunk.js";

/** Desligado para isolar o relevo do bioma (coluna sólida, sem bloco solto). */
const GERAR_CAVERNAS = false;

/**
 * Terreno procedural: colunas do bioma. Caverna só se GERAR_CAVERNAS.
 * Cede a cada 16 colunas para o streaming não estourar o frame.
 */
export function* passosChunk(chunk, seed) {
  const baseX = chunk.cx * CHUNK_XZ;
  const baseY = chunk.cy * CHUNK_XZ;
  const nivel = nivelMarBlocos();
  const perf = sessaoAtiva();
  const cronColunas = perf ? cronometroFatia("colunas") : null;

  /** @type {Int16Array} */
  const alturas = new Int16Array(CHUNK_XZ * CHUNK_XZ);
  // POI outdoor antes dos lares — ninhos não nascem no pad (larTocaPoi + stamp).
  // alturaDoRelevo lê carimbo de site/lar/letra nas colunas abaixo.
  const sitioOutdoor = celulasSiteChunk(chunk.cx, chunk.cy);
  const aradoSite = celulasAradoSiteChunk(chunk.cx, chunk.cy);
  garantirLaresNoChunk(chunk.cx, chunk.cy);
  const plazaLetras = celulasPlazaLetrasChunk(chunk.cx, chunk.cy);
  const sitioLetras = celulasSitioLetrasChunk(chunk.cx, chunk.cy);
  const sitioLar = celulasSitioLarChunk(chunk.cx, chunk.cy);
  let coluna = 0;

  for (let ly = 0; ly < CHUNK_XZ; ly++) {
    for (let lx = 0; lx < CHUNK_XZ; lx++) {
      const wx = baseX + lx;
      const wy = baseY + ly;
      const amostra = dentroDoKanto(wx, wy) ? amostraKanto(wx, wy) : null;

      // Ponte oca: leito + água até o mar + slab no deck (void entre eles).
      if (amostra?.ponte && amostra.rua) {
        const deck = Math.max(1, amostra.h | 0);
        const leito = Math.max(1, Math.min(deck - 1, amostra.hLeito | 0));
        alturas[ly * CHUNK_XZ + lx] = deck;
        preencherColunaSolida(chunk, lx, ly, leito, BLOCO.TERRA);
        if (leito < nivel) {
          const topoAgua = Math.min(CHUNK_Y, nivel, deck - 1);
          for (let lz = leito; lz < topoAgua; lz++) {
            chunk.blocos[((ly * CHUNK_XZ + lx) * CHUNK_Y + lz) | 0] = BLOCO.AGUA;
          }
          chunk.fluido[ly * CHUNK_XZ + lx] = FLUIDO.AGUA;
        }
        aplicarDeckPonteCelula(chunk, lx, ly, deck, BLOCO.PONTE);
        if ((++coluna & 15) === 0) {
          cronColunas?.pausar();
          yield;
          cronColunas?.retomar();
        }
        continue;
      }

      const h = alturaDoRelevo(wx, wy);
      alturas[ly * CHUNK_XZ + lx] = h;
      const chaveCel = `${wx},${wy}`;
      const topoPlaza = plazaLetras?.has(chaveCel)
        ? BLOCO.PEDRA
        : aradoSite?.has(chaveCel)
          ? BLOCO.TERRA
          : superficieDoRelevo(wx, wy);
      preencherColunaSolida(chunk, lx, ly, h, topoPlaza);
      if (amostra) {
        const extra = amostra.predio;
        // Modelo 3D: colisão vem da casca OBJ — placeholder de pedra vira cliff/land.
        if (extra > 0 && !amostra.modelo) {
          const topo = Math.min(CHUNK_Y, h + extra);
          for (let lz = h; lz < topo; lz++) definirLocal(chunk, lx, ly, lz, BLOCO.PEDRA);
        }
      }
      if (h < nivel) {
        const topo = Math.min(CHUNK_Y, nivel);
        for (let lz = h; lz < topo; lz++) {
          chunk.blocos[((ly * CHUNK_XZ + lx) * CHUNK_Y + lz) | 0] = BLOCO.AGUA;
        }
        chunk.fluido[ly * CHUNK_XZ + lx] = FLUIDO.AGUA;
      }
      if ((++coluna & 15) === 0) {
        cronColunas?.pausar();
        yield;
        cronColunas?.retomar();
      }
    }
  }

  // Cavernas: túneis horizontais com altura ≥ 3 e piso sólido
  if (GERAR_CAVERNAS) for (let ly = 0; ly < CHUNK_XZ; ly++) {
    for (let lx = 0; lx < CHUNK_XZ; lx++) {
      const h = alturas[ly * CHUNK_XZ + lx];
      if (h < 8) continue;
      const wx = baseX + lx;
      const wy = baseY + ly;

      for (let lz = 2; lz < h - 3; lz++) {
        const c = valueNoise3(wx * 0.07, wy * 0.07, lz * 0.11, seed + 77);
        if (c <= 0.68) continue;

        // Escava 3 blocos de altura (pés + cabeça + folga)
        for (let dz = 0; dz < 3; dz++) {
          const z = lz + dz;
          if (z >= h - 1) break;
          chunk.blocos[((ly * CHUNK_XZ + lx) * CHUNK_Y + z) | 0] = BLOCO.AR;
        }
        // Garante piso sob a caverna
        const zPiso = lz - 1;
        if (zPiso >= 0) {
          const i = ((ly * CHUNK_XZ + lx) * CHUNK_Y + zPiso) | 0;
          if (!ehSolido(chunk.blocos[i])) chunk.blocos[i] = BLOCO.PEDRA;
        }
      }
    }
  }

  // Bocas: se a coluna é bem mais alta que o vizinho e tem caverna baixa, abre face
  if (GERAR_CAVERNAS) for (let ly = 0; ly < CHUNK_XZ; ly++) {
    for (let lx = 0; lx < CHUNK_XZ; lx++) {
      const h = alturas[ly * CHUNK_XZ + lx];
      if (h < 8) continue;
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const nx = lx + dx;
        const ny = ly + dy;
        let hViz = 0;
        if (nx >= 0 && ny >= 0 && nx < CHUNK_XZ && ny < CHUNK_XZ) {
          hViz = alturas[ny * CHUNK_XZ + nx];
        } else {
          // Fora do chunk: estima com o mesmo ruído
          hViz = alturaDoRelevo(baseX + nx, baseY + ny);
        }
        if (h - hViz < 3) continue;

        // Abre corredor na altura do topo do vizinho (entrada no cliff)
        const zEnt = Math.max(1, hViz);
        for (let z = zEnt; z < zEnt + 3 && z < h - 1; z++) {
          chunk.blocos[((ly * CHUNK_XZ + lx) * CHUNK_Y + z) | 0] = BLOCO.AR;
        }
        if (zEnt - 1 >= 0) {
          const i = ((ly * CHUNK_XZ + lx) * CHUNK_Y + (zEnt - 1)) | 0;
          if (!ehSolido(chunk.blocos[i])) chunk.blocos[i] = BLOCO.PEDRA;
        }
      }
    }
  }

  // Piso z=0 sempre sólido
  for (let ly = 0; ly < CHUNK_XZ; ly++) {
    for (let lx = 0; lx < CHUNK_XZ; lx++) {
      const i = ((ly * CHUNK_XZ + lx) * CHUNK_Y) | 0;
      if (!ehSolido(chunk.blocos[i])) chunk.blocos[i] = BLOCO.PEDRA;
    }
  }
  cronColunas?.fim();

  medir("carimbarCorpos", () => carimbarCorpos(chunk));
  medir("bocasCaverna", () => aplicarBocasNoChunk(chunk));

  const cronProps = perf ? cronometroFatia("propsBerries") : null;
  const props = [];
  const bloqueioSantuario = celulasSantuarioChunk(chunk.cx, chunk.cy);
  const bloqueioLetras = celulasLetrasChunk(chunk.cx, chunk.cy);
  let arbustos = 0;
  coluna = 0;
  for (let ly = 0; ly < CHUNK_XZ; ly++) {
    for (let lx = 0; lx < CHUNK_XZ; lx++) {
      const wx = baseX + lx;
      const wy = baseY + ly;
      if (chunk.corpo[ly * CHUNK_XZ + lx]) continue;
      if (dentroDoBolsoCaverna(wx, wy)) continue;
      if (wx >= 0 && wy >= 0 && wx < COLUNAS && wy < LINHAS) continue;
      const h = alturas[ly * CHUNK_XZ + lx];
      let cliff = false;
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const nx = lx + dx;
        const ny = ly + dy;
        if (nx < 0 || ny < 0 || nx >= CHUNK_XZ || ny >= CHUNK_XZ) continue;
        if (h - alturas[ny * CHUNK_XZ + nx] >= 2) cliff = true;
      }
      if (cliff) continue;
      if (dentroDoTerrenoLaboratorio(wx, wy)) continue;
      if (dentroDoTerrenoHub(plantaCentro(), wx, wy)) continue;
      if (dentroDoTerrenoHub(plantaLoja(), wx, wy)) continue;
      if (dentroDoTerrenoHub(plantaGinasio(), wx, wy)) continue;
      if (dentroDoTerrenoHub(plantaMansao(), wx, wy)) continue;
      if (dentroDoTerrenoCondominio(wx, wy)) continue;
      if (dentroDoTerrenoSantuario(wx, wy)) continue;
      if (bloqueioSantuario?.has(`${wx},${wy}`)) continue;
      if (bloqueioLetras?.has(`${wx},${wy}`)) continue;
      if (sitioLetras?.has(`${wx},${wy}`)) continue;
      // Lar: limpa veg procedural; pedras/árvores vêm de propsLarChunk.
      if (sitioLar?.has(`${wx},${wy}`)) continue;
      if (sitioOutdoor?.has(`${wx},${wy}`)) continue;
      if (celulaBocaLimpa(wx, wy)) continue;
      const planta = plantaDoRelevo(wx, wy);
      const livre = !planta || planta.classe === "grama";
      const chaveBerry = livre && arbustos < MAX_ARBUSTO_CHUNK && h >= nivel ? arbustoNaCelula(wx, wy) : null;
      if (chaveBerry) {
        arbustos++;
        props.push({
          id: `b${wx}_${wy}`,
          x: wx + 0.5,
          y: wy + 0.5,
          z: h,
          tipo: "berry",
          berryKey: chaveBerry,
          estagio: "maduro",
          sprite: spriteBerry(chaveBerry, "maduro"),
        });
      } else if (planta) {
        props.push({
          id: `v${wx}_${wy}`,
          x: wx + 0.5,
          y: wy + 0.5,
          z: h,
          tipo: planta.classe,
          sprite: planta.sprite,
        });
      }
      if ((++coluna & 31) === 0) {
        cronProps?.pausar();
        yield;
        cronProps?.retomar();
      }
    }
  }
  const pedras = propsSantuarioChunk(chunk.cx, chunk.cy);
  for (let i = 0; i < pedras.length; i++) props.push(pedras[i]);
  const letras = propsLetrasChunk(chunk.cx, chunk.cy);
  for (let i = 0; i < letras.length; i++) props.push(letras[i]);
  const decorLar = propsLarChunk(chunk.cx, chunk.cy);
  for (let i = 0; i < decorLar.length; i++) props.push(decorLar[i]);
  const decorSite = propsSiteChunk(chunk.cx, chunk.cy);
  for (let i = 0; i < decorSite.length; i++) props.push(decorSite[i]);
  aplicarNaLista(props);
  definirPropsChunk(chunk.cx, chunk.cy, props);
  cronProps?.fim();

  yield;

  medir("cascaCasa", () => {
    if (cascasProntas()) aplicarCascaNoChunk(chunk);
  });
  medir("sala", () => aplicarSalaNoChunk(chunk));
  medir("laboratorio", () => aplicarLaboratorioNoChunk(chunk));
  medir("centro", () => aplicarCentroNoChunk(chunk));
  medir("loja", () => aplicarLojaNoChunk(chunk));
  medir("ginasio", () => aplicarGinasioNoChunk(chunk));
  medir("mansao", () => aplicarMansaoNoChunk(chunk));
  medir("condominio", () => aplicarCondominioNoChunk(chunk));
  medir("santuario", () => aplicarSantuarioNoChunk(chunk));
  medir("caverna", () => aplicarCavernaNoChunk(chunk));
  medir("recalcularSuperficies", () => recalcularSuperficies(chunk));
  chunk.gerado = true;
  chunk.sujo = true;
}

/** Drena a geração. Quem edita bloco precisa do chunk inteiro na hora. */
export function gerarChunkProcedural(chunk, seed) {
  const gen = passosChunk(chunk, seed);
  while (!gen.next().done) {}
}
