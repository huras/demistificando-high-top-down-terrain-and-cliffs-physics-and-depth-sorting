/** Textos e rostos da história. A abertura lê `historia.opening.*` nos locales. */

import { t, tLinhas } from "../../jogo/i18n.js";

const RAIZ = "historia.opening";

/** Falas da abertura (sempre lista). */
export function fala(chave, vars) {
  return tLinhas(`${RAIZ}.${chave}`, vars);
}

/** Texto curto da abertura (string). */
export function texto(chave, vars) {
  return t(`${RAIZ}.${chave}`, vars);
}

/** @param {"oak"|"red"|"blue"|"leaf"|"maya"|"atendente"} id */
export function nomeOpening(id) {
  return t(`${RAIZ}.nomes.${id}`);
}

/** Falas fora da abertura (warehouses Rocket) — ainda só pt-BR. */
export const TXT = Object.freeze({
  jennyReport: [
    "Armazéns da Equipe Rocket? Conte-me tudo.",
    "Limpe os 8 esconderijos e reporte a cada um que limpar.",
  ],
  jennyTurnIn: ["Ótimo trabalho. Continue assim — a região depende de você."],
  jennyDone: ["Todos os armazéns limpos. Viridian agradece."],
  rocketOverhearA: ["Giovanni falhou… mas os depósitos ainda estão ativos."],
  rocketOverhearB: ["Calado! Tem alguém ouvindo… vamos embora!"],
});

export function retratoOak(emotion) {
  const base = "/assets/people/retratos/dp-prof-oak";
  if (emotion === "pinch") return `${base}/in-a-pinch.png`;
  if (emotion === "serious") return `${base}/serious-shot.png`;
  if (emotion === "thinking") return `${base}/thinking-shot.png`;
  return `${base}/frontal-shot.png`;
}

export function retratoRival(id, emotion) {
  const base = `/assets/people/retratos/${id}`;
  if (id === "red" && emotion === "smirk") return `${base}/smirk-shot.png`;
  if (id === "red" && emotion === "up") return `${base}/looking-up.png`;
  if (id === "blue" && emotion === "uneasy") return `${base}/unconfortable.png`;
  if (id === "red" || id === "blue" || id === "leaf") return `${base}/frontal-shot.png`;
  return "";
}

export function retratoMaya() {
  return "/assets/people/retratos/prof-aide-maya/frontal-shot.png";
}

export function retratoRocket(sexo) {
  // Só há asset feminino no repo; masculino usa Galactic grunt até o swap.
  if (sexo === "m") return "/assets/people/retratos/dp-team-galactic-male/frontal-shot.png";
  return "/assets/people/retratos/hgss-female-rocket-grunt/frontal-shot.png";
}
