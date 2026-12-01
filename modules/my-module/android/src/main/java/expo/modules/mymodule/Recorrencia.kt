package expo.modules.mymodule

import java.time.DayOfWeek
import java.time.Instant
import java.time.LocalDate
import java.time.LocalTime
import java.time.ZoneId
import java.time.temporal.TemporalAdjusters

/*
 * ============================================================
 * REGRAS DE RECORRÊNCIA
 * ============================================================
 *
 * Código puro (sem dependências do Android) para poder ser
 * testado com testes unitários.
 *
 * Dias da semana: 1 = segunda ... 7 = domingo (ISO 8601).
 *
 * Todos os horários ("07:00") são no fuso LOCAL do celular.
 * Assim um alarme diário às 07:00 continua às 07:00 depois de
 * horário de verão ou troca de fuso.
 */

data class Janela(
    val inicio: LocalTime,
    val fim: LocalTime,
    val diasSemana: Set<Int> = emptySet()
)

data class Mensal(
    /* "dia" = todo dia N | "posicao" = ex.: 1ª segunda */
    val modo: String,
    val dia: Int = 1,
    /* 1, 2, 3, 4 ou -1 (última) */
    val posicao: Int = 1,
    val diaSemana: Int = 1
)

data class Regra(
    /* unica | diaria | semanal | intervalo | mensal */
    val tipo: String,
    val horario: LocalTime? = null,
    val diasSemana: Set<Int> = emptySet(),
    val intervaloMs: Long? = null,
    val janela: Janela? = null,
    val mensal: Mensal? = null,
    val terminoAte: LocalDate? = null,
    val terminoVezes: Int? = null
)


object Recorrencia {

    /*
     * Limite de busca dia a dia. Cobre com folga o pior caso
     * (regra mensal "1ª segunda", que se repete em até ~5 semanas).
     */
    private const val MAX_DIAS_BUSCA = 400L


    /*
     * Primeira ocorrência de um alarme recém-criado.
     *
     * "inicio" é o horário a partir do qual o alarme vale. Para
     * "unica" é o próprio horário do alarme; para "intervalo"
     * sem janela é a âncora do intervalo (inicio, inicio + passo,
     * inicio + 2*passo ...).
     */
    fun primeira(
        regra: Regra,
        inicio: Long,
        agora: Long,
        zona: ZoneId
    ): Long? {

        if (regra.tipo == "unica") {
            return if (inicio > agora) inicio else null
        }

        return proxima(
            regra = regra,
            depoisDe = maxOf(agora, inicio - 1),
            inicio = inicio,
            disparos = 0,
            zona = zona
        )
    }


    /*
     * Primeira ocorrência ESTRITAMENTE depois de "depoisDe",
     * respeitando o término. Retorna null quando não há mais
     * ocorrências (alarme encerrado).
     *
     * "disparos" = quantas ocorrências já tocaram (para o
     * término por número de vezes).
     */
    fun proxima(
        regra: Regra,
        depoisDe: Long,
        inicio: Long,
        disparos: Int,
        zona: ZoneId
    ): Long? {

        if (regra.tipo == "unica") {
            return null
        }

        regra.terminoVezes?.let {
            if (disparos >= it) return null
        }

        val limite = maxOf(depoisDe, inicio - 1)

        val candidato =
            if (regra.tipo == "intervalo" && regra.janela == null) {
                proximaIntervaloSimples(regra.intervaloMs ?: return null, limite, inicio)
            } else {
                buscarDiaADia(regra, limite, zona)
            }
                ?: return null

        regra.terminoAte?.let { ate ->
            val dia = Instant.ofEpochMilli(candidato).atZone(zona).toLocalDate()
            if (dia.isAfter(ate)) return null
        }

        return candidato
    }


    /*
     * Intervalo sem janela: inicio + k * passo.
     * Calculado sobre a âncora, então não acumula atraso.
     */
    private fun proximaIntervaloSimples(
        passo: Long,
        limite: Long,
        inicio: Long
    ): Long {

        if (inicio > limite) {
            return inicio
        }

        val k = (limite - inicio) / passo + 1

        return inicio + k * passo
    }


    private fun buscarDiaADia(
        regra: Regra,
        limite: Long,
        zona: ZoneId
    ): Long? {

        val dataInicial =
            Instant.ofEpochMilli(limite).atZone(zona).toLocalDate()

        for (i in 0..MAX_DIAS_BUSCA) {

            val data = dataInicial.plusDays(i)

            for (hora in horariosDoDia(regra, data)) {

                /*
                 * atZone resolve horário de verão: um horário que
                 * "não existe" é empurrado para frente.
                 */
                val ts =
                    data.atTime(hora).atZone(zona).toInstant().toEpochMilli()

                if (ts > limite) {
                    return ts
                }
            }
        }

        return null
    }


    /*
     * Horários (em ordem) em que a regra toca numa data.
     */
    fun horariosDoDia(
        regra: Regra,
        data: LocalDate
    ): List<LocalTime> {

        val diaSemana = data.dayOfWeek.value

        return when (regra.tipo) {

            "diaria" ->
                listOfNotNull(regra.horario)

            "semanal" ->
                if (diaSemana in regra.diasSemana) listOfNotNull(regra.horario)
                else emptyList()

            "mensal" ->
                if (regra.mensal != null && correspondeMensal(regra.mensal, data))
                    listOfNotNull(regra.horario)
                else emptyList()

            "intervalo" ->
                horariosDaJanela(regra, diaSemana)

            else ->
                emptyList()
        }
    }


    private fun horariosDaJanela(
        regra: Regra,
        diaSemana: Int
    ): List<LocalTime> {

        val janela = regra.janela ?: return emptyList()
        val passoMin = ((regra.intervaloMs ?: return emptyList()) / 60_000L).toInt()

        if (passoMin <= 0) {
            return emptyList()
        }

        if (janela.diasSemana.isNotEmpty() && diaSemana !in janela.diasSemana) {
            return emptyList()
        }

        val inicioMin = janela.inicio.hour * 60 + janela.inicio.minute
        val fimMin = janela.fim.hour * 60 + janela.fim.minute

        return (inicioMin..fimMin step passoMin)
            .map { LocalTime.of(it / 60, it % 60) }
    }


    /*
     * Dia N: se o mês não tem o dia N (ex.: 31 em abril),
     * toca no último dia do mês.
     */
    private fun correspondeMensal(
        mensal: Mensal,
        data: LocalDate
    ): Boolean =
        when (mensal.modo) {

            "dia" ->
                data.dayOfMonth == minOf(mensal.dia, data.lengthOfMonth())

            "posicao" ->
                data ==
                    data.with(
                        TemporalAdjusters.dayOfWeekInMonth(
                            mensal.posicao,
                            DayOfWeek.of(mensal.diaSemana)
                        )
                    )

            else ->
                false
        }
}
