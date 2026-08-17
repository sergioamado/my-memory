package expo.modules.mymodule

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
import android.provider.Settings
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class MyModule : Module() {

    override fun definition() = ModuleDefinition {
        Name("MyModule")

        AsyncFunction("agendarAlarme") { timestamp: Long, idAlarme: String, tipo: String ->

            val context = appContext.reactContext
                ?: return@AsyncFunction false

            val alarmManager =
                context.getSystemService(Context.ALARM_SERVICE) as AlarmManager

            // Android 12+ exige acesso especial para alarmes exatos
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                if (!alarmManager.canScheduleExactAlarms()) {

                    val intent = Intent(
                        Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM
                    ).apply {
                        data = android.net.Uri.parse(
                            "package:${context.packageName}"
                        )
                        flags = Intent.FLAG_ACTIVITY_NEW_TASK
                    }

                    context.startActivity(intent)

                    return@AsyncFunction false
                }
            }

            val intent = Intent(
                context,
                AlarmReceiver::class.java
            ).apply {
                putExtra("idAlarme", idAlarme)
                putExtra("tipo", tipo)
            }

            val pendingIntent = PendingIntent.getBroadcast(
                context,
                idAlarme.hashCode(),
                intent,
                PendingIntent.FLAG_UPDATE_CURRENT or
                    PendingIntent.FLAG_IMMUTABLE
            )

            return@AsyncFunction try {

                alarmManager.setExactAndAllowWhileIdle(
                    AlarmManager.RTC_WAKEUP,
                    timestamp,
                    pendingIntent
                )

                true

            } catch (e: SecurityException) {

                e.printStackTrace()

                false
            }
        }
    }
}