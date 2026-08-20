package expo.modules.mymodule

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class MyModule : Module() {

    override fun definition() = ModuleDefinition {

        Name("MyModule")

        AsyncFunction("agendarAlarme") {
                timestamp: Long,
                idAlarme: String,
                tipo: String ->

            val context =
                appContext.reactContext
                    ?: return@AsyncFunction false

            AlarmScheduler.agendar(
                context,
                timestamp,
                idAlarme,
                tipo
            )
        }

        AsyncFunction("adiarAlarme") {
                idAlarme: String,
                tipo: String,
                minutos: Int ->

            val context =
                appContext.reactContext
                    ?: return@AsyncFunction false

            AlarmScheduler.adiar(
                context,
                idAlarme,
                tipo,
                minutos
            )
        }

        AsyncFunction("cancelarAlarme") {
                idAlarme: String ->

            val context =
                appContext.reactContext
                    ?: return@AsyncFunction false

            AlarmScheduler.cancelar(
                context,
                idAlarme
            )
        }
         AsyncFunction("adiarAlarme") {
                idAlarme: String,
                tipo: String,
                minutos: Int ->

            val context =
                appContext.reactContext
                    ?: return@AsyncFunction false

            AlarmScheduler.adiar(
                context,
                idAlarme,
                tipo,
                minutos
            )
        }
    }
}