import { NativeModule, requireNativeModule } from 'expo';

import { MyModuleEvents } from './MyModule.types';

declare class MyModule extends NativeModule<MyModuleEvents> {
  PI: number;

  hello(): string;

  setValueAsync(value: string): Promise<void>;

  agendarAlarme(
    timestamp: number,
    idAlarme: string,
    tipo: string
  ): Promise<boolean>;
}

export default requireNativeModule<MyModule>('MyModule');