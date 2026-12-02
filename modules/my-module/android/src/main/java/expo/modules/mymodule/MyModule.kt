
package expo.modules.mymodule

import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import android.util.Log
import java.time.Instant
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class MyModule : Module() {

    /* Autorização do Drive esperando a tela de consentimento. */
    private var autorizacaoPendente: Promise? = null

    override fun definition() = ModuleDefinition {

        Name("MyModule")


        /*
         * GOOGLE DRIVE
         *
         * autorizarDrive(interativo): token de acesso (escopo
         * drive.file) ou null. Interativo = pode mostrar a tela do
         * Google para escolher a conta / aceitar.
         */
        AsyncFunction("autorizarDrive") {
            interativo: Boolean,
            promise: Promise ->

            val activity = appContext.currentActivity
            val context = activity ?: appContext.reactContext

            if (context == null) {
                promise.resolve(null)
                return@AsyncFunction
            }

            Drive.autorizar(
                context,
                onToken = { promise.resolve(it) },
                onPrecisaTela = { remetente ->
                    if (interativo && activity != null) {
                        autorizacaoPendente?.resolve(null)
                        autorizacaoPendente = promise
                        try {
                            activity.startIntentSenderForResult(
                                remetente, Drive.REQUEST_AUTORIZACAO, null, 0, 0, 0
                            )
                        } catch (e: Exception) {
                            autorizacaoPendente = null
                            promise.reject("DRIVE_ERRO", e.message, e)
                        }
                    } else {
                        promise.resolve(null)
                    }
                },
                onErro = { promise.reject("DRIVE_ERRO", it.message ?: "Falha na autorização", it) }
            )
        }

        OnActivityResult { activity, payload ->
            if (payload.requestCode != Drive.REQUEST_AUTORIZACAO) return@OnActivityResult

            val promessa = autorizacaoPendente ?: return@OnActivityResult
            autorizacaoPendente = null

            /*
             * Mesmo com RESULT_CANCELED o Intent pode trazer o erro
             * (ex.: app não registrado no Google Cloud).
             */
            try {
                promessa.resolve(Drive.tokenDoResultado(activity, payload.data))
            } catch (e: Exception) {
                promessa.reject("DRIVE_ERRO", e.message, e)
            }
        }

        /*
         * Envia a foto para MyMemory/<tarefa>/<nomeArquivo>.
         * Retorna o ID no Drive. Erro "TOKEN_INVALIDO" = pedir
         * token novo.
         */
        AsyncFunction("enviarFotoDrive") {
            token: String,
            nomeTarefa: String,
            nomeArquivo: String,
            uriArquivo: String ->

            val context =
                appContext.reactContext
                    ?: throw IllegalStateException("Sem contexto")

            return@AsyncFunction Drive.enviarFoto(context, token, nomeTarefa, nomeArquivo, uriArquivo)
        }

        Function("estaNoWifi") {
            val context = appContext.reactContext ?: return@Function false
            return@Function Drive.estaNoWifi(context)
        }

        Function("temInternet") {
            val context = appContext.reactContext ?: return@Function false
            return@Function Drive.temInternet(context)
        }

        Function("limparCacheDrive") {
            appContext.reactContext?.let { Drive.limparCachePastas(it) }
            return@Function true
        }


        /*
         * 
         * AGENDAR ALARME
         * 
         */

        AsyncFunction("agendarAlarme") {
            inicioISO: String,
            idAlarme: String,
            titulo: String,
            tipo: String,
            recorrenciaJson: String,
            alarmeJson: String? ->

            val context =
                appContext.reactContext
                    ?: return@AsyncFunction null

            Log.d(
                "MyMemory",
                "MyModule.agendarAlarme: id=$idAlarme " +
                    "inicio=$inicioISO recorrencia=$recorrenciaJson"
            )

            val inicio =
                try {
                    Instant.parse(inicioISO).toEpochMilli()
                } catch (e: Exception) {
                    Log.e("MyMemory", "DATA ISO 8601 INVÁLIDA: $inicioISO", e)
                    return@AsyncFunction null
                }

            /*
             * Retorna o horário da primeira ocorrência (ISO 8601),
             * ou null se não foi possível agendar.
             */
            return@AsyncFunction AlarmScheduler.criar(
                context = context,
                inicio = inicio,
                idAlarme = idAlarme,
                titulo = titulo,
                tipo = tipo,
                recorrenciaJson = recorrenciaJson,
                config = ConfigAlarme.deJson(alarmeJson)
            )?.let { Instant.ofEpochMilli(it).toString() }
        }


        /*
         * SOM, VOLUME CRESCENTE E VIBRAÇÃO
         *
         * Troca a configuração sem reagendar. Vale também para a
         * ocorrência pendente. false = alarme não está ativo.
         */
        AsyncFunction("atualizarConfigAlarme") {
            idAlarme: String,
            alarmeJson: String ->

            val context =
                appContext.reactContext
                    ?: return@AsyncFunction false

            val config = ConfigAlarme.deJson(alarmeJson)

            Ocorrencias.atualizarConfig(context, idAlarme, config)

            /* Evento da agenda: guarda para os próximos reagendamentos. */
            if (Agenda.eDaAgenda(idAlarme)) {
                Agenda.salvarConfig(context, idAlarme, config)
            }

            return@AsyncFunction AlarmScheduler.atualizarConfig(context, idAlarme, config)
        }

        /* Sons de alarme do celular: [{ titulo, uri }]. */
        AsyncFunction("listarSonsAlarme") {
            val context =
                appContext.reactContext
                    ?: return@AsyncFunction emptyList<Map<String, String>>()

            return@AsyncFunction Sons.listar(context)
        }

        /* Toca o som para o usuário ouvir antes de escolher. */
        AsyncFunction("tocarPreviaSom") {
            som: String?,
            volumeCrescente: Boolean ->

            val context =
                appContext.reactContext
                    ?: return@AsyncFunction false

            return@AsyncFunction Sons.tocarPrevia(context, som, volumeCrescente)
        }

        Function("pararPreviaSom") {
            Sons.pararPrevia()
        }


        /*
         * AGENDA DO CELULAR (Google Agenda)
         *
         * A permissão READ_CALENDAR é pedida pelo JS.
         */

        Function("podeLerAgenda") {
            val context =
                appContext.reactContext
                    ?: return@Function false

            return@Function Agenda.podeLer(context)
        }

        /* [{ id, nome, conta, cor, visivel, selecionada }] */
        AsyncFunction("listarAgendasCelular") {
            val context =
                appContext.reactContext
                    ?: return@AsyncFunction emptyList<Map<String, Any?>>()

            return@AsyncFunction Agenda.listarAgendas(context)
        }

        /* Escolhe as agendas importadas e reconcilia na hora. */
        AsyncFunction("definirAgendasSelecionadas") {
            ids: List<String> ->

            val context =
                appContext.reactContext
                    ?: return@AsyncFunction false

            return@AsyncFunction Agenda.definirAgendas(context, ids)
        }

        /* Lê a agenda e atualiza os alarmes dos eventos. */
        AsyncFunction("sincronizarAgenda") {
            val context =
                appContext.reactContext
                    ?: return@AsyncFunction false

            val resumo = Agenda.reconciliar(context)
            Agenda.agendarObservador(context)
            return@AsyncFunction resumo
        }


        /*
         * Alarmes (do app e da agenda) que vão tocar entre duas
         * datas ISO 8601: [{ idTarefa, titulo, origem, horario, adiado }].
         */
        AsyncFunction("listarPrevisaoAlarmes") {
            deISO: String,
            ateISO: String ->

            val context =
                appContext.reactContext
                    ?: return@AsyncFunction emptyList<Map<String, Any?>>()

            return@AsyncFunction AlarmScheduler.previsao(
                context,
                Instant.parse(deISO).toEpochMilli(),
                Instant.parse(ateISO).toEpochMilli()
            )
        }

        /* Alarmes por dia e tarefa (fuso local): { 'AAAA-MM-DD': { idTarefa: n } }. */
        AsyncFunction("contarPrevisaoPorDia") {
            deISO: String,
            ateISO: String ->

            val context =
                appContext.reactContext
                    ?: return@AsyncFunction emptyMap<String, Map<String, Int>>()

            return@AsyncFunction AlarmScheduler.previsaoPorDia(
                context,
                Instant.parse(deISO).toEpochMilli(),
                Instant.parse(ateISO).toEpochMilli()
            )
        }

        /* Eventos que viraram tarefa (o JS espelha na lista). */
        AsyncFunction("listarTarefasAgenda") {
            val context =
                appContext.reactContext
                    ?: return@AsyncFunction emptyList<Map<String, Any?>>()

            return@AsyncFunction Agenda.listarTarefas(context)
        }

        /* Desliga / liga o alarme de um evento da agenda. */
        AsyncFunction("definirEventoDesativado") {
            idAlarme: String,
            desativado: Boolean ->

            val context =
                appContext.reactContext
                    ?: return@AsyncFunction false

            return@AsyncFunction Agenda.definirDesativado(context, idAlarme, desativado)
        }


        /*
         * 
         * PULAR A PRÓXIMA OCORRÊNCIA
         * 
         *
         * Retorna o novo horário (ISO 8601), ou null se não há
         * outra ocorrência (o alarme é encerrado).
         */

        AsyncFunction("pularProximaOcorrencia") {
            idAlarme: String ->

            val context =
                appContext.reactContext
                    ?: return@AsyncFunction null

            return@AsyncFunction AlarmScheduler.pularProxima(context, idAlarme)
                ?.let { Instant.ofEpochMilli(it).toString() }
        }


        /*
         * 
         * PRÓXIMA OCORRÊNCIA AGENDADA
         * 
         *
         * ISO 8601, ou null se o alarme não está ativo.
         */

        Function("obterProximaOcorrencia") {
            idAlarme: String ->

            val context =
                appContext.reactContext
                    ?: return@Function null

            return@Function AlarmScheduler.obterDados(context, idAlarme)
                ?.let { Instant.ofEpochMilli(it.timestamp).toString() }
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
         * OCORRÊNCIAS (confirmação da tarefa)
         */

        /*
         * Ocorrências guardadas no nativo, ainda não sincronizadas
         * com o histórico do JS (inclui todas as pendentes).
         */
        Function("obterOcorrencias") {
            val context =
                appContext.reactContext
                    ?: return@Function emptyList<Map<String, Any?>>()

            return@Function Ocorrencias.listar(context).map { it.paraMapa() }
        }

        /*
         * O JS já gravou estas no histórico. Pendentes são mantidas.
         */
        Function("removerOcorrencias") {
            ids: List<String> ->

            val context =
                appContext.reactContext
                    ?: return@Function false

            Ocorrencias.remover(context, ids)
            return@Function true
        }

        /*
         * O usuário confirmou que fez a tarefa. Encerra a insistência.
         * false = a ocorrência não está mais pendente.
         */
        AsyncFunction("confirmarOcorrencia") {
            idOcorrencia: String ->

            val context =
                appContext.reactContext
                    ?: return@AsyncFunction false

            return@AsyncFunction Ocorrencias.confirmar(context, idOcorrencia)
        }

        /*
         * Tarefa excluída: descarta a ocorrência pendente, a
         * insistência e a notificação.
         */
        AsyncFunction("descartarOcorrenciasPendentes") {
            idAlarme: String ->

            val context =
                appContext.reactContext
                    ?: return@AsyncFunction false

            Ocorrencias.descartarPendentes(context, idAlarme)
            return@AsyncFunction true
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