import * as ImagePicker from 'expo-image-picker';

import { salvarImagem } from '../storage/imageStorage';

/*
 * Escolhe uma imagem da galeria e guarda uma cópia no app.
 * quadrada: recorte 1:1 (imagem do alarme).
 * Retorna o URI da cópia, ou null se o usuário cancelou.
 */
export async function escolherImagem(nome, { quadrada = false } = {}) {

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

  return await salvarImagem(resultado.assets[0].uri, nome);
}
