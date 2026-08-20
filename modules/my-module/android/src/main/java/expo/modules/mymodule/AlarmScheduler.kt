package expo.modules.mymodule

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.util.Log

object AlarmScheduler {

    private const val TAG = "MyMemory"

    fun agendar(
    context: Context,
    timestamp: Long,
    idAlarme: String,
    tipo: String,
    recorrente: Boolean = false,
    intervaloRecorrencia: String? = null,
    intervaloMinutos: Int = 0
): Boolean {

        Log.d(
            TAG,
            "AGENDANDO ALARME: " +
                "id=$idAlarme " +
                "tipo=$tipo " +
                "timestamp=$timestamp " +
                "recorrente=$recorrente " +
                "intervalo=$intervaloRecorrencia"
        )

        val alarmManager =
            context.getSystemService(
                Context.ALARM_SERVICE
            ) as AlarmManager

        val intent =
            Intent(
                context,
                AlarmReceiver::class.java
            ).apply {

                putExtra(
                    "idAlarme",
                    idAlarme
                )

                putExtra(
                    "tipo",
                    tipo
                )

                putExtra(
                    "recorrente",
                    recorrente
                )

                putExtra(
                    "intervaloRecorrencia",
                    intervaloRecorrencia
                )
                putExtra(
                    "intervaloMinutos",
                    intervaloMinutos
            )
            }

        val pendingIntent =
            PendingIntent.getBroadcast(
                context,
                idAlarme.hashCode(),
                intent,
                PendingIntent.FLAG_UPDATE_CURRENT or
                    PendingIntent.FLAG_IMMUTABLE
            )

        return try {

            alarmManager.setExactAndAllowWhileIdle(
                AlarmManager.RTC_WAKEUP,
                timestamp,
                pendingIntent
            )

            Log.d(
                TAG,
                "ALARME AGENDADO COM SUCESSO: id=$idAlarme"
            )

            true

        } catch (e: SecurityException) {

            Log.e(
                TAG,
                "ERRO DE PERMISSÃO AO AGENDAR: id=$idAlarme",
                e
            )

            false
        }
    }

    fun adiar(
        context: Context,
        idAlarme: String,
        tipo: String,
        minutos: Int
    ): Boolean {

        Log.d(
            TAG,
            "ADIANDO ALARME: " +
                "id=$idAlarme " +
                "tipo=$tipo " +
                "minutos=$minutos"
        )

        val novoTimestamp =
            System.currentTimeMillis() +
                (minutos * 60L * 1000L)

        Log.d(
            TAG,
            "HORÁRIO ATUAL: ${System.currentTimeMillis()}"
        )

        Log.d(
            TAG,
            "NOVO TIMESTAMP: $novoTimestamp"
        )

        val resultado =
            agendar(
                context,
                novoTimestamp,
                idAlarme,
                tipo
            )

        Log.d(
            TAG,
            "RESULTADO DO ADIAMENTO: $resultado"
        )

        return resultado
    }

    fun cancelar(
        context: Context,
        idAlarme: String
    ): Boolean {

        Log.d(
            TAG,
            "CANCELANDO ALARME: id=$idAlarme"
        )

        val alarmManager =
            context.getSystemService(
                Context.ALARM_SERVICE
            ) as AlarmManager

        val intent =
            Intent(
                context,
                AlarmReceiver::class.java
            )

        val pendingIntent =
            PendingIntent.getBroadcast(
                context,
                idAlarme.hashCode(),
                intent,
                PendingIntent.FLAG_UPDATE_CURRENT or
                    PendingIntent.FLAG_IMMUTABLE
            )

        return try {

            alarmManager.cancel(
                pendingIntent
            )

            pendingIntent.cancel()

            Log.d(
                TAG,
                "ALARME CANCELADO COM SUCESSO: id=$idAlarme"
            )

            true

        } catch (e: Exception) {

            Log.e(
                TAG,
                "ERRO AO CANCELAR ALARME: id=$idAlarme",
                e
            )

            false
        }
    }
}