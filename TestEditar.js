import MyModule from 'my-module';

export async function testarEdicao() {

  const id =
    `editar_${Date.now()}`;

  const agora =
    Date.now();


  /*
   * Alarme original:
   * +10 segundos
   */
  const tarefaAnterior = {

    id,

    titulo: 'Teste edição',

    tipo: 'teste',

    descricao: 'Alarme original',

    timestamp:
      agora + 10000,

    ativo: true,

    recorrente: false,

    intervaloRecorrencia: null,
  };


  /*
   * Novo horário:
   * +20 segundos
   */
  const tarefaAtualizada = {

    ...tarefaAnterior,

    descricao:
      'Alarme alterado',

    timestamp:
      agora + 20000,
  };


  console.log(
    '===== TESTE DE EDIÇÃO ====='
  );

  console.log(
    'ID:',
    id
  );

  console.log(
    'ALARME ORIGINAL:',
    new Date(
      tarefaAnterior.timestamp
    ).toLocaleTimeString()
  );

  console.log(
    'NOVO ALARME:',
    new Date(
      tarefaAtualizada.timestamp
    ).toLocaleTimeString()
  );


  /*
   * 1. Agenda o primeiro alarme.
   */
  const primeiro =
    await MyModule.agendarAlarme(
      tarefaAnterior.timestamp,
      tarefaAnterior.id,
      tarefaAnterior.tipo
    );


  console.log(
    'PRIMEIRO ALARME:',
    primeiro
  );


  if (!primeiro) {

    throw new Error(
      'Falha ao criar primeiro alarme.'
    );
  }


  /*
   * 2. Aguarda 2 segundos.
   */
  await new Promise(
    resolve =>
      setTimeout(
        resolve,
        2000
      )
  );


  /*
   * 3. Cancela o primeiro.
   */
  const cancelado =
    await MyModule.cancelarAlarme(
      tarefaAnterior.id
    );


  console.log(
    'ALARME ANTIGO CANCELADO:',
    cancelado
  );


  /*
   * 4. Agenda o segundo.
   */
  const segundo =
    await MyModule.agendarAlarme(
      tarefaAtualizada.timestamp,
      tarefaAtualizada.id,
      tarefaAtualizada.tipo
    );


  console.log(
    'NOVO ALARME:',
    segundo
  );


  if (!segundo) {

    throw new Error(
      'Falha ao criar novo alarme.'
    );
  }


  console.log(
    '===== TESTE CONFIGURADO ====='
  );

  console.log(
    'O alarme NÃO deve tocar no primeiro horário.'
  );

  console.log(
    'O alarme deve tocar no segundo horário.'
  );
}