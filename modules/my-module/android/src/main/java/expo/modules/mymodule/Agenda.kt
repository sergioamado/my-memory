package expo.modules.mymodule

import android.Manifest
import android.app.job.JobInfo
import android.app.job.JobScheduler
import android.content.ComponentName
import android.content.ContentUris
import android.content.Context
import android.content.pm.PackageManager
import android.provider.CalendarContract
import android.util.Log
import org.json.JSONArray
import org.json.JSONObject
import java.time.Instant
import java.time.ZoneId
import java.time.ZoneOffset

/*
 * ============================================================
 * AGENDA DO CELULAR (Google Agenda sincronizado pelo Android)
 * ============================================================
 *
 * O usuário escolhe agendas; cada EVENTO dessas agendas vira uma
 * tarefa com alarme (um evento recorrente = uma tarefa).
 *
 * - Somente leitura: nada é gravado na agenda.
 * - O alarme toca no lembrete do evento (o mais próximo do início);
 *   sem lembrete, no início. Dia inteiro sem lembrete não toca.
 * - A agenda é a fonte da verdade: a cada RECONCILIAÇÃO, eventos
 *   novos ganham alarme, alterados são reagendados e apagados
 *   são removidos.
 *
 * As ocorrências vêm da tabela Instances do Android, que já traz a
 * recorrência expandida com as exceções (dia cancelado, horário
 * movido). Não convertemos RRULE.
 *
 * Reconciliação: ao abrir o app, ao ligar o celular, quando a agenda
 * muda (JobScheduler observando o provedor) e a cada 6 h.
 *
 * ID do alarme / tarefa: "agenda:<id do evento>" (o id do evento
 * principal, no caso de exceções de um recorrente).
 */
object Agenda {

    private const val TAG = "MyMemory"

    const val PREFIXO = "agenda:"
    const val TIPO = "agenda"

    private const val PREFS = "MyMemoryAgenda"
    private const val CHAVE_AGENDAS = "agendas"
    private const val CHAVE_EVENTOS = "eventos"
    private const val PREFIXO_CONFIG = "config:"

    /* Janela para descobrir eventos novos. */
    private const val DESCOBERTA_MS = 60L * 24 * 3_600_000
    /* Até onde procurar a próxima ocorrência de um evento conhecido. */
    private const val BUSCA_MS = 400L * 24 * 3_600_000

    private const val JOB_MUDANCA = 73_001
    private const val JOB_PERIODICO = 73_002


    /* Evento que virou tarefa. */
    data class Evento(
        val serie: String,
        val titulo: String,
        val idAgenda: String,
        val desativado: Boolean = false
    ) {
        fun paraJson(): JSONObject =
            JSONObject().apply {
                put("serie", serie)
                put("titulo", titulo)
                put("idAgenda", idAgenda)
                put("desativado", desativado)
            }

        companion object {
            fun deJson(o: JSONObject) =
                Evento(
                    serie = o.getString("serie"),
                    titulo = o.optString("titulo", "Evento"),
                    idAgenda = o.optString("idAgenda", ""),
                    desativado = o.optBoolean("desativado", false)
                )
        }
    }


    fun idAlarme(serie: String) = PREFIXO + serie

    fun eDaAgenda(idAlarme: String) = idAlarme.startsWith(PREFIXO)

    fun podeLer(context: Context): Boolean =
        context.checkSelfPermission(Manifest.permission.READ_CALENDAR) ==
            PackageManager.PERMISSION_GRANTED


    /*
     * ============================================================
     * AGENDAS DO CELULAR
     * ============================================================
     */
    fun listarAgendas(context: Context): List<Map<String, Any?>> {

        if (!podeLer(context)) return emptyList()

        val selecionadas = agendasSelecionadas(context)
        val lista = mutableListOf<Map<String, Any?>>()

        try {
            context.contentResolver.query(
                CalendarContract.Calendars.CONTENT_URI,
                arrayOf(
                    CalendarContract.Calendars._ID,
                    CalendarContract.Calendars.CALENDAR_DISPLAY_NAME,
                    CalendarContract.Calendars.ACCOUNT_NAME,
                    CalendarContract.Calendars.CALENDAR_COLOR,
                    CalendarContract.Calendars.VISIBLE
                ),
                null,
                null,
                CalendarContract.Calendars.ACCOUNT_NAME + ", " +
                    CalendarContract.Calendars.CALENDAR_DISPLAY_NAME
            )?.use { c ->
                while (c.moveToNext()) {
                    val id = c.getLong(0).toString()
                    lista.add(
                        mapOf(
                            "id" to id,
                            "nome" to (c.getString(1) ?: "Agenda"),
                            "conta" to (c.getString(2) ?: ""),
                            "cor" to String.format("#%06X", c.getInt(3) and 0xFFFFFF),
                            "visivel" to (c.getInt(4) == 1),
                            "selecionada" to (id in selecionadas)
                        )
                    )
                }
            }
        } catch (e: Exception) {
            Log.e(TAG, "ERRO AO LISTAR AGENDAS", e)
        }

        return lista
    }

    fun agendasSelecionadas(context: Context): Set<String> {
        val json = prefs(context).getString(CHAVE_AGENDAS, "[]")
        val arr = JSONArray(json)
        return (0 until arr.length()).map { arr.getString(it) }.toSet()
    }

    fun definirAgendas(
        context: Context,
        ids: List<String>
    ): Map<String, Int> {
        prefs(context).edit()
            .putString(CHAVE_AGENDAS, JSONArray(ids.distinct()).toString())
            .commit()

        val resumo = reconciliar(context)
        agendarObservador(context)
        return resumo
    }


    /*
     * ============================================================
     * PRÓXIMO ALARME DE UM EVENTO
     * ============================================================
     *
     * Primeiro horário de alarme (início - lembrete) estritamente
     * depois de `depoisDe`. null = o evento não tem mais ocorrências.
     */
    fun proximoAlarme(
        context: Context,
        serie: String,
        depoisDe: Long
    ): Long? {

        if (!podeLer(context)) return null

        var melhor: Long? = null
        val lembretes = mutableMapOf<Long, Int?>()

        /* O evento principal + as exceções (ocorrências alteradas). */
        val ids = listOf(serie) + excecoesDe(context, serie)

        consultarInstancias(
            context,
            inicio = depoisDe,
            fim = depoisDe + BUSCA_MS,
            selecao =
                "${CalendarContract.Instances.EVENT_ID} IN " +
                    ids.joinToString(",", "(", ")") { "?" },
            argumentos = ids.toTypedArray(),
            limite = 60
        ) { inst ->
            val minutos =
                lembretes.getOrPut(inst.idEvento) {
                    minutosDoLembrete(context, inst.idEvento)
                }

            val alarme = horarioDoAlarme(inst, minutos)

            if (alarme != null && alarme > depoisDe && (melhor == null || alarme < melhor!!)) {
                melhor = alarme
            }
        }

        return melhor
    }


    /*
     * ============================================================
     * RECONCILIAÇÃO (agenda -> alarmes)
     * ============================================================
     */
    /*
     * Retorna o resumo: { eventos, novos, atualizados, removidos }.
     */
    @Synchronized
    fun reconciliar(context: Context): Map<String, Int> {

        if (!podeLer(context)) {
            Log.w(TAG, "AGENDA: sem permissão de leitura, reconciliação ignorada")
            return mapOf("eventos" to 0, "novos" to 0, "atualizados" to 0, "removidos" to 0)
        }

        var novosAlarmes = 0
        var atualizados = 0
        var removidos = 0

        val agora = System.currentTimeMillis()
        val selecionadas = agendasSelecionadas(context)
        val conhecidos = lerEventos(context)

        /* Eventos com ocorrência nos próximos 60 dias. */
        val descobertos = descobrir(context, selecionadas, agora)

        /*
         * Conhecidos fora da janela (anual, terminado...) continuam
         * se ainda existem numa agenda escolhida.
         */
        val atuais = descobertos.toMutableMap()

        conhecidos.values
            .filter { it.serie !in atuais }
            .forEach { ev ->
                infoDoEvento(context, ev.serie, selecionadas)?.let { atuais[ev.serie] = it }
            }

        val novos = mutableMapOf<String, Evento>()

        /* Cor de cada agenda: padrão da tela do alarme do evento. */
        val coresAgenda =
            listarAgendas(context).associate { it["id"] as String to it["cor"] as String? }

        for ((serie, info) in atuais) {

            val evento =
                info.copy(desativado = conhecidos[serie]?.desativado ?: false)

            val id = idAlarme(serie)
            val dados = AlarmScheduler.obterDados(context, id)

            if (evento.desativado) {
                if (dados != null) AlarmScheduler.cancelar(context, id)
                novos[serie] = evento
                continue
            }

            val proximo = proximoAlarme(context, serie, agora)

            if (proximo == null) {
                /* Terminou: some quando não houver nada pendente. */
                if (dados != null && dados.timestamp > agora) AlarmScheduler.cancelar(context, id)
                if (Ocorrencias.temPendente(context, id)) novos[serie] = evento
                continue
            }

            novos[serie] = evento

            /* Já está para tocar (ou é soneca): o receiver cuida. */
            if (dados != null && (dados.adiado || dados.timestamp <= agora)) {
                continue
            }

            if (dados == null || dados.timestamp != proximo || dados.titulo != evento.titulo) {

                if (dados == null) novosAlarmes++ else atualizados++

                AlarmScheduler.agendar(
                    context,
                    AlarmScheduler.DadosAlarme(
                        idAlarme = id,
                        timestamp = proximo,
                        titulo = evento.titulo,
                        tipo = TIPO,
                        recorrenciaJson =
                            JSONObject().put("tipo", TIPO).put("idEvento", serie).toString(),
                        inicio = dados?.inicio ?: agora,
                        disparos = dados?.disparos ?: 0,
                        config =
                            (dados?.config ?: configSalva(context, serie)).let {
                                if (it.cor == null) it.copy(cor = coresAgenda[evento.idAgenda]) else it
                            }
                    )
                )
            }
        }

        /* Apagados ou de agenda desmarcada: some tudo, até a pendente. */
        conhecidos.keys
            .filter { it !in atuais }
            .forEach { serie ->
                val id = idAlarme(serie)
                AlarmScheduler.cancelar(context, id)
                Ocorrencias.descartarPendentes(context, id)
                prefs(context).edit().remove(PREFIXO_CONFIG + serie).apply()
                removidos++
                Log.d(TAG, "AGENDA: evento removido: $serie")
            }

        salvarEventos(context, novos)

        Log.d(
            TAG,
            "AGENDA RECONCILIADA: ${novos.size} evento(s) de ${selecionadas.size} agenda(s); " +
                "novos=$novosAlarmes atualizados=$atualizados removidos=$removidos"
        )

        return mapOf(
            "eventos" to novos.size,
            "novos" to novosAlarmes,
            "atualizados" to atualizados,
            "removidos" to removidos
        )
    }


    /* Para o JS espelhar como tarefas. */
    fun listarTarefas(context: Context): List<Map<String, Any?>> {

        val agendas = listarAgendas(context).associateBy { it["id"] as String }

        return lerEventos(context).values.map { ev ->
            val id = idAlarme(ev.serie)
            mapOf(
                "id" to id,
                "idEvento" to ev.serie,
                "titulo" to ev.titulo,
                "idAgenda" to ev.idAgenda,
                "nomeAgenda" to agendas[ev.idAgenda]?.get("nome"),
                "corAgenda" to agendas[ev.idAgenda]?.get("cor"),
                "desativado" to ev.desativado,
                "proxima" to AlarmScheduler.obterDados(context, id)
                    ?.let { Instant.ofEpochMilli(it.timestamp).toString() }
            )
        }
    }


    /*
     * Desligar / ligar o alarme de um evento (sem mexer na agenda).
     */
    fun definirDesativado(
        context: Context,
        idAlarme: String,
        desativado: Boolean
    ): Boolean {

        val serie = idAlarme.removePrefix(PREFIXO)
        val eventos = lerEventos(context).toMutableMap()
        val ev = eventos[serie] ?: return false

        eventos[serie] = ev.copy(desativado = desativado)
        salvarEventos(context, eventos)

        if (desativado) {
            Ocorrencias.descartarPendentes(context, idAlarme)
        }

        reconciliar(context)
        return true
    }

    /* Som / vibração escolhidos para o evento (sobrevive à reconciliação). */
    fun salvarConfig(
        context: Context,
        idAlarme: String,
        config: ConfigAlarme
    ) {
        prefs(context).edit()
            .putString(PREFIXO_CONFIG + idAlarme.removePrefix(PREFIXO), config.paraJson())
            .apply()
    }

    private fun configSalva(context: Context, serie: String) =
        ConfigAlarme.deJson(prefs(context).getString(PREFIXO_CONFIG + serie, null))


    /*
     * ============================================================
     * OBSERVAR MUDANÇAS NA AGENDA
     * ============================================================
     *
     * - Job por mudança no provedor da agenda (é de uma vez só:
     *   o AgendaJobService agenda de novo ao terminar).
     * - Job periódico (6 h) como garantia.
     */
    fun agendarObservador(context: Context) {

        val js = context.getSystemService(JobScheduler::class.java)
        val servico = ComponentName(context, AgendaJobService::class.java)

        if (agendasSelecionadas(context).isEmpty()) {
            js.cancel(JOB_MUDANCA)
            js.cancel(JOB_PERIODICO)
            return
        }

        try {
            js.schedule(
                JobInfo.Builder(JOB_MUDANCA, servico)
                    .addTriggerContentUri(
                        JobInfo.TriggerContentUri(
                            CalendarContract.CONTENT_URI,
                            JobInfo.TriggerContentUri.FLAG_NOTIFY_FOR_DESCENDANTS
                        )
                    )
                    .setTriggerContentUpdateDelay(5_000)
                    .setTriggerContentMaxDelay(60_000)
                    .build()
            )

            if (js.getPendingJob(JOB_PERIODICO) == null) {
                js.schedule(
                    JobInfo.Builder(JOB_PERIODICO, servico)
                        .setPeriodic(6 * 3_600_000L)
                        .setPersisted(true)
                        .build()
                )
            }
        } catch (e: Exception) {
            Log.e(TAG, "ERRO AO AGENDAR OBSERVADOR DA AGENDA", e)
        }
    }

    fun eJobDeMudanca(id: Int) = id == JOB_MUDANCA


    /*
     * ============================================================
     * CONSULTAS
     * ============================================================
     */

    private data class Instancia(
        val idEvento: Long,
        val serie: String,
        val inicio: Long,
        val diaInteiro: Boolean,
        val titulo: String,
        val idAgenda: String
    )

    private fun consultarInstancias(
        context: Context,
        inicio: Long,
        fim: Long,
        selecao: String,
        argumentos: Array<String>,
        limite: Int = Int.MAX_VALUE,
        cadaUma: (Instancia) -> Unit
    ) {
        /* idEvento -> id do evento principal (cache por consulta). */
        val series = mutableMapOf<Long, String>()

        val uri =
            CalendarContract.Instances.CONTENT_URI.buildUpon().also {
                ContentUris.appendId(it, inicio)
                ContentUris.appendId(it, fim)
            }.build()

        /* Sem cancelados e sem convites recusados. */
        val filtro =
            "$selecao AND " +
                "(${CalendarContract.Instances.STATUS} IS NULL OR " +
                "${CalendarContract.Instances.STATUS} != ${CalendarContract.Instances.STATUS_CANCELED}) AND " +
                "${CalendarContract.Instances.SELF_ATTENDEE_STATUS} != " +
                "${CalendarContract.Attendees.ATTENDEE_STATUS_DECLINED}"

        try {
            context.contentResolver.query(
                uri,
                arrayOf(
                    CalendarContract.Instances.EVENT_ID,
                    CalendarContract.Instances.BEGIN,
                    CalendarContract.Instances.ALL_DAY,
                    CalendarContract.Instances.TITLE,
                    CalendarContract.Instances.CALENDAR_ID
                ),
                filtro,
                argumentos,
                "${CalendarContract.Instances.BEGIN} ASC"
            )?.use { c ->
                var n = 0
                while (c.moveToNext() && n < limite) {
                    n++
                    val idEvento = c.getLong(0)
                    cadaUma(
                        Instancia(
                            idEvento = idEvento,
                            serie = series.getOrPut(idEvento) { serieDe(context, idEvento) },
                            inicio = c.getLong(1),
                            diaInteiro = c.getInt(2) == 1,
                            titulo = c.getString(3)?.takeIf { it.isNotBlank() } ?: "(sem título)",
                            idAgenda = c.getLong(4).toString()
                        )
                    )
                }
            }
        } catch (e: Exception) {
            Log.e(TAG, "ERRO AO CONSULTAR A AGENDA", e)
        }
    }

    private fun descobrir(
        context: Context,
        agendas: Set<String>,
        agora: Long
    ): Map<String, Evento> {

        if (agendas.isEmpty()) return emptyMap()

        val achados = mutableMapOf<String, Evento>()

        consultarInstancias(
            context,
            inicio = agora,
            fim = agora + DESCOBERTA_MS,
            selecao =
                "${CalendarContract.Instances.CALENDAR_ID} IN " +
                    agendas.joinToString(",", "(", ")") { "?" },
            argumentos = agendas.toTypedArray()
        ) { inst ->
            /* Título da série: o da primeira ocorrência que não é exceção. */
            val atual = achados[inst.serie]
            if (atual == null || inst.idEvento.toString() == inst.serie && atual.titulo != inst.titulo) {
                achados[inst.serie] = Evento(inst.serie, inst.titulo, inst.idAgenda)
            }
        }

        return achados
    }

    /*
     * Ocorrência alterada de um recorrente vira um evento próprio
     * (exceção) com ORIGINAL_ID = evento principal.
     */
    private fun serieDe(
        context: Context,
        idEvento: Long
    ): String =
        try {
            context.contentResolver.query(
                ContentUris.withAppendedId(CalendarContract.Events.CONTENT_URI, idEvento),
                arrayOf(CalendarContract.Events.ORIGINAL_ID),
                null,
                null,
                null
            )?.use { c ->
                if (c.moveToFirst() && !c.isNull(0)) c.getString(0)?.takeIf { it.isNotBlank() }
                else null
            } ?: idEvento.toString()
        } catch (e: Exception) {
            Log.e(TAG, "ERRO AO LER ORIGINAL_ID DO EVENTO $idEvento", e)
            idEvento.toString()
        }

    private fun excecoesDe(
        context: Context,
        serie: String
    ): List<String> {

        val ids = mutableListOf<String>()

        try {
            context.contentResolver.query(
                CalendarContract.Events.CONTENT_URI,
                arrayOf(CalendarContract.Events._ID),
                "${CalendarContract.Events.ORIGINAL_ID} = ?",
                arrayOf(serie),
                null
            )?.use { c ->
                while (c.moveToNext()) ids.add(c.getLong(0).toString())
            }
        } catch (e: Exception) {
            Log.e(TAG, "ERRO AO LER EXCEÇÕES DO EVENTO $serie", e)
        }

        return ids
    }

    /* Evento ainda existe numa agenda escolhida? */
    private fun infoDoEvento(
        context: Context,
        serie: String,
        agendas: Set<String>
    ): Evento? {

        if (agendas.isEmpty()) return null

        return try {
            context.contentResolver.query(
                ContentUris.withAppendedId(CalendarContract.Events.CONTENT_URI, serie.toLong()),
                arrayOf(
                    CalendarContract.Events.TITLE,
                    CalendarContract.Events.CALENDAR_ID,
                    CalendarContract.Events.DELETED
                ),
                null,
                null,
                null
            )?.use { c ->
                if (!c.moveToFirst()) return null
                val idAgenda = c.getLong(1).toString()
                if (c.getInt(2) == 1 || idAgenda !in agendas) return null
                Evento(serie, c.getString(0)?.takeIf { it.isNotBlank() } ?: "(sem título)", idAgenda)
            }
        } catch (e: Exception) {
            Log.e(TAG, "ERRO AO LER EVENTO $serie", e)
            null
        }
    }

    /*
     * Minutos de antecedência do lembrete mais próximo do início
     * (notificação / alarme). null = sem lembrete.
     */
    private fun minutosDoLembrete(
        context: Context,
        idEvento: Long
    ): Int? =
        try {
            context.contentResolver.query(
                CalendarContract.Reminders.CONTENT_URI,
                arrayOf(
                    CalendarContract.Reminders.MINUTES,
                    CalendarContract.Reminders.METHOD
                ),
                "${CalendarContract.Reminders.EVENT_ID} = ?",
                arrayOf(idEvento.toString()),
                null
            )?.use { c ->
                val metodos =
                    setOf(
                        CalendarContract.Reminders.METHOD_DEFAULT,
                        CalendarContract.Reminders.METHOD_ALERT,
                        CalendarContract.Reminders.METHOD_ALARM
                    )
                val minutos = mutableListOf<Int>()
                while (c.moveToNext()) {
                    val m = c.getInt(0)
                    if (m >= 0 && c.getInt(1) in metodos) minutos.add(m)
                }
                minutos.minOrNull()
            }
        } catch (e: Exception) {
            Log.e(TAG, "ERRO AO LER LEMBRETES DO EVENTO $idEvento", e)
            null
        }

    /*
     * Horário do alarme de uma ocorrência. Dia inteiro: o início
     * vem em UTC (meia-noite UTC) e é convertido para a meia-noite
     * local; sem lembrete, não toca.
     */
    private fun horarioDoAlarme(
        inst: Instancia,
        minutosLembrete: Int?
    ): Long? {

        val inicio =
            if (inst.diaInteiro) {
                Instant.ofEpochMilli(inst.inicio)
                    .atZone(ZoneOffset.UTC)
                    .toLocalDate()
                    .atStartOfDay(ZoneId.systemDefault())
                    .toInstant()
                    .toEpochMilli()
            } else {
                inst.inicio
            }

        if (minutosLembrete == null) {
            return if (inst.diaInteiro) null else inicio
        }

        return inicio - minutosLembrete * 60_000L
    }


    /*
     * ============================================================
     * PERSISTÊNCIA
     * ============================================================
     */

    private fun lerEventos(context: Context): Map<String, Evento> {
        val obj = JSONObject(prefs(context).getString(CHAVE_EVENTOS, "{}") ?: "{}")
        return obj.keys().asSequence().associateWith { Evento.deJson(obj.getJSONObject(it)) }
    }

    private fun salvarEventos(
        context: Context,
        eventos: Map<String, Evento>
    ) {
        val obj = JSONObject()
        eventos.forEach { (k, v) -> obj.put(k, v.paraJson()) }
        prefs(context).edit().putString(CHAVE_EVENTOS, obj.toString()).commit()
    }

    private fun prefs(context: Context) =
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
}
