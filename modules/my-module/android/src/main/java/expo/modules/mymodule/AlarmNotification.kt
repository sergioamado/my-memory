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
 * o som ela mesma. Ao silenciar, a notificação vira "pendente"
 * (fixa e silenciosa) até o usuário confirmar a tarefa no app.
 *
 * Uma notificação por tarefa (ID = idAlarme).
 */
object AlarmNotification {

    private const val TAG = "MyMemory"

    /*
     * Som e vibração de um canal não podem ser alterados depois
     * de criado. Por isso há um canal por combinação de som +
     * vibração (criado na primeira vez que for usado).
     */
    private const val PREFIXO_CANAL = "mymemory_alarme_v2_"

    /* Canal único da Fase 1 (só som padrão). Removido. */
    private const val CANAL_ANTIGO_ID = "mymemory_alarmes_v1"
    private const val CANAL_PENDENTES_ID = "mymemory_pendentes_v1"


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


    /*
     * ============================================================
     * ALARME TOCANDO
     * ============================================================
     */
    fun mostrar(
        context: Context,
        oc: Ocorrencia
    ) {

        criarCanais(context)

        val canal = canalDoAlarme(context, oc.config)

        val intentTela =
            AlarmActivity.criarIntent(context, oc)

        val pendingTela =
            PendingIntent.getActivity(
                context,
                oc.idAlarme.hashCode(),
                intentTela,
                PendingIntent.FLAG_UPDATE_CURRENT or
                    PendingIntent.FLAG_IMMUTABLE
            )

        val builder =
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                Notification.Builder(context, canal)
            } else {
                @Suppress("DEPRECATION")
                Notification.Builder(context)
                    .setPriority(Notification.PRIORITY_MAX)
                    .setSound(
                        uriSom(context, oc.config),
                        android.media.AudioManager.STREAM_ALARM
                    )
                    .setVibrate(if (oc.config.vibrar) PADRAO_VIBRACAO else null)
            }

        val notificacao =
            builder
                .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
                .setContentTitle(oc.titulo)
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
                    "diretamente. ocorrencia=${oc.id}"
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
                    "como notificação. ocorrencia=${oc.id}"
            )
        }

        notificar(context, oc.idAlarme, notificacao)

        Log.d(TAG, "NOTIFICAÇÃO DO ALARME EXIBIDA: ocorrencia=${oc.id}")
    }


    /*
     * ============================================================
     * TAREFA PENDENTE (silenciosa, fixa)
     * ============================================================
     *
     * Substitui a notificação do alarme (mesmo ID). Tocar nela abre
     * o app direto na confirmação.
     */
    fun mostrarPendente(
        context: Context,
        oc: Ocorrencia
    ) {

        criarCanais(context)

        val intentApp =
            intentConfirmar(context, oc.id) ?: return

        val pendingApp =
            PendingIntent.getActivity(
                context,
                "confirmar:${oc.idAlarme}".hashCode(),
                intentApp,
                PendingIntent.FLAG_UPDATE_CURRENT or
                    PendingIntent.FLAG_IMMUTABLE
            )

        val builder =
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                Notification.Builder(context, CANAL_PENDENTES_ID)
            } else {
                @Suppress("DEPRECATION")
                Notification.Builder(context)
                    .setPriority(Notification.PRIORITY_LOW)
            }

        val notificacao =
            builder
                .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
                .setContentTitle("Pendente: ${oc.titulo}")
                .setContentText("Toque para confirmar que você fez a tarefa")
                .setCategory(Notification.CATEGORY_REMINDER)
                .setVisibility(Notification.VISIBILITY_PUBLIC)
                .setOngoing(true)
                .setAutoCancel(false)
                .setContentIntent(pendingApp)
                .build()

        notificar(context, oc.idAlarme, notificacao)
    }


    /*
     * Abre o app (MainActivity) com o link
     * mymemory://confirmar?ocorrencia=<id>
     *
     * O React Native entrega o link ao JS via Linking
     * (getInitialURL ou evento "url").
     */
    fun intentConfirmar(
        context: Context,
        idOcorrencia: String
    ): Intent? =
        context.packageManager
            .getLaunchIntentForPackage(context.packageName)
            ?.apply {
                action = Intent.ACTION_VIEW
                data = Uri.parse(
                    "mymemory://confirmar?ocorrencia=${Uri.encode(idOcorrencia)}"
                )
                addFlags(
                    Intent.FLAG_ACTIVITY_NEW_TASK or
                        Intent.FLAG_ACTIVITY_SINGLE_TOP
                )
            }


    private fun notificar(
        context: Context,
        idAlarme: String,
        notificacao: Notification
    ) {
        if (!podeNotificar(context)) {
            return
        }

        try {
            gerenciador(context).notify(idNotificacao(idAlarme), notificacao)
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


    private fun criarCanais(context: Context) {

        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
            return
        }

        val gerenciador = gerenciador(context)

        if (gerenciador.getNotificationChannel(CANAL_PENDENTES_ID) == null) {
            gerenciador.createNotificationChannel(
                NotificationChannel(
                    CANAL_PENDENTES_ID,
                    "Tarefas pendentes",
                    NotificationManager.IMPORTANCE_LOW
                ).apply {
                    description = "Tarefas que tocaram e ainda não foram confirmadas"
                    lockscreenVisibility = Notification.VISIBILITY_PUBLIC
                }
            )
        }

        /* Fase 1 tinha um canal fixo; os de agora são por som. */
        if (gerenciador.getNotificationChannel(CANAL_ANTIGO_ID) != null) {
            gerenciador.deleteNotificationChannel(CANAL_ANTIGO_ID)
        }
    }


    /*
     * Canal com o som e a vibração desta tarefa. Retorna o ID.
     *
     * Este som só toca enquanto o alarme é uma notificação
     * (celular em uso). Na tela do alarme quem toca é a
     * AlarmActivity, que também faz o volume crescente.
     */
    private fun canalDoAlarme(
        context: Context,
        config: ConfigAlarme
    ): String {

        val chave = "${config.som ?: "padrao"}|${config.vibrar}"

        val id =
            PREFIXO_CANAL + Integer.toHexString(chave.hashCode())

        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
            return id
        }

        val gerenciador = gerenciador(context)

        if (gerenciador.getNotificationChannel(id) != null) {
            return id
        }

        val nomeSom =
            if (config.som == null) "som padrão"
            else config.somTitulo ?: "som personalizado"

        val canal =
            NotificationChannel(
                id,
                "Alarme: $nomeSom" + if (config.vibrar) "" else " (sem vibração)",
                NotificationManager.IMPORTANCE_HIGH
            ).apply {

                description = "Alarmes das tarefas do MyMemory"

                lockscreenVisibility = Notification.VISIBILITY_PUBLIC

                setSound(
                    uriSom(context, config),
                    AudioAttributes.Builder()
                        .setUsage(AudioAttributes.USAGE_ALARM)
                        .setContentType(
                            AudioAttributes.CONTENT_TYPE_SONIFICATION
                        )
                        .build()
                )

                enableVibration(config.vibrar)

                if (config.vibrar) {
                    vibrationPattern = PADRAO_VIBRACAO
                }
            }

        gerenciador.createNotificationChannel(canal)

        return id
    }


    private val PADRAO_VIBRACAO = longArrayOf(0, 800, 400, 800, 400)

    private fun uriSom(
        context: Context,
        config: ConfigAlarme
    ): Uri =
        config.som?.let(Uri::parse) ?: Sons.uriPadrao(context)

    private fun idNotificacao(idAlarme: String) =
        idAlarme.hashCode()

    private fun gerenciador(context: Context) =
        context.getSystemService(Context.NOTIFICATION_SERVICE)
            as NotificationManager
}
