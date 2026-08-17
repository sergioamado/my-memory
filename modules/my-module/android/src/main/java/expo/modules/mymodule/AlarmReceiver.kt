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
            intent.getStringExtra("idAlarme")
                ?: "desconhecido"

        val tipo =
            intent.getStringExtra("tipo")
                ?: "sem_tipo"

        Log.d(
            "MyMemory",
            "ALARM DISPARADO! ID: $idAlarme, Tipo: $tipo"
        )

        /*
         * Acorda a tela imediatamente.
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
        val activityIntent = Intent(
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

        context.startActivity(activityIntent)
    }
}