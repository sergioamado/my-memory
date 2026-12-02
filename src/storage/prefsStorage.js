import AsyncStorage from '@react-native-async-storage/async-storage';

import { ALARME_PADRAO, validarAlarme } from '../models/Task';

/*
 * Preferências do usuário (não são tarefas).
 */
const CHAVE_VISUALIZACAO = '@mymemory:visualizacao';
const CHAVE_ALARME_PADRAO = '@mymemory:alarmePadrao';


/* 'lista' | 'calendario' */
export async function lerVisualizacao() {
  return (await AsyncStorage.getItem(CHAVE_VISUALIZACAO)) === 'calendario'
    ? 'calendario'
    : 'lista';
}

export async function salvarVisualizacao(valor) {
  await AsyncStorage.setItem(CHAVE_VISUALIZACAO, valor);
}


/* Som / volume / vibração usados nas tarefas novas. */
export async function lerAlarmePadrao() {
  try {
    const json = await AsyncStorage.getItem(CHAVE_ALARME_PADRAO);
    return json ? validarAlarme(JSON.parse(json)) : ALARME_PADRAO;
  } catch {
    return ALARME_PADRAO;
  }
}

export async function salvarAlarmePadrao(alarme) {
  await AsyncStorage.setItem(CHAVE_ALARME_PADRAO, JSON.stringify(validarAlarme(alarme)));
}


/*
 * APARÊNCIA
 *
 * estiloLista: 'cartoes' | 'linhas' | 'listrado'
 * fonte: 'sistema' | 'arredondada' | 'serifada' | 'manuscrita'
 * tamanhoTexto: 'P' | 'M' | 'G'
 * fundo: URI da imagem de fundo (null = sem imagem)
 * fundoIntensidade: 'suave' | 'media' | 'forte'
 */
const CHAVE_APARENCIA = '@mymemory:aparencia';

export const APARENCIA_PADRAO = {
  estiloLista: 'cartoes',
  fonte: 'sistema',
  tamanhoTexto: 'M',
  fundo: null,
  fundoIntensidade: 'media',
};

export async function lerAparencia() {
  try {
    const json = await AsyncStorage.getItem(CHAVE_APARENCIA);
    return { ...APARENCIA_PADRAO, ...(json ? JSON.parse(json) : {}) };
  } catch {
    return APARENCIA_PADRAO;
  }
}

export async function salvarAparencia(aparencia) {
  await AsyncStorage.setItem(CHAVE_APARENCIA, JSON.stringify(aparencia));
}


/*
 * GOOGLE DRIVE
 *
 * conectado: o usuário autorizou o app no Google;
 * automatico: envia as fotos sozinho depois de confirmar;
 * soWifi: só envia no Wi-Fi.
 */
const CHAVE_DRIVE = '@mymemory:drive';

export const DRIVE_PADRAO = {
  conectado: false,
  automatico: true,
  soWifi: true,
};

export async function lerDrive() {
  try {
    const json = await AsyncStorage.getItem(CHAVE_DRIVE);
    return { ...DRIVE_PADRAO, ...(json ? JSON.parse(json) : {}) };
  } catch {
    return DRIVE_PADRAO;
  }
}

export async function salvarDrive(drive) {
  await AsyncStorage.setItem(CHAVE_DRIVE, JSON.stringify(drive));
}
