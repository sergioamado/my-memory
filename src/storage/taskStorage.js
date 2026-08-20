import AsyncStorage from '@react-native-async-storage/async-storage';

const CHAVE_TAREFAS = '@mymemory:tarefas';

export async function salvarTarefas(tarefas) {
  await AsyncStorage.setItem(
    CHAVE_TAREFAS,
    JSON.stringify(tarefas)
  );
}

export async function carregarTarefas() {
  const dados =
    await AsyncStorage.getItem(CHAVE_TAREFAS);

  if (!dados) {
    return [];
  }

  try {
    return JSON.parse(dados);
  } catch (erro) {
    console.error(
      'Erro ao carregar tarefas:',
      erro
    );

    return [];
  }
}

export async function adicionarTarefa(tarefa) {
  const tarefas = await carregarTarefas();

  tarefas.push(tarefa);

  await salvarTarefas(tarefas);

  return tarefa;
}

export async function removerTarefa(id) {
  const tarefas = await carregarTarefas();

  const novasTarefas =
    tarefas.filter(
      tarefa => tarefa.id !== id
    );

  await salvarTarefas(novasTarefas);
}

export async function atualizarTarefa(tarefaAtualizada) {
  const tarefas = await carregarTarefas();

  const novasTarefas =
    tarefas.map(tarefa =>
      tarefa.id === tarefaAtualizada.id
        ? tarefaAtualizada
        : tarefa
    );

  await salvarTarefas(novasTarefas);

  return tarefaAtualizada;
}
