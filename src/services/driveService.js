import MyModule from 'my-module';

import {
  listarFotosParaEnviar,
  marcarEnviadaDrive,
} from '../storage/historyStorage';
import { lerDrive, salvarDrive } from '../storage/prefsStorage';


/*
 * ============================================================
 * GOOGLE DRIVE: fotos de comprovação
 * ============================================================
 *
 * - Conectar: o Google pede a conta e a permissão (só arquivos
 *   criados pelo app — escopo drive.file).
 * - Fila: toda foto de tarefa concluída que ainda não foi enviada.
 *   É processada depois de cada confirmação e ao abrir o app
 *   (só no Wi-Fi, se o usuário quiser).
 * - Pastas: MyMemory / <tarefa> / <AAAA-MM-DD HH-mm>.jpg
 * - A foto continua no celular (o histórico funciona offline).
 */

const dois = n => String(n).padStart(2, '0');

function nomeArquivo(oc) {
  const d = new Date(oc.previsto);
  return `${d.getFullYear()}-${dois(d.getMonth() + 1)}-${dois(d.getDate())} ` +
    `${dois(d.getHours())}-${dois(d.getMinutes())}.jpg`;
}


export { lerDrive };

export async function mudarDrive(campos) {
  const novo = { ...(await lerDrive()), ...campos };
  await salvarDrive(novo);
  return novo;
}


/* Abre a tela do Google. Retorna true se o usuário autorizou. */
export async function conectarDrive() {
  const token = await MyModule.autorizarDrive(true);
  if (!token) return false;
  MyModule.limparCacheDrive();
  await mudarDrive({ conectado: true });
  return true;
}

export async function desconectarDrive() {
  MyModule.limparCacheDrive();
  await mudarDrive({ conectado: false });
}

export async function contarFotosNaFila() {
  return (await listarFotosParaEnviar()).length;
}


/*
 * Envia as fotos da fila.
 *
 * manual: ignora "automático" e "só Wi-Fi" (botão Enviar agora).
 * Retorna { enviadas, restantes, motivo } — motivo explica por que
 * parou: 'desligado', 'sem-wifi', 'sem-internet', 'reconectar', 'erro'.
 */
let emAndamento = null;

export function processarFilaDrive({ manual = false } = {}) {
  if (!emAndamento) {
    emAndamento = executar(manual).finally(() => { emAndamento = null; });
  }
  return emAndamento;
}

async function executar(manual) {

  const config = await lerDrive();
  const fila = await listarFotosParaEnviar();

  if (fila.length === 0) return { enviadas: 0, restantes: 0, motivo: null };

  if (!config.conectado || (!manual && !config.automatico)) {
    return { enviadas: 0, restantes: fila.length, motivo: 'desligado' };
  }

  if (!MyModule.temInternet()) {
    return { enviadas: 0, restantes: fila.length, motivo: 'sem-internet' };
  }

  if (!manual && config.soWifi && !MyModule.estaNoWifi()) {
    return { enviadas: 0, restantes: fila.length, motivo: 'sem-wifi' };
  }

  /* Sem tela: se o Google pedir de novo, o usuário reconecta em Ajustes. */
  let token = await MyModule.autorizarDrive(false).catch(() => null);
  if (!token) {
    return { enviadas: 0, restantes: fila.length, motivo: 'reconectar' };
  }

  let enviadas = 0;

  for (const oc of fila) {
    try {
      let id;
      try {
        id = await MyModule.enviarFotoDrive(token, oc.titulo, nomeArquivo(oc), oc.foto);
      } catch (erro) {
        if (!String(erro?.message).includes('TOKEN_INVALIDO')) throw erro;
        /* Token expirou no meio: pede outro e tenta de novo. */
        token = await MyModule.autorizarDrive(false).catch(() => null);
        if (!token) {
          return { enviadas, restantes: fila.length - enviadas, motivo: 'reconectar' };
        }
        id = await MyModule.enviarFotoDrive(token, oc.titulo, nomeArquivo(oc), oc.foto);
      }

      await marcarEnviadaDrive(oc.id, id);
      enviadas++;
      console.log('DRIVE: FOTO ENVIADA', oc.id, id);

    } catch (erro) {
      /* O arquivo da foto sumiu do celular: não há o que enviar. */
      if (String(erro?.message).includes('Foto não encontrada')) {
        await marcarEnviadaDrive(oc.id, 'sem-arquivo');
        continue;
      }
      console.error('DRIVE: ERRO AO ENVIAR', oc.id, erro);
      return { enviadas, restantes: fila.length - enviadas, motivo: 'erro', erro: String(erro?.message ?? erro) };
    }
  }

  return { enviadas, restantes: 0, motivo: null };
}
