package expo.modules.mymodule

import android.app.job.JobParameters
import android.app.job.JobService
import android.util.Log

/*
 * Roda quando a agenda do celular muda (ou a cada 6 h) e
 * reconcilia os alarmes, mesmo com o app fechado.
 */
class AgendaJobService : JobService() {

    override fun onStartJob(params: JobParameters): Boolean {

        Thread {
            try {
                Agenda.reconciliar(applicationContext)
            } catch (e: Exception) {
                Log.e("MyMemory", "ERRO NA RECONCILIAÇÃO DA AGENDA", e)
            } finally {
                jobFinished(params, false)

                /* O job de mudança vale uma vez: observa de novo. */
                if (Agenda.eJobDeMudanca(params.jobId)) {
                    Agenda.agendarObservador(applicationContext)
                }
            }
        }.start()

        return true
    }

    override fun onStopJob(params: JobParameters): Boolean = true
}
