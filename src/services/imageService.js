import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

/*
 * ============================================================
 * TRATAMENTO DE IMAGENS (economizar espaço)
 * ============================================================
 *
 * Reduz a imagem para no máximo `maximo` pixels no lado maior e
 * salva em JPEG comprimido. Uma foto de câmera de 3–5 MB fica com
 * algo como 150–300 KB. Retorna o URI do arquivo reduzido
 * (temporário, no cache).
 */
export async function reduzirImagem(uri, { maximo = 1280, qualidade = 0.7 } = {}) {

  const original = await ImageManipulator.manipulate(uri).renderAsync();

  const maior = Math.max(original.width, original.height);

  const imagem =
    maior > maximo
      ? await ImageManipulator.manipulate(uri)
        .resize(original.width >= original.height ? { width: maximo } : { height: maximo })
        .renderAsync()
      : original;

  const salva = await imagem.saveAsync({ compress: qualidade, format: SaveFormat.JPEG });

  return salva.uri;
}
