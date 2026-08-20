package expo.modules.mymodule

import android.app.Activity
import android.os.Bundle
import android.os.PowerManager
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import android.media.MediaPlayer
import android.view.Gravity
import android.view.WindowManager
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView

class AlarmActivity : Activity() {

    private var wakeLock: PowerManager.WakeLock? = null
    private var mediaPlayer: MediaPlayer? = null
    private var vibrator: Vibrator? = null

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        /*
         * Mostrar sobre a tela bloqueada
         */
        if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.O_MR1) {
            setShowWhenLocked(true)
            setTurnScreenOn(true)
        } else {
            window.addFlags(
                WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or
                    WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON
            )
        }

        window.addFlags(
            WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON
        )

        /*
         * Acorda a tela
         */
        val powerManager =
            getSystemService(POWER_SERVICE) as PowerManager

        wakeLock = powerManager.newWakeLock(
            PowerManager.SCREEN_BRIGHT_WAKE_LOCK or
                PowerManager.ACQUIRE_CAUSES_WAKEUP,
            "MyMemory:AlarmActivityWakeLock"
        )

        wakeLock?.acquire(10 * 60 * 1000L)

        /*
         * Dados do alarme
         */
        val idAlarme =
            intent.getStringExtra("idAlarme")
                ?: "desconhecido"

        val tipo =
            intent.getStringExtra("tipo")
                ?: "sem_tipo"

        /*
         * Interface
         */
        val layout = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER
            setPadding(40, 40, 40, 40)
        }

        val titulo = TextView(this).apply {
            text = "🔔 ALARME"
            textSize = 32f
            gravity = Gravity.CENTER
        }

        val tarefa = TextView(this).apply {
            text = when (tipo.lowercase()) {
                "agua" -> "Beber água"
                "trabalho" -> "Trabalho"
                else -> tipo
            }

            textSize = 28f
            gravity = Gravity.CENTER
            setPadding(0, 40, 0, 20)
        }

        val identificador = TextView(this).apply {
            text = "ID: $idAlarme"
            textSize = 16f
            gravity = Gravity.CENTER
        }

        val parar = Button(this).apply {
            text = "PARAR"
            textSize = 20f

            setOnClickListener {
                pararAlarme()
            }
        }

        val adiar = Button(this).apply {
            text = "ADIAR 10 MIN"
            textSize = 20f

            setOnClickListener {
                adiarAlarme(idAlarme, tipo)
            }
        }

        layout.addView(titulo)
        layout.addView(tarefa)
        layout.addView(identificador)

        layout.addView(
            parar,
            LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).apply {
                setMargins(0, 60, 0, 20)
            }
        )

        layout.addView(
            adiar,
            LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            )
        )

        setContentView(layout)

        /*
         * Inicia som e vibração
         */
        iniciarSom()
        iniciarVibracao()
    }

    private fun iniciarSom() {

        try {

            mediaPlayer = MediaPlayer.create(
                this,
                R.raw.alarm
            )

            mediaPlayer?.isLooping = true

            mediaPlayer?.start()

        } catch (e: Exception) {

            e.printStackTrace()
        }
    }

    private fun iniciarVibracao() {

        vibrator = if (
            android.os.Build.VERSION.SDK_INT >=
            android.os.Build.VERSION_CODES.S
        ) {

            val vibratorManager =
                getSystemService(
                    VIBRATOR_MANAGER_SERVICE
                ) as VibratorManager

            vibratorManager.defaultVibrator

        } else {

            @Suppress("DEPRECATION")
            getSystemService(
                VIBRATOR_SERVICE
            ) as Vibrator
        }

        /*
         * 0 ms = começa imediatamente
         * 800 ms = vibra
         * 400 ms = pausa
         */
        val pattern = longArrayOf(
            0,
            800,
            400,
            800,
            400
        )

        if (
            android.os.Build.VERSION.SDK_INT >=
            android.os.Build.VERSION_CODES.O
        ) {

            val effect =
                VibrationEffect.createWaveform(
                    pattern,
                    0
                )

            vibrator?.vibrate(effect)

        } else {

            @Suppress("DEPRECATION")
            vibrator?.vibrate(pattern, 0)
        }
    }

    private fun pararSom() {

        mediaPlayer?.let {

            if (it.isPlaying) {
                it.stop()
            }

            it.release()
        }

        mediaPlayer = null
    }

    private fun pararVibracao() {

        vibrator?.cancel()
        vibrator = null
    }

    private fun pararAlarme() {

        pararSom()
        pararVibracao()

        wakeLock?.let {

            if (it.isHeld) {
                it.release()
            }
        }

        finish()
    }

    private fun adiarAlarme(
    idAlarme: String,
    tipo: String
) {

    val sucesso =
        AlarmScheduler.adiar(
            this,
            idAlarme,
            tipo,
            10
        )

    if (sucesso) {

        pararAlarme()

    } else {

        android.widget.Toast.makeText(
            this,
            "Não foi possível adiar o alarme",
            android.widget.Toast.LENGTH_LONG
        ).show()
    }
}

    override fun onDestroy() {

        pararSom()
        pararVibracao()

        wakeLock?.let {

            if (it.isHeld) {
                it.release()
            }
        }

        super.onDestroy()
    }
}