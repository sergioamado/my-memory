package expo.modules.mymodule

import android.app.AlarmManager
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.util.Log

/*
 * ============================================================
 * REAGENDAMENTO AUTOMÁTICO
 * ============================================================
 *
 * O Android apaga todos os alarmes do AlarmManager quando o
 * celular reinicia. Este receiver os recria a partir dos dados
 * salvos pelo AlarmScheduler.
 *
 * Também roda quando:
 * - o app é atualizado;
 * - o usuário concede a permissão de alarme exato.
 */
class BootReceiver : BroadcastReceiver() {

    companion object {
        private const val TAG = "MyMemory"
    }

    override fun onReceive(
        context: Context,
        intent: Intent
    ) {

        val acao = intent.action

        Log.d(TAG, "BootReceiver: acao=$acao")

        when (acao) {
            Intent.ACTION_BOOT_COMPLETED,
            Intent.ACTION_MY_PACKAGE_REPLACED,
            AlarmManager.ACTION_SCHEDULE_EXACT_ALARM_PERMISSION_STATE_CHANGED ->
                AlarmScheduler.reagendarTodos(context)
        }
    }
}
