/** Barra de golpes da simbiose. Montada uma vez; some fora da fusão. */
import { CD_GOLPE_S } from "../../pokemon/combate/executor.js";
import { podeGastarPp, ppDe, ppMaxDe } from "../../pokemon/pp.js";
import { COR_TIPO } from "../../pokemon/tipos.js";
import { t } from "../i18n.js";
import { dispararTeclaSimbiose, estaEmSimbiose, monSimbiose } from "../simbiose.js";

const TECLAS = Object.freeze(["Z", "X", "C", "V"]);
const PASSO_MS = 120;

let root = null;
let ultimo = 0;
let assinatura = "";

function escHtml(valor) {
  return String(valor ?? "").replace(/[&<>"']/g, (c) => {
    if (c === "&") return "&amp;";
    if (c === "<") return "&lt;";
    if (c === ">") return "&gt;";
    if (c === '"') return "&quot;";
    return "&#39;";
  });
}

function nomeDe(ator) {
  return ator?.especie?.nome || ator?.especie?.name || ator?.especie?.key || "Pokémon";
}

export function montarSimbioseHud(host) {
  root = host || document.getElementById("symbiosis-hud");
  if (!root) return { sync() {} };
  root.addEventListener("click", (ev) => {
    const btn = ev.target.closest("[data-simbiose-slot]");
    if (!btn || btn.disabled) return;
    dispararTeclaSimbiose(Number(btn.dataset.simbioseSlot));
  });
  return { sync: pintarSimbioseHud };
}

export function pintarSimbioseHud(agoraMs = performance.now()) {
  if (!root) return;
  if (!estaEmSimbiose()) {
    if (!root.hidden) root.hidden = true;
    assinatura = "";
    return;
  }
  if (agoraMs - ultimo < PASSO_MS && assinatura) {
    atualizarEstadoSlots();
    return;
  }
  ultimo = agoraMs;
  const ator = monSimbiose();
  if (!ator) {
    root.hidden = true;
    return;
  }
  const golpes = ator.golpes || [];
  const tipos = (ator.tipos || []).join(",");
  const tipoPp = (ator.ppTipos && ator.ppTipos[0]) || golpes[0]?.def?.tipo || "normal";
  const pp = Math.round(ppDe(ator, tipoPp));
  const ppMax = ppMaxDe(ator);
  const sig = `${ator.id}:${golpes.map((g) => g?.def?.key || "").join(",")}:${tipos}:${nomeDe(ator)}`;
  if (sig !== assinatura) {
    assinatura = sig;
    const tipoEls = (ator.tipos || [])
      .map((tipo) => {
        const cor = COR_TIPO[tipo] || "#9ca3af";
        return `<i class="symbiosis-hud__tipo" style="background:${cor}" title="${escHtml(tipo)}"></i>`;
      })
      .join("");
    const slots = TECLAS.map((tecla, i) => {
      const def = golpes[i]?.def;
      if (!def) {
        return `<button type="button" class="symbiosis-hud__slot is-empty" disabled>
          <kbd>${tecla}</kbd><span>—</span>
        </button>`;
      }
      const cor = COR_TIPO[def.tipo] || "#9ca3af";
      const nome = def.nome || def.name || def.key || "?";
      return `<button type="button" class="symbiosis-hud__slot" data-simbiose-slot="${i}" style="--chip-tipo:${cor}" title="${escHtml(nome)}">
        <kbd>${tecla}</kbd>
        <span>${escHtml(nome)}</span>
        <em data-simbiose-cd="${i}"></em>
      </button>`;
    }).join("");
    root.innerHTML = `<div class="symbiosis-hud__titulo"><small>${escHtml(t("simbiose.titulo"))}</small><b>${escHtml(nomeDe(ator))}</b><span class="symbiosis-hud__tipos">${tipoEls}</span></div><div class="symbiosis-hud__slots">${slots}</div><div class="symbiosis-hud__pp"><div class="symbiosis-hud__pp-bar"><i data-simbiose-pp></i></div><span class="symbiosis-hud__pp-num" data-simbiose-pp-num>PP ${pp}/${ppMax}</span></div>`;
  }
  root.hidden = false;
  atualizarEstadoSlots();
}

function atualizarEstadoSlots() {
  if (!root) return;
  const ator = monSimbiose();
  const golpes = ator?.golpes || [];
  const nos = root.querySelectorAll("[data-simbiose-cd]");
  for (let i = 0; i < nos.length; i++) {
    const idx = Number(nos[i].dataset.simbioseCd);
    const slot = golpes[idx];
    const cd = slot?.cd || 0;
    const ratio = CD_GOLPE_S > 0 ? Math.max(0, Math.min(1, cd / CD_GOLPE_S)) : 0;
    const btn = nos[i].parentElement;
    const semPp = !!(slot?.def && !podeGastarPp(ator, slot.def));
    const pronto = ratio <= 0.001 && !semPp;
    if (btn) {
      btn.style.setProperty("--cd", ratio.toFixed(3));
      btn.classList.toggle("is-ready", pronto);
      btn.classList.toggle("is-sem-pp", semPp);
      btn.disabled = semPp || !slot?.def;
    }
    if (semPp) nos[i].textContent = t("simbiose.semPp");
    else nos[i].textContent = ratio <= 0.001 ? t("simbiose.pronto") : t("simbiose.recarregando");
  }

  const tipoPp = (ator?.ppTipos && ator.ppTipos[0]) || golpes[0]?.def?.tipo || "normal";
  const pp = Math.round(ppDe(ator, tipoPp));
  const ppMax = ppMaxDe(ator);
  const pct = ppMax > 0 ? Math.round((pp / ppMax) * 100) : 0;
  const bar = root.querySelector("[data-simbiose-pp]");
  const num = root.querySelector("[data-simbiose-pp-num]");
  if (bar) bar.style.width = `${pct}%`;
  if (num) num.textContent = `PP ${pp}/${ppMax}`;
}
