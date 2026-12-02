import { PermissionsAndroid, Platform } from 'react-native';

import MyModule from 'my-module';

import { ALARME_PADRAO } from '../models/Task';

import {
  carregarTarefas,
  salvarTarefas,
} from '../storage/taskStorage';

import { removerPendentesDaTarefa } from '../storage/historyStorage';


/*
 * ============================================================
 * AGENDA DO CELULAR (Google Agenda)
 * ============================================================
 *
 * Quem lê a agenda e agenda os alarmes é o módulo nativo (funciona
 * com o app fechado). Aqui o JS:
 *
 * - pede a permissão de leitura;
 * - deixa o usuário escolher as agendas;
 * - ESPELHA os eventos importados na lista de tarefas, com
 *   origem 'agenda'. Título e horários vêm sempre da agenda;
 *   confirmação e som (escolhas do usuário) são mantidos.
 */


export function podeLerAgenda() {
  return Platform.OS === 'android' && MyModule.podeLerAgenda();
}

export async function pedirPermissaoAgenda() {

  if (Platform.OS !== 'android') return false;

  const resultado =
    await PermissionsAndroid.request(
      PermissionsAndroid.PERMISSIONS.READ_CALENDAR,
      {
        title: 'Ler sua agenda',
        message:
          'O MyMemory lê os eventos das agendas que você escolher ' +
          '(como o Google Agenda) para criar os alarmes. Nada é ' +
          'alterado na sua agenda.',
        buttonPositive: 'Permitir',
        buttonNegative: 'Agora não',
      }
    );

  return resultado === PermissionsAndroid.RESULTS.GRANTED;
}


/* [{ id, nome, conta, cor, visivel, selecionada }] */
export async function listarAgendas() {
  if (!podeLerAgenda()) return [];
  return await MyModule.listarAgendasCelular();
}


/*
 * Escolhe as agendas importadas (lista vazia = desliga a integração).
 * Retorna o resumo: { eventos, novos, atualizados, removidos }.
 */
export async function salvarAgendasSelecionadas(ids) {
  const resumo = await MyModule.definirAgendasSelecionadas(ids);
  await espelharAgenda();
  return resumo;
}


/* "2 alarmes criados, 1 atualizado" (null se nada mudou). */
export function descreverResumo(resumo) {

  if (!resumo) return null;

  const partes = [];
  const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

  if (resumo.novos) partes.push(plural(resumo.novos, 'alarme criado', 'alarmes criados'));
  if (resumo.atualizados) partes.push(plural(resumo.atualizados, 'atualizado', 'atualizados'));
  if (resumo.removidos) partes.push(plural(resumo.removidos, 'removido', 'removidos'));

  return partes.length ? partes.join(', ') : null;
}


/*
 * Lê a agenda de novo e atualiza as tarefas importadas.
 * Sem permissão, não mexe em nada (retorna null).
 */
export async function sincronizarAgenda() {

  if (!podeLerAgenda()) return null;

  const resumo = await MyModule.sincronizarAgenda();
  await espelharAgenda();
  return resumo;
}


async function espelharAgenda() {

  const nativas = await MyModule.listarTarefasAgenda();
  const tarefas = await carregarTarefas();

  const anteriores =
    new Map(
      tarefas
        .filter(t => t.origem === 'agenda')
        .map(t => [t.id, t])
    );

  const importadas =
    nativas.map(n => {

      const anterior = anteriores.get(n.id);

      return {
        id: n.id,
        titulo: n.titulo,
        tipo: 'agenda',
        descricao: n.nomeAgenda ? `Agenda: ${n.nomeAgenda}` : '',
        origem: 'agenda',
        idEvento: n.idEvento,
        nomeAgenda: n.nomeAgenda,
        corAgenda: n.corAgenda ?? null,
        inicio: anterior?.inicio ?? new Date().toISOString(),
        recorrencia: { tipo: 'agenda' },

        /* Escolhas do usuário: mantidas. */
        confirmacao: anterior?.confirmacao ?? 'simples',
        alarme: anterior?.alarme ?? ALARME_PADRAO,
        cor: anterior?.cor ?? null,
        icone: anterior?.icone ?? null,
        imagem: anterior?.imagem ?? null,

        habilitada: !n.desativado,
        ativo: n.proxima != null,
        proximaOcorrencia: n.proxima,
      };
    });

  const ids = new Set(importadas.map(t => t.id));

  /* Evento apagado / agenda desmarcada: some a pendente também. */
  for (const id of anteriores.keys()) {
    if (!ids.has(id)) {
      await removerPendentesDaTarefa(id);
    }
  }

  await salvarTarefas([
    ...tarefas.filter(t => t.origem !== 'agenda'),
    ...importadas,
  ]);

  console.log('AGENDA ESPELHADA:', importadas.length, 'evento(s)');
}
