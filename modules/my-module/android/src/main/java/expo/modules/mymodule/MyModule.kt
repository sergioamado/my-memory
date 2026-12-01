
package expo.modules.mymodule

import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import android.util.Log
import java.time.Instant
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class MyModule : Module() {

    override fun definition() = ModuleDefinition {

        Name("MyModule")


        /*
         * 
         * AGENDAR ALARME
         * 
         */

        AsyncFunction("agendarAlarme") {
            timestampISO: String,
            idAlarme: String,
            titulo: String,
            tipo: String,
            recorrente: Boolean,
            tipoRecorrencia: String?,
            intervaloValor: Int?,
            recorrenciaJson: String ->

            val context =
                appContext.reactContext
                    ?: return@AsyncFunction false


            Log.d(
                "MyMemory",
                "MyModule.agendarAlarme: " +
                    "id=$idAlarme " +
                    "timestampISO=$timestampISO " +
                    "recorrente=$recorrente " +
                    "tipoRecorrencia=$tipoRecorrencia " +
                    "intervaloValor=$intervaloValor " +
                    "recorrenciaJson=$recorrenciaJson"
            )


            val timestamp: Long

            try {

                timestamp =
                    Instant.parse(
                        timestampISO
                    ).toEpochMilli()

            } catch (e: Exception) {

                Log.e(
                    "MyMemory",
                    "DATA ISO 8601 INVÁLIDA: $timestampISO",
                    e
                )

                return@AsyncFunction false
            }


            Log.d(
                "MyMemory",
                "TIMESTAMP CONVERTIDO: $timestamp"
            )


            return@AsyncFunction AlarmScheduler.agendar(
                context = context,
                timestamp = timestamp,
                idAlarme = idAlarme,
                titulo = titulo,
                tipo = tipo,
                recorrente = recorrente,
                tipoRecorrencia = tipoRecorrencia,
                intervaloValor = intervaloValor,
                recorrenciaJson = recorrenciaJson
            )
        }


        /*
         * 
         * CANCELAR ALARME
         * 
         */

        AsyncFunction("cancelarAlarme") {
            idAlarme: String ->

            val context =
                appContext.reactContext
                    ?: return@AsyncFunction false


            return@AsyncFunction AlarmScheduler.cancelar(
                context = context,
                idAlarme = idAlarme
            )
        }


        /*
         * 
         * ADIAR ALARME
         * 
         *
         * A API JavaScript continua exatamente igual:
         *
         * adiarAlarme(
         *     idAlarme,
         *     titulo,
         *     tipo,
         *     minutos
         * )
         *
         * A configuração de recorrência é recuperada pelo
         * AlarmScheduler através do armazenamento nativo.
         */

        AsyncFunction("adiarAlarme") {
            idAlarme: String,
            titulo: String,
            tipo: String,
            minutos: Int ->

            val context =
                appContext.reactContext
                    ?: return@AsyncFunction false


            return@AsyncFunction AlarmScheduler.adiar(
                context = context,
                idAlarme = idAlarme,
                titulo = titulo,
                tipo = tipo,
                minutos = minutos
            )
        }


        /*
         *
         * PERMISSÕES
         *
         *
         * A permissão de notificação (POST_NOTIFICATIONS) é pedida
         * pelo JS com PermissionsAndroid. Aqui ficam as permissões
         * especiais, que só podem ser concedidas nas Configurações.
         */

        Function("podeAgendarAlarmeExato") {
            val context =
                appContext.reactContext
                    ?: return@Function false

            return@Function AlarmScheduler.podeAgendarExato(context)
        }

        Function("podeUsarTelaCheia") {
            val context =
                appContext.reactContext
                    ?: return@Function false

            return@Function AlarmNotification.podeUsarTelaCheia(context)
        }

        Function("abrirConfiguracaoAlarmeExato") {
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) {
                return@Function false
            }

            return@Function abrirConfiguracao(
                Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM
            )
        }

        Function("abrirConfiguracaoTelaCheia") {
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
                return@Function false
            }

            return@Function abrirConfiguracao(
                Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT
            )
        }
    }


    /*
     * Abre a tela de Configurações do Android referente a este app.
     */
    private fun abrirConfiguracao(acao: String): Boolean {

        val context =
            appContext.reactContext
                ?: return false

        return try {
            context.startActivity(
                Intent(
                    acao,
                    Uri.parse("package:${context.packageName}")
                ).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            )
            true
        } catch (e: Exception) {
            Log.e("MyMemory", "ERRO AO ABRIR CONFIGURAÇÃO: $acao", e)
            false
        }
    }
}