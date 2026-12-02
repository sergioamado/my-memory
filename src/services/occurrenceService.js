import MyModule from 'my-module';

import {
  listarHistorico,
  listarHistoricoPeriodo,
  listarPendentes,
  marcarConcluida,
  obterOcorrencia,
  salvarOcorrencia,
} from '../storage/historyStorage';

import {
  atualizarTarefa,
  carregarTarefas,
} from '../storage/taskStorage';

import {
  apagarFoto,
  salvarFoto,
} from '../storage/photoStorage';

import { sincronizarAgenda } from './calendarService';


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

  /* Eventos novos / alterados / apagados na agenda do celular. */
  let agenda = null;

  try {
    agenda = await sincronizarAgenda();
  } catch (erro) {
    console.error('ERRO AO SINCRONIZAR A AGENDA:', erro);
  }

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

  /* Resumo da agenda: { eventos, novos, atualizados, removidos } */
  return { agenda };
}


/*
 * Ocorrência pelo id. Se acabou de tocar e ainda não está no
 * histórico, busca direto no nativo (rápido, sem sincronizar tudo).
 */
export async function buscarOcorrencia(id) {

  const salva = await obterOcorrencia(id);
  if (salva) return salva;

  const nativa = MyModule.obterOcorrencias().find(oc => oc.id === id);
  if (!nativa) return null;

  await salvarOcorrencia(nativa);
  return await obterOcorrencia(id);
}


/*
 * A tarefa desta ocorrência exige foto?
 * (Se a tarefa não existir mais, vale a confirmação simples.)
 */
export async function exigeFoto(ocorrencia) {

  const tarefas = await carregarTarefas();

  const tarefa =
    tarefas.find(t => t.id === ocorrencia.idTarefa);

  return tarefa?.confirmacao === 'foto';
}


/*
 * ============================================================
 * CONFIRMAR QUE A TAREFA FOI FEITA
 * ============================================================
 *
 * Só vale para ocorrência pendente. Encerra a insistência no
 * nativo e registra no histórico.
 *
 * fotoTemporaria: URI devolvido pela câmera. Obrigatório quando
 * a tarefa exige foto.
 */
export async function confirmarOcorrencia(
  idOcorrencia,
  { fotoTemporaria = null } = {}
) {

  const ocorrencia = await obterOcorrencia(idOcorrencia);

  if (ocorrencia && await exigeFoto(ocorrencia) && !fotoTemporaria) {
    throw new Error('Esta tarefa precisa de uma foto para ser concluída.');
  }

  /*
   * A foto é guardada ANTES de concluir: se a cópia falhar, a
   * tarefa continua pendente e o usuário pode tentar de novo.
   */
  const foto =
    fotoTemporaria
      ? await salvarFoto(fotoTemporaria, idOcorrencia)
      : null;

  const confirmado =
    await MyModule.confirmarOcorrencia(idOcorrencia);

  if (!confirmado) {

    apagarFoto(foto);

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

  await marcarConcluida(idOcorrencia, concluidaEm, foto);

  /* A cópia definitiva já está salva. */
  apagarFoto(fotoTemporaria);

  /* O nativo já pode esquecer esta ocorrência. */
  MyModule.removerOcorrencias([idOcorrencia]);

  console.log('OCORRÊNCIA CONCLUÍDA:', idOcorrencia, foto ?? '(sem foto)');

  return await obterOcorrencia(idOcorrencia);
}


export {
  listarHistorico,
  listarHistoricoPeriodo,
  listarPendentes,
  obterOcorrencia,
};
