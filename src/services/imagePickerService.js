import * as ImagePicker from 'expo-image-picker';

import { salvarImagem } from '../storage/imageStorage';
import { reduzirImagem } from './imageService';

/*
 * Escolhe uma imagem da galeria e guarda uma cópia no app.
 * quadrada: recorte 1:1 (imagem do alarme).
 * Retorna o URI da cópia, ou null se o usuário cancelou.
 */
export async function escolherImagem(nome, { quadrada = false, maximo = quadrada ? 800 : 1600 } = {}) {

  const resultado =
    await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: quadrada ? [1, 1] : undefined,
      quality: 0.8,
    });

  if (resultado.canceled || !resultado.assets?.length) {
    return null;
  }

  /* Reduz antes de guardar (economiza espaço). */
  let uri = resultado.assets[0].uri;
  try {
    uri = await reduzirImagem(uri, { maximo, qualidade: 0.8 });
  } catch (erro) {
    console.warn('NÃO FOI POSSÍVEL REDUZIR A IMAGEM:', erro);
  }

  return await salvarImagem(uri, nome);
}
