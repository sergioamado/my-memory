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

declare class MyModule
  extends NativeModule<MyModuleEvents> {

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