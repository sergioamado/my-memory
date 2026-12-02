import MyModule from 'my-module';

import {
  adicionarTarefa,
  carregarTarefas,
  atualizarTarefa,
  removerTarefa,
} from '../storage/taskStorage';

import { removerPendentesDaTarefa } from '../storage/historyStorage';

import { validarAlarme } from '../models/Task';


/*
 * AGENDA UMA TAREFA NO ANDROID
 *
 * O módulo nativo calcula a primeira ocorrência a partir da
 * regra de recorrência e devolve o horário (ISO 8601), ou
 * null se não foi possível agendar.
 */
async function agendarTarefaNoAndroid(tarefa) {

  return await MyModule.agendarAlarme(
    tarefa.inicio,
    tarefa.id,
    tarefa.titulo,
    tarefa.tipo ?? 'sem_tipo',
    JSON.stringify(tarefa.recorrencia),
    JSON.stringify(validarAlarme(tarefa.alarme))
  );
}


/*
 * CRIAR TAREFA COM ALARME
 */
export async function criarTarefaComAlarme(tarefa) {

  const proxima =
    await agendarTarefaNoAndroid(tarefa);

  console.log('ALARME CRIADO. PRÓXIMA OCORRÊNCIA:', proxima);

  if (!proxima) {
    throw new Error(
      'Não foi possível agendar o alarme. Verifique o horário ' +
      '(pode já ter passado) e a permissão de alarmes.'
    );
  }

  const tarefaAgendada = {
    ...tarefa,
    habilitada: true,
    ativo: true,
    proximaOcorrencia: proxima,
  };

  await adicionarTarefa(tarefaAgendada);

  return tarefaAgendada;
}


/*
 * LISTAR TAREFAS
 */
export async function listarTarefas() {
  return await carregarTarefas();
}


/*
 * PRÓXIMA OCORRÊNCIA AGENDADA NO ANDROID
 *
 * ISO 8601, ou null se o alarme não está mais ativo
 * (cancelado ou recorrência encerrada).
 */
export function obterProximaOcorrencia(idAlarme) {
  return MyModule.obterProximaOcorrencia(idAlarme);
}


/*
 * PULAR A PRÓXIMA OCORRÊNCIA
 *
 * Só a próxima é pulada; o alarme continua ativo. Se não houver
 * outra ocorrência, o alarme é encerrado (ativo = false).
 */
export async function pularProximaOcorrencia(tarefa) {

  const proxima =
    await MyModule.pularProximaOcorrencia(tarefa.id);

  console.log('OCORRÊNCIA PULADA. NOVA PRÓXIMA:', proxima);

  return await atualizarTarefa({
    ...tarefa,
    ativo: proxima != null,
    proximaOcorrencia: proxima,
  });
}


/*
 * EXCLUIR TAREFA
 */
export async function excluirTarefa(idAlarme) {

  const cancelado =
    await MyModule.cancelarAlarme(idAlarme);

  console.log('ALARME CANCELADO:', idAlarme, cancelado);

  if (!cancelado) {
    throw new Error('Não foi possível cancelar o alarme.');
  }

  /*
   * O que estava pendente de confirmação deixa de existir;
   * o histórico de concluídas/perdidas é mantido.
   */
  await MyModule.descartarOcorrenciasPendentes(idAlarme);
  await removerPendentesDaTarefa(idAlarme);

  await removerTarefa(idAlarme);

  return true;
}


/*
 * EDITAR TAREFA
 *
 * Cancela o alarme antigo e agenda o novo. Se o novo falhar,
 * restaura o anterior.
 *
 * Observação: a contagem de disparos (término por "vezes")
 * recomeça do zero após a edição.
 */
export async function editarTarefa(
  tarefaAtualizada,
  tarefaAnterior
) {

  console.log('EDITANDO TAREFA:', tarefaAnterior.id);

  const cancelado =
    await MyModule.cancelarAlarme(tarefaAnterior.id);

  if (!cancelado) {
    throw new Error('Não foi possível cancelar o alarme anterior.');
  }

  let proxima = null;

  try {
    proxima = await agendarTarefaNoAndroid(tarefaAtualizada);
  } catch (e) {
    console.error('ERRO AO AGENDAR NOVO ALARME:', e);
  }

  if (!proxima) {

    let restaurado = null;

    try {
      restaurado = await agendarTarefaNoAndroid(tarefaAnterior);
    } catch (e) {
      console.error('ERRO AO RESTAURAR ALARME ANTERIOR:', e);
    }

    throw new Error(
      restaurado
        ? 'Não foi possível agendar o novo alarme. O alarme anterior foi restaurado.'
        : 'Não foi possível agendar o novo alarme e também não foi possível restaurar o anterior.'
    );
  }

  const resultado =
    await atualizarTarefa({
      ...tarefaAtualizada,
      habilitada: true,
      ativo: true,
      proximaOcorrencia: proxima,
    });

  console.log('TAREFA ATUALIZADA. PRÓXIMA OCORRÊNCIA:', proxima);

  return resultado;
}


/*
 * TROCAR SOM / VOLUME CRESCENTE / VIBRAÇÃO
 *
 * Não reagenda: a recorrência e a contagem de "vezes" seguem
 * iguais. Vale também para a ocorrência pendente (insistência).
 */
export async function alterarConfigAlarme(tarefa, alarme) {

  const config = validarAlarme(alarme);

  /* Desligada: só guarda, vale quando for ligada de novo. */
  if (tarefa.habilitada !== false) {
    await MyModule.atualizarConfigAlarme(tarefa.id, JSON.stringify(config));
  }

  return await atualizarTarefa({ ...tarefa, alarme: config });
}


/*
 * DESLIGAR O ALARME (sem excluir a tarefa)
 *
 * Para de agendar e descarta o que estava pendente de
 * confirmação (não faz sentido insistir numa tarefa desligada).
 */
export async function desativarTarefa(tarefa) {

  const cancelado =
    await MyModule.cancelarAlarme(tarefa.id);

  if (!cancelado) {
    throw new Error('Não foi possível desligar o alarme.');
  }

  await MyModule.descartarOcorrenciasPendentes(tarefa.id);
  await removerPendentesDaTarefa(tarefa.id);

  console.log('TAREFA DESATIVADA:', tarefa.id);

  return await atualizarTarefa({
    ...tarefa,
    habilitada: false,
    ativo: false,
    proximaOcorrencia: null,
  });
}


/*
 * LIGAR O ALARME DE NOVO
 *
 * Recalcula a próxima ocorrência a partir de agora. A contagem
 * de "vezes" recomeça. Tarefa única com horário passado não
 * pode ser ligada (edite o horário).
 */
export async function ativarTarefa(tarefa) {

  const proxima =
    await agendarTarefaNoAndroid(tarefa);

  if (!proxima) {
    throw new Error(
      'Não foi possível ligar o alarme. Se for uma tarefa única, ' +
      'o horário já passou: edite a tarefa.'
    );
  }

  console.log('TAREFA ATIVADA:', tarefa.id, proxima);

  return await atualizarTarefa({
    ...tarefa,
    habilitada: true,
    ativo: true,
    proximaOcorrencia: proxima,
  });
}
