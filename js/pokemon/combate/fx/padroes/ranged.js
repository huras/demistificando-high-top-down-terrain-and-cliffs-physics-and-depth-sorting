import { ALTURA_BLOCO } from "../../../../config.js";
import { efeitoDe } from "../../../../efeitos/catalogo.js";
import { folhaElfDoEfeito } from "../../../../efeitos/elemental.js";
import { emitirImpacto } from "../impacto.js";
import { PadraoBase } from "../padraoBase.js";
import { emitir, folhaParticula, spritesArco } from "../poolParticulas3d.js";
import { emitirRastro } from "../rastro.js";

function elfDoPadrao(def) {
  const ef = efeitoDe(def?.key) || efeitoDe(def?.id);
  return {
    rastro: folhaElfDoEfeito(ef, "rastro"),
    impacto: folhaElfDoEfeito(ef, "impacto"),
    faisca: folhaElfDoEfeito(ef, "faisca"),
  };
}

/**
 * Supersonic clichê: anéis (círculos) em sequência voando até o alvo.
 * Usa Ring_01/02 do atlas elemental — sem folha de sprite dedicada.
 */
export class PadraoAneis extends PadraoBase {
  iniciar(origem, alvo, def, elemento, opts = {}) {
    super.iniciar(origem, alvo, def, elemento, opts);
    this.n = opts.n > 0 ? opts.n | 0 : 5;
    this.intervalo = opts.intervalo > 0 ? opts.intervalo : 0.1;
    this.vel = opts.vel > 0 ? opts.vel : 11;
    this.duracao = 0.55 + this.n * this.intervalo;
    this.lancados = 0;
    this.prox = 0;
    const dx = this.mx - origem.x;
    const dy = this.my - origem.y;
    const len = Math.hypot(dx, dy) || 1;
    this.dirX = dx / len;
    this.dirY = dy / len;
    this.lancarAnel(0);
    this.lancados = 1;
    this.prox = this.intervalo;
  }

  lancarAnel(idx) {
    const a = this.origem;
    if (!a || !this.elemento) return;
    const z = this.peito(a);
    const el = this.elemento;
    const folha = idx % 2 ? "elf:Ring_02" : "elf:Ring_01";
    const tam = (0.48 + idx * 0.06) * this.escala;
    // Anel principal (disco oco via textura Ring_*).
    emitir({
      x: a.x + this.dirX * 0.45,
      y: a.y + this.dirY * 0.45,
      z: z + 0.05,
      vx: this.dirX * this.vel,
      vy: this.dirY * this.vel,
      vz: 0.05,
      cor: idx % 2 ? el.secundaria || "#c4b5fd" : el.nucleo || "#e9d5ff",
      vida: 0.62,
      tam,
      modo: "poeira",
      folha,
      drag: 0.998,
      grav: 0,
    });
    // Halo interno mais claro — lê como “círculo” clássico.
    emitir({
      x: a.x + this.dirX * 0.45,
      y: a.y + this.dirY * 0.45,
      z: z + 0.08,
      vx: this.dirX * this.vel * 0.98,
      vy: this.dirY * this.vel * 0.98,
      vz: 0.08,
      cor: "#ffffff",
      vida: 0.5,
      tam: tam * 0.55,
      modo: "poeira",
      folha: "elf:Ring_01",
      drag: 0.998,
      grav: 0,
    });
  }

  atualizar(dt) {
    if (!this.ativo) return;
    this.tempo += dt;
    while (this.lancados < this.n && this.tempo >= this.prox) {
      this.lancarAnel(this.lancados);
      this.lancados += 1;
      this.prox += this.intervalo;
    }
    if (this.tempo >= this.duracao) this.encerrar();
  }
}

/** Cast ranged — ki burst + trail hint (projéteis já levam folha). */
export class PadraoCastRanged extends PadraoBase {
  iniciar(origem, alvo, def, elemento, opts = {}) {
    super.iniciar(origem, alvo, def, elemento, opts);
    this.duracao = opts.jato ? 0.55 : 0.32;
    this.jato = !!opts.jato;
    this.elf = elfDoPadrao(def);
    const chave = def?.key || def?.id || "";
    this.ciclone = chave === "gust" || chave === "wingAttack" || chave === "wing-attack";
    if (this.ciclone) this.duracao = 0.55;
    const z = this.peito(origem);
    const dx = this.mx - origem.x;
    const dy = this.my - origem.y;
    const len = Math.hypot(dx, dy) || 1;
    this.dirX = dx / len;
    this.dirY = dy / len;
    emitirImpacto(elemento, origem.x + this.dirX * 0.4, origem.y + this.dirY * 0.4, z, 0.45 * this.escala, {
      impacto: this.elf.impacto,
      faisca: this.elf.faisca,
    });
    if (this.ciclone) this.emitirCiclone(origem.x + this.dirX, origem.y + this.dirY, z);
  }

  /** Empilha 3–4 Wind_01 (anel de ciclone) além do furacão BP do projétil. */
  emitirCiclone(x, y, z) {
    const el = this.elemento;
    for (let i = 0; i < 4; i++) {
      emitir({
        x: x + (Math.random() - 0.5) * 0.15,
        y: y + (Math.random() - 0.5) * 0.15,
        z: z + i * 0.18,
        vx: this.dirX * (2 + i * 0.4) + (Math.random() - 0.5) * 0.6,
        vy: this.dirY * (2 + i * 0.4) + (Math.random() - 0.5) * 0.6,
        vz: 0.15 + Math.random() * 0.25,
        cor: i % 2 ? el.secundaria : el.primaria,
        vida: 0.45 + i * 0.08,
        tam: (0.42 + i * 0.1) * this.escala,
        modo: "poeira",
        folha: "elf:Wind_01",
        drag: 0.94,
      });
    }
  }

  atualizar(dt) {
    if (!this.ativo || !this.origem || !this.elemento) return;
    this.tempo += dt;
    if (this.jato || this.ciclone) {
      const a = this.origem;
      const z = this.peito(a);
      const avanco = 0.6 + this.tempo * (this.ciclone ? 6 : 0);
      emitirRastro(
        this.elemento,
        a.x + this.dirX * avanco,
        a.y + this.dirY * avanco,
        z,
        this.dirX * 10,
        this.dirY * 10,
        dt,
        this.escala * 0.85,
        { rastro: this.elf?.rastro || (this.ciclone ? "elf:Wind_01" : ""), faisca: this.elf?.faisca },
      );
      if (this.ciclone && Math.random() < dt * 8) {
        this.emitirCiclone(a.x + this.dirX * avanco, a.y + this.dirY * avanco, z);
      }
    }
    if (this.tempo >= this.duracao) this.encerrar();
  }
}

/** Water Gun — orbe denso + rastro (além do projétil). */
export class PadraoPistola extends PadraoBase {
  iniciar(origem, alvo, def, elemento, opts = {}) {
    super.iniciar(origem, alvo, def, elemento, opts);
    this.duracao = 0.45;
    const z = this.peito(origem);
    const dx = this.mx - origem.x;
    const dy = this.my - origem.y;
    const len = Math.hypot(dx, dy) || 1;
    this.dirX = dx / len;
    this.dirY = dy / len;
    for (let i = 0; i < 14; i++) {
      emitir({
        x: origem.x + this.dirX * (0.3 + i * 0.08),
        y: origem.y + this.dirY * (0.3 + i * 0.08),
        z: z + Math.sin(i) * 0.05,
        vx: this.dirX * (6 + i * 0.3),
        vy: this.dirY * (6 + i * 0.3),
        vz: 0.5,
        cor: i % 3 === 0 ? elemento.nucleo : elemento.primaria,
        vida: 0.28,
        tam: 0.16,
        modo: "faisca",
        folha: folhaParticula(elemento),
      });
    }
  }

  atualizar(dt) {
    if (!this.ativo) return;
    this.tempo += dt;
    if (this.tempo >= this.duracao) this.encerrar();
  }
}

/** Swift — estrelas procedurais nas sprites de arco. */
export class PadraoSwift extends PadraoBase {
  iniciar(origem, alvo, def, elemento, opts = {}) {
    super.iniciar(origem, alvo, def, elemento, opts);
    this.duracao = 0.7;
    this.elf = elfDoPadrao(def);
    this.estrelas = [];
    const dx = this.mx - origem.x;
    const dy = this.my - origem.y;
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len;
    const uy = dy / len;
    const px = -uy;
    const py = ux;
    const z = this.peito(origem);
    for (let i = 0; i < 5; i++) {
      const lat = (i - 2) * 0.35;
      this.estrelas.push({
        x: origem.x + ux * 0.5 + px * lat,
        y: origem.y + uy * 0.5 + py * lat,
        z: z + (i % 2) * 0.15,
        vx: ux * (9 + i * 0.4),
        vy: uy * (9 + i * 0.4),
        vida: 0.55,
        idade: 0,
        fase: i * 0.7,
      });
    }
  }

  atualizar(dt) {
    if (!this.ativo) return;
    this.tempo += dt;
    const lista = spritesArco();
    let slot = 0;
    for (let i = 0; i < this.estrelas.length; i++) {
      const e = this.estrelas[i];
      e.idade += dt;
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      emitirRastro(this.elemento, e.x, e.y, e.z, e.vx, e.vy, dt, 0.55, {
        rastro: this.elf?.rastro,
        faisca: this.elf?.faisca,
      });
      if (slot < lista.length && e.idade < e.vida) {
        const spr = lista[slot++];
        const t = 1 - e.idade / e.vida;
        const pulso = 0.85 + Math.sin(this.tempo * 14 + e.fase) * 0.2;
        spr.visible = true;
        spr.material.color.set(this.elemento.nucleo);
        spr.material.opacity = t * 0.95;
        spr.material.rotation = this.tempo * 3 + e.fase;
        const s = 0.28 * pulso * t;
        spr.scale.set(s, s, 1);
        spr.position.set(e.x, Math.max(0.1, e.z * ALTURA_BLOCO), e.y);
      }
    }
    for (let i = slot; i < lista.length; i++) {
      lista[i].visible = false;
      lista[i].material.opacity = 0;
    }
    if (this.tempo >= this.duracao) this.encerrar();
  }
}
