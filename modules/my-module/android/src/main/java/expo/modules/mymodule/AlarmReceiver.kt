package expo.modules.mymodule

import android.app.KeyguardManager
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.PowerManager
import android.util.Log
import android.widget.Toast

class AlarmReceiver : BroadcastReceiver() {

    override fun onReceive(context: Context, intent: Intent) {

        val idAlarme =
            intent.getStringExtra("idAlarme") ?: "desconhecido"

        val tipo =
            intent.getStringExtra("tipo") ?: "sem_tipo"

        Log.d(
            "MyMemory",
            "ALARM DISPARADO! ID: $idAlarme, Tipo: $tipo"
        )

        /*
         * Acorda a tela
         */
        val powerManager =
            context.getSystemService(Context.POWER_SERVICE) as PowerManager

        val wakeLock = powerManager.newWakeLock(
            PowerManager.SCREEN_BRIGHT_WAKE_LOCK or
                PowerManager.ACQUIRE_CAUSES_WAKEUP or
                PowerManager.ON_AFTER_RELEASE,
            "MyMemory:AlarmWakeLock"
        )

        wakeLock.acquire(5000)

        /*
         * Desbloqueio visual do Keyguard.
         * Não remove a segurança do aparelho;
         * apenas permite que a atividade/notificação
         * apareça sobre a tela bloqueada.
         */
        val keyguardManager =
            context.getSystemService(Context.KEYGUARD_SERVICE) as KeyguardManager

        Log.d(
            "MyMemory",
            "Tela bloqueada: ${keyguardManager.isKeyguardLocked}"
        )

        Toast.makeText(
            context,
            "ALARME TOCOU: $idAlarme",
            Toast.LENGTH_LONG
        ).show()
    }
}