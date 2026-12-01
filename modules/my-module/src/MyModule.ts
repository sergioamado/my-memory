import {
  NativeModule,
  requireNativeModule,
} from 'expo';

import {
  MyModuleEvents,
} from './MyModule.types';

declare class MyModule
  extends NativeModule<MyModuleEvents> {

  agendarAlarme(
    timestampISO: string,
    idAlarme: string,
    titulo: string,
    tipo: string,
    recorrente: boolean,
    tipoRecorrencia: string | null,
    intervaloValor: number | null,
    recorrenciaJson: string
  ): Promise<boolean>;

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