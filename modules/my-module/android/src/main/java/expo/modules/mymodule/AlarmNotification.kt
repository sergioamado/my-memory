package expo.modules.mymodule

import android.Manifest
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.media.AudioAttributes
import android.net.Uri
import android.os.Build
import android.util.Log

/*
 * ============================================================
 * NOTIFICAÇÃO DO ALARME (FULL-SCREEN INTENT)
 * ============================================================
 *
 * Desde o Android 10, um BroadcastReceiver não pode abrir uma
 * Activity diretamente quando o app está em segundo plano.
 *
 * O caminho correto é uma notificação com full-screen intent:
 *
 * - tela desligada / bloqueada: o sistema abre a AlarmActivity;
 * - celular em uso: aparece como notificação flutuante, tocando
 *   o som de alarme em loop (FLAG_INSISTENT) até o usuário tocar
 *   nela, o que abre a AlarmActivity.
 *
 * A AlarmActivity cancela a notificação ao abrir e passa a tocar
 * o som ela mesma.
 */
object AlarmNotification {

    private const val TAG = "MyMemory"

    /*
     * As configurações de som de um canal não podem ser alteradas
     * depois de criado. Se mudar o som, troque o ID do canal.
     */
    private const val CANAL_ID = "mymemory_alarmes_v1"


    fun podeNotificar(context: Context): Boolean {

        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) {
            return gerenciador(context).areNotificationsEnabled()
        }

        return context.checkSelfPermission(
            Manifest.permission.POST_NOTIFICATIONS
        ) == PackageManager.PERMISSION_GRANTED
    }

    /*
     * No Android 14+, USE_FULL_SCREEN_INTENT pode ser revogada
     * pelo usuário ou pela Play Store.
     */
    fun podeUsarTelaCheia(context: Context): Boolean {

        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
            return true
        }

        return gerenciador(context).canUseFullScreenIntent()
    }


    fun mostrar(
        context: Context,
        dados: AlarmScheduler.DadosAlarme
    ) {

        criarCanal(context)

        val intentTela =
            AlarmActivity.criarIntent(
                context,
                dados.idAlarme,
                dados.titulo,
                dados.tipo
            )

        val pendingTela =
            PendingIntent.getActivity(
                context,
                dados.idAlarme.hashCode(),
                intentTela,
                PendingIntent.FLAG_UPDATE_CURRENT or
                    PendingIntent.FLAG_IMMUTABLE
            )

        val builder =
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                Notification.Builder(context, CANAL_ID)
            } else {
                @Suppress("DEPRECATION")
                Notification.Builder(context)
                    .setPriority(Notification.PRIORITY_MAX)
                    .setSound(
                        uriSom(context),
                        android.media.AudioManager.STREAM_ALARM
                    )
            }

        val notificacao =
            builder
                .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
                .setContentTitle(dados.titulo)
                .setContentText("Toque para abrir o alarme")
                .setCategory(Notification.CATEGORY_ALARM)
                .setVisibility(Notification.VISIBILITY_PUBLIC)
                .setOngoing(true)
                .setAutoCancel(false)
                .setContentIntent(pendingTela)
                .setFullScreenIntent(pendingTela, true)
                .build()
                .apply {
                    flags = flags or Notification.FLAG_INSISTENT
                }

        if (!podeNotificar(context)) {

            /*
             * Sem permissão de notificação, tenta abrir a tela
             * diretamente. Só funciona com o app em primeiro plano.
             */
            Log.w(
                TAG,
                "SEM PERMISSÃO DE NOTIFICAÇÃO: tentando abrir a tela " +
                    "diretamente. id=${dados.idAlarme}"
            )

            try {
                context.startActivity(intentTela)
            } catch (e: Exception) {
                Log.e(TAG, "ERRO AO ABRIR AlarmActivity", e)
            }

            return
        }

        if (!podeUsarTelaCheia(context)) {
            Log.w(
                TAG,
                "SEM PERMISSÃO DE TELA CHEIA: o alarme aparecerá apenas " +
                    "como notificação. id=${dados.idAlarme}"
            )
        }

        try {
            gerenciador(context).notify(
                idNotificacao(dados.idAlarme),
                notificacao
            )
            Log.d(TAG, "NOTIFICAÇÃO DO ALARME EXIBIDA: id=${dados.idAlarme}")
        } catch (e: SecurityException) {
            Log.e(TAG, "ERRO AO EXIBIR NOTIFICAÇÃO", e)
        }
    }


    fun cancelar(
        context: Context,
        idAlarme: String
    ) {
        gerenciador(context).cancel(idNotificacao(idAlarme))
    }


    private fun criarCanal(context: Context) {

        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
            return
        }

        val gerenciador = gerenciador(context)

        if (gerenciador.getNotificationChannel(CANAL_ID) != null) {
            return
        }

        val canal =
            NotificationChannel(
                CANAL_ID,
                "Alarmes de tarefas",
                NotificationManager.IMPORTANCE_HIGH
            ).apply {

                description = "Alarmes das tarefas do MyMemory"

                lockscreenVisibility = Notification.VISIBILITY_PUBLIC

                setSound(
                    uriSom(context),
                    AudioAttributes.Builder()
                        .setUsage(AudioAttributes.USAGE_ALARM)
                        .setContentType(
                            AudioAttributes.CONTENT_TYPE_SONIFICATION
                        )
                        .build()
                )

                enableVibration(true)
                vibrationPattern = longArrayOf(0, 800, 400, 800, 400)
            }

        gerenciador.createNotificationChannel(canal)
    }


    private fun uriSom(context: Context): Uri =
        Uri.parse(
            "android.resource://${context.packageName}/${R.raw.alarm}"
        )

    private fun idNotificacao(idAlarme: String) =
        idAlarme.hashCode()

    private fun gerenciador(context: Context) =
        context.getSystemService(Context.NOTIFICATION_SERVICE)
            as NotificationManager
}
