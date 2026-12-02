package expo.modules.mymodule

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.net.Uri
import android.util.Log
import com.google.android.gms.auth.api.identity.AuthorizationRequest
import com.google.android.gms.auth.api.identity.Identity
import com.google.android.gms.common.api.Scope
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder

/*
 * ============================================================
 * GOOGLE DRIVE (fotos de comprovação)
 * ============================================================
 *
 * Autorização: Google Identity AuthorizationClient, escopo
 * drive.file (o app só enxerga os arquivos que ele mesmo criou).
 * Não precisa de biblioteca de login: o Google Cloud reconhece o
 * app pelo pacote + SHA-1 do certificado.
 *
 * Organização: MyMemory / <título da tarefa> / <arquivo>.jpg
 * Os IDs das pastas ficam guardados para não procurar sempre.
 */
object Drive {

    private const val TAG = "MyMemory"

    const val ESCOPO = "https://www.googleapis.com/auth/drive.file"
    const val REQUEST_AUTORIZACAO = 47_211

    private const val PREFS = "MyMemoryDrive"
    private const val PASTA_RAIZ = "MyMemory"
    private const val MIME_PASTA = "application/vnd.google-apps.folder"

    class TokenInvalido : Exception("TOKEN_INVALIDO")


    /*
     * ------------------------------------------------------------
     * AUTORIZAÇÃO
     * ------------------------------------------------------------
     *
     * onToken(token): já autorizado (sem tela).
     * onPrecisaTela(intentSender): o usuário precisa escolher a
     *   conta / aceitar (só quando interativo).
     */
    fun autorizar(
        activityOuContexto: Context,
        onToken: (String?) -> Unit,
        onPrecisaTela: (android.content.IntentSender) -> Unit,
        onErro: (Exception) -> Unit
    ) {
        val pedido =
            AuthorizationRequest.builder()
                .setRequestedScopes(listOf(Scope(ESCOPO)))
                .build()

        val cliente =
            if (activityOuContexto is Activity) Identity.getAuthorizationClient(activityOuContexto)
            else Identity.getAuthorizationClient(activityOuContexto)

        cliente.authorize(pedido)
            .addOnSuccessListener { resultado ->
                if (resultado.hasResolution()) {
                    val pi = resultado.pendingIntent
                    if (pi != null) onPrecisaTela(pi.intentSender) else onToken(null)
                } else {
                    onToken(resultado.accessToken)
                }
            }
            .addOnFailureListener { onErro(it) }
    }

    /*
     * Resultado da tela de consentimento.
     * Token, null (usuário cancelou) ou erro com a explicação.
     */
    class ErroAutorizacao(mensagem: String) : Exception(mensagem)

    fun tokenDoResultado(activity: Activity, data: Intent?): String? {
        if (data == null) return null

        return try {
            Identity.getAuthorizationClient(activity)
                .getAuthorizationResultFromIntent(data)
                .accessToken
        } catch (e: com.google.android.gms.common.api.ApiException) {
            Log.e(TAG, "DRIVE: AUTORIZAÇÃO FALHOU: ${e.statusCode} ${e.message}", e)

            /* 16 = CANCELED: o usuário fechou a tela. */
            if (e.statusCode == com.google.android.gms.common.api.CommonStatusCodes.CANCELED) {
                return null
            }

            throw ErroAutorizacao(
                if (e.message?.contains("UNREGISTERED_ON_API_CONSOLE") == true ||
                    e.statusCode == com.google.android.gms.common.api.CommonStatusCodes.DEVELOPER_ERROR
                ) {
                    "O app não está registrado no Google Cloud (UNREGISTERED_ON_API_CONSOLE). " +
                        "Confira o cliente OAuth Android: pacote com.anonymous.mymemory e o SHA-1 " +
                        "da chave que assinou o app. Depois de criar, pode levar alguns minutos."
                } else {
                    "Erro ${e.statusCode}: ${e.message}"
                }
            )
        }
    }


    /*
     * ------------------------------------------------------------
     * REDE
     * ------------------------------------------------------------
     */
    fun estaNoWifi(context: Context): Boolean {
        val cm = context.getSystemService(ConnectivityManager::class.java)
        val caps = cm.getNetworkCapabilities(cm.activeNetwork) ?: return false
        return caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET) &&
            caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_NOT_METERED)
    }

    fun temInternet(context: Context): Boolean {
        val cm = context.getSystemService(ConnectivityManager::class.java)
        val caps = cm.getNetworkCapabilities(cm.activeNetwork) ?: return false
        return caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
    }


    /*
     * ------------------------------------------------------------
     * ENVIO
     * ------------------------------------------------------------
     *
     * Retorna o ID do arquivo no Drive. Lança TokenInvalido (401),
     * para o JS pedir um token novo.
     */
    fun enviarFoto(
        context: Context,
        token: String,
        nomeTarefa: String,
        nomeArquivo: String,
        uriArquivo: String
    ): String {

        val raiz = pasta(context, token, PASTA_RAIZ, null)
        val daTarefa = pasta(context, token, nomeTarefa.ifBlank { "Tarefa" }, raiz)

        val bytes = lerArquivo(context, uriArquivo)

        return try {
            enviarMultipart(token, daTarefa, nomeArquivo, bytes)
        } catch (e: PastaSumiu) {
            /* Usuário apagou a pasta no Drive: esquece o cache e tenta de novo. */
            limparCachePastas(context)
            val r = pasta(context, token, PASTA_RAIZ, null)
            val p = pasta(context, token, nomeTarefa.ifBlank { "Tarefa" }, r)
            enviarMultipart(token, p, nomeArquivo, bytes)
        }
    }


    private class PastaSumiu : Exception()

    /* ID da pasta (cria se não existir). */
    private fun pasta(
        context: Context,
        token: String,
        nome: String,
        pai: String?
    ): String {

        val chave = "${pai ?: "raiz"}/$nome"
        prefs(context).getString(chave, null)?.let { return it }

        val nomeEscapado = nome.replace("\\", "\\\\").replace("'", "\\'")
        val consulta =
            "name = '$nomeEscapado' and mimeType = '$MIME_PASTA' and trashed = false" +
                (pai?.let { " and '$it' in parents" } ?: " and 'root' in parents")

        val busca =
            requisicao(
                token,
                "GET",
                "https://www.googleapis.com/drive/v3/files?fields=files(id)&q=" +
                    URLEncoder.encode(consulta, "UTF-8")
            )

        val existente =
            JSONObject(busca).optJSONArray("files")
                ?.takeIf { it.length() > 0 }
                ?.getJSONObject(0)
                ?.getString("id")

        val id =
            existente
                ?: JSONObject(
                    requisicao(
                        token,
                        "POST",
                        "https://www.googleapis.com/drive/v3/files?fields=id",
                        JSONObject().apply {
                            put("name", nome)
                            put("mimeType", MIME_PASTA)
                            pai?.let { put("parents", org.json.JSONArray().put(it)) }
                        }.toString().toByteArray(),
                        "application/json; charset=UTF-8"
                    )
                ).getString("id")

        prefs(context).edit().putString(chave, id).apply()
        return id
    }

    private fun enviarMultipart(
        token: String,
        pastaId: String,
        nomeArquivo: String,
        bytes: ByteArray
    ): String {

        val fronteira = "mymemory${System.currentTimeMillis()}"

        val metadados =
            JSONObject().apply {
                put("name", nomeArquivo)
                put("parents", org.json.JSONArray().put(pastaId))
            }.toString()

        val corpo = ByteArrayOutputStream().apply {
            write("--$fronteira\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n".toByteArray())
            write(metadados.toByteArray())
            write("\r\n--$fronteira\r\nContent-Type: image/jpeg\r\n\r\n".toByteArray())
            write(bytes)
            write("\r\n--$fronteira--\r\n".toByteArray())
        }.toByteArray()

        val resposta =
            try {
                requisicao(
                    token,
                    "POST",
                    "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id",
                    corpo,
                    "multipart/related; boundary=$fronteira"
                )
            } catch (e: ErroHttp) {
                if (e.codigo == 404) throw PastaSumiu()
                throw e
            }

        return JSONObject(resposta).getString("id")
    }


    class ErroHttp(val codigo: Int, mensagem: String) : Exception("HTTP $codigo: $mensagem")

    private fun requisicao(
        token: String,
        metodo: String,
        url: String,
        corpo: ByteArray? = null,
        tipo: String? = null
    ): String {

        val conexao = URL(url).openConnection() as HttpURLConnection

        try {
            conexao.requestMethod = metodo
            conexao.connectTimeout = 20_000
            conexao.readTimeout = 60_000
            conexao.setRequestProperty("Authorization", "Bearer $token")

            if (corpo != null) {
                conexao.doOutput = true
                conexao.setRequestProperty("Content-Type", tipo)
                conexao.setFixedLengthStreamingMode(corpo.size)
                conexao.outputStream.use { it.write(corpo) }
            }

            val codigo = conexao.responseCode

            if (codigo == 401) throw TokenInvalido()

            if (codigo !in 200..299) {
                val erro = conexao.errorStream?.bufferedReader()?.use { it.readText() } ?: ""
                Log.e(TAG, "DRIVE: HTTP $codigo em $metodo $url: $erro")
                throw ErroHttp(codigo, erro.take(300))
            }

            return conexao.inputStream.bufferedReader().use { it.readText() }

        } finally {
            conexao.disconnect()
        }
    }

    private fun lerArquivo(context: Context, uri: String): ByteArray =
        context.contentResolver.openInputStream(Uri.parse(uri))?.use { it.readBytes() }
            ?: throw IllegalStateException("Foto não encontrada: $uri")

    fun limparCachePastas(context: Context) {
        prefs(context).edit().clear().apply()
    }

    private fun prefs(context: Context) =
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
}
