import {
  NativeModule,
  requireNativeModule,
} from 'expo';

import {
  MyModuleEvents,
} from './MyModule.types';

export type EstadoOcorrencia = 'pendente' | 'concluida' | 'perdida';

export type OcorrenciaNativa = {
  id: string;
  idTarefa: string;
  titulo: string;
  tipo: string;
  /** ISO 8601 */
  previsto: string;
  /** ISO 8601 */
  disparadoEm: string;
  estado: EstadoOcorrencia;
  insistencias: number;
  /** ISO 8601 */
  concluidaEm: string | null;
};

/** Som, volume crescente e vibração do alarme de uma tarefa. */
export type ConfigAlarme = {
  /** null = som padrão do app */
  som: string | null;
  somTitulo: string | null;
  volumeCrescente: boolean;
  vibrar: boolean;
};

export type SomAlarme = {
  titulo: string;
  uri: string;
};

export type AgendaCelular = {
  id: string;
  nome: string;
  conta: string;
  /** '#RRGGBB' */
  cor: string;
  visivel: boolean;
  selecionada: boolean;
};

export type TarefaAgendaNativa = {
  /** 'agenda:<idEvento>' */
  id: string;
  idEvento: string;
  titulo: string;
  idAgenda: string;
  nomeAgenda: string | null;
  desativado: boolean;
  /** ISO 8601 do próximo alarme, ou null */
  proxima: string | null;
};

export type ResumoAgenda = {
  /** eventos importados no total */
  eventos: number;
  novos: number;
  atualizados: number;
  removidos: number;
};

export type AlarmePrevisto = {
  idTarefa: string;
  titulo: string;
  origem: 'agenda' | 'app';
  /** ISO 8601 */
  horario: string;
  adiado: boolean;
};

declare class MyModule
  extends NativeModule<MyModuleEvents> {

  /**
   * Token do Google Drive (escopo drive.file) ou null.
   * interativo: pode mostrar a tela do Google (conta / consentimento).
   */
  autorizarDrive(interativo: boolean): Promise<string | null>;

  /** Envia a foto para MyMemory/<tarefa>/<nomeArquivo>; retorna o ID no Drive. */
  enviarFotoDrive(
    token: string,
    nomeTarefa: string,
    nomeArquivo: string,
    uriArquivo: string
  ): Promise<string>;

  estaNoWifi(): boolean;
  temInternet(): boolean;

  /** Esquece os IDs das pastas (ex.: trocou de conta). */
  limparCacheDrive(): boolean;

  /**
   * Agenda o alarme conforme a regra de recorrência (JSON do
   * campo `recorrencia` da tarefa). Retorna o horário da primeira
   * ocorrência (ISO 8601) ou null se não foi possível agendar.
   */
  agendarAlarme(
    inicioISO: string,
    idAlarme: string,
    titulo: string,
    tipo: string,
    recorrenciaJson: string,
    /** JSON de ConfigAlarme (null = padrão) */
    alarmeJson: string | null
  ): Promise<string | null>;

  /**
   * Troca som / volume crescente / vibração sem reagendar (vale
   * também para a pendente). false = alarme não está ativo.
   */
  atualizarConfigAlarme(
    idAlarme: string,
    alarmeJson: string
  ): Promise<boolean>;

  /** Sons de alarme instalados no celular. */
  listarSonsAlarme(): Promise<SomAlarme[]>;

  /** Toca o som (null = padrão do app) para o usuário ouvir. */
  tocarPreviaSom(
    som: string | null,
    volumeCrescente: boolean
  ): Promise<boolean>;

  pararPreviaSom(): void;

  /** Permissão READ_CALENDAR concedida? */
  podeLerAgenda(): boolean;

  /** Agendas do celular (Google Agenda sincronizado e outras). */
  listarAgendasCelular(): Promise<AgendaCelular[]>;

  /** Escolhe as agendas importadas e reconcilia os alarmes. */
  definirAgendasSelecionadas(ids: string[]): Promise<ResumoAgenda>;

  /** Lê a agenda e atualiza os alarmes dos eventos. */
  sincronizarAgenda(): Promise<ResumoAgenda>;

  /** Alarmes (app e agenda) que vão tocar entre duas datas ISO. */
  listarPrevisaoAlarmes(deISO: string, ateISO: string): Promise<AlarmePrevisto[]>;

  /** Alarmes por dia e tarefa (fuso local): { 'AAAA-MM-DD': { idTarefa: n } }. */
  contarPrevisaoPorDia(deISO: string, ateISO: string): Promise<Record<string, Record<string, number>>>;

  /** Eventos que viraram tarefa. */
  listarTarefasAgenda(): Promise<TarefaAgendaNativa[]>;

  /** Desliga / liga o alarme de um evento da agenda. */
  definirEventoDesativado(idAlarme: string, desativado: boolean): Promise<boolean>;

  /**
   * Pula só a próxima ocorrência. Retorna o novo horário (ISO 8601)
   * ou null se não há outra ocorrência (alarme encerrado).
   */
  pularProximaOcorrencia(
    idAlarme: string
  ): Promise<string | null>;

  /** Próxima ocorrência agendada (ISO 8601) ou null se inativo. */
  obterProximaOcorrencia(
    idAlarme: string
  ): string | null;

  cancelarAlarme(
    idAlarme: string
  ): Promise<boolean>;

  adiarAlarme(
    idAlarme: string,
    titulo: string,
    tipo: string,
    minutos: number
  ): Promise<boolean>;

  /**
   * Ocorrências guardadas no nativo ainda não sincronizadas com o
   * histórico do JS (inclui todas as pendentes).
   */
  obterOcorrencias(): OcorrenciaNativa[];

  /** O JS já gravou estas no histórico. Pendentes são mantidas. */
  removerOcorrencias(ids: string[]): boolean;

  /**
   * O usuário confirmou que fez a tarefa: encerra a insistência.
   * false = a ocorrência não está mais pendente.
   */
  confirmarOcorrencia(idOcorrencia: string): Promise<boolean>;

  /** Tarefa excluída: descarta a pendente, a insistência e a notificação. */
  descartarOcorrenciasPendentes(idAlarme: string): Promise<boolean>;

  /** Android 12+: o app pode agendar alarmes exatos? */
  podeAgendarAlarmeExato(): boolean;

  /** Android 14+: o app pode abrir a tela do alarme em tela cheia? */
  podeUsarTelaCheia(): boolean;

  /** Abre as Configurações para liberar alarmes exatos. */
  abrirConfiguracaoAlarmeExato(): boolean;

  /** Abre as Configurações para liberar notificações em tela cheia. */
  abrirConfiguracaoTelaCheia(): boolean;
}

export default requireNativeModule<MyModule>(
  'MyModule'
);