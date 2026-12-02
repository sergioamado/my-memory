package expo.modules.mymodule

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.util.Log
import org.json.JSONObject
import java.time.Instant

/*
 * ============================================================
 * OCORRÊNCIAS E INSISTÊNCIA
 * ============================================================
 *
 * Cada vez que um alarme toca nasce uma OCORRÊNCIA:
 *
 *   pendente  -> o usuário ainda não confirmou que fez a tarefa
 *   concluida -> o usuário confirmou
 *   perdida   -> a próxima ocorrência da tarefa chegou sem
 *                confirmação
 *
 * Regras:
 *
 * - Enquanto pendente, o alarme volta a tocar a cada 5 minutos
 *   (insistência), mesmo que o usuário só silencie ou ignore.
 * - A insistência dura até a próxima ocorrência da mesma tarefa;
 *   aí a anterior vira "perdida". Tarefa única insiste até ser
 *   confirmada.
 * - Cada tarefa tem no máximo UMA ocorrência pendente.
 *
 * O lado nativo guarda as ocorrências até o JS sincronizar.
 * O histórico definitivo fica no SQLite do JS.
 */

data class Ocorrencia(
    val id: String,
    val idAlarme: String,
    val titulo: String,
    val tipo: String,
    /* Horário em que a ocorrência estava prevista. */
    val previsto: Long,
    /* Horário em que tocou de fato. */
    val disparadoEm: Long,
    val estado: String,
    /* Quantas vezes voltou a tocar por insistência. */
    val insistencias: Int = 0,
    val concluidaEm: Long? = null,
    /* Som / vibração da tarefa (vale também para a insistência). */
    val config: ConfigAlarme = ConfigAlarme.PADRAO
) {

    fun paraJson(): String =
        JSONObject().apply {
            put("id", id)
            put("idAlarme", idAlarme)
            put("titulo", titulo)
            put("tipo", tipo)
            put("previsto", previsto)
            put("disparadoEm", disparadoEm)
            put("estado", estado)
            put("insistencias", insistencias)
            put("concluidaEm", concluidaEm ?: JSONObject.NULL)
            put("alarme", config.paraJson())
        }.toString()

    /* Formato entregue ao JS (datas em ISO 8601). */
    fun paraMapa(): Map<String, Any?> =
        mapOf(
            "id" to id,
            "idTarefa" to idAlarme,
            "titulo" to titulo,
            "tipo" to tipo,
            "previsto" to iso(previsto),
            "disparadoEm" to iso(disparadoEm),
            "estado" to estado,
            "insistencias" to insistencias,
            "concluidaEm" to concluidaEm?.let(::iso)
        )

    companion object {

        private fun iso(ms: Long) = Instant.ofEpochMilli(ms).toString()

        fun deJson(json: String): Ocorrencia? =
            try {
                val o = JSONObject(json)
                Ocorrencia(
                    id = o.getString("id"),
                    idAlarme = o.getString("idAlarme"),
                    titulo = o.optString("titulo", "Alarme"),
                    tipo = o.optString("tipo", "sem_tipo"),
                    previsto = o.getLong("previsto"),
                    disparadoEm = o.getLong("disparadoEm"),
                    estado = o.getString("estado"),
                    insistencias = o.optInt("insistencias", 0),
                    concluidaEm = if (o.isNull("concluidaEm")) null else o.getLong("concluidaEm"),
                    config = ConfigAlarme.deJson(o.optString("alarme", ""))
                )
            } catch (e: Exception) {
                null
            }
    }
}


object Ocorrencias {

    private const val TAG = "MyMemory"

    private const val PREFS = "MyMemoryOcorrencias"

    const val PENDENTE = "pendente"
    const val CONCLUIDA = "concluida"
    const val PERDIDA = "perdida"

    const val INTERVALO_INSISTENCIA_MS = 5 * 60_000L

    const val ACAO_INSISTENCIA = "expo.modules.mymodule.INSISTENCIA"
    const val EXTRA_ID_OCORRENCIA = "idOcorrencia"


    /*
     * ============================================================
     * DISPARO PRINCIPAL DO ALARME
     * ============================================================
     *
     * Cria a ocorrência nova e marca a anterior pendente (se
     * houver) como perdida.
     *
     * Exceção: o disparo de um ADIAMENTO pertence à ocorrência
     * que já está pendente.
     */
    fun registrarDisparo(
        context: Context,
        dados: AlarmScheduler.DadosAlarme
    ): Ocorrencia {

        val agora = System.currentTimeMillis()
        val pendente = pendenteDaTarefa(context, dados.idAlarme)

        if (dados.adiado && pendente != null) {
            return pendente
                .copy(insistencias = pendente.insistencias + 1, config = dados.config)
                .also { salvar(context, it) }
        }

        if (pendente != null) {
            salvar(context, pendente.copy(estado = PERDIDA))
            Log.d(TAG, "OCORRÊNCIA PERDIDA: ${pendente.id}")
        }

        val nova =
            Ocorrencia(
                id = "${dados.idAlarme}@${dados.timestamp}",
                idAlarme = dados.idAlarme,
                titulo = dados.titulo,
                tipo = dados.tipo,
                previsto = dados.timestamp,
                disparadoEm = agora,
                estado = PENDENTE,
                config = dados.config
            )

        salvar(context, nova)

        Log.d(TAG, "NOVA OCORRÊNCIA PENDENTE: ${nova.id}")

        return nova
    }


    /*
     * ============================================================
     * INSISTÊNCIA
     * ============================================================
     */

    /* Chamado quando o alarme de insistência dispara. */
    fun registrarInsistencia(
        context: Context,
        idOcorrencia: String
    ): Ocorrencia? {

        val oc = obter(context, idOcorrencia) ?: return null

        if (oc.estado != PENDENTE) {
            return null
        }

        return oc.copy(insistencias = oc.insistencias + 1)
            .also { salvar(context, it) }
    }

    /*
     * Agenda o próximo toque de insistência. Uma por tarefa: agendar
     * de novo substitui a anterior.
     */
    fun agendarInsistencia(
        context: Context,
        oc: Ocorrencia,
        em: Long = System.currentTimeMillis() + INTERVALO_INSISTENCIA_MS
    ): Boolean {

        if (!AlarmScheduler.podeAgendarExato(context)) {
            Log.e(TAG, "SEM PERMISSÃO PARA AGENDAR INSISTÊNCIA: ${oc.id}")
            return false
        }

        val alarmManager =
            context.getSystemService(Context.ALARM_SERVICE) as AlarmManager

        return try {
            alarmManager.setAlarmClock(
                AlarmManager.AlarmClockInfo(em, null),
                pendingIntentInsistencia(context, oc.idAlarme, oc.id)
            )
            Log.d(TAG, "INSISTÊNCIA AGENDADA: ${oc.id} em ${Instant.ofEpochMilli(em)}")
            true
        } catch (e: Exception) {
            Log.e(TAG, "ERRO AO AGENDAR INSISTÊNCIA: ${oc.id}", e)
            false
        }
    }

    private fun cancelarInsistencia(
        context: Context,
        idAlarme: String
    ) {
        val alarmManager =
            context.getSystemService(Context.ALARM_SERVICE) as AlarmManager

        val pi = pendingIntentInsistencia(context, idAlarme, null)
        alarmManager.cancel(pi)
        pi.cancel()
    }


    /*
     * ============================================================
     * AÇÕES DO USUÁRIO
     * ============================================================
     */

    /*
     * Silenciar (ou "Concluí" ainda sem confirmar no app):
     * para de tocar agora, volta a tocar em 5 minutos e deixa
     * uma notificação fixa de tarefa pendente.
     */
    fun silenciar(
        context: Context,
        idOcorrencia: String
    ): Ocorrencia? {

        val oc = obter(context, idOcorrencia) ?: return null

        if (oc.estado != PENDENTE) {
            return null
        }

        agendarInsistencia(context, oc)
        AlarmNotification.mostrarPendente(context, oc)

        Log.d(TAG, "OCORRÊNCIA SILENCIADA: ${oc.id}")

        return oc
    }

    /*
     * Confirmação feita no app: encerra a insistência.
     * Retorna false se a ocorrência não estiver pendente.
     */
    fun confirmar(
        context: Context,
        idOcorrencia: String
    ): Boolean {

        val oc = obter(context, idOcorrencia)

        if (oc == null || oc.estado != PENDENTE) {
            Log.w(TAG, "CONFIRMAÇÃO IGNORADA: ocorrência não pendente: $idOcorrencia")
            return false
        }

        salvar(
            context,
            oc.copy(estado = CONCLUIDA, concluidaEm = System.currentTimeMillis())
        )

        cancelarInsistencia(context, oc.idAlarme)
        AlarmNotification.cancelar(context, oc.idAlarme)

        Log.d(TAG, "OCORRÊNCIA CONCLUÍDA: ${oc.id}")

        return true
    }

    /*
     * Tarefa excluída: a ocorrência pendente deixa de existir.
     */
    fun descartarPendentes(
        context: Context,
        idAlarme: String
    ) {
        pendenteDaTarefa(context, idAlarme)?.let {
            prefs(context).edit().remove(it.id).apply()
        }

        cancelarInsistencia(context, idAlarme)
        AlarmNotification.cancelar(context, idAlarme)
    }

    /*
     * Som / vibração trocados: a pendente (se houver) passa a
     * insistir com a nova configuração.
     */
    fun atualizarConfig(
        context: Context,
        idAlarme: String,
        config: ConfigAlarme
    ) {
        pendenteDaTarefa(context, idAlarme)?.let {
            salvar(context, it.copy(config = config))
        }
    }

    /*
     * Após reiniciar o celular: as pendentes voltam a tocar logo.
     */
    fun reagendarInsistencias(context: Context) {

        val agora = System.currentTimeMillis()

        listar(context)
            .filter { it.estado == PENDENTE }
            .forEachIndexed { i, oc ->
                agendarInsistencia(context, oc, agora + 15_000L + i * 2_000L)
            }
    }


    /*
     * ============================================================
     * SINCRONIZAÇÃO COM O JS
     * ============================================================
     */

    fun listar(context: Context): List<Ocorrencia> =
        prefs(context).all.values
            .mapNotNull { (it as? String)?.let(Ocorrencia::deJson) }
            .sortedBy { it.disparadoEm }

    /*
     * O JS já gravou estas no histórico. Pendentes nunca são
     * removidas por aqui (ainda são necessárias para insistir).
     */
    fun remover(
        context: Context,
        ids: List<String>
    ) {
        val editor = prefs(context).edit()

        ids.forEach { id ->
            val oc = obter(context, id)
            if (oc != null && oc.estado != PENDENTE) {
                editor.remove(id)
            }
        }

        editor.apply()
    }


    /*
     * ============================================================
     * PERSISTÊNCIA
     * ============================================================
     */

    fun obter(
        context: Context,
        id: String
    ): Ocorrencia? =
        prefs(context).getString(id, null)?.let(Ocorrencia::deJson)

    fun temPendente(
        context: Context,
        idAlarme: String
    ): Boolean = pendenteDaTarefa(context, idAlarme) != null

    private fun pendenteDaTarefa(
        context: Context,
        idAlarme: String
    ): Ocorrencia? =
        listar(context).lastOrNull {
            it.idAlarme == idAlarme && it.estado == PENDENTE
        }

    private fun salvar(
        context: Context,
        oc: Ocorrencia
    ) {
        /* commit (síncrono): o receiver pode encerrar logo depois. */
        prefs(context).edit().putString(oc.id, oc.paraJson()).commit()
    }

    private fun prefs(context: Context) =
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)


    /*
     * Uma insistência por tarefa (requestCode pelo idAlarme).
     * Para cancelar, os extras não importam.
     */
    private fun pendingIntentInsistencia(
        context: Context,
        idAlarme: String,
        idOcorrencia: String?
    ): PendingIntent {

        val intent =
            Intent(context, AlarmReceiver::class.java).apply {
                action = ACAO_INSISTENCIA
                putExtra(AlarmScheduler.EXTRA_ID_ALARME, idAlarme)
                idOcorrencia?.let { putExtra(EXTRA_ID_OCORRENCIA, it) }
            }

        return PendingIntent.getBroadcast(
            context,
            "insistencia:$idAlarme".hashCode(),
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or
                PendingIntent.FLAG_IMMUTABLE
        )
    }
}
