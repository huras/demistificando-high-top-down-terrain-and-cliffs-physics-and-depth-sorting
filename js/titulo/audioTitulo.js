/**
 * Trilha da tela de título — instância própria do barramento BGM
 * (o áudio do jogo só sobe depois que o mundo carrega).
 */

import { criarBgm } from "../jogo/som/bgm.js";

const TRILHAS_TITULO = Object.freeze({
  titulo: Object.freeze([
    "BGM/generated/Brass Fanfares & Weeping Cello.mp3",
    "BGM/pool/Pokemon HeartGold and SoulSilver - Title Screen.mp3",
    "BGM/pool/Pokemon HeartGold and SoulSilver - An Adventure Begins!.mp3",
    "BGM/pool/Pokemon Black and White - A New Adventure!.mp3",
  ]),
});

const CHAVE_MUDO = "som-mudo";

function mudoSalvo() {
  try {
    return localStorage.getItem(CHAVE_MUDO) === "1";
  } catch {
    return false;
  }
}

export function criarAudioTitulo() {
  const bgm = criarBgm({ tracks: TRILHAS_TITULO, masterVolume: 0.34, fadeOutSpeed: 1.4 });
  bgm.setMuted(mudoSalvo());
  let raf = 0;
  let ultimo = 0;
  let destravado = false;

  function quadro(agora) {
    const dt = ultimo ? Math.min(0.05, (agora - ultimo) / 1000) : 0;
    ultimo = agora;
    bgm.update(dt);
    raf = requestAnimationFrame(quadro);
  }

  function destravar() {
    if (destravado) return;
    destravado = true;
    bgm.unlock();
  }

  window.addEventListener("pointerdown", destravar, { once: true, capture: true });
  window.addEventListener("keydown", destravar, { once: true, capture: true });

  return {
    destravar,
    tocar() {
      bgm.setTrack("titulo");
      if (!raf) raf = requestAnimationFrame(quadro);
    },
    /** Fade-out e libera; resolve quando o volume chega a zero. */
    async encerrar(ms = 900) {
      bgm.setTrack(null);
      await new Promise((resolve) => setTimeout(resolve, ms));
      cancelAnimationFrame(raf);
      raf = 0;
      bgm.dispose?.();
    },
  };
}
