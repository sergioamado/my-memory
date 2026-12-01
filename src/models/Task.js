export function criarTarefa({
  id,
  titulo,
  tipo,
  descricao = '',
  timestamp,

  recorrente = false,

  tipoRecorrencia = null,

  intervaloValor = null,

  intervaloUnidade = null,

  diasSemana = [],
}) {
  if (!timestamp) {
    throw new Error('O timestamp da tarefa é obrigatório.');
  }

  const data = new Date(timestamp);

  if (Number.isNaN(data.getTime())) {
    throw new Error(
      `Timestamp inválido: ${timestamp}`
    );
  }

  if (recorrente) {
    if (!tipoRecorrencia) {
      throw new Error(
        'O tipo de recorrência é obrigatório.'
      );
    }

    if (
      tipoRecorrencia === 'intervalo' &&
      (!intervaloValor || intervaloValor <= 0)
    ) {
      throw new Error(
        'O intervalo da recorrência deve ser maior que zero.'
      );
    }

    if (
      tipoRecorrencia === 'intervalo' &&
      !['minutos', 'horas'].includes(
        intervaloUnidade
      )
    ) {
      throw new Error(
        'A unidade do intervalo deve ser minutos ou horas.'
      );
    }

    if (
      tipoRecorrencia === 'semanal' &&
      (!Array.isArray(diasSemana) ||
        diasSemana.length === 0)
    ) {
      throw new Error(
        'Selecione pelo menos um dia da semana.'
      );
    }
  }

  return {
    id,

    titulo,

    tipo,

    descricao,

    // Sempre armazenar em ISO 8601
    timestamp: data.toISOString(),

    ativo: true,

    recorrente,

    tipoRecorrencia:

      recorrente
        ? tipoRecorrencia
        : null,

    intervaloValor:

      recorrente
        ? intervaloValor
        : null,

    intervaloUnidade:

      recorrente
        ? intervaloUnidade
        : null,

    diasSemana:

      recorrente
        ? diasSemana
        : [],
  };
}