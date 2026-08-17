package expo.modules.mymodule

import android.app.Activity
import android.os.Bundle
import android.os.PowerManager
import android.view.Gravity
import android.view.Window
import android.view.WindowManager
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView

class AlarmActivity : Activity() {

    private var wakeLock: PowerManager.WakeLock? = null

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
         * Garante que a tela acorde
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
         * Dados enviados pelo AlarmReceiver
         */
        val idAlarme =
            intent.getStringExtra("idAlarme") ?: "desconhecido"

        val tipo =
            intent.getStringExtra("tipo") ?: "sem_tipo"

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
    }

    private fun pararAlarme() {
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
        /*
         * Por enquanto apenas fecha a tela.
         *
         * Na próxima etapa vamos implementar
         * o reagendamento real para +10 minutos.
         */
        pararAlarme()
    }

    override fun onDestroy() {
        super.onDestroy()

        wakeLock?.let {
            if (it.isHeld) {
                it.release()
            }
        }
    }
}