package expo.modules.mymodule

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.media.MediaPlayer
import android.os.Build
import android.os.Bundle
import android.os.PowerManager
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import android.view.Gravity
import android.view.WindowManager
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView
import android.widget.Toast
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

class AlarmActivity : Activity() {

    companion object {

        private const val EXTRA_ID = "idAlarme"
        private const val EXTRA_ID_OCORRENCIA = "idOcorrencia"
        private const val EXTRA_TITULO = "titulo"
        private const val EXTRA_TIPO = "tipo"
        private const val EXTRA_CONFIG = "configAlarme"

        fun criarIntent(
            context: Context,
            oc: Ocorrencia
        ): Intent =
            Intent(context, AlarmActivity::class.java).apply {
                putExtra(EXTRA_ID, oc.idAlarme)
                putExtra(EXTRA_ID_OCORRENCIA, oc.id)
                putExtra(EXTRA_TITULO, oc.titulo)
                putExtra(EXTRA_TIPO, oc.tipo)
                putExtra(EXTRA_CONFIG, oc.config.paraJson())
                addFlags(
                    Intent.FLAG_ACTIVITY_NEW_TASK or
                        Intent.FLAG_ACTIVITY_SINGLE_TOP
                )
            }
    }

    private var wakeLock: PowerManager.WakeLock? = null
    private var mediaPlayer: MediaPlayer? = null
    private var pararVolumeCrescente: () -> Unit = {}
    private var vibrator: Vibrator? = null

    private var config = ConfigAlarme.PADRAO

    private var idAlarme = "desconhecido"
    private var idOcorrencia: String? = null
    private var titulo = "Alarme"
    private var tipo = "sem_tipo"

    private lateinit var textoTitulo: TextView
    private lateinit var textoTipo: TextView
    private lateinit var textoHorario: TextView
    private lateinit var textoId: TextView

    /* O usuário já escolheu Silenciar ou Concluí. */
    private var acaoTomada = false


    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        configurarJanela()
        adquirirWakeLock()
        montarTela()

        exibirAlarme(intent)

        iniciarSom()
        iniciarVibracao()
    }


    /*
     * Um novo alarme disparou com esta tela já aberta (singleTop).
     * Atualiza os dados; som e vibração continuam (ou trocam, se
     * a nova tarefa tem outra configuração).
     */
    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)

        val anterior = config

        exibirAlarme(intent)

        if (config != anterior) {
            pararSom()
            pararVibracao()
            iniciarSom()
            iniciarVibracao()
        }
    }


    private fun exibirAlarme(intent: Intent) {

        idAlarme = intent.getStringExtra(EXTRA_ID) ?: "desconhecido"
        idOcorrencia = intent.getStringExtra(EXTRA_ID_OCORRENCIA)
        acaoTomada = false
        titulo = intent.getStringExtra(EXTRA_TITULO) ?: "Alarme"
        tipo = intent.getStringExtra(EXTRA_TIPO) ?: "sem_tipo"
        config = ConfigAlarme.deJson(intent.getStringExtra(EXTRA_CONFIG))

        textoTitulo.text = titulo
        textoTipo.text = tipo
        textoId.text = "ID: $idAlarme"
        textoHorario.text =
            SimpleDateFormat("HH:mm", Locale.getDefault()).format(Date())

        /*
         * A tela assumiu o alarme: remove a notificação (que estava
         * tocando o som em loop) para não tocar em dobro.
         */
        AlarmNotification.cancelar(this, idAlarme)
    }


    /*
     * ============================================================
     * JANELA
     * ============================================================
     */

    private fun configurarJanela() {

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
            setShowWhenLocked(true)
            setTurnScreenOn(true)
        } else {
            @Suppress("DEPRECATION")
            window.addFlags(
                WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or
                    WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON
            )
        }

        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
    }

    private fun adquirirWakeLock() {

        val powerManager =
            getSystemService(POWER_SERVICE) as PowerManager

        @Suppress("DEPRECATION")
        wakeLock =
            powerManager.newWakeLock(
                PowerManager.SCREEN_BRIGHT_WAKE_LOCK or
                    PowerManager.ACQUIRE_CAUSES_WAKEUP,
                "MyMemory:AlarmActivityWakeLock"
            ).apply {
                acquire(10 * 60 * 1000L)
            }
    }


    /*
     * ============================================================
     * INTERFACE
     * ============================================================
     */

    private fun montarTela() {

        val layout =
            LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                gravity = Gravity.CENTER
                setPadding(40, 40, 40, 40)
            }

        fun texto(tamanho: Float, topo: Int = 0, base: Int = 0) =
            TextView(this).apply {
                textSize = tamanho
                gravity = Gravity.CENTER
                setPadding(0, topo, 0, base)
            }

        val cabecalho = texto(32f).apply { text = "🔔 ALARME" }

        textoTitulo = texto(28f, topo = 40, base = 20)
        textoTipo = texto(20f)
        textoHorario = texto(24f, topo = 20, base = 20)
        textoId = texto(14f)

        val concluir =
            Button(this).apply {
                text = "CONCLUÍ"
                textSize = 22f
                setOnClickListener { concluir() }
            }

        val silenciar =
            Button(this).apply {
                text = "SILENCIAR (volta em 5 min)"
                textSize = 18f
                setOnClickListener { silenciar() }
            }

        layout.addView(cabecalho)
        layout.addView(textoTitulo)
        layout.addView(textoTipo)
        layout.addView(textoHorario)
        layout.addView(textoId)

        layout.addView(
            concluir,
            LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).apply { setMargins(0, 60, 0, 20) }
        )

        layout.addView(
            silenciar,
            LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            )
        )

        setContentView(layout)
    }


    /*
     * ============================================================
     * SOM E VIBRAÇÃO
     * ============================================================
     */

    /*
     * USAGE_ALARM: o som segue o volume de ALARME do celular,
     * e não o de mídia. Assim toca mesmo com a mídia no mudo.
     *
     * Som escolhido na tarefa (ou o padrão do app); com volume
     * crescente, começa baixo e chega ao máximo em 30 s.
     */
    private fun iniciarSom() {

        if (mediaPlayer != null) {
            return
        }

        val player = Sons.criarPlayer(this, config.som) ?: return

        try {
            pararVolumeCrescente = Sons.tocar(player, config.volumeCrescente)
            mediaPlayer = player
        } catch (e: Exception) {
            android.util.Log.e("MyMemory", "ERRO AO TOCAR SOM DO ALARME", e)
            player.release()
        }
    }

    private fun iniciarVibracao() {

        if (!config.vibrar) {
            return
        }

        vibrator =
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                (getSystemService(VIBRATOR_MANAGER_SERVICE) as VibratorManager)
                    .defaultVibrator
            } else {
                @Suppress("DEPRECATION")
                getSystemService(VIBRATOR_SERVICE) as Vibrator
            }

        val padrao = longArrayOf(0, 800, 400, 800, 400)

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            vibrator?.vibrate(VibrationEffect.createWaveform(padrao, 0))
        } else {
            @Suppress("DEPRECATION")
            vibrator?.vibrate(padrao, 0)
        }
    }

    private fun pararSom() {
        pararVolumeCrescente()
        pararVolumeCrescente = {}
        mediaPlayer?.let {
            if (it.isPlaying) it.stop()
            it.release()
        }
        mediaPlayer = null
    }

    private fun pararVibracao() {
        vibrator?.cancel()
        vibrator = null
    }

    private fun liberarWakeLock() {
        wakeLock?.let { if (it.isHeld) it.release() }
        wakeLock = null
    }


    /*
     * ============================================================
     * AÇÕES
     * ============================================================
     */

    private fun pararAlarme() {
        pararSom()
        pararVibracao()
        liberarWakeLock()
        finish()
    }

    /*
     * Para de tocar agora. A tarefa continua pendente: volta a
     * tocar em 5 minutos e fica uma notificação fixa.
     */
    private fun silenciar() {
        acaoTomada = true
        idOcorrencia?.let { Ocorrencias.silenciar(this, it) }
        pararAlarme()
    }

    /*
     * Abre o app na tela de confirmação. Até o usuário confirmar
     * lá, a tarefa continua pendente (se ele desistir, o alarme
     * volta em 5 minutos).
     */
    private fun concluir() {
        acaoTomada = true

        val id = idOcorrencia

        if (id != null) {
            Ocorrencias.silenciar(this, id)

            AlarmNotification.intentConfirmar(this, id)?.let {
                try {
                    startActivity(it)
                } catch (e: Exception) {
                    android.util.Log.e("MyMemory", "ERRO AO ABRIR CONFIRMAÇÃO", e)
                    Toast.makeText(this, "Abra o MyMemory para confirmar", Toast.LENGTH_LONG).show()
                }
            }
        }

        pararAlarme()
    }

    override fun onDestroy() {
        /*
         * Fechou a tela sem escolher (ex.: botão voltar): conta
         * como silenciar.
         */
        if (!acaoTomada && isFinishing) {
            idOcorrencia?.let { Ocorrencias.silenciar(this, it) }
        }

        pararSom()
        pararVibracao()
        liberarWakeLock()
        super.onDestroy()
    }
}
