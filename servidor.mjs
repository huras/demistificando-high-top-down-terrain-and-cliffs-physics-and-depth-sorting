import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { extrairCatalogo } from "./js/pokemon/extrairCatalogo.mjs";
import { extrairDistribuicao } from "./js/pokemon/extrairDistribuicao.mjs";
import { extrairPortoesSelvagem } from "./js/pokemon/extrairPortoesSelvagem.mjs";
import { garantirAtlasPmd, interpretarPedidoAtlas } from "./js/pokemon/assarAtlas.mjs";

const raiz = path.dirname(fileURLToPath(import.meta.url));
const modoProducao =
  process.env.MODO_PRODUCAO === "1" ||
  process.env.MODO_PRODUCAO === "true" ||
  process.env.NODE_ENV === "production";
const raizRef = process.env.RAIZ_REF
  ? path.resolve(process.env.RAIZ_REF)
  : path.resolve(raiz, "..", "Pokemon AI");
const cacheAtlas = path.join(raiz, ".cache", "pmd-atlas", "v10");
const porta = Number(process.env.PORT || process.env.PORTA || 4177);
const hostBind = modoProducao ? "127.0.0.1" : undefined;

const tipos = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".webp": "image/webp",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".obj": "text/plain; charset=utf-8",
  ".glb": "model/gltf-binary",
  ".gltf": "model/gltf+json",
  ".bin": "application/octet-stream",
  ".dae": "model/vnd.collada+xml",
  ".mtl": "text/plain; charset=utf-8",
  ".mp3": "audio/mpeg",
  ".ogg": "audio/ogg",
  ".wav": "audio/wav",
};

// Skills do Pokemon AI usam muito .jpg (ember, vine-whip, etc.).
const EXT_REF = new Set([
  ".png",
  ".json",
  ".webp",
  ".jpg",
  ".jpeg",
  ".mp3",
  ".ogg",
  ".wav",
]);

function caminhoNaRaiz(base, rel) {
  if (!rel || rel.includes("\0")) return null;
  const cheio = path.resolve(base, rel);
  const relativo = path.relative(base, cheio);
  if (relativo.startsWith("..") || path.isAbsolute(relativo)) return null;
  return cheio;
}

function caminhoRef(pathname) {
  let rel = decodeURIComponent(pathname).replace(/^\/ref\/?/, "");
  if (!rel || rel.includes("..")) return null;
  const cheio = caminhoNaRaiz(raizRef, rel);
  if (!cheio) return null;
  const ext = path.extname(cheio).toLowerCase();
  if (!EXT_REF.has(ext)) return null;
  return cheio;
}

function caminhoSeguro(pathname) {
  let rel = decodeURIComponent(pathname);
  if (rel === "/") rel = "index.html";
  else rel = rel.replace(/^\/+/, "");
  if (!rel || rel.includes("..")) return null;
  const cheio = path.normalize(path.join(raiz, rel));
  const base = raiz.endsWith(path.sep) ? raiz : raiz + path.sep;
  if (cheio !== raiz && !cheio.startsWith(base)) return null;
  return cheio;
}

const servidor = http.createServer((req, res) => {
  const url = new URL(req.url || "/", "http://localhost");

  if (url.pathname === "/favicon.ico") {
    res.writeHead(204);
    res.end();
    return;
  }

  // Em produção os editores (POST /api/*) ficam bloqueados.
  if (modoProducao && req.method === "POST" && url.pathname.startsWith("/api/")) {
    res.writeHead(404);
    res.end();
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/biomas") {
    const pedacos = [];
    let total = 0;
    req.on("data", (parte) => {
      total += parte.length;
      if (total > 1_000_000) {
        res.writeHead(413);
        res.end();
        req.destroy();
        return;
      }
      pedacos.push(parte);
    });
    req.on("end", () => {
      try {
        const texto = Buffer.concat(pedacos).toString("utf8");
        const obj = JSON.parse(texto);
        if (!obj || !Array.isArray(obj.biomas) || !obj.biomas.length) {
          throw new Error("arquivo sem biomas");
        }
        for (let i = 0; i < obj.biomas.length; i++) {
          const b = obj.biomas[i];
          if (!b.id || !Array.isArray(b.nos)) throw new Error("bioma incompleto");
          const temSaida = b.nos.some((n) => n.tipo === "saida");
          if (!temSaida) throw new Error(`${b.nome || b.id} sem nó de saída`);
        }
        const dest = path.join(raiz, "biomas", "mundo.json");
        fs.mkdirSync(path.dirname(dest), { recursive: true });
        fs.writeFileSync(dest, JSON.stringify(obj, null, 2));
        res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
        res.end('{"ok":true}');
      } catch (erro) {
        res.writeHead(400, { "Content-Type": "application/json; charset=utf-8" });
        res.end(JSON.stringify({ ok: false, erro: String(erro.message || erro) }));
      }
    });
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/centro-marcas") {
    const pedacos = [];
    let total = 0;
    req.on("data", (parte) => {
      total += parte.length;
      if (total > 200_000) {
        res.writeHead(413);
        res.end();
        req.destroy();
        return;
      }
      pedacos.push(parte);
    });
    req.on("end", () => {
      try {
        const obj = JSON.parse(Buffer.concat(pedacos).toString("utf8"));
        const papeis = new Set(["chao", "parede", "porta", "balcao", "enfermeira", "maquina", "pc", "decoracao"]);
        const celulas = {};
        const sprites = {};
        const brutoCelulas = obj?.celulas && typeof obj.celulas === "object" ? obj.celulas : {};
        const brutoSprites = obj?.sprites && typeof obj.sprites === "object" ? obj.sprites : {};
        for (const chave of Object.keys(brutoCelulas)) {
          const pedaco = chave.split(",");
          const tx = Number(pedaco[0]);
          const ty = Number(pedaco[1]);
          const papel = brutoCelulas[chave];
          if (!Number.isInteger(tx) || !Number.isInteger(ty) || tx < 0 || ty < 0 || tx > 13 || ty > 8) continue;
          if (!papeis.has(papel)) continue;
          celulas[`${tx},${ty}`] = papel;
        }
        for (const chave of Object.keys(brutoSprites)) {
          const separado = /^(?:bg|fg):(\d+)$/.exec(chave);
          const id = Number(separado ? separado[1] : chave);
          const papel = brutoSprites[chave];
          if (!Number.isInteger(id) || id < 0 || id > 200) continue;
          if (!papeis.has(papel)) continue;
          sprites[separado ? chave : String(id)] = papel;
        }
        const dest = path.join(raiz, "anotacoes", "centro.json");
        fs.mkdirSync(path.dirname(dest), { recursive: true });
        fs.writeFileSync(dest, JSON.stringify({ celulas, sprites }, null, 2));
        res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
        res.end('{"ok":true}');
      } catch (erro) {
        res.writeHead(400, { "Content-Type": "application/json; charset=utf-8" });
        res.end(JSON.stringify({ ok: false, erro: String(erro.message || erro) }));
      }
    });
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/detalhe") {
    const pedacos = [];
    let total = 0;
    req.on("data", (parte) => {
      total += parte.length;
      if (total > 2_000_000) {
        res.writeHead(413);
        res.end();
        req.destroy();
        return;
      }
      pedacos.push(parte);
    });
    req.on("end", () => {
      try {
        const obj = JSON.parse(Buffer.concat(pedacos).toString("utf8"));
        if (!obj || typeof obj !== "object" || !obj.grama || !obj.arvore || !obj.mar) {
          throw new Error("detalhe sem portas");
        }
        const dest = path.join(raiz, "biomas", "detalhe.json");
        fs.mkdirSync(path.dirname(dest), { recursive: true });
        fs.writeFileSync(dest, JSON.stringify(obj, null, 2));
        res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
        res.end('{"ok":true}');
      } catch (erro) {
        res.writeHead(400, { "Content-Type": "application/json; charset=utf-8" });
        res.end(JSON.stringify({ ok: false, erro: String(erro.message || erro) }));
      }
    });
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/luzes") {
    const pedacos = [];
    let total = 0;
    req.on("data", (parte) => {
      total += parte.length;
      if (total > 1_000_000) {
        res.writeHead(413);
        res.end();
        req.destroy();
        return;
      }
      pedacos.push(parte);
    });
    req.on("end", () => {
      try {
        const obj = JSON.parse(Buffer.concat(pedacos).toString("utf8"));
        validarCatalogoLuzes(obj);
        const dest = path.join(raiz, "assets", "luzes", "catalogo.json");
        fs.mkdirSync(path.dirname(dest), { recursive: true });
        fs.writeFileSync(dest, JSON.stringify(obj, null, 2));
        res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
        res.end('{"ok":true}');
      } catch (erro) {
        res.writeHead(400, { "Content-Type": "application/json; charset=utf-8" });
        res.end(JSON.stringify({ ok: false, erro: String(erro.message || erro) }));
      }
    });
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/particulas") {
    const pedacos = [];
    let total = 0;
    req.on("data", (parte) => {
      total += parte.length;
      if (total > 1_000_000) {
        res.writeHead(413);
        res.end();
        req.destroy();
        return;
      }
      pedacos.push(parte);
    });
    req.on("end", () => {
      try {
        const obj = JSON.parse(Buffer.concat(pedacos).toString("utf8"));
        validarCatalogoParticulas(obj);
        const dest = path.join(raiz, "assets", "particulas", "catalogo.json");
        fs.mkdirSync(path.dirname(dest), { recursive: true });
        fs.writeFileSync(dest, JSON.stringify(obj, null, 2));
        res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
        res.end('{"ok":true}');
      } catch (erro) {
        res.writeHead(400, { "Content-Type": "application/json; charset=utf-8" });
        res.end(JSON.stringify({ ok: false, erro: String(erro.message || erro) }));
      }
    });
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/efeitos") {
    const pedacos = [];
    let total = 0;
    req.on("data", (parte) => {
      total += parte.length;
      if (total > 2_000_000) {
        res.writeHead(413);
        res.end();
        req.destroy();
        return;
      }
      pedacos.push(parte);
    });
    req.on("end", () => {
      try {
        const obj = JSON.parse(Buffer.concat(pedacos).toString("utf8"));
        validarCatalogoEfeitos(obj);
        const dest = path.join(raiz, "assets", "efeitos", "catalogo.json");
        fs.mkdirSync(path.dirname(dest), { recursive: true });
        fs.writeFileSync(dest, JSON.stringify(obj, null, 2));
        res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
        res.end('{"ok":true}');
      } catch (erro) {
        res.writeHead(400, { "Content-Type": "application/json; charset=utf-8" });
        res.end(JSON.stringify({ ok: false, erro: String(erro.message || erro) }));
      }
    });
    return;
  }

  if ((req.method === "GET" || req.method === "HEAD") && url.pathname === "/api/efeitos/banco") {
    try {
      const lista = listarBancoEfeitos();
      const corpo = JSON.stringify(lista);
      res.writeHead(200, {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store",
      });
      if (req.method === "HEAD") res.end();
      else res.end(corpo);
    } catch (erro) {
      res.writeHead(500, { "Content-Type": "application/json; charset=utf-8" });
      res.end(JSON.stringify({ ok: false, erro: String(erro.message || erro) }));
    }
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/pivos") {
    const pedacos = [];
    let total = 0;
    req.on("data", (parte) => {
      total += parte.length;
      if (total > 200_000) {
        res.writeHead(413);
        res.end();
        req.destroy();
        return;
      }
      pedacos.push(parte);
    });
    req.on("end", () => {
      try {
        const obj = JSON.parse(Buffer.concat(pedacos).toString("utf8"));
        validarPivos(obj);
        const dest = path.join(raiz, "assets", "pokemon", "pivos.json");
        fs.mkdirSync(path.dirname(dest), { recursive: true });
        fs.writeFileSync(dest, JSON.stringify(obj, null, 2));
        res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
        res.end('{"ok":true}');
      } catch (erro) {
        res.writeHead(400, { "Content-Type": "application/json; charset=utf-8" });
        res.end(JSON.stringify({ ok: false, erro: String(erro.message || erro) }));
      }
    });
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/ride-assentos") {
    const pedacos = [];
    let total = 0;
    req.on("data", (parte) => {
      total += parte.length;
      if (total > 400_000) {
        res.writeHead(413);
        res.end();
        req.destroy();
        return;
      }
      pedacos.push(parte);
    });
    req.on("end", () => {
      try {
        const obj = JSON.parse(Buffer.concat(pedacos).toString("utf8"));
        validarRideAssentos(obj);
        const dest = path.join(raiz, "assets", "pokemon", "ride-assentos.json");
        fs.mkdirSync(path.dirname(dest), { recursive: true });
        fs.writeFileSync(dest, JSON.stringify(obj, null, 2));
        res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
        res.end('{"ok":true}');
      } catch (erro) {
        res.writeHead(400, { "Content-Type": "application/json; charset=utf-8" });
        res.end(JSON.stringify({ ok: false, erro: String(erro.message || erro) }));
      }
    });
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/pivos-props") {
    const pedacos = [];
    let total = 0;
    req.on("data", (parte) => {
      total += parte.length;
      if (total > 400_000) {
        res.writeHead(413);
        res.end();
        req.destroy();
        return;
      }
      pedacos.push(parte);
    });
    req.on("end", () => {
      try {
        const obj = JSON.parse(Buffer.concat(pedacos).toString("utf8"));
        validarPivosProps(obj);
        const dest = path.join(raiz, "assets", "props", "pivos.json");
        fs.mkdirSync(path.dirname(dest), { recursive: true });
        fs.writeFileSync(dest, JSON.stringify(obj, null, 2));
        res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
        res.end('{"ok":true}');
      } catch (erro) {
        res.writeHead(400, { "Content-Type": "application/json; charset=utf-8" });
        res.end(JSON.stringify({ ok: false, erro: String(erro.message || erro) }));
      }
    });
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/maquina-cura-slots") {
    const pedacos = [];
    let total = 0;
    req.on("data", (parte) => {
      total += parte.length;
      if (total > 40_000) {
        res.writeHead(413);
        res.end();
        req.destroy();
        return;
      }
      pedacos.push(parte);
    });
    req.on("end", () => {
      try {
        const obj = JSON.parse(Buffer.concat(pedacos).toString("utf8"));
        const normalizado = validarSlotsMaquinaCura(obj);
        const dest = path.join(raiz, "assets", "models", "cidade", "props", "cura", "slots.json");
        fs.mkdirSync(path.dirname(dest), { recursive: true });
        fs.writeFileSync(dest, JSON.stringify(normalizado, null, 2));
        res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
        res.end('{"ok":true}');
      } catch (erro) {
        res.writeHead(400, { "Content-Type": "application/json; charset=utf-8" });
        res.end(JSON.stringify({ ok: false, erro: String(erro.message || erro) }));
      }
    });
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/mesa-lab-slots") {
    const pedacos = [];
    let total = 0;
    req.on("data", (parte) => {
      total += parte.length;
      if (total > 40_000) {
        res.writeHead(413);
        res.end();
        req.destroy();
        return;
      }
      pedacos.push(parte);
    });
    req.on("end", () => {
      try {
        const obj = JSON.parse(Buffer.concat(pedacos).toString("utf8"));
        const normalizado = validarSlotsMesaLab(obj);
        const dest = path.join(raiz, "assets", "models", "cidade", "props", "mesa-3", "slots.json");
        fs.mkdirSync(path.dirname(dest), { recursive: true });
        fs.writeFileSync(dest, JSON.stringify(normalizado, null, 2));
        res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
        res.end('{"ok":true}');
      } catch (erro) {
        res.writeHead(400, { "Content-Type": "application/json; charset=utf-8" });
        res.end(JSON.stringify({ ok: false, erro: String(erro.message || erro) }));
      }
    });
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/partes") {
    const pedacos = [];
    let total = 0;
    req.on("data", (parte) => {
      total += parte.length;
      if (total > 2_000_000) {
        res.writeHead(413);
        res.end();
        req.destroy();
        return;
      }
      pedacos.push(parte);
    });
    req.on("end", () => {
      try {
        const obj = JSON.parse(Buffer.concat(pedacos).toString("utf8"));
        validarPartes(obj);
        const dest = path.join(raiz, "assets", "models", "partes.json");
        fs.mkdirSync(path.dirname(dest), { recursive: true });
        fs.writeFileSync(dest, JSON.stringify(obj, null, 2));
        res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
        res.end('{"ok":true}');
      } catch (erro) {
        res.writeHead(400, { "Content-Type": "application/json; charset=utf-8" });
        res.end(JSON.stringify({ ok: false, erro: String(erro.message || erro) }));
      }
    });
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/colisores") {
    const pedacos = [];
    let total = 0;
    req.on("data", (parte) => {
      total += parte.length;
      if (total > 200_000) {
        res.writeHead(413);
        res.end();
        req.destroy();
        return;
      }
      pedacos.push(parte);
    });
    req.on("end", () => {
      try {
        const obj = JSON.parse(Buffer.concat(pedacos).toString("utf8"));
        validarColisores(obj);
        const dest = path.join(raiz, "assets", "models", "colisores.json");
        fs.mkdirSync(path.dirname(dest), { recursive: true });
        fs.writeFileSync(dest, JSON.stringify(obj, null, 2));
        res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
        res.end('{"ok":true}');
      } catch (erro) {
        res.writeHead(400, { "Content-Type": "application/json; charset=utf-8" });
        res.end(JSON.stringify({ ok: false, erro: String(erro.message || erro) }));
      }
    });
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/moinho-pivo") {
    const pedacos = [];
    let total = 0;
    req.on("data", (parte) => {
      total += parte.length;
      if (total > 50_000) {
        res.writeHead(413);
        res.end();
        req.destroy();
        return;
      }
      pedacos.push(parte);
    });
    req.on("end", () => {
      try {
        const obj = JSON.parse(Buffer.concat(pedacos).toString("utf8"));
        validarMoinhoPivo(obj);
        const dest = path.join(raiz, "assets", "models", "moinho-pivo.json");
        fs.mkdirSync(path.dirname(dest), { recursive: true });
        fs.writeFileSync(dest, JSON.stringify(obj, null, 2));
        res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
        res.end('{"ok":true}');
      } catch (erro) {
        res.writeHead(400, { "Content-Type": "application/json; charset=utf-8" });
        res.end(JSON.stringify({ ok: false, erro: String(erro.message || erro) }));
      }
    });
    return;
  }

  if (
    (req.method === "GET" || req.method === "HEAD") &&
    url.pathname === "/ref/catalogo.json"
  ) {
    extrairCatalogo(raizRef)
      .then((cat) => {
        const corpo = JSON.stringify(cat);
        res.writeHead(200, {
          "Content-Type": "application/json; charset=utf-8",
          "Cache-Control": "no-store",
        });
        res.end(req.method === "HEAD" ? undefined : corpo);
      })
      .catch((erro) => {
        res.writeHead(500, { "Content-Type": "application/json; charset=utf-8" });
        res.end(JSON.stringify({ ok: false, erro: String(erro?.message || erro) }));
      });
    return;
  }

  if (
    (req.method === "GET" || req.method === "HEAD") &&
    url.pathname === "/ref/distribuicao-bioma.json"
  ) {
    extrairDistribuicao(raizRef)
      .then((dados) => {
        const corpo = JSON.stringify(dados);
        res.writeHead(200, {
          "Content-Type": "application/json; charset=utf-8",
          "Cache-Control": "no-store",
        });
        res.end(req.method === "HEAD" ? undefined : corpo);
      })
      .catch((erro) => {
        res.writeHead(500, { "Content-Type": "application/json; charset=utf-8" });
        res.end(JSON.stringify({ ok: false, erro: String(erro?.message || erro) }));
      });
    return;
  }

  if (
    (req.method === "GET" || req.method === "HEAD") &&
    url.pathname === "/ref/portoes-selvagem.json"
  ) {
    extrairPortoesSelvagem(raizRef)
      .then((dados) => {
        const corpo = JSON.stringify(dados);
        res.writeHead(200, {
          "Content-Type": "application/json; charset=utf-8",
          "Cache-Control": "no-store",
        });
        res.end(req.method === "HEAD" ? undefined : corpo);
      })
      .catch((erro) => {
        res.writeHead(500, { "Content-Type": "application/json; charset=utf-8" });
        res.end(JSON.stringify({ ok: false, erro: String(erro?.message || erro) }));
      });
    return;
  }

  const pedidoAtlas = interpretarPedidoAtlas(url.pathname);
  if (pedidoAtlas && (req.method === "GET" || req.method === "HEAD")) {
    garantirAtlasPmd(raizRef, cacheAtlas, pedidoAtlas.id)
      .then((pasta) => enviarArquivo(req, res, path.join(pasta, pedidoAtlas.arquivo)))
      .catch((erro) => {
        console.error("atlas pmd", pedidoAtlas.id, erro?.message || erro);
        res.writeHead(404);
        res.end("nao encontrado");
      });
    return;
  }

  if (
    (req.method === "GET" || req.method === "HEAD") &&
    url.pathname.startsWith("/ref/")
  ) {
    const arquivoRef = caminhoRef(url.pathname);
    if (!arquivoRef) {
      res.writeHead(403);
      res.end();
      return;
    }
    enviarArquivo(req, res, arquivoRef);
    return;
  }

  if (req.method !== "GET" && req.method !== "HEAD") {
    res.writeHead(405);
    res.end();
    return;
  }

  const arquivo = caminhoSeguro(url.pathname);
  if (!arquivo) {
    res.writeHead(403);
    res.end();
    return;
  }
  enviarArquivo(req, res, arquivo);
});

function validarCatalogoLuzes(obj) {
  if (!obj || typeof obj.modelos !== "object" || Array.isArray(obj.modelos)) {
    throw new Error("arquivo sem modelos");
  }
  const ids = Object.keys(obj.modelos);
  for (let i = 0; i < ids.length; i++) {
    const id = ids[i];
    if (!/^[a-zA-Z0-9_-]{1,48}$/.test(id)) throw new Error(`modelo inválido: ${id}`);
    const item = obj.modelos[id];
    if (!item || !Array.isArray(item.pontos) || item.pontos.length > 12) {
      throw new Error(`${id} sem pontos`);
    }
    for (let p = 0; p < item.pontos.length; p++) {
      const ponto = item.pontos[p];
      for (const chave of ["x", "y", "z", "raio", "intensidade"]) {
        const n = Number(ponto?.[chave]);
        if (!Number.isFinite(n)) throw new Error(`${id} ponto ${p} sem ${chave}`);
        ponto[chave] = n;
      }
      if (typeof ponto.cor !== "string" || !/^#[0-9a-fA-F]{6}$/.test(ponto.cor)) {
        throw new Error(`${id} ponto ${p} sem cor`);
      }
      if (ponto.raio < 0.2 || ponto.raio > 16) throw new Error(`${id} raio fora`);
      if (ponto.intensidade < 0 || ponto.intensidade > 4) throw new Error(`${id} intensidade fora`);
    }
  }
}

function numFinito(v, rotulo) {
  const n = Number(v);
  if (!Number.isFinite(n)) throw new Error(rotulo);
  return n;
}

function corHex(v, rotulo) {
  if (typeof v !== "string" || !/^#[0-9a-fA-F]{6}$/.test(v)) throw new Error(rotulo);
  return v;
}

function validarObjNumeros(obj, rotulo, maxAbs = 1e6) {
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) throw new Error(rotulo);
  const chaves = Object.keys(obj);
  if (chaves.length > 64) throw new Error(`${rotulo} grande`);
  for (let i = 0; i < chaves.length; i++) {
    const k = chaves[i];
    if (!/^[a-zA-Z0-9_]{1,40}$/.test(k)) throw new Error(`${rotulo}.${k}`);
    const n = numFinito(obj[k], `${rotulo}.${k}`);
    if (Math.abs(n) > maxAbs) throw new Error(`${rotulo}.${k} fora`);
    obj[k] = n;
  }
}

function listarBancoEfeitos() {
  const dirLocal = path.join(raiz, "assets", "effects", "banco");
  const dirBp = path.resolve(
    raiz,
    "..",
    "..",
    "Boardgame Projects",
    "BattleParticles",
    "assets",
    "sprites",
    "effects",
  );
  const dirs = [];
  if (fs.existsSync(dirLocal)) dirs.push({ dir: dirLocal, base: "/assets/effects/banco/" });
  if (fs.existsSync(dirBp)) dirs.push({ dir: dirBp, base: null });
  /** @type {{ id: string, url: string, frames: number, fw: number, fh: number }[]} */
  const out = [];
  const visto = new Set();
  for (const { dir, base } of dirs) {
    const nomes = fs.readdirSync(dir).filter((n) => n.endsWith(".png"));
    for (const nome of nomes) {
      const m = /^(\d{3})_x\d+_y\d+_w(\d+)_h(\d+)\.png$/i.exec(nome);
      if (!m) continue;
      const id = m[1];
      if (visto.has(id)) continue;
      visto.add(id);
      const fw = Number(m[2]) || 32;
      const h = Number(m[3]) || fw;
      const frames = fw > 0 ? Math.max(1, Math.round(h / fw)) : 1;
      let url;
      if (base) url = base + nome;
      else {
        // Espelha sob demanda para o editor servir via pasta local se existir cópia
        const local = path.join(dirLocal, nome);
        if (!fs.existsSync(dirLocal)) fs.mkdirSync(dirLocal, { recursive: true });
        if (!fs.existsSync(local)) {
          try {
            fs.copyFileSync(path.join(dir, nome), local);
          } catch {
            continue;
          }
        }
        url = "/assets/effects/banco/" + nome;
      }
      out.push({ id, url, frames, fw, fh: fw });
    }
  }
  out.sort((a, b) => a.id.localeCompare(b.id));
  return out;
}

function validarCatalogoEfeitos(obj) {
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) throw new Error("catálogo inválido");
  obj.versao = (numFinito(obj.versao ?? 1, "versao") | 0) || 1;
  if (obj.versao < 1 || obj.versao > 99) throw new Error("versão fora");
  if (!obj.efeitos || typeof obj.efeitos !== "object" || Array.isArray(obj.efeitos)) {
    throw new Error("sem efeitos");
  }
  const ids = Object.keys(obj.efeitos);
  if (ids.length < 1 || ids.length > 200) throw new Error("qtd efeitos fora");
  const kinds = new Set(["projetil", "jato", "feixe", "raio", "status", "melee", "overlay"]);
  for (let i = 0; i < ids.length; i++) {
    const id = ids[i];
    if (!/^[a-z0-9-]{2,40}$/.test(id)) throw new Error(`id inválido: ${id}`);
    const ef = obj.efeitos[id];
    if (!ef || typeof ef !== "object") throw new Error(`${id} vazio`);
    ef.id = id;
    if (!kinds.has(ef.kind)) throw new Error(`${id}.kind`);
    if (ef.folha && typeof ef.folha === "object") {
      if (ef.folha.url && typeof ef.folha.url === "string") {
        if (!/^assets\/effects\/[a-z0-9_./-]+\.png$/i.test(ef.folha.url)) {
          throw new Error(`${id}.folha.url`);
        }
      }
      if (ef.folha.frames != null) ef.folha.frames = numFinito(ef.folha.frames, `${id}.frames`);
      if (ef.folha.escalaVoo != null) ef.folha.escalaVoo = numFinito(ef.folha.escalaVoo, `${id}.escalaVoo`);
    }
  }
  if (obj.aliases && typeof obj.aliases === "object") {
    for (const k of Object.keys(obj.aliases)) {
      if (!/^[a-zA-Z0-9-]{2,40}$/.test(k)) throw new Error(`alias ${k}`);
      const v = obj.aliases[k];
      if (typeof v !== "string" || !obj.efeitos[v]) throw new Error(`alias → ${v}`);
    }
  }
}

function validarCatalogoParticulas(obj) {
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) {
    throw new Error("catálogo inválido");
  }
  obj.versao = (numFinito(obj.versao ?? 1, "versao") | 0) || 1;
  if (obj.versao < 1 || obj.versao > 99) throw new Error("versão fora");

  if (!obj.combate || typeof obj.combate !== "object") throw new Error("sem combate");
  const elementos = obj.combate.elementos;
  if (!elementos || typeof elementos !== "object" || Array.isArray(elementos)) {
    throw new Error("sem elementos");
  }
  const ids = Object.keys(elementos);
  if (ids.length > 32) throw new Error("muitos elementos");
  for (let i = 0; i < ids.length; i++) {
    const id = ids[i];
    if (!/^[a-z]{2,16}$/.test(id)) throw new Error(`elemento inválido: ${id}`);
    const el = elementos[id];
    if (!el || typeof el !== "object") throw new Error(`${id} vazio`);
    el.primaria = corHex(el.primaria, `${id}.primaria`);
    el.secundaria = corHex(el.secundaria, `${id}.secundaria`);
    el.nucleo = corHex(el.nucleo, `${id}.nucleo`);
    if (!el.rastro || typeof el.rastro !== "object") throw new Error(`${id}.rastro`);
    el.rastro.taxa = numFinito(el.rastro.taxa, `${id}.rastro.taxa`);
    el.rastro.vida = numFinito(el.rastro.vida, `${id}.rastro.vida`);
    el.rastro.dispersao = numFinito(el.rastro.dispersao, `${id}.rastro.dispersao`);
    if (!el.impacto || typeof el.impacto !== "object") throw new Error(`${id}.impacto`);
    el.impacto.particulas = numFinito(el.impacto.particulas, `${id}.impacto.particulas`);
    el.impacto.raio = numFinito(el.impacto.raio, `${id}.impacto.raio`);
    el.impacto.duracao = numFinito(el.impacto.duracao, `${id}.impacto.duracao`);
    el.impacto.gravidade = numFinito(el.impacto.gravidade ?? 0, `${id}.impacto.gravidade`);
    if (el.rastro.taxa < 0 || el.rastro.taxa > 120) throw new Error(`${id} taxa fora`);
    if (el.impacto.particulas < 0 || el.impacto.particulas > 96) throw new Error(`${id} particulas fora`);
  }

  if (!obj.passo || typeof obj.passo !== "object") throw new Error("sem passo");
  validarObjNumeros(obj.passo.andar, "passo.andar", 64);
  validarObjNumeros(obj.passo.correr, "passo.correr", 64);

  if (!obj.campo || typeof obj.campo !== "object") throw new Error("sem campo");
  validarObjNumeros(obj.campo.fagulha, "campo.fagulha", 64);
  validarObjNumeros(obj.campo.fagulhaForte, "campo.fagulhaForte", 64);
  validarObjNumeros(obj.campo.lasca, "campo.lasca", 64);

  if (!obj.agua || typeof obj.agua !== "object") throw new Error("sem agua");
  validarObjNumeros(obj.agua.onda, "agua.onda", 64);
  validarObjNumeros(obj.agua.gota, "agua.gota", 64);
  validarObjNumeros(obj.agua.pegada, "agua.pegada", 64);
  validarObjNumeros(obj.agua.nado, "agua.nado", 64);

  if (!obj.bola || typeof obj.bola !== "object") throw new Error("sem bola");
  validarObjNumeros(obj.bola.envio, "bola.envio", 1024);
  validarObjNumeros(obj.bola.recolher, "bola.recolher", 1024);
  validarObjNumeros(obj.bola.shiny, "bola.shiny", 1024);
}

function validarPartes(obj) {
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) {
    throw new Error("arquivo sem partes");
  }
  const ids = Object.keys(obj);
  if (ids.length > 200) throw new Error("muitos modelos");
  for (let i = 0; i < ids.length; i++) {
    const id = ids[i];
    if (!/^[a-z0-9.'-]{1,80}$/i.test(id)) throw new Error(`modelo inválido: ${id}`);
    const item = obj[id];
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      throw new Error(`${id} sem partes`);
    }
    const limpo = {};
    const vistos = { porta: new Set(), janela: new Set() };
    for (const papel of ["porta", "janela"]) {
      const lista = item[papel] || [];
      if (!Array.isArray(lista) || lista.length > 400) throw new Error(`${id} ${papel}`);
      const saida = [];
      for (let k = 0; k < lista.length; k++) {
        const n = lista[k];
        if (!Number.isInteger(n) || n < 0 || n > 200_000) throw new Error(`${id} face`);
        if (vistos.porta.has(n) || vistos.janela.has(n)) continue;
        vistos[papel].add(n);
        saida.push(n);
      }
      if (saida.length) limpo[papel] = saida;
    }
    if (!limpo.porta && !limpo.janela) delete obj[id];
    else obj[id] = limpo;
  }
}

function caixaLimpa(caixa, id, nome) {
  if (!caixa || typeof caixa !== "object" || Array.isArray(caixa)) {
    throw new Error(`${id} ${nome}`);
  }
  const saida = {};
  for (const chave of ["x", "y", "lx", "ly"]) {
    const n = Number(caixa[chave]);
    if (!Number.isFinite(n)) throw new Error(`${id} ${nome}`);
    saida[chave] = Math.round(n * 100) / 100;
  }
  if (saida.lx < 0.15 || saida.lx > 30 || saida.ly < 0.15 || saida.ly > 30) {
    throw new Error(`${id} ${nome} tamanho`);
  }
  if (Math.abs(saida.x) > 20 || Math.abs(saida.y) > 20) throw new Error(`${id} ${nome} offset`);
  return saida;
}

function validarMoinhoPivo(obj) {
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) {
    throw new Error("arquivo sem pivôs de moinho");
  }
  const ids = Object.keys(obj);
  if (ids.length > 20) throw new Error("muitos moinhos");
  for (let i = 0; i < ids.length; i++) {
    const id = ids[i];
    // Moinhos + farol (pivô do feixe na aba Moinho).
    if (!/^(windmill-[a-z0-9-]{1,40}|glitter-lighthouse)$/i.test(id)) {
      throw new Error(`modelo inválido: ${id}`);
    }
    const item = obj[id];
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      throw new Error(`${id} sem offset`);
    }
    const lim = id === "glitter-lighthouse" ? 64 : 8;
    const limpo = {};
    for (const eixo of ["dx", "dy", "dz"]) {
      const n = Number(item[eixo]);
      if (!Number.isFinite(n) || Math.abs(n) > lim) {
        throw new Error(`${id} ${eixo}`);
      }
      limpo[eixo] = Math.round(n * 1000) / 1000;
    }
    if (limpo.dx === 0 && limpo.dy === 0 && limpo.dz === 0) {
      delete obj[id];
    } else {
      obj[id] = limpo;
    }
  }
}

function validarColisores(obj) {
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) {
    throw new Error("arquivo sem colisores");
  }
  const ids = Object.keys(obj);
  if (ids.length > 80) throw new Error("muitos colisores");
  for (let i = 0; i < ids.length; i++) {
    const id = ids[i];
    if (!/^[a-z0-9.'-]{1,80}$/i.test(id)) throw new Error(`modelo inválido: ${id}`);
    const item = obj[id];
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      throw new Error(`${id} sem ajuste`);
    }
    const limpo = {};
    if (item.corpo != null) limpo.corpo = caixaLimpa(item.corpo, id, "corpo");
    if (Object.prototype.hasOwnProperty.call(item, "porta")) {
      limpo.porta = item.porta == null ? null : caixaLimpa(item.porta, id, "porta");
    }
    if (!limpo.corpo && !Object.prototype.hasOwnProperty.call(limpo, "porta")) {
      throw new Error(`${id} vazio`);
    }
    obj[id] = limpo;
  }
}

function validarPivos(obj) {
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) {
    throw new Error("arquivo sem pivôs");
  }
  const ids = Object.keys(obj);
  for (let i = 0; i < ids.length; i++) {
    const id = ids[i];
    if (!/^[A-Za-z0-9_-]{1,64}$/.test(id)) throw new Error(`espécie inválida: ${id}`);
    const item = obj[id];
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      throw new Error(`${id} sem ajuste`);
    }
    for (const chave of ["offsetY", "dx", "dy"]) {
      const n = Number(item[chave]);
      if (!Number.isFinite(n)) throw new Error(`${id} sem ${chave}`);
      item[chave] = n;
    }
    if (item.offsetY < -4 || item.offsetY > 4) throw new Error(`${id} altura fora`);
    if (Math.abs(item.dx) > 256 || Math.abs(item.dy) > 256) throw new Error(`${id} pivô fora`);
    if (item.escala != null && item.escala !== "") {
      const esc = Number(item.escala);
      if (!Number.isFinite(esc) || esc < 0.05 || esc > 4) throw new Error(`${id} escala fora`);
      item.escala = Math.round(esc * 100) / 100;
    } else {
      delete item.escala;
    }
  }
}

function validarRideAssentos(obj) {
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) {
    throw new Error("arquivo sem assentos");
  }
  const modos = ["ride", "fly", "surf"];
  const ids = Object.keys(obj);
  for (let i = 0; i < ids.length; i++) {
    const id = ids[i];
    if (!/^[A-Za-z0-9_-]{1,64}$/.test(id)) throw new Error(`espécie inválida: ${id}`);
    const item = obj[id];
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      throw new Error(`${id} sem assentos`);
    }
    for (let m = 0; m < modos.length; m++) {
      const modo = modos[m];
      const seat = item[modo];
      if (!seat || typeof seat !== "object") throw new Error(`${id}.${modo} inválido`);
      for (const chave of ["x", "y", "elev"]) {
        const n = Number(seat[chave]);
        if (!Number.isFinite(n)) throw new Error(`${id}.${modo} sem ${chave}`);
        seat[chave] = Math.round(n * 100) / 100;
      }
      if (Math.abs(seat.x) > 2 || Math.abs(seat.y) > 2) throw new Error(`${id}.${modo} xy fora`);
      if (seat.elev < 0 || seat.elev > 3) throw new Error(`${id}.${modo} elev fora`);
    }
  }
}

function validarSlotsXyz(obj, qtdSlots, rotuloArquivo) {
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) {
    throw new Error(`arquivo sem slots ${rotuloArquivo}`);
  }
  const lim = 64;
  const ponto = (src, rotulo) => {
    const x = Number(src?.x);
    const y = Number(src?.y);
    const z = Number(src?.z);
    if (![x, y, z].every(Number.isFinite)) throw new Error(`${rotulo} incompleto`);
    if (Math.abs(x) > lim || Math.abs(y) > lim || Math.abs(z) > lim) {
      throw new Error(`${rotulo} fora do intervalo`);
    }
    return {
      x: Math.round(x * 100) / 100,
      y: Math.round(y * 100) / 100,
      z: Math.round(z * 100) / 100,
    };
  };
  const suporte = ponto(obj.suporte, "suporte");
  if (!Array.isArray(obj.slots) || obj.slots.length !== qtdSlots) {
    throw new Error(`precisam ser ${qtdSlots} slots`);
  }
  const slots = obj.slots.map((s, i) => ponto(s, `slot ${i}`));
  return { suporte, slots };
}

function validarSlotsMaquinaCura(obj) {
  return validarSlotsXyz(obj, 6, "da máquina");
}

function validarSlotsMesaLab(obj) {
  return validarSlotsXyz(obj, 3, "da mesa do lab");
}

function validarPivosProps(obj) {
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) {
    throw new Error("arquivo sem pivôs de props");
  }
  const ids = Object.keys(obj);
  for (let i = 0; i < ids.length; i++) {
    const id = ids[i];
    if (!/^[A-Za-z0-9_.:-]{1,96}$/.test(id)) throw new Error(`sprite inválido: ${id}`);
    const item = obj[id];
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      throw new Error(`${id} sem ajuste`);
    }
    let dz = Number(item.dz);
    if (!Number.isFinite(dz)) dz = 0;
    if (Math.abs(dz) > 4) throw new Error(`${id} dz fora`);
    dz = Math.round(dz * 100) / 100;

    if (Number.isFinite(Number(item.pivotX)) || Number.isFinite(Number(item.pivotY))) {
      const px = Number(item.pivotX);
      const py = Number(item.pivotY);
      if (!Number.isFinite(px) || !Number.isFinite(py)) throw new Error(`${id} pivot incompleto`);
      if (px < 0 || px > 1 || py < 0 || py > 1) throw new Error(`${id} pivot fora`);
      obj[id] = dz ? { pivotX: px, pivotY: py, dz } : { pivotX: px, pivotY: py };
      continue;
    }
    const dx = Number(item.dx);
    const dy = Number(item.dy);
    if (!Number.isFinite(dx) || !Number.isFinite(dy)) throw new Error(`${id} sem dx/dy`);
    if (Math.abs(dx) > 256 || Math.abs(dy) > 256) throw new Error(`${id} pivô fora`);
    const out = { dx, dy };
    if (dz) out.dz = dz;
    obj[id] = out;
  }
}

function faixaBytes(range, total) {
  if (!range) return null;
  const m = /^bytes=(\d*)-(\d*)$/.exec(range);
  if (!m || total <= 0) return "invalida";
  let ini = m[1] ? Number(m[1]) : NaN;
  let fim = m[2] ? Number(m[2]) : total - 1;
  if (m[1] === "") {
    const n = Number(m[2]);
    if (!Number.isFinite(n) || n <= 0) return "invalida";
    ini = Math.max(0, total - n);
    fim = total - 1;
  }
  if (!Number.isFinite(ini) || !Number.isFinite(fim)) return "invalida";
  if (ini < 0 || ini >= total || fim < ini) return "invalida";
  return { ini, fim: Math.min(fim, total - 1) };
}

function enviarArquivo(req, res, arquivo) {
  fs.stat(arquivo, (err, st) => {
    if (err || !st.isFile()) {
      res.writeHead(404);
      res.end("nao encontrado");
      return;
    }
    const ext = path.extname(arquivo).toLowerCase();
    const tipo = tipos[ext] || "application/octet-stream";
    const total = st.size;
    const comum = {
      "Content-Type": tipo,
      "Accept-Ranges": "bytes",
      "Cache-Control": "no-store",
    };
    const faixa = faixaBytes(req.headers.range, total);
    if (faixa === "invalida") {
      res.writeHead(416, { "Content-Range": `bytes */${total}` });
      res.end();
      return;
    }
    if (faixa) {
      res.writeHead(206, {
        ...comum,
        "Content-Length": faixa.fim - faixa.ini + 1,
        "Content-Range": `bytes ${faixa.ini}-${faixa.fim}/${total}`,
      });
      if (req.method === "HEAD") {
        res.end();
        return;
      }
      fs.createReadStream(arquivo, { start: faixa.ini, end: faixa.fim }).pipe(res);
      return;
    }
    res.writeHead(200, { ...comum, "Content-Length": total });
    if (req.method === "HEAD") {
      res.end();
      return;
    }
    fs.createReadStream(arquivo).pipe(res);
  });
}

const aoOuvir = () => {
  const onde = hostBind || "localhost";
  console.log(`http://${onde}:${porta}`);
  if (modoProducao) {
    console.log(`  producao: RAIZ_REF=${raizRef}`);
  }
};

if (hostBind) servidor.listen(porta, hostBind, aoOuvir);
else servidor.listen(porta, aoOuvir);
