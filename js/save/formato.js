/** Formatação de metadados de save (título e menu do jogo). */

export function formatarTempoJogo(ms) {
  const min = Math.floor((Number(ms) || 0) / 60000);
  const h = Math.floor(min / 60);
  const m = min % 60;
  return h > 0 ? `${h}h ${String(m).padStart(2, "0")}min` : `${m}min`;
}

export function formatarDataSave(ms, idioma) {
  if (!ms) return "";
  try {
    return new Intl.DateTimeFormat(idioma || undefined, {
      dateStyle: "short",
      timeStyle: "short",
    }).format(new Date(ms));
  } catch {
    return "";
  }
}
