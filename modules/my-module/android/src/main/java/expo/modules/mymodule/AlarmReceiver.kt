package expo.modules.mymodule

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.PowerManager
import android.util.Log

class AlarmReceiver : BroadcastReceiver() {

    override fun onReceive(
        context: Context,
        intent: Intent
    ) {

        val idAlarme =
            intent.getStringExtra(
                "idAlarme"
            ) ?: "desconhecido"

        val tipo =
            intent.getStringExtra(
                "tipo"
            ) ?: "sem_tipo"

        val recorrente =
            intent.getBooleanExtra(
                "recorrente",
                false
            )

        val intervalo =
            intent.getStringExtra(
                "intervaloRecorrencia"
            )

        Log.d(
            "MyMemory",
            "ALARM DISPARADO: " +
                "id=$idAlarme " +
                "tipo=$tipo " +
                "recorrente=$recorrente " +
                "intervalo=$intervalo"
        )

        /*
         * Acorda a tela.
         */
        val powerManager =
            context.getSystemService(
                Context.POWER_SERVICE
            ) as PowerManager

        val wakeLock =
            powerManager.newWakeLock(
                PowerManager.SCREEN_BRIGHT_WAKE_LOCK or
                    PowerManager.ACQUIRE_CAUSES_WAKEUP or
                    PowerManager.ON_AFTER_RELEASE,
                "MyMemory:AlarmReceiverWakeLock"
            )

        wakeLock.acquire(5000)

        /*
         * Abre a tela do alarme.
         */
        val activityIntent =
            Intent(
                context,
                AlarmActivity::class.java
            ).apply {

                putExtra(
                    "idAlarme",
                    idAlarme
                )

                putExtra(
                    "tipo",
                    tipo
                )

                addFlags(
                    Intent.FLAG_ACTIVITY_NEW_TASK or
                        Intent.FLAG_ACTIVITY_CLEAR_TOP or
                        Intent.FLAG_ACTIVITY_SINGLE_TOP
                )
            }

        context.startActivity(
            activityIntent
        )

        /*
         * Se for recorrente,
         * agenda somente a próxima ocorrência.
         */
        if (recorrente) {

            when (intervalo) {

                "minutos" -> {

                    val intervaloMinutos =
                        intent.getIntExtra(
                            "intervaloMinutos",
                            0
                        )

                    if (intervaloMinutos > 0) {

                        val proximoTimestamp =
                            System.currentTimeMillis() +
                                (
                                    intervaloMinutos *
                                        60L *
                                        1000L
                                )

                        Log.d(
                            "MyMemory",
                            "PRÓXIMA RECORRÊNCIA: " +
                                "intervalo=${intervaloMinutos}min " +
                                "timestamp=$proximoTimestamp"
                        )

                        AlarmScheduler.agendar(
                            context,
                            proximoTimestamp,
                            idAlarme,
                            tipo,
                            true,
                            "minutos",
                            intervaloMinutos
                        )

                    } else {

                        Log.e(
                            "MyMemory",
                            "INTERVALO DE MINUTOS INVÁLIDO: " +
                                "$intervaloMinutos"
                        )
                    }
                }

                "diaria" -> {

                    val proximoTimestamp =
                        System.currentTimeMillis() +
                            (
                                24L *
                                    60L *
                                    60L *
                                    1000L
                            )

                    Log.d(
                        "MyMemory",
                        "PRÓXIMA OCORRÊNCIA DIÁRIA: " +
                            proximoTimestamp
                    )

                    AlarmScheduler.agendar(
                        context,
                        proximoTimestamp,
                        idAlarme,
                        tipo,
                        true,
                        "diaria"
                    )
                }

                else -> {

                    Log.w(
                        "MyMemory",
                        "TIPO DE RECORRÊNCIA NÃO IMPLEMENTADO: " +
                            intervalo
                    )
                }
            }
        }
    }
}