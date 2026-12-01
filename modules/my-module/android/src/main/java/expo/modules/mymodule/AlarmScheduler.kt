package expo.modules.mymodule

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
import android.util.Log
import org.json.JSONObject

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
 * - o AlarmReceiver ler os dados quando o alarme dispara;
 * - o adiamento manter a recorrência;
 * - o BootReceiver reagendar tudo após reiniciar o celular.
 *
 * Alarme cancelado = alarme sem dados salvos.
 */
object AlarmScheduler {

    private const val TAG = "MyMemory"

    private const val PREFS_DADOS = "MyMemoryAlarmsDados"

    const val EXTRA_ID_ALARME = "idAlarme"


    /*
     * ============================================================
     * MODELO
     * ============================================================
     */

    data class DadosAlarme(
        val idAlarme: String,
        val timestamp: Long,
        val titulo: String,
        val tipo: String,
        val recorrente: Boolean,
        val tipoRecorrencia: String?,
        val intervaloValor: Int?,
        val recorrenciaJson: String
    ) {

        fun paraJson(): String =
            JSONObject().apply {
                put("idAlarme", idAlarme)
                put("timestamp", timestamp)
                put("titulo", titulo)
                put("tipo", tipo)
                put("recorrente", recorrente)
                put("tipoRecorrencia", tipoRecorrencia ?: JSONObject.NULL)
                put("intervaloValor", intervaloValor ?: JSONObject.NULL)
                put("recorrenciaJson", recorrenciaJson)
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
                        recorrente = o.optBoolean("recorrente", false),
                        tipoRecorrencia =
                            if (o.isNull("tipoRecorrencia")) null
                            else o.getString("tipoRecorrencia"),
                        intervaloValor =
                            if (o.isNull("intervaloValor")) null
                            else o.getInt("intervaloValor"),
                        recorrenciaJson = o.optString("recorrenciaJson", "{}")
                    )
                } catch (e: Exception) {
                    Log.e(TAG, "DADOS DO ALARME CORROMPIDOS: $json", e)
                    null
                }
        }
    }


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
     * AGENDAR
     * ============================================================
     */

    fun agendar(
        context: Context,
        timestamp: Long,
        idAlarme: String,
        titulo: String,
        tipo: String,
        recorrente: Boolean = false,
        tipoRecorrencia: String? = null,
        intervaloValor: Int? = null,
        recorrenciaJson: String = "{}"
    ): Boolean =
        agendar(
            context,
            DadosAlarme(
                idAlarme = idAlarme,
                timestamp = timestamp,
                titulo = titulo,
                tipo = tipo,
                recorrente = recorrente,
                tipoRecorrencia = tipoRecorrencia,
                intervaloValor = intervaloValor,
                recorrenciaJson = recorrenciaJson
            )
        )


    fun agendar(
        context: Context,
        dados: DadosAlarme
    ): Boolean {

        Log.d(TAG, "AGENDANDO ALARME: ${dados.paraJson()}")

        if (!podeAgendarExato(context)) {
            Log.e(
                TAG,
                "SEM PERMISSÃO DE ALARME EXATO: id=${dados.idAlarme}"
            )
            return false
        }

        val alarmManager =
            context.getSystemService(Context.ALARM_SERVICE) as AlarmManager

        return try {

            /*
             * setAlarmClock é a API indicada para despertadores:
             *
             * - dispara no horário exato mesmo em modo Doze;
             * - mostra o ícone de alarme na barra de status;
             * - o sistema trata como alarme visível ao usuário.
             */
            val info =
                AlarmManager.AlarmClockInfo(
                    dados.timestamp,
                    criarIntentAbrirApp(context)
                )

            alarmManager.setAlarmClock(
                info,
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
     * ADIAR
     * ============================================================
     *
     * O adiamento afeta somente a ocorrência atual e mantém a
     * configuração de recorrência. A próxima recorrência passa a
     * ser contada a partir do horário adiado.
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
         * Um alarme não recorrente já teve os dados removidos ao
         * disparar, então recriamos com os dados recebidos.
         */
        val base =
            obterDados(context, idAlarme)
                ?: DadosAlarme(
                    idAlarme = idAlarme,
                    timestamp = novoTimestamp,
                    titulo = titulo,
                    tipo = tipo,
                    recorrente = false,
                    tipoRecorrencia = null,
                    intervaloValor = null,
                    recorrenciaJson = "{}"
                )

        return agendar(
            context,
            base.copy(timestamp = novoTimestamp)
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

            AlarmNotification.cancelar(context, idAlarme)

            Log.d(TAG, "ALARME CANCELADO COM SUCESSO: id=$idAlarme")

            true

        } catch (e: Exception) {
            Log.e(TAG, "ERRO AO CANCELAR ALARME: id=$idAlarme", e)
            false
        }
    }


    /*
     * ============================================================
     * PRÓXIMA OCORRÊNCIA
     * ============================================================
     *
     * Calculada a partir do horário AGENDADO (não do horário em que
     * o alarme realmente tocou), para não acumular atrasos.
     *
     * Se houver ocorrências perdidas (ex.: celular desligado), pula
     * direto para a próxima no futuro.
     *
     * Retorna null se o tipo de recorrência não for suportado.
     */

    fun calcularProximaOcorrencia(
        dados: DadosAlarme,
        agora: Long = System.currentTimeMillis()
    ): Long? {

        if (!dados.recorrente) {
            return null
        }

        if (dados.tipoRecorrencia != "intervalo") {
            Log.w(
                TAG,
                "TIPO DE RECORRÊNCIA AINDA NÃO SUPORTADO: " +
                    "${dados.tipoRecorrencia} id=${dados.idAlarme}"
            )
            return null
        }

        val valor = dados.intervaloValor ?: 0

        if (valor <= 0) {
            Log.e(TAG, "INTERVALO INVÁLIDO: $valor id=${dados.idAlarme}")
            return null
        }

        val unidade =
            try {
                JSONObject(dados.recorrenciaJson)
                    .optString("intervaloUnidade", "")
            } catch (e: Exception) {
                ""
            }

        val passo =
            when (unidade) {
                "minutos" -> valor * 60_000L
                "horas" -> valor * 3_600_000L
                else -> {
                    Log.e(
                        TAG,
                        "UNIDADE DE INTERVALO INVÁLIDA: " +
                            "'$unidade' id=${dados.idAlarme}"
                    )
                    return null
                }
            }

        var proximo = dados.timestamp + passo

        if (proximo <= agora) {
            val pulos = (agora - proximo) / passo + 1
            proximo += pulos * passo
        }

        return proximo
    }


    /*
     * ============================================================
     * REAGENDAR TODOS (BOOT / PERMISSÃO CONCEDIDA)
     * ============================================================
     *
     * Regras para alarmes cujo horário já passou:
     *
     * - recorrente: agenda a próxima ocorrência futura;
     * - não recorrente: toca em alguns segundos, para o usuário
     *   não perder a tarefa.
     */

    fun reagendarTodos(context: Context) {

        val agora = System.currentTimeMillis()
        val todos = listarDados(context)

        Log.d(TAG, "REAGENDANDO ${todos.size} ALARME(S)")

        todos.forEachIndexed { indice, dados ->

            val timestamp =
                when {
                    dados.timestamp > agora ->
                        dados.timestamp

                    dados.recorrente ->
                        calcularProximaOcorrencia(dados, agora)
                            ?: (agora + 10_000L + indice * 1_000L)

                    else ->
                        agora + 10_000L + indice * 1_000L
                }

            agendar(context, dados.copy(timestamp = timestamp))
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
     * lidos do armazenamento no momento do disparo, assim sempre
     * refletem a última edição.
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
