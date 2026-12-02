package expo.modules.mymodule

import android.content.Context
import android.media.AudioAttributes
import android.media.MediaPlayer
import android.media.RingtoneManager
import android.net.Uri
import android.os.Handler
import android.os.Looper
import android.util.Log
import org.json.JSONObject

/*
 * ============================================================
 * CONFIGURAÇÃO DO ALARME (por tarefa)
 * ============================================================
 *
 * JSON vindo do JS (campo `alarme` da tarefa):
 *
 * {
 *   som: null | 'content://...',   // null = som padrão do app
 *   somTitulo: null | 'Nome',
 *   volumeCrescente: false,
 *   vibrar: true,
 *   cor: null | '#RRGGBB',          // aparência da tela do alarme
 *   imagem: null | 'file://...',
 *   icone: null | '💧'
 * }
 */
data class ConfigAlarme(
    val som: String? = null,
    val somTitulo: String? = null,
    val volumeCrescente: Boolean = false,
    val vibrar: Boolean = true,
    val cor: String? = null,
    val imagem: String? = null,
    val icone: String? = null
) {

    fun paraJson(): String =
        JSONObject().apply {
            put("som", som ?: JSONObject.NULL)
            put("somTitulo", somTitulo ?: JSONObject.NULL)
            put("volumeCrescente", volumeCrescente)
            put("vibrar", vibrar)
            put("cor", cor ?: JSONObject.NULL)
            put("imagem", imagem ?: JSONObject.NULL)
            put("icone", icone ?: JSONObject.NULL)
        }.toString()

    companion object {

        val PADRAO = ConfigAlarme()

        fun deJson(json: String?): ConfigAlarme {

            if (json.isNullOrBlank()) {
                return PADRAO
            }

            return try {
                val o = JSONObject(json)

                fun texto(chave: String) =
                    if (o.has(chave) && !o.isNull(chave)) o.getString(chave) else null

                ConfigAlarme(
                    som = texto("som"),
                    somTitulo = texto("somTitulo"),
                    volumeCrescente = o.optBoolean("volumeCrescente", false),
                    vibrar = o.optBoolean("vibrar", true),
                    cor = texto("cor"),
                    imagem = texto("imagem"),
                    icone = texto("icone")
                )
            } catch (e: Exception) {
                Log.e("MyMemory", "CONFIGURAÇÃO DO ALARME INVÁLIDA: $json", e)
                PADRAO
            }
        }
    }
}


/*
 * ============================================================
 * SONS
 * ============================================================
 */
object Sons {

    private const val TAG = "MyMemory"

    /* Volume crescente: de 10% a 100% neste tempo. */
    private const val DURACAO_CRESCENTE_MS = 30_000L
    private const val PASSO_CRESCENTE_MS = 1_000L
    private const val VOLUME_INICIAL = 0.1f


    fun uriPadrao(context: Context): Uri =
        Uri.parse("android.resource://${context.packageName}/${R.raw.alarm}")


    /*
     * Sons de alarme instalados no celular (os mesmos que o
     * relógio do Android oferece).
     */
    fun listar(context: Context): List<Map<String, String>> {

        val lista = mutableListOf<Map<String, String>>()

        try {
            val gerenciador =
                RingtoneManager(context).apply {
                    setType(RingtoneManager.TYPE_ALARM)
                }

            gerenciador.cursor.use { cursor ->
                while (cursor.moveToNext()) {
                    val titulo = cursor.getString(RingtoneManager.TITLE_COLUMN_INDEX)
                    val uri = gerenciador.getRingtoneUri(cursor.position)
                    lista.add(mapOf("titulo" to titulo, "uri" to uri.toString()))
                }
            }
        } catch (e: Exception) {
            Log.e(TAG, "ERRO AO LISTAR SONS DE ALARME", e)
        }

        return lista
    }


    /*
     * MediaPlayer em loop no volume de ALARME do celular.
     * Se o som escolhido não puder ser tocado (apagado, sem
     * acesso...), usa o som padrão do app.
     */
    fun criarPlayer(
        context: Context,
        som: String?
    ): MediaPlayer? {

        val tentativas =
            listOfNotNull(som?.let(Uri::parse), uriPadrao(context))

        for (uri in tentativas) {

            val player = MediaPlayer()

            try {
                player.setAudioAttributes(
                    AudioAttributes.Builder()
                        .setUsage(AudioAttributes.USAGE_ALARM)
                        .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                        .build()
                )
                player.setDataSource(context, uri)
                player.isLooping = true
                player.prepare()
                return player

            } catch (e: Exception) {
                Log.e(TAG, "NÃO FOI POSSÍVEL TOCAR O SOM: $uri", e)
                player.release()
            }
        }

        return null
    }


    /*
     * Começa a tocar. Com volume crescente, sobe de 10% a 100%
     * em 30 s. Retorna a função que interrompe o aumento.
     */
    fun tocar(
        player: MediaPlayer,
        volumeCrescente: Boolean
    ): () -> Unit {

        if (!volumeCrescente) {
            player.setVolume(1f, 1f)
            player.start()
            return {}
        }

        val handler = Handler(Looper.getMainLooper())
        val inicio = System.currentTimeMillis()

        val passo =
            object : Runnable {
                override fun run() {
                    val fracao =
                        ((System.currentTimeMillis() - inicio).toFloat() /
                            DURACAO_CRESCENTE_MS).coerceAtMost(1f)

                    val volume = VOLUME_INICIAL + (1f - VOLUME_INICIAL) * fracao

                    try {
                        player.setVolume(volume, volume)
                    } catch (e: IllegalStateException) {
                        return  /* player já liberado */
                    }

                    if (fracao < 1f) {
                        handler.postDelayed(this, PASSO_CRESCENTE_MS)
                    }
                }
            }

        player.setVolume(VOLUME_INICIAL, VOLUME_INICIAL)
        player.start()
        handler.postDelayed(passo, PASSO_CRESCENTE_MS)

        return { handler.removeCallbacks(passo) }
    }


    /*
     * ============================================================
     * PRÉVIA (escolha do som no app)
     * ============================================================
     */

    private var previa: MediaPlayer? = null
    private var pararCrescentePrevia: () -> Unit = {}

    @Synchronized
    fun tocarPrevia(
        context: Context,
        som: String?,
        volumeCrescente: Boolean
    ): Boolean {

        pararPrevia()

        val player = criarPlayer(context, som) ?: return false

        previa = player
        pararCrescentePrevia = tocar(player, volumeCrescente)

        return true
    }

    @Synchronized
    fun pararPrevia() {

        pararCrescentePrevia()
        pararCrescentePrevia = {}

        previa?.let {
            try {
                if (it.isPlaying) it.stop()
            } catch (_: IllegalStateException) {
            }
            it.release()
        }

        previa = null
    }
}
