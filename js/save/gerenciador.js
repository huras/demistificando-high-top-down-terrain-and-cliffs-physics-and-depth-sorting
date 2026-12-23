/**
 * Fila de escrita dos saves: coalesce gravações seguidas (só a última importa)
 * e tenta de novo uma vez quando a cota estoura.
 */

import { garantirArmazenamentoPersistente } from "./idb.js";
import { gravarSlot } from "./slots.js";

const ESPERA_RETRY_MS = 1200;

function ehErroCota(erro) {
  const nome = erro?.name || "";
  return nome === "QuotaExceededError" || nome === "NS_ERROR_DOM_QUOTA_REACHED";
}

function esperar(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * @param {{ aoFalhar?: (erro: unknown) => void, aoGravar?: (registro: object) => void }} [opts]
 */
export function criarFilaEscrita(opts = {}) {
  /** @type {object | null} */
  let pendente = null;
  /** @type {Promise<void> | null} */
  let emVoo = null;

  async function gravarComRetry(registro) {
    try {
      await gravarSlot(registro);
      return;
    } catch (erro) {
      if (!ehErroCota(erro)) throw erro;
      await garantirArmazenamentoPersistente();
      await esperar(ESPERA_RETRY_MS);
      await gravarSlot(registro);
    }
  }

  async function drenar() {
    while (pendente) {
      const registro = pendente;
      pendente = null;
      try {
        await gravarComRetry(registro);
        opts.aoGravar?.(registro);
      } catch (erro) {
        console.error("[save] falha ao gravar slot", registro.slot, erro);
        opts.aoFalhar?.(erro);
      }
    }
  }

  return {
    /** @param {object} registro */
    enfileirar(registro) {
      pendente = registro;
      if (!emVoo) emVoo = drenar().finally(() => {
        emVoo = null;
      });
      return emVoo;
    },
    /** Resolve quando a fila esvazia. */
    esvaziar() {
      return emVoo || Promise.resolve();
    },
    temPendente() {
      return !!pendente || !!emVoo;
    },
  };
}
