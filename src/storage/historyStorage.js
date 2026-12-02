import * as SQLite from 'expo-sqlite';

/*
 * ============================================================
 * HISTÓRICO DE OCORRÊNCIAS (SQLite)
 * ============================================================
 *
 * Uma linha por vez que um alarme tocou:
 * pendente -> concluida | perdida.
 *
 * Datas em ISO 8601 (UTC), que ordenam corretamente como texto.
 */

let bancoPromise = null;

function banco() {

  if (!bancoPromise) {

    bancoPromise = (async () => {

      const db = await SQLite.openDatabaseAsync('mymemory.db');

      await db.execAsync(`
        PRAGMA journal_mode = WAL;

        CREATE TABLE IF NOT EXISTS ocorrencias (
          id            TEXT PRIMARY KEY NOT NULL,
          idTarefa      TEXT NOT NULL,
          titulo        TEXT NOT NULL,
          tipo          TEXT,
          previsto      TEXT NOT NULL,
          disparadoEm   TEXT NOT NULL,
          estado        TEXT NOT NULL,
          insistencias  INTEGER NOT NULL DEFAULT 0,
          concluidaEm   TEXT
        );

        CREATE INDEX IF NOT EXISTS idx_ocorrencias_estado
          ON ocorrencias (estado);

        CREATE INDEX IF NOT EXISTS idx_ocorrencias_tarefa
          ON ocorrencias (idTarefa, previsto);
      `);

      await migrar(db);

      return db;
    })();

    /* Se falhar, a próxima chamada tenta abrir de novo. */
    bancoPromise.catch(() => {
      bancoPromise = null;
    });
  }

  return bancoPromise;
}


/*
 * Migrações do banco (PRAGMA user_version = versão atual).
 */
async function migrar(db) {

  const { user_version: versao } =
    await db.getFirstAsync('PRAGMA user_version');

  if (versao < 1) {
    /* v1: caminho da foto que comprova a tarefa. */
    await db.execAsync(`
      ALTER TABLE ocorrencias ADD COLUMN foto TEXT;
      PRAGMA user_version = 1;
    `);
  }

  if (versao < 2) {
    /* v2: ID da foto no Google Drive (null = ainda não enviada). */
    await db.execAsync(`
      ALTER TABLE ocorrencias ADD COLUMN driveId TEXT;
      PRAGMA user_version = 2;
    `);
  }
}


/*
 * Insere ou atualiza.
 *
 * Uma ocorrência que já está concluída no histórico nunca volta
 * a pendente/perdida (a confirmação feita no app prevalece).
 */
export async function salvarOcorrencia(oc) {

  const db = await banco();

  await db.runAsync(
    `INSERT INTO ocorrencias
       (id, idTarefa, titulo, tipo, previsto, disparadoEm,
        estado, insistencias, concluidaEm)
     VALUES
       ($id, $idTarefa, $titulo, $tipo, $previsto, $disparadoEm,
        $estado, $insistencias, $concluidaEm)
     ON CONFLICT(id) DO UPDATE SET
       titulo       = excluded.titulo,
       tipo         = excluded.tipo,
       insistencias = MAX(ocorrencias.insistencias, excluded.insistencias),
       estado       = CASE WHEN ocorrencias.estado = 'concluida'
                           THEN ocorrencias.estado
                           ELSE excluded.estado END,
       concluidaEm  = COALESCE(ocorrencias.concluidaEm, excluded.concluidaEm)`,
    {
      $id: oc.id,
      $idTarefa: oc.idTarefa,
      $titulo: oc.titulo,
      $tipo: oc.tipo ?? null,
      $previsto: oc.previsto,
      $disparadoEm: oc.disparadoEm,
      $estado: oc.estado,
      $insistencias: oc.insistencias ?? 0,
      $concluidaEm: oc.concluidaEm ?? null,
    }
  );
}


export async function marcarConcluida(id, concluidaEm, foto = null) {

  const db = await banco();

  await db.runAsync(
    `UPDATE ocorrencias
        SET estado = 'concluida',
            concluidaEm = $concluidaEm,
            foto = COALESCE($foto, foto)
      WHERE id = $id`,
    { $id: id, $concluidaEm: concluidaEm, $foto: foto }
  );
}


export async function obterOcorrencia(id) {

  const db = await banco();

  return await db.getFirstAsync(
    'SELECT * FROM ocorrencias WHERE id = $id',
    { $id: id }
  );
}


export async function listarPendentes() {

  const db = await banco();

  return await db.getAllAsync(
    `SELECT * FROM ocorrencias
      WHERE estado = 'pendente'
      ORDER BY previsto ASC`
  );
}


export async function listarHistorico({ limite = 50, idTarefa = null } = {}) {

  const db = await banco();

  if (idTarefa) {
    return await db.getAllAsync(
      `SELECT * FROM ocorrencias
        WHERE idTarefa = $idTarefa
        ORDER BY previsto DESC
        LIMIT $limite`,
      { $idTarefa: idTarefa, $limite: limite }
    );
  }

  return await db.getAllAsync(
    `SELECT * FROM ocorrencias
      ORDER BY previsto DESC
      LIMIT $limite`,
    { $limite: limite }
  );
}


/*
 * Tarefa excluída: some com o que estava pendente; o histórico
 * de concluídas/perdidas é mantido.
 */
export async function removerPendentesDaTarefa(idTarefa) {

  const db = await banco();

  await db.runAsync(
    `DELETE FROM ocorrencias
      WHERE idTarefa = $idTarefa AND estado = 'pendente'`,
    { $idTarefa: idTarefa }
  );
}


/* Ocorrências previstas entre duas datas ISO (para o calendário). */
export async function listarHistoricoPeriodo(deISO, ateISO) {

  const db = await banco();

  return await db.getAllAsync(
    `SELECT * FROM ocorrencias
      WHERE previsto >= $de AND previsto <= $ate
      ORDER BY previsto ASC`,
    { $de: deISO, $ate: ateISO }
  );
}


/* Fotos de tarefas concluídas que ainda não foram para o Drive. */
export async function listarFotosParaEnviar() {

  const db = await banco();

  return await db.getAllAsync(
    `SELECT * FROM ocorrencias
      WHERE estado = 'concluida' AND foto IS NOT NULL AND driveId IS NULL
      ORDER BY concluidaEm ASC`
  );
}

export async function marcarEnviadaDrive(id, driveId) {

  const db = await banco();

  await db.runAsync(
    'UPDATE ocorrencias SET driveId = $driveId WHERE id = $id',
    { $id: id, $driveId: driveId }
  );
}
