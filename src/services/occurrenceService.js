import MyModule from 'my-module';

import {
  listarHistorico,
  listarPendentes,
  marcarConcluida,
  obterOcorrencia,
  salvarOcorrencia,
} from '../storage/historyStorage';

import {
  atualizarTarefa,
  carregarTarefas,
} from '../storage/taskStorage';


/*
 * ============================================================
 * SINCRONIZAÇÃO NATIVO -> JS
 * ============================================================
 *
 * Enquanto o app está fechado, o nativo toca os alarmes, cria
 * ocorrências e marca as perdidas. Ao abrir (ou voltar para) o
 * app, trazemos tudo para o histórico do SQLite.
 *
 * Também atualiza a "próxima ocorrência" e o "ativo" de cada
 * tarefa, que podem ter mudado (recorrência avançou ou terminou).
 */
let sincronizacaoEmAndamento = null;

export function sincronizar() {

  /* Evita duas sincronizações ao mesmo tempo (ex.: abrir pelo link). */
  if (!sincronizacaoEmAndamento) {
    sincronizacaoEmAndamento =
      executarSincronizacao().finally(() => {
        sincronizacaoEmAndamento = null;
      });
  }

  return sincronizacaoEmAndamento;
}

async function executarSincronizacao() {

  const nativas = MyModule.obterOcorrencias();

  for (const oc of nativas) {
    await salvarOcorrencia(oc);
  }

  /* Já estão no histórico: o nativo só precisa guardar as pendentes. */
  const finalizadas =
    nativas
      .filter(oc => oc.estado !== 'pendente')
      .map(oc => oc.id);

  if (finalizadas.length > 0) {
    MyModule.removerOcorrencias(finalizadas);
  }

  const tarefas = await carregarTarefas();

  for (const tarefa of tarefas) {

    const proxima = MyModule.obterProximaOcorrencia(tarefa.id);
    const ativo = proxima != null;

    if (tarefa.proximaOcorrencia !== proxima || tarefa.ativo !== ativo) {
      await atualizarTarefa({
        ...tarefa,
        ativo,
        proximaOcorrencia: proxima,
      });
    }
  }

  console.log(
    'SINCRONIZADO:',
    `${nativas.length} ocorrência(s) do nativo,`,
    `${finalizadas.length} finalizada(s)`
  );
}


/*
 * ============================================================
 * CONFIRMAR QUE A TAREFA FOI FEITA
 * ============================================================
 *
 * Só vale para ocorrência pendente. Encerra a insistência no
 * nativo e registra no histórico.
 */
export async function confirmarOcorrencia(idOcorrencia) {

  const confirmado =
    await MyModule.confirmarOcorrencia(idOcorrencia);

  if (!confirmado) {

    /* Pode ter virado "perdida" enquanto o app estava aberto. */
    await sincronizar();

    const atual = await obterOcorrencia(idOcorrencia);

    throw new Error(
      atual?.estado === 'perdida'
        ? 'O prazo desta tarefa passou: a próxima ocorrência já tocou.'
        : 'Esta ocorrência não está mais pendente.'
    );
  }

  const concluidaEm = new Date().toISOString();

  await marcarConcluida(idOcorrencia, concluidaEm);

  /* O nativo já pode esquecer esta ocorrência. */
  MyModule.removerOcorrencias([idOcorrencia]);

  console.log('OCORRÊNCIA CONCLUÍDA:', idOcorrencia);

  return await obterOcorrencia(idOcorrencia);
}


export {
  listarHistorico,
  listarPendentes,
  obterOcorrencia,
};
