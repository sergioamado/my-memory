import {
  Directory,
  File,
  Paths,
} from 'expo-file-system';

/*
 * ============================================================
 * IMAGENS ESCOLHIDAS PELO USUÁRIO
 * ============================================================
 *
 * Imagem de cada alarme e imagem de fundo do app. O seletor
 * devolve um arquivo temporário: copiamos para
 *
 *   <documentos>/imagens/<nome>-<data>.jpg
 *
 * (o nome muda a cada troca, para a tela não mostrar a antiga
 * em cache).
 */

function pasta() {
  const p = new Directory(Paths.document, 'imagens');
  p.create({ intermediates: true, idempotent: true });
  return p;
}

export async function salvarImagem(uriTemporario, nome) {
  const seguro = nome.replace(/[^A-Za-z0-9_-]/g, '_');
  const destino = new File(pasta(), `${seguro}-${Date.now()}.jpg`);
  await new File(uriTemporario).copy(destino, { overwrite: true });
  return destino.uri;
}

export function apagarImagem(uri) {
  if (!uri) return;
  try {
    const arquivo = new File(uri);
    if (arquivo.exists) arquivo.delete();
  } catch (erro) {
    console.warn('NÃO FOI POSSÍVEL APAGAR A IMAGEM:', uri, erro);
  }
}
