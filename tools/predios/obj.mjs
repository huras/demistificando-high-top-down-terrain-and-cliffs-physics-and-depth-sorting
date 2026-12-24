import fs from "node:fs";
import path from "node:path";

/**
 * OBJ mínimo pra remendar prédios importados: lê grupos/faces, acrescenta
 * faces novas (winding corrigido pela normal desejada) e grava de volta.
 */
export function lerObj(arquivo) {
  const linhas = fs.readFileSync(arquivo, "utf8").split(/\r?\n/);
  const modelo = { mtllib: "", v: [], vt: [], grupos: [] };
  let grupo = null;
  for (const linha of linhas) {
    const p = linha.trim().split(/\s+/);
    if (p[0] === "mtllib") modelo.mtllib = linha.trim().slice(7);
    else if (p[0] === "v") modelo.v.push(p.slice(1, 4).map(Number));
    else if (p[0] === "vt") modelo.vt.push(p.slice(1, 3).map(Number));
    else if (p[0] === "g" || p[0] === "o") {
      grupo = { nome: p[1] || `g${modelo.grupos.length}`, mat: "", faces: [] };
      modelo.grupos.push(grupo);
    } else if (p[0] === "usemtl") {
      if (!grupo || grupo.faces.length) {
        const nome = grupo ? `${grupo.nome.replace(/_m\d+$/, "")}_m${modelo.grupos.length}` : `g${modelo.grupos.length}`;
        grupo = { nome, mat: "", faces: [] };
        modelo.grupos.push(grupo);
      }
      grupo.mat = p[1];
    } else if (p[0] === "f") {
      const face = p.slice(1).map((s) => {
        const [iv, it] = s.split("/");
        const pos = modelo.v[Number(iv) - 1];
        const uv = it ? modelo.vt[Number(it) - 1] : [0, 0];
        return { p: [...pos], uv: uv.map((n) => (Number.isFinite(n) ? n : 0)) };
      });
      grupo.faces.push(face);
    }
  }
  return modelo;
}

function normalDaFace(face) {
  const [a, b, c] = face.map((q) => q.p);
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
  const t = Math.hypot(n[0], n[1], n[2]) || 1;
  return n.map((x) => x / t);
}

export function grupoDe(modelo, nome, mat) {
  let grupo = modelo.grupos.find((g) => g.nome === nome);
  if (!grupo) {
    grupo = { nome, mat, faces: [] };
    modelo.grupos.push(grupo);
  }
  return grupo;
}

/**
 * @param {Array<[number, number, number]>} pontos
 * @param {Array<[number, number]>} uvs
 * @param {[number, number, number]} dir normal pra fora
 */
export function face(pontos, uvs, dir) {
  const f = pontos.map((p, i) => ({ p: [...p], uv: [...uvs[i]] }));
  const n = normalDaFace(f);
  if (n[0] * dir[0] + n[1] * dir[1] + n[2] * dir[2] < 0) f.reverse();
  return f;
}

/** Retângulo num plano de eixo: uv cresce de (u0,v0) a (u1,v1) seguindo a ordem dos cantos. */
export function retangulo(cantos, [u0, v0, u1, v1], dir) {
  return face(cantos, [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], dir);
}

/** Espelha faces no plano z = zEspelho, preservando a frente pra fora. */
export function espelharZ(faces, zEspelho) {
  return faces.map((f) => {
    const nova = f.map((q) => ({ p: [q.p[0], q.p[1], 2 * zEspelho - q.p[2]], uv: [...q.uv] }));
    return nova.reverse();
  });
}

export function filtrarFaces(modelo, nomes, teste) {
  const saida = [];
  for (const g of modelo.grupos) {
    if (!nomes.includes(g.nome)) continue;
    for (const f of g.faces) if (f.every((q) => teste(q.p))) saida.push({ grupo: g, face: f });
  }
  return saida;
}

export function gravarObj(modelo, arquivo, cabecalho = "") {
  const v = [];
  const vt = [];
  const vn = [];
  const corpo = [];
  for (const g of modelo.grupos) {
    if (!g.faces.length) continue;
    corpo.push(`g ${g.nome}`, `usemtl ${g.mat}`);
    for (const f of g.faces) {
      const n = normalDaFace(f);
      const idx = f.map((q) => {
        v.push(q.p);
        vt.push(q.uv);
        vn.push(n);
        return `${v.length}/${vt.length}/${vn.length}`;
      });
      corpo.push(`f ${idx.join(" ")}`);
    }
  }
  const num = (x) => Number(x.toFixed(5));
  const texto = [
    cabecalho ? `# ${cabecalho}` : "",
    `mtllib ${path.basename(modelo.mtllib)}`,
    ...v.map((p) => `v ${p.map(num).join(" ")}`),
    ...vt.map((p) => `vt ${p.map(num).join(" ")}`),
    ...vn.map((p) => `vn ${p.map(num).join(" ")}`),
    ...corpo,
    "",
  ]
    .filter((l, i) => i > 0 || l)
    .join("\n");
  fs.mkdirSync(path.dirname(arquivo), { recursive: true });
  fs.writeFileSync(arquivo, texto);
}

/** Copia MTL (sem materiais órfãos) e as texturas usadas. */
export function copiarMateriais(origemDir, mtlOrigem, destinoDir, mtlDestino, matsUsados) {
  const texto = fs.readFileSync(path.join(origemDir, mtlOrigem), "utf8");
  const blocos = texto.split(/\r?\n(?=newmtl )/);
  const mantidos = blocos.filter((b) => matsUsados.has(b.split(/\r?\n/)[0].slice(7).trim()));
  fs.mkdirSync(destinoDir, { recursive: true });
  fs.writeFileSync(path.join(destinoDir, mtlDestino), mantidos.join("\n").replace(/\r\n/g, "\n") + "\n");
  const texturas = new Set();
  for (const b of mantidos) {
    for (const l of b.split(/\r?\n/)) {
      const m = l.match(/^map_\w+\s+(.+)$/);
      if (m) texturas.add(m[1].trim());
    }
  }
  for (const t of texturas) {
    const de = path.join(origemDir, t);
    if (fs.existsSync(de)) fs.copyFileSync(de, path.join(destinoDir, t));
  }
}
