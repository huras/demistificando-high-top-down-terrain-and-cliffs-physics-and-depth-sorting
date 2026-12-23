/** Diálogos de história (caixa VN com retrato) e encadeamento de falas. */

import { estado, avisar } from "../jogo/estado.js";

/**
 * Abre diálogo de história e chama onClose ao terminar.
 * Com `escolhas`, a última linha mostra as opções e `aoEscolher(id)` substitui o onClose.
 * @param {{
 *   nome?: string,
 *   linhas: string[],
 *   retrato?: string,
 *   ancora?: object,
 *   escolhas?: { id: string, rotulo: string }[],
 *   aoEscolher?: (id: string) => void,
 *   onClose?: Function,
 * }} opts
 */
export function abrirDialogoHistoria(opts) {
  const linhas = Array.isArray(opts.linhas) ? opts.linhas.filter(Boolean) : [];
  if (!linhas.length) {
    opts.onClose?.();
    return;
  }
  estado.dialogo = {
    historia: true,
    nome: opts.nome || "",
    linhas,
    i: 0,
    retrato: opts.retrato || "",
    ancora: opts.ancora || null,
    npcRef: opts.npcRef || null,
    escolhas: opts.escolhas?.length ? opts.escolhas : null,
    aoEscolher: opts.aoEscolher || null,
    onClose: opts.onClose || null,
  };
  avisar();
}

/**
 * Encadeia beats de diálogo (cada um é { nome, linhas, retrato? }).
 * @param {object[]} beats
 * @param {() => void} [aoFim]
 */
export function encadearDialogos(beats, aoFim) {
  let i = 0;
  const next = () => {
    if (i >= beats.length) {
      aoFim?.();
      return;
    }
    const b = beats[i++];
    abrirDialogoHistoria({
      nome: b.nome,
      linhas: b.linhas,
      retrato: b.retrato || "",
      ancora: b.ancora || null,
      onClose: next,
    });
  };
  next();
}
