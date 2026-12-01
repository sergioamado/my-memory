import {
  NativeModule,
  requireNativeModule,
} from 'expo';

import {
  MyModuleEvents,
} from './MyModule.types';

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
    recorrenciaJson: string
  ): Promise<string | null>;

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