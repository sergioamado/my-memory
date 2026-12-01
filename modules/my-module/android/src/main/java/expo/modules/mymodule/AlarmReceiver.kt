package expo.modules.mymodule

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.util.Log
import java.time.Instant

/*
 * ============================================================
 * DISPARO DO ALARME
 * ============================================================
 *
 * 1. Lê os dados do alarme no armazenamento nativo.
 *    Sem dados = alarme cancelado -> ignora.
 * 2. Exibe a notificação de alarme (abre a AlarmActivity).
 * 3. Agenda a próxima ocorrência conforme a regra de
 *    recorrência, ou encerra o alarme se não houver mais.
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

        val proxima =
            AlarmScheduler.avancar(context, dados)

        Log.d(
            TAG,
            "PRÓXIMA OCORRÊNCIA: id=$idAlarme " +
                (proxima?.let { "em ${Instant.ofEpochMilli(it)}" } ?: "nenhuma")
        )
    }
}
