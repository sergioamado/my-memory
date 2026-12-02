import MyModule from 'my-module';

import {
  adicionarTarefa,
  carregarTarefas,
  atualizarTarefa,
  removerTarefa,
} from '../storage/taskStorage';

import { removerPendentesDaTarefa } from '../storage/historyStorage';

import { alarmeParaNativo, validarAlarme } from '../models/Task';
import { apagarImagem } from '../storage/imageStorage';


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
    JSON.stringify(alarmeParaNativo(tarefa))
  );
}


/* Tarefas importadas da agenda: título e horário vêm de lá. */
function ehDaAgenda(tarefa) {
  return tarefa?.origem === 'agenda';
}

function recusarSeDaAgenda(tarefa, acao) {
  if (ehDaAgenda(tarefa)) {
    throw new Error(
      `Esta tarefa vem da agenda do celular: para ${acao}, ` +
      'altere o evento na agenda (ou desligue o alarme).'
    );
  }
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

  recusarSeDaAgenda(tarefa, 'pular uma ocorrência');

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

  if (idAlarme.startsWith('agenda:')) {
    throw new Error(
      'Esta tarefa vem da agenda do celular: apague o evento na ' +
      'agenda, desmarque a agenda ou desligue o alarme.'
    );
  }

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

  const tarefa = (await carregarTarefas()).find(t => t.id === idAlarme);
  apagarImagem(tarefa?.imagem);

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

  recusarSeDaAgenda(tarefaAnterior, 'editar');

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
  const atualizada = { ...tarefa, alarme: config };

  /*
   * Desligada: só guarda, vale quando for ligada de novo.
   * (Da agenda: o nativo guarda sempre, para os reagendamentos.)
   */
  if (tarefa.habilitada !== false || ehDaAgenda(tarefa)) {
    await MyModule.atualizarConfigAlarme(tarefa.id, JSON.stringify(alarmeParaNativo(atualizada)));
  }

  return await atualizarTarefa(atualizada);
}


/*
 * DESLIGAR O ALARME (sem excluir a tarefa)
 *
 * Para de agendar e descarta o que estava pendente de
 * confirmação (não faz sentido insistir numa tarefa desligada).
 */
export async function desativarTarefa(tarefa) {

  if (ehDaAgenda(tarefa)) {
    await MyModule.definirEventoDesativado(tarefa.id, true);
    await removerPendentesDaTarefa(tarefa.id);

    return await atualizarTarefa({
      ...tarefa,
      habilitada: false,
      ativo: false,
      proximaOcorrencia: null,
    });
  }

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

  if (ehDaAgenda(tarefa)) {
    await MyModule.definirEventoDesativado(tarefa.id, false);

    const proximaAgenda = MyModule.obterProximaOcorrencia(tarefa.id);

    return await atualizarTarefa({
      ...tarefa,
      habilitada: true,
      ativo: proximaAgenda != null,
      proximaOcorrencia: proximaAgenda,
    });
  }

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


/*
 * TIPO DE CONFIRMAÇÃO ('simples' | 'foto')
 *
 * Só muda o que o app exige ao confirmar; não mexe no alarme.
 */
export async function alterarConfirmacao(tarefa, confirmacao) {

  if (!['simples', 'foto'].includes(confirmacao)) {
    throw new Error(`Tipo de confirmação inválido: ${confirmacao}`);
  }

  return await atualizarTarefa({ ...tarefa, confirmacao });
}


/*
 * ALARMES DE HOJE
 *
 * Tudo o que ainda vai tocar até o fim do dia, do app e da
 * agenda, em ordem de horário:
 * [{ idTarefa, titulo, origem: 'app' | 'agenda', horario, adiado }]
 */
export async function listarAlarmesDeHoje() {

  const agora = new Date();

  const fimDoDia = new Date(agora);
  fimDoDia.setHours(23, 59, 59, 999);

  return await MyModule.listarPrevisaoAlarmes(
    agora.toISOString(),
    fimDoDia.toISOString()
  );
}


/* Alarmes (app e agenda) que tocam entre duas datas. */
export async function listarAlarmesPeriodo(de, ate) {
  return await MyModule.listarPrevisaoAlarmes(de.toISOString(), ate.toISOString());
}

/* Alarmes por dia e tarefa (fuso local): { 'AAAA-MM-DD': { idTarefa: n } } */
export async function contarAlarmesPorDia(de, ate) {
  return await MyModule.contarPrevisaoPorDia(de.toISOString(), ate.toISOString());
}

/* Tarefa pelo id (null se não existir). */
export async function obterTarefa(id) {
  const tarefas = await carregarTarefas();
  return tarefas.find(t => t.id === id) ?? null;
}


/*
 * APARÊNCIA: cor, ícone e imagem do alarme.
 *
 * Não reagenda. A imagem antiga (se trocada) é apagada.
 */
export async function alterarAparencia(tarefa, { cor, icone, imagem }) {

  const atualizada = { ...tarefa, cor, icone, imagem };

  if (tarefa.imagem && tarefa.imagem !== imagem) {
    apagarImagem(tarefa.imagem);
  }

  if (tarefa.habilitada !== false || tarefa.origem === 'agenda') {
    await MyModule.atualizarConfigAlarme(tarefa.id, JSON.stringify(alarmeParaNativo(atualizada)));
  }

  return await atualizarTarefa(atualizada);
}
