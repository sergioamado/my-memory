package expo.modules.mymodule

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
import android.util.Log
import org.json.JSONArray
import org.json.JSONObject
import java.time.LocalDate
import java.time.LocalTime
import java.time.ZoneId

/*
 * ============================================================
 * AGENDADOR DE ALARMES
 * ============================================================
 *
 * Fonte única da verdade no lado nativo:
 *
 * Cada alarme ATIVO tem seus dados salvos em SharedPreferences
 * (chave = idAlarme, valor = JSON). Isso permite:
 *
 * - o AlarmReceiver calcular a próxima ocorrência;
 * - o adiamento e o "pular" manterem a recorrência;
 * - o BootReceiver reagendar tudo após reiniciar o celular.
 *
 * Alarme cancelado / encerrado = alarme sem dados salvos.
 */
object AlarmScheduler {

    private const val TAG = "MyMemory"

    /* v2: formato com regra de recorrência completa. */
    private const val PREFS_DADOS = "MyMemoryAlarmsDados_v2"

    const val EXTRA_ID_ALARME = "idAlarme"

    private const val RECORRENCIA_UNICA = "{\"tipo\":\"unica\"}"


    /*
     * ============================================================
     * MODELO
     * ============================================================
     */

    data class DadosAlarme(
        val idAlarme: String,
        /* Horário do próximo disparo agendado. */
        val timestamp: Long,
        val titulo: String,
        val tipo: String,
        /* Regra de recorrência, no mesmo formato do JS. */
        val recorrenciaJson: String,
        /* A partir de quando o alarme vale / âncora do intervalo. */
        val inicio: Long,
        /* Quantas ocorrências já tocaram (término por vezes). */
        val disparos: Int = 0,
        /* O disparo agendado é um adiamento ("soneca"). */
        val adiado: Boolean = false,
        /* Som, volume crescente e vibração. */
        val config: ConfigAlarme = ConfigAlarme.PADRAO
    ) {

        fun paraJson(): String =
            JSONObject().apply {
                put("idAlarme", idAlarme)
                put("timestamp", timestamp)
                put("titulo", titulo)
                put("tipo", tipo)
                put("recorrenciaJson", recorrenciaJson)
                put("inicio", inicio)
                put("disparos", disparos)
                put("adiado", adiado)
                put("alarme", config.paraJson())
            }.toString()

        companion object {

            fun deJson(json: String): DadosAlarme? =
                try {
                    val o = JSONObject(json)

                    DadosAlarme(
                        idAlarme = o.getString("idAlarme"),
                        timestamp = o.getLong("timestamp"),
                        titulo = o.optString("titulo", "Alarme"),
                        tipo = o.optString("tipo", "sem_tipo"),
                        recorrenciaJson = o.optString("recorrenciaJson", RECORRENCIA_UNICA),
                        inicio = o.optLong("inicio", o.getLong("timestamp")),
                        disparos = o.optInt("disparos", 0),
                        adiado = o.optBoolean("adiado", false),
                        config = ConfigAlarme.deJson(o.optString("alarme", ""))
                    )
                } catch (e: Exception) {
                    Log.e(TAG, "DADOS DO ALARME CORROMPIDOS: $json", e)
                    null
                }
        }
    }


    /*
     * ============================================================
     * LEITURA DA REGRA (JSON vindo do JS)
     * ============================================================
     *
     * {
     *   tipo: 'unica' | 'diaria' | 'semanal' | 'intervalo' | 'mensal',
     *   horario: '07:00',
     *   diasSemana: [1, 3, 5],
     *   intervalo: { valor: 1, unidade: 'minutos' | 'horas' },
     *   janela: { inicio: '08:00', fim: '22:00', diasSemana: [...] },
     *   mensal: { modo: 'dia', dia: 10 }
     *        | { modo: 'posicao', posicao: 1, diaSemana: 1 },
     *   termino: null | { ate: 'AAAA-MM-DD' } | { vezes: 10 }
     * }
     *
     * Retorna null se a regra for inválida.
     */
    fun lerRegra(json: String): Regra? =
        try {
            val o = JSONObject(json)
            val tipo = o.getString("tipo")

            val horario =
                o.optStringOuNull("horario")?.let(LocalTime::parse)

            val intervaloMs =
                o.optJSONObject("intervalo")?.let {
                    val valor = it.getInt("valor")
                    when (it.getString("unidade")) {
                        "minutos" -> valor * 60_000L
                        "horas" -> valor * 3_600_000L
                        else -> throw IllegalArgumentException("unidade inválida")
                    }
                }

            val janela =
                o.optJSONObject("janela")?.let {
                    Janela(
                        inicio = LocalTime.parse(it.getString("inicio")),
                        fim = LocalTime.parse(it.getString("fim")),
                        diasSemana = it.optJSONArray("diasSemana").paraConjunto()
                    )
                }

            val mensal =
                o.optJSONObject("mensal")?.let {
                    Mensal(
                        modo = it.getString("modo"),
                        dia = it.optInt("dia", 1),
                        posicao = it.optInt("posicao", 1),
                        diaSemana = it.optInt("diaSemana", 1)
                    )
                }

            val termino = o.optJSONObject("termino")

            val regra =
                Regra(
                    tipo = tipo,
                    horario = horario,
                    diasSemana = o.optJSONArray("diasSemana").paraConjunto(),
                    intervaloMs = intervaloMs,
                    janela = janela,
                    mensal = mensal,
                    terminoAte = termino?.optStringOuNull("ate")?.let(LocalDate::parse),
                    terminoVezes =
                        if (termino != null && termino.has("vezes")) termino.getInt("vezes")
                        else null
                )

            if (regraValida(regra)) regra else null

        } catch (e: Exception) {
            Log.e(TAG, "REGRA DE RECORRÊNCIA INVÁLIDA: $json", e)
            null
        }

    private fun regraValida(r: Regra): Boolean {

        val diasOk = { d: Set<Int> -> d.all { it in 1..7 } }

        val tipoOk =
            when (r.tipo) {
                "unica" -> true
                "diaria" -> r.horario != null
                "semanal" -> r.horario != null && r.diasSemana.isNotEmpty() && diasOk(r.diasSemana)
                "intervalo" ->
                    (r.intervaloMs ?: 0) > 0 &&
                        (r.janela == null ||
                            (r.janela.inicio <= r.janela.fim && diasOk(r.janela.diasSemana)))
                "mensal" ->
                    r.horario != null && r.mensal != null &&
                        when (r.mensal.modo) {
                            "dia" -> r.mensal.dia in 1..31
                            "posicao" ->
                                r.mensal.posicao in listOf(1, 2, 3, 4, -1) &&
                                    r.mensal.diaSemana in 1..7
                            else -> false
                        }
                else -> false
            }

        val terminoOk = r.terminoVezes == null || r.terminoVezes > 0

        if (!tipoOk || !terminoOk) {
            Log.e(TAG, "REGRA DE RECORRÊNCIA INVÁLIDA: $r")
        }

        return tipoOk && terminoOk
    }

    private fun JSONObject.optStringOuNull(chave: String): String? =
        if (has(chave) && !isNull(chave)) getString(chave) else null

    private fun JSONArray?.paraConjunto(): Set<Int> =
        if (this == null) emptySet()
        else (0 until length()).map { getInt(it) }.toSet()

    private fun zona(): ZoneId = ZoneId.systemDefault()


    /*
     * ============================================================
     * PERMISSÃO DE ALARME EXATO
     * ============================================================
     */

    fun podeAgendarExato(context: Context): Boolean {

        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) {
            return true
        }

        val alarmManager =
            context.getSystemService(Context.ALARM_SERVICE) as AlarmManager

        return alarmManager.canScheduleExactAlarms()
    }


    /*
     * ============================================================
     * CRIAR ALARME (chamado pelo JS)
     * ============================================================
     *
     * Calcula a primeira ocorrência a partir da regra e agenda.
     * Retorna o horário agendado, ou null se não foi possível
     * (regra inválida, horário no passado, sem permissão...).
     */
    fun criar(
        context: Context,
        inicio: Long,
        idAlarme: String,
        titulo: String,
        tipo: String,
        recorrenciaJson: String,
        config: ConfigAlarme
    ): Long? {

        val regra = lerRegra(recorrenciaJson) ?: return null

        val primeira =
            Recorrencia.primeira(
                regra = regra,
                inicio = inicio,
                agora = System.currentTimeMillis(),
                zona = zona()
            )

        if (primeira == null) {
            Log.e(TAG, "NENHUMA OCORRÊNCIA FUTURA: id=$idAlarme regra=$recorrenciaJson")
            return null
        }

        val dados =
            DadosAlarme(
                idAlarme = idAlarme,
                timestamp = primeira,
                titulo = titulo,
                tipo = tipo,
                recorrenciaJson = recorrenciaJson,
                inicio = inicio,
                config = config
            )

        return if (agendar(context, dados)) primeira else null
    }


    /*
     * ============================================================
     * TROCAR SOM / VOLUME / VIBRAÇÃO
     * ============================================================
     *
     * Não mexe no agendamento (a contagem de "vezes" continua).
     * Retorna false se o alarme não está ativo.
     */
    fun atualizarConfig(
        context: Context,
        idAlarme: String,
        config: ConfigAlarme
    ): Boolean {

        val dados = obterDados(context, idAlarme) ?: return false

        salvarDados(context, dados.copy(config = config))

        return true
    }


    /*
     * ============================================================
     * PRÓXIMA OCORRÊNCIA (após um disparo)
     * ============================================================
     *
     * Chamado pelo AlarmReceiver. Agenda a próxima ocorrência ou,
     * se a recorrência terminou, remove o alarme.
     */
    fun avancar(
        context: Context,
        dados: DadosAlarme
    ): Long? {

        /* Um adiamento não conta como nova ocorrência. */
        val disparos =
            if (dados.adiado) dados.disparos else dados.disparos + 1

        val proxima =
            calcularProxima(
                context,
                dados,
                depoisDe = maxOf(System.currentTimeMillis(), dados.timestamp),
                disparos = disparos
            )

        if (proxima == null) {
            removerDados(context, dados.idAlarme)
            Log.d(TAG, "ALARME ENCERRADO (sem próximas ocorrências): id=${dados.idAlarme}")
            return null
        }

        val agendado =
            agendar(
                context,
                dados.copy(
                    timestamp = proxima,
                    disparos = disparos,
                    adiado = false
                )
            )

        return if (agendado) proxima else null
    }


    /*
     * ============================================================
     * PULAR A PRÓXIMA OCORRÊNCIA
     * ============================================================
     *
     * Pula só a próxima ocorrência; o alarme continua ativo.
     * Ocorrência pulada não conta para o término por vezes.
     *
     * Retorna o novo horário, ou null se não há outra ocorrência
     * (nesse caso o alarme é encerrado).
     */
    fun pularProxima(
        context: Context,
        idAlarme: String
    ): Long? {

        val dados = obterDados(context, idAlarme) ?: return null

        /* Evento da agenda: quem manda é a agenda. */
        if (Agenda.eDaAgenda(idAlarme)) return dados.timestamp

        val agora = System.currentTimeMillis()

        /*
         * Pulando um adiamento: volta para a próxima ocorrência
         * normal depois de agora.
         */
        val depoisDe =
            if (dados.adiado) agora else maxOf(agora, dados.timestamp)

        val proxima =
            calcularProxima(context, dados, depoisDe, dados.disparos)

        if (proxima == null) {
            cancelar(context, idAlarme)
            Log.d(TAG, "PULAR: NÃO HÁ OUTRA OCORRÊNCIA, ALARME ENCERRADO: id=$idAlarme")
            return null
        }

        Log.d(TAG, "PULAR: id=$idAlarme de=${dados.timestamp} para=$proxima")

        return if (agendar(context, dados.copy(timestamp = proxima, adiado = false))) {
            proxima
        } else {
            null
        }
    }


    /*
     * ============================================================
     * ADIAR ("SONECA")
     * ============================================================
     *
     * Adia só a ocorrência atual. Depois que o adiamento tocar,
     * a recorrência continua normalmente pelo calendário da regra.
     */
    fun adiar(
        context: Context,
        idAlarme: String,
        titulo: String,
        tipo: String,
        minutos: Int
    ): Boolean {

        Log.d(TAG, "ADIANDO ALARME: id=$idAlarme minutos=$minutos")

        if (minutos <= 0) {
            Log.e(TAG, "MINUTOS INVÁLIDOS PARA ADIAMENTO: $minutos")
            return false
        }

        val novoTimestamp =
            System.currentTimeMillis() + minutos * 60_000L

        /*
         * Alarme único já teve os dados removidos ao disparar:
         * recriamos como único.
         */
        val base =
            obterDados(context, idAlarme)
                ?: DadosAlarme(
                    idAlarme = idAlarme,
                    timestamp = novoTimestamp,
                    titulo = titulo,
                    tipo = tipo,
                    recorrenciaJson = RECORRENCIA_UNICA,
                    inicio = novoTimestamp
                )

        return agendar(
            context,
            base.copy(timestamp = novoTimestamp, adiado = true)
        )
    }


    /*
     * ============================================================
     * CANCELAR
     * ============================================================
     */

    fun cancelar(
        context: Context,
        idAlarme: String
    ): Boolean {

        Log.d(TAG, "CANCELANDO ALARME: id=$idAlarme")

        val alarmManager =
            context.getSystemService(Context.ALARM_SERVICE) as AlarmManager

        return try {

            val pendingIntent =
                criarPendingIntentDisparo(context, idAlarme)

            alarmManager.cancel(pendingIntent)
            pendingIntent.cancel()

            /*
             * Sem dados salvos, um disparo que já estivesse a caminho
             * é ignorado pelo AlarmReceiver.
             */
            removerDados(context, idAlarme)

            /*
             * Uma ocorrência pendente NÃO é afetada aqui (editar uma
             * tarefa não apaga o que falta confirmar). Ao excluir a
             * tarefa, o JS chama Ocorrencias.descartarPendentes.
             */

            Log.d(TAG, "ALARME CANCELADO COM SUCESSO: id=$idAlarme")

            true

        } catch (e: Exception) {
            Log.e(TAG, "ERRO AO CANCELAR ALARME: id=$idAlarme", e)
            false
        }
    }


    /*
     * ============================================================
     * REAGENDAR TODOS (BOOT / FUSO / PERMISSÃO)
     * ============================================================
     *
     * - adiamento ainda no futuro: mantém;
     * - único no futuro: mantém;
     * - único que passou (celular desligado): toca em ~10 s;
     * - recorrente: recalcula a próxima ocorrência a partir de
     *   agora (corrige troca de fuso e pula as perdidas).
     */
    fun reagendarTodos(context: Context) {

        val agora = System.currentTimeMillis()
        val todos = listarDados(context)

        Log.d(TAG, "REAGENDANDO ${todos.size} ALARME(S)")

        todos.forEachIndexed { indice, dados ->

            val atrasado = agora + 10_000L + indice * 1_000L

            val regra =
                if (Agenda.eDaAgenda(dados.idAlarme)) null
                else lerRegra(dados.recorrenciaJson)

            val timestamp: Long? =
                when {
                    dados.adiado ->
                        if (dados.timestamp > agora) dados.timestamp else atrasado

                    Agenda.eDaAgenda(dados.idAlarme) ->
                        calcularProxima(context, dados, agora, dados.disparos)

                    regra == null || regra.tipo == "unica" ->
                        if (dados.timestamp > agora) dados.timestamp else atrasado

                    else ->
                        Recorrencia.proxima(
                            regra = regra,
                            depoisDe = agora,
                            inicio = dados.inicio,
                            disparos = dados.disparos,
                            zona = zona()
                        )
                }

            if (timestamp == null) {
                removerDados(context, dados.idAlarme)
            } else {
                agendar(context, dados.copy(timestamp = timestamp))
            }
        }
    }


    /*
     * ============================================================
     * PREVISÃO (alarmes que vão tocar num período)
     * ============================================================
     *
     * Todos os alarmes ativos (do app e da agenda) com horário
     * entre `de` e `ate`. Recorrentes aparecem uma vez por
     * ocorrência (ex.: intervalo de 1 h = vários no dia).
     */
    fun previsao(
        context: Context,
        de: Long,
        ate: Long,
        limitePorAlarme: Int = 1_500
    ): List<Map<String, Any?>> {

        val lista = mutableListOf<Map<String, Any?>>()

        for (dados in listarDados(context)) {
            percorrer(context, dados, de, ate, limitePorAlarme) { horario, adiado ->
                lista.add(
                    mapOf(
                        "idTarefa" to dados.idAlarme,
                        "titulo" to dados.titulo,
                        "origem" to if (Agenda.eDaAgenda(dados.idAlarme)) "agenda" else "app",
                        "horario" to java.time.Instant.ofEpochMilli(horario).toString(),
                        "adiado" to adiado
                    )
                )
            }
        }

        return lista.sortedBy { it["horario"] as String }
    }

    /*
     * Quantos alarmes de cada tarefa tocam em cada dia (fuso local),
     * para o calendário: { "2026-12-02": { "idTarefa": 3, ... }, ... }.
     */
    fun previsaoPorDia(
        context: Context,
        de: Long,
        ate: Long
    ): Map<String, Map<String, Int>> {

        val contagem = sortedMapOf<String, MutableMap<String, Int>>()
        val zona = zona()

        for (dados in listarDados(context)) {
            percorrer(context, dados, de, ate, 50_000) { horario, _ ->
                val dia =
                    java.time.Instant.ofEpochMilli(horario).atZone(zona).toLocalDate().toString()
                val doDia = contagem.getOrPut(dia) { mutableMapOf() }
                doDia[dados.idAlarme] = (doDia[dados.idAlarme] ?: 0) + 1
            }
        }

        return contagem
    }

    /*
     * Percorre os horários de um alarme entre `de` e `ate`.
     * Recorrentes: uma vez por ocorrência.
     */
    private fun percorrer(
        context: Context,
        dados: DadosAlarme,
        de: Long,
        ate: Long,
        limite: Int,
        cada: (horario: Long, adiado: Boolean) -> Unit
    ) {
        var horario: Long? = dados.timestamp
        var disparos = dados.disparos
        var primeiro = true
        var n = 0
        var voltas = 0

        while (horario != null && horario <= ate && n < limite && voltas++ < limite * 2) {

            if (horario >= de) {
                cada(horario, primeiro && dados.adiado)
                n++
            }

            /* Um adiamento não conta como ocorrência. */
            if (!(primeiro && dados.adiado)) disparos++
            primeiro = false

            horario = calcularProxima(context, dados, horario, disparos)
        }
    }


    /*
     * Próximo disparo depois de `depoisDe`: pela regra de
     * recorrência ou, para eventos da agenda, pela própria agenda.
     */
    private fun calcularProxima(
        context: Context,
        dados: DadosAlarme,
        depoisDe: Long,
        disparos: Int
    ): Long? {

        if (Agenda.eDaAgenda(dados.idAlarme)) {
            return Agenda.proximoAlarme(
                context,
                dados.idAlarme.removePrefix(Agenda.PREFIXO),
                depoisDe
            )
        }

        return lerRegra(dados.recorrenciaJson)?.let {
            Recorrencia.proxima(
                regra = it,
                depoisDe = depoisDe,
                inicio = dados.inicio,
                disparos = disparos,
                zona = zona()
            )
        }
    }


    /*
     * ============================================================
     * AGENDAMENTO NO SISTEMA
     * ============================================================
     */

    fun agendar(
        context: Context,
        dados: DadosAlarme
    ): Boolean {

        Log.d(TAG, "AGENDANDO ALARME: ${dados.paraJson()}")

        if (!podeAgendarExato(context)) {
            Log.e(TAG, "SEM PERMISSÃO DE ALARME EXATO: id=${dados.idAlarme}")
            return false
        }

        val alarmManager =
            context.getSystemService(Context.ALARM_SERVICE) as AlarmManager

        return try {

            /*
             * setAlarmClock: horário exato mesmo em modo Doze e
             * ícone de alarme na barra de status.
             */
            alarmManager.setAlarmClock(
                AlarmManager.AlarmClockInfo(
                    dados.timestamp,
                    criarIntentAbrirApp(context)
                ),
                criarPendingIntentDisparo(context, dados.idAlarme)
            )

            salvarDados(context, dados)

            Log.d(TAG, "ALARME AGENDADO COM SUCESSO: id=${dados.idAlarme}")

            true

        } catch (e: SecurityException) {
            Log.e(TAG, "ERRO DE PERMISSÃO AO AGENDAR: id=${dados.idAlarme}", e)
            false

        } catch (e: Exception) {
            Log.e(TAG, "ERRO AO AGENDAR ALARME: id=${dados.idAlarme}", e)
            false
        }
    }


    /*
     * ============================================================
     * PERSISTÊNCIA
     * ============================================================
     */

    fun obterDados(
        context: Context,
        idAlarme: String
    ): DadosAlarme? {

        val json =
            prefs(context).getString(idAlarme, null)
                ?: return null

        return DadosAlarme.deJson(json)
    }

    fun removerDados(
        context: Context,
        idAlarme: String
    ) {
        prefs(context).edit().remove(idAlarme).apply()
    }

    private fun salvarDados(
        context: Context,
        dados: DadosAlarme
    ) {
        prefs(context).edit()
            .putString(dados.idAlarme, dados.paraJson())
            .apply()
    }

    private fun listarDados(context: Context): List<DadosAlarme> =
        prefs(context).all.values
            .mapNotNull { (it as? String)?.let(DadosAlarme::deJson) }

    private fun prefs(context: Context) =
        context.getSharedPreferences(PREFS_DADOS, Context.MODE_PRIVATE)


    /*
     * ============================================================
     * INTENTS
     * ============================================================
     */

    /*
     * O Intent de disparo leva somente o ID. Os demais dados são
     * lidos do armazenamento no momento do disparo.
     *
     * O mesmo Intent/requestCode é usado para agendar e cancelar.
     */
    private fun criarPendingIntentDisparo(
        context: Context,
        idAlarme: String
    ): PendingIntent {

        val intent =
            Intent(context, AlarmReceiver::class.java).apply {
                putExtra(EXTRA_ID_ALARME, idAlarme)
            }

        return PendingIntent.getBroadcast(
            context,
            idAlarme.hashCode(),
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or
                PendingIntent.FLAG_IMMUTABLE
        )
    }

    /*
     * Abre o app quando o usuário toca no ícone de alarme da
     * barra de status / relógio.
     */
    private fun criarIntentAbrirApp(context: Context): PendingIntent? {

        val intent =
            context.packageManager
                .getLaunchIntentForPackage(context.packageName)
                ?: return null

        return PendingIntent.getActivity(
            context,
            0,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or
                PendingIntent.FLAG_IMMUTABLE
        )
    }
}
