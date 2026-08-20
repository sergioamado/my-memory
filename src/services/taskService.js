import MyModule from 'my-module';

import {
  adicionarTarefa,
  carregarTarefas,
  atualizarTarefa,
  removerTarefa,
} from '../storage/taskStorage';


export async function criarTarefaComAlarme(tarefa) {

  const sucesso =
    await MyModule.agendarAlarme(
      tarefa.timestamp,
      tarefa.id,
      tarefa.tipo,
      tarefa.recorrente,
      tarefa.intervaloRecorrencia
    );

  if (!sucesso) {
    throw new Error(
      'Não foi possível agendar o alarme.'
    );
  }

  await adicionarTarefa(tarefa);

  return tarefa;
}


export async function listarTarefas() {
  return await carregarTarefas();
}


export async function editarTarefa(
  tarefaAtualizada,
  tarefaAnterior
) {

  console.log(
    'EDITANDO TAREFA:',
    tarefaAnterior.id
  );

  console.log(
    'HORÁRIO ANTIGO:',
    new Date(
      tarefaAnterior.timestamp
    ).toLocaleString()
  );

  console.log(
    'NOVO HORÁRIO:',
    new Date(
      tarefaAtualizada.timestamp
    ).toLocaleString()
  );


  /*
   * 1. Cancela o alarme existente.
   */
  const cancelado =
    await MyModule.cancelarAlarme(
      tarefaAnterior.id
    );

  console.log(
    'ALARME ANTIGO CANCELADO:',
    cancelado
  );


  if (!cancelado) {

    throw new Error(
      'Não foi possível cancelar o alarme anterior.'
    );
  }


  /*
   * 2. Agenda o novo horário,
   * preservando as configurações
   * de recorrência.
   */
  const agendado =
    await MyModule.agendarAlarme(
      tarefaAtualizada.timestamp,
      tarefaAtualizada.id,
      tarefaAtualizada.tipo,
      tarefaAtualizada.recorrente,
      tarefaAtualizada.intervaloRecorrencia
    );

  console.log(
    'NOVO ALARME AGENDADO:',
    agendado
  );


  /*
   * 3. Se o novo agendamento falhar,
   * restaura o alarme anterior com
   * todas as configurações originais.
   */
  if (!agendado) {

    console.log(
      'FALHA NO NOVO ALARME. RESTAURANDO O ANTERIOR...'
    );

    await MyModule.agendarAlarme(
      tarefaAnterior.timestamp,
      tarefaAnterior.id,
      tarefaAnterior.tipo,
      tarefaAnterior.recorrente,
      tarefaAnterior.intervaloRecorrencia
    );

    throw new Error(
      'Não foi possível agendar o novo alarme. O alarme anterior foi restaurado.'
    );
  }


  /*
   * 4. Só altera o Storage depois
   * que o novo alarme estiver confirmado.
   */
  const resultado =
    await atualizarTarefa(
      tarefaAtualizada
    );


  console.log(
    'TAREFA ATUALIZADA COM SUCESSO:',
    resultado
  );


  return resultado;
}


export async function excluirTarefa(id) {

  const cancelado =
    await MyModule.cancelarAlarme(
      id
    );

  if (!cancelado) {

    throw new Error(
      'Não foi possível cancelar o alarme.'
    );
  }

  await removerTarefa(id);
}