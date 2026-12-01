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
 * Dois tipos de disparo:
 *
 * 1. PRINCIPAL (ocorrência da tarefa):
 *    - sem dados salvos = alarme cancelado -> ignora;
 *    - registra a ocorrência (a pendente anterior vira perdida);
 *    - toca o alarme e agenda a insistência (+5 min);
 *    - agenda a próxima ocorrência conforme a recorrência.
 *
 * 2. INSISTÊNCIA (ocorrência ainda não confirmada):
 *    - toca de novo e agenda a próxima insistência.
 */
class AlarmReceiver : BroadcastReceiver() {

    companion object {
        private const val TAG = "MyMemory"
    }

    override fun onReceive(
        context: Context,
        intent: Intent
    ) {

        Log.d(TAG, "================================================")

        if (intent.action == Ocorrencias.ACAO_INSISTENCIA) {
            tratarInsistencia(context, intent)
        } else {
            tratarDisparo(context, intent)
        }
    }


    private fun tratarDisparo(
        context: Context,
        intent: Intent
    ) {

        val idAlarme =
            intent.getStringExtra(AlarmScheduler.EXTRA_ID_ALARME)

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

        val ocorrencia =
            Ocorrencias.registrarDisparo(context, dados)

        AlarmNotification.mostrar(context, ocorrencia)

        /*
         * Se o usuário ignorar o alarme por completo, ele volta
         * a tocar em 5 minutos.
         */
        Ocorrencias.agendarInsistencia(context, ocorrencia)

        val proxima =
            AlarmScheduler.avancar(context, dados)

        Log.d(
            TAG,
            "PRÓXIMA OCORRÊNCIA: id=$idAlarme " +
                (proxima?.let { "em ${Instant.ofEpochMilli(it)}" } ?: "nenhuma")
        )
    }


    private fun tratarInsistencia(
        context: Context,
        intent: Intent
    ) {

        val idOcorrencia =
            intent.getStringExtra(Ocorrencias.EXTRA_ID_OCORRENCIA)

        Log.d(TAG, "INSISTÊNCIA DISPARADA: ocorrencia=$idOcorrencia")

        val ocorrencia =
            idOcorrencia?.let {
                Ocorrencias.registrarInsistencia(context, it)
            }

        if (ocorrencia == null) {
            Log.d(TAG, "INSISTÊNCIA IGNORADA: ocorrência não está pendente.")
            return
        }

        AlarmNotification.mostrar(context, ocorrencia)
        Ocorrencias.agendarInsistencia(context, ocorrencia)
    }
}
