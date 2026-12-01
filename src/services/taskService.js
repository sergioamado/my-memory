import MyModule from 'my-module';

import {
  adicionarTarefa,
  carregarTarefas,
  atualizarTarefa,
  removerTarefa,
} from '../storage/taskStorage';


/*
 * MONTA JSON DA RECORRÊNCIA
 */

function montarRecorrenciaJson(tarefa) {

  return JSON.stringify({
    intervaloUnidade:
      tarefa.intervaloUnidade ?? null,

    diasSemana:
      tarefa.diasSemana ?? [],
  });
}


/*
 * AGENDA UMA TAREFA NO ANDROID
 */

async function agendarTarefaNoAndroid(tarefa) {

  return await MyModule.agendarAlarme(
    tarefa.timestamp,
    tarefa.id,
    tarefa.titulo,
    tarefa.tipo,
    tarefa.recorrente ?? false,
    tarefa.tipoRecorrencia ?? null,
    tarefa.intervaloValor ?? null,
    montarRecorrenciaJson(tarefa)
  );
}


/*
 * CRIAR TAREFA COM ALARME
 */

export async function criarTarefaComAlarme(tarefa) {

  const sucesso =
    await agendarTarefaNoAndroid(tarefa);

  console.log(
    'ALARME CRIADO:',
    sucesso
  );

  if (!sucesso) {

    throw new Error(
      'Não foi possível agendar o alarme.'
    );
  }

  await adicionarTarefa(tarefa);

  return tarefa;
}


/*
 * LISTAR TAREFAS
 */

export async function listarTarefas() {

  return await carregarTarefas();

}

/*
 * EXCLUIR TAREFA
 */
export async function excluirTarefa(idAlarme) {

  console.log(
    '========================================'
  );

  console.log(
    'INICIANDO EXCLUSÃO:',
    idAlarme
  );

  /*
   * CANCELA O ALARME NO ANDROID
   */
  const cancelado =
    await MyModule.cancelarAlarme(
      idAlarme
    );

  console.log(
    'ALARME CANCELADO:',
    cancelado
  );

  if (!cancelado) {

    throw new Error(
      'Não foi possível cancelar o alarme.'
    );
  }

  /*
   * REMOVE A TAREFA DO STORAGE
   */
  await removerTarefa(
    idAlarme
  );

  console.log(
    'TAREFA REMOVIDA COM SUCESSO:',
    idAlarme
  );

  console.log(
    '========================================'
  );

  return true;
}


/*
 * EDITAR TAREFA
 */

export async function editarTarefa(
  tarefaAtualizada,
  tarefaAnterior
) {

  console.log(
    '========================================'
  );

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

  console.log(
    '========================================'
  );


  /*
   * CANCELA O ALARME ANTIGO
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
   * AGENDA O NOVO ALARME
   */

  let agendado = false;

  try {

    agendado =
      await agendarTarefaNoAndroid(
        tarefaAtualizada
      );

  } catch (erro) {

    console.error(
      'ERRO AO AGENDAR NOVO ALARME:',
      erro
    );

    agendado = false;
  }


  console.log(
    'NOVO ALARME AGENDADO:',
    agendado
  );


  /*
   * SE FALHOU, RESTAURA O ALARME ANTERIOR
   */

  if (!agendado) {

    console.log(
      'FALHA NO NOVO ALARME.'
    );

    console.log(
      'RESTAURANDO ALARME ANTERIOR...'
    );

    let restaurado = false;

    try {

      restaurado =
        await agendarTarefaNoAndroid(
          tarefaAnterior
        );

    } catch (erro) {

      console.error(
        'ERRO AO RESTAURAR ALARME ANTERIOR:',
        erro
      );

      restaurado = false;
    }


    if (restaurado) {

      throw new Error(
        'Não foi possível agendar o novo alarme. ' +
        'O alarme anterior foi restaurado.'
      );
    }


    throw new Error(
      'Não foi possível agendar o novo alarme e também ' +
      'não foi possível restaurar o alarme anterior.'
    );
  }


  /*
   * SALVA A TAREFA ATUALIZADA
   */

  const resultado =
    await atualizarTarefa(
      tarefaAtualizada
    );


  console.log(
    'TAREFA ATUALIZADA COM SUCESSO:',
    resultado
  );

  console.log(
    '========================================'
  );


  return resultado;
}