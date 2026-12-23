/** Constantes do sistema de saves em IndexedDB (vários slots por personagem). */

export const DB_SAVES = "pokemon-botw-saves";
export const DB_SAVES_VERSAO = 1;
export const STORE_SLOTS = "slots";

/** Bump quando o formato do registro mudar (ver migracao.js). */
export const VERSAO_SAVE = 1;

/** Save único antigo (antes dos slots). */
export const CHAVE_SAVE_LEGADO = "demo-jogo-v1";
export const CHAVE_MIGRADO_LEGADO = "save-legado-migrado-v1";

/** Backup síncrono gravado no beforeunload (IndexedDB é assíncrono). */
export const PREFIXO_PENDENTE = "save-pendente:";

/** Último slot jogado (atalho "Continuar"). */
export const CHAVE_ULTIMO_SLOT = "save-ultimo-slot";

export const FORMATO_EXPORT = "pokemon-botw-saves";
export const VERSAO_FORMATO_EXPORT = 1;
