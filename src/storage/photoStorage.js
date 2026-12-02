import {
  Directory,
  File,
  Paths,
} from 'expo-file-system';

/*
 * ============================================================
 * FOTOS DAS TAREFAS CONCLUÍDAS
 * ============================================================
 *
 * A câmera devolve um arquivo TEMPORÁRIO (cache). Para guardar a
 * foto de vez, copiamos para a pasta de documentos do app:
 *
 *   <documentos>/fotos/<id da ocorrência>.jpg
 *
 * Ficam dentro do app (não aparecem na galeria). O envio para
 * o Google Drive virá na fase do Google.
 */

function pastaFotos() {
  const pasta = new Directory(Paths.document, 'fotos');
  pasta.create({ intermediates: true, idempotent: true });
  return pasta;
}

/* O id da ocorrência tem "@" e ":"; deixa só caracteres seguros. */
function nomeArquivo(idOcorrencia) {
  return `${idOcorrencia.replace(/[^A-Za-z0-9_-]/g, '_')}.jpg`;
}


/*
 * Copia a foto temporária para o armazenamento permanente.
 * Retorna o URI do arquivo definitivo.
 */
export async function salvarFoto(uriTemporario, idOcorrencia) {

  const origem = new File(uriTemporario);

  const destino = new File(pastaFotos(), nomeArquivo(idOcorrencia));

  await origem.copy(destino, { overwrite: true });

  /*
   * O temporário é mantido: quem chama o apaga só depois que a
   * confirmação deu certo (assim dá para tentar de novo).
   */
  return destino.uri;
}


export function apagarFoto(uri) {

  if (!uri) return;

  try {
    const arquivo = new File(uri);

    if (arquivo.exists) {
      arquivo.delete();
    }
  } catch (erro) {
    console.warn('NÃO FOI POSSÍVEL APAGAR A FOTO:', uri, erro);
  }
}
