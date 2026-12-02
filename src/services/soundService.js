import MyModule from 'my-module';

/*
 * ============================================================
 * SONS DE ALARME
 * ============================================================
 *
 * Lista os sons de alarme do celular e toca uma prévia (no
 * volume de alarme) para o usuário escolher.
 *
 * som null = som padrão do app.
 */

export const SOM_PADRAO = { titulo: 'Padrão do MyMemory', uri: null };


/* [{ titulo, uri }], começando pelo som padrão do app. */
export async function listarSons() {
  const sons = await MyModule.listarSonsAlarme();
  return [SOM_PADRAO, ...sons];
}

export async function tocarPrevia(som, volumeCrescente = false) {
  return await MyModule.tocarPreviaSom(som ?? null, volumeCrescente);
}

export function pararPrevia() {
  MyModule.pararPreviaSom();
}
