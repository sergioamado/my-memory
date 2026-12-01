package expo.modules.mymodule

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.util.Log

/*
 * ============================================================
 * DISPARO DO ALARME
 * ============================================================
 *
 * 1. Lê os dados do alarme no armazenamento nativo.
 *    Sem dados = alarme cancelado -> ignora.
 * 2. Exibe a notificação de alarme (abre a AlarmActivity).
 * 3. Recorrente: agenda a próxima ocorrência.
 *    Não recorrente: remove os dados.
 */
class AlarmReceiver : BroadcastReceiver() {

    companion object {
        private const val TAG = "MyMemory"
    }

    override fun onReceive(
        context: Context,
        intent: Intent
    ) {

        val idAlarme =
            intent.getStringExtra(AlarmScheduler.EXTRA_ID_ALARME)

        Log.d(TAG, "================================================")
        Log.d(TAG, "ALARME DISPARADO: id=$idAlarme")

        if (idAlarme == null) {
            Log.e(TAG, "ALARME SEM ID. IGNORADO.")
            return
        }

        val dados =
            AlarmScheduler.obterDados(context, idAlarme)

        if (dados == null) {
            Log.d(TAG, "ALARME IGNORADO: FOI CANCELADO. id=$idAlarme")
            return
        }

        AlarmNotification.mostrar(context, dados)

        if (!dados.recorrente) {
            AlarmScheduler.removerDados(context, idAlarme)
            Log.d(TAG, "ALARME NÃO RECORRENTE. CONCLUÍDO.")
            return
        }

        val proximo =
            AlarmScheduler.calcularProximaOcorrencia(dados)

        if (proximo == null) {
            AlarmScheduler.removerDados(context, idAlarme)
            Log.e(
                TAG,
                "RECORRÊNCIA NÃO PÔDE SER CALCULADA. " +
                    "ALARME ENCERRADO. id=$idAlarme"
            )
            return
        }

        val agendado =
            AlarmScheduler.agendar(
                context,
                dados.copy(timestamp = proximo)
            )

        Log.d(
            TAG,
            "PRÓXIMA RECORRÊNCIA: id=$idAlarme " +
                "timestamp=$proximo " +
                "iso=${java.time.Instant.ofEpochMilli(proximo)} " +
                "agendado=$agendado"
        )
    }
}
