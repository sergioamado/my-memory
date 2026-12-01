package expo.modules.mymodule

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test
import java.time.LocalDate
import java.time.LocalDateTime
import java.time.LocalTime
import java.time.ZoneId

class RecorrenciaTest {

    private val sp = ZoneId.of("America/Sao_Paulo")

    /* "2026-12-01T07:00" no fuso informado -> epoch millis */
    private fun ms(texto: String, zona: ZoneId = sp): Long =
        LocalDateTime.parse(texto).atZone(zona).toInstant().toEpochMilli()

    private fun hora(h: String) = LocalTime.parse(h)

    private fun proxima(
        regra: Regra,
        depoisDe: String,
        inicio: Long = 0L,
        disparos: Int = 0,
        zona: ZoneId = sp
    ) = Recorrencia.proxima(regra, ms(depoisDe, zona), inicio, disparos, zona)


    /* ---------------- única ---------------- */

    @Test
    fun unicaNoFuturo() {
        val regra = Regra(tipo = "unica")
        val inicio = ms("2026-12-01T10:00")
        assertEquals(inicio, Recorrencia.primeira(regra, inicio, ms("2026-12-01T09:00"), sp))
    }

    @Test
    fun unicaNoPassadoNaoAgenda() {
        val regra = Regra(tipo = "unica")
        assertNull(Recorrencia.primeira(regra, ms("2026-12-01T08:00"), ms("2026-12-01T09:00"), sp))
    }

    @Test
    fun unicaNaoTemProxima() {
        assertNull(proxima(Regra(tipo = "unica"), "2026-12-01T09:00"))
    }


    /* ---------------- diária ---------------- */

    @Test
    fun diariaHojeAindaNaoPassou() {
        val regra = Regra(tipo = "diaria", horario = hora("07:00"))
        assertEquals(ms("2026-12-01T07:00"), proxima(regra, "2026-12-01T06:00"))
    }

    @Test
    fun diariaJaPassouVaiParaAmanha() {
        val regra = Regra(tipo = "diaria", horario = hora("07:00"))
        assertEquals(ms("2026-12-02T07:00"), proxima(regra, "2026-12-01T07:00"))
    }

    @Test
    fun diariaRespeitaInicioFuturo() {
        val regra = Regra(tipo = "diaria", horario = hora("07:00"))
        val inicio = ms("2026-12-10T00:00")
        assertEquals(
            ms("2026-12-10T07:00"),
            Recorrencia.primeira(regra, inicio, ms("2026-12-01T06:00"), sp)
        )
    }

    @Test
    fun diariaNoHorarioDeVeraoInexistenteEmpurraParaFrente() {
        // Berlim, 28/03/2027: 02:00 -> 03:00 (02:30 não existe)
        val berlim = ZoneId.of("Europe/Berlin")
        val regra = Regra(tipo = "diaria", horario = hora("02:30"))
        assertEquals(
            ms("2027-03-28T03:30", berlim),
            proxima(regra, "2027-03-28T00:00", zona = berlim)
        )
    }


    /* ---------------- semanal ---------------- */

    @Test
    fun semanalProximoDiaPermitido() {
        // 01/12/2026 = terça. Seg/Qua/Sex -> quarta 02/12
        val regra = Regra(tipo = "semanal", horario = hora("07:00"), diasSemana = setOf(1, 3, 5))
        assertEquals(ms("2026-12-02T07:00"), proxima(regra, "2026-12-01T06:00"))
    }

    @Test
    fun semanalViraASemana() {
        // sexta 04/12 depois das 07:00 -> segunda 07/12
        val regra = Regra(tipo = "semanal", horario = hora("07:00"), diasSemana = setOf(1, 3, 5))
        assertEquals(ms("2026-12-07T07:00"), proxima(regra, "2026-12-04T08:00"))
    }


    /* ---------------- intervalo ---------------- */

    @Test
    fun intervaloSimplesMantemAAncora() {
        val inicio = ms("2026-12-01T10:00")
        val regra = Regra(tipo = "intervalo", intervaloMs = 3_600_000L)
        // 11:30 -> 12:00 (ancorado em 10:00, não em 11:30)
        assertEquals(ms("2026-12-01T12:00"), proxima(regra, "2026-12-01T11:30", inicio))
    }

    @Test
    fun intervaloSimplesPrimeiraEhOInicio() {
        val inicio = ms("2026-12-01T10:00")
        val regra = Regra(tipo = "intervalo", intervaloMs = 60_000L)
        assertEquals(inicio, Recorrencia.primeira(regra, inicio, ms("2026-12-01T09:59"), sp))
    }

    @Test
    fun intervaloComJanelaDentroDoDia() {
        val regra = Regra(
            tipo = "intervalo",
            intervaloMs = 3_600_000L,
            janela = Janela(hora("08:00"), hora("22:00"))
        )
        assertEquals(ms("2026-12-01T22:00"), proxima(regra, "2026-12-01T21:30"))
    }

    @Test
    fun intervaloComJanelaPassaParaODiaSeguinte() {
        val regra = Regra(
            tipo = "intervalo",
            intervaloMs = 3_600_000L,
            janela = Janela(hora("08:00"), hora("22:00"))
        )
        assertEquals(ms("2026-12-02T08:00"), proxima(regra, "2026-12-01T22:00"))
    }

    @Test
    fun intervaloComJanelaSoNosDiasPermitidos() {
        // sexta 04/12 22:00 -> segunda 07/12 08:00 (seg a sex)
        val regra = Regra(
            tipo = "intervalo",
            intervaloMs = 3_600_000L,
            janela = Janela(hora("08:00"), hora("22:00"), setOf(1, 2, 3, 4, 5))
        )
        assertEquals(ms("2026-12-07T08:00"), proxima(regra, "2026-12-04T22:00"))
    }

    @Test
    fun intervaloComJanelaPassoQueNaoFechaNoFim() {
        // a cada 90 min das 08:00 às 10:00 -> 08:00, 09:30 (11:00 fica fora)
        val regra = Regra(
            tipo = "intervalo",
            intervaloMs = 90 * 60_000L,
            janela = Janela(hora("08:00"), hora("10:00"))
        )
        assertEquals(
            listOf(hora("08:00"), hora("09:30")),
            Recorrencia.horariosDoDia(regra, LocalDate.parse("2026-12-01"))
        )
    }


    /* ---------------- mensal ---------------- */

    @Test
    fun mensalDiaN() {
        val regra = Regra(tipo = "mensal", horario = hora("09:00"), mensal = Mensal("dia", dia = 10))
        assertEquals(ms("2026-12-10T09:00"), proxima(regra, "2026-12-01T00:00"))
    }

    @Test
    fun mensalDia31EmFevereiroVaiParaOUltimoDia() {
        val regra = Regra(tipo = "mensal", horario = hora("09:00"), mensal = Mensal("dia", dia = 31))
        assertEquals(ms("2027-02-28T09:00"), proxima(regra, "2027-02-01T00:00"))
    }

    @Test
    fun mensalPrimeiraSegunda() {
        val regra = Regra(
            tipo = "mensal",
            horario = hora("09:00"),
            mensal = Mensal("posicao", posicao = 1, diaSemana = 1)
        )
        assertEquals(ms("2026-12-07T09:00"), proxima(regra, "2026-12-01T00:00"))
    }

    @Test
    fun mensalUltimaSexta() {
        val regra = Regra(
            tipo = "mensal",
            horario = hora("09:00"),
            mensal = Mensal("posicao", posicao = -1, diaSemana = 5)
        )
        assertEquals(ms("2026-12-25T09:00"), proxima(regra, "2026-12-01T00:00"))
    }


    /* ---------------- término ---------------- */

    @Test
    fun terminoPorVezes() {
        val regra = Regra(tipo = "diaria", horario = hora("07:00"), terminoVezes = 3)
        assertEquals(ms("2026-12-02T07:00"), proxima(regra, "2026-12-01T08:00", disparos = 2))
        assertNull(proxima(regra, "2026-12-01T08:00", disparos = 3))
    }

    @Test
    fun terminoPorDataIncluiOUltimoDia() {
        val regra = Regra(
            tipo = "diaria",
            horario = hora("07:00"),
            terminoAte = LocalDate.parse("2026-12-02")
        )
        assertEquals(ms("2026-12-02T07:00"), proxima(regra, "2026-12-01T08:00"))
        assertNull(proxima(regra, "2026-12-02T08:00"))
    }
}
