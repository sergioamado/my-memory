import React from 'react';

import {
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';

import { Text } from './Texto';

import { chaveDia, MESES, useTema } from '../theme';


const INICIAIS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];


/*
 * ============================================================
 * CALENDÁRIO DO MÊS (como no Google Agenda)
 * ============================================================
 *
 * mes: Date (qualquer dia do mês mostrado)
 * marcadores: { 'AAAA-MM-DD': [{ idTarefa, estado }] }
 *   estado: 'previsto' | 'concluida' | 'perdida' | 'pendente'
 * mapa: { idTarefa: tarefa } — cada ponto usa a cor da tarefa.
 * selecionado: Date
 *
 * Ponto cheio = vai tocar ou concluída; anel = perdida ou pendente.
 */
const MAX_PONTOS = 4;

export default function CalendarioMes({ mes, marcadores, mapa = {}, selecionado, onSelecionar, onMudarMes }) {

  const t = useTema();

  const ano = mes.getFullYear();
  const m = mes.getMonth();

  const primeiro = new Date(ano, m, 1);
  const diasNoMes = new Date(ano, m + 1, 0).getDate();

  /* Células: vazios antes do dia 1 (semana começa no domingo). */
  const celulas = [];
  for (let i = 0; i < primeiro.getDay(); i++) celulas.push(null);
  for (let d = 1; d <= diasNoMes; d++) celulas.push(new Date(ano, m, d));
  while (celulas.length % 7 !== 0) celulas.push(null);

  const semanas = [];
  for (let i = 0; i < celulas.length; i += 7) semanas.push(celulas.slice(i, i + 7));

  const hojeChave = chaveDia(new Date());
  const selChave = chaveDia(selecionado);


  return (
    <View>

      <View style={estilos.topo}>
        <TouchableOpacity onPress={() => onMudarMes(-1)} style={estilos.seta} accessibilityLabel="Mês anterior">
          <Text style={[estilos.textoSeta, { color: t.primaria }]}>‹</Text>
        </TouchableOpacity>

        <Text style={[estilos.nomeMes, { color: t.texto }]}>
          {MESES[m][0].toUpperCase() + MESES[m].slice(1)} {ano}
        </Text>

        <TouchableOpacity onPress={() => onMudarMes(1)} style={estilos.seta} accessibilityLabel="Próximo mês">
          <Text style={[estilos.textoSeta, { color: t.primaria }]}>›</Text>
        </TouchableOpacity>
      </View>

      <View style={estilos.semana}>
        {INICIAIS.map((l, i) => (
          <Text key={i} style={[estilos.inicial, { color: t.textoFraco }]}>{l}</Text>
        ))}
      </View>

      {semanas.map((semana, i) => (
        <View key={i} style={estilos.semana}>
          {semana.map((dia, j) => {

            if (!dia) return <View key={j} style={estilos.celula} />;

            const chave = chaveDia(dia);
            const marcas = marcadores[chave] ?? [];
            const ehHoje = chave === hojeChave;
            const ehSel = chave === selChave;

            return (
              <TouchableOpacity
                key={j}
                style={estilos.celula}
                onPress={() => onSelecionar(dia)}
                activeOpacity={0.6}
              >
                {/* Fundo e borda sempre definidos (transparentes quando
                    não usados): no Fabric, o arredondamento não é
                    aplicado se o fundo só aparece depois. */}
                <View
                  style={[
                    estilos.numero,
                    {
                      backgroundColor: ehSel ? t.primaria : 'transparent',
                      borderColor: !ehSel && ehHoje ? t.primaria : 'transparent',
                    },
                  ]}
                >
                  <Text
                    style={{
                      color: ehSel ? t.sobrePrimaria : ehHoje ? t.primaria : t.texto,
                      fontWeight: ehHoje || ehSel ? 'bold' : 'normal',
                      fontSize: 15,
                    }}
                  >
                    {dia.getDate()}
                  </Text>
                </View>

                <View style={estilos.pontos}>
                  {pontosDoDia(marcas, mapa, t).slice(0, MAX_PONTOS).map((p, k) => (
                    <View
                      key={k}
                      style={[
                        estilos.ponto,
                        p.cheio
                          ? { backgroundColor: p.cor, borderColor: p.cor }
                          : { backgroundColor: 'transparent', borderColor: p.cor },
                      ]}
                    />
                  ))}
                  {pontosDoDia(marcas, mapa, t).length > MAX_PONTOS ? (
                    <Text style={[estilos.mais, { color: t.textoSuave }]}>+</Text>
                  ) : null}
                </View>
              </TouchableOpacity>
            );
          })}
        </View>
      ))}

      <View style={estilos.legenda}>
        <Legenda cheio cor={t.textoSuave} texto="vai tocar / concluída" />
        <Legenda cor={t.textoSuave} texto="perdida / pendente" />
        <Text style={{ color: t.textoFraco, fontSize: 12 }}>cor = cor da tarefa (cinza = sem cor)</Text>
      </View>

    </View>
  );
}


/*
 * Pontos de um dia: um por combinação de cor + tipo (cheio = vai
 * tocar/concluída, anel = perdida/pendente). Tarefas com cor própria
 * vêm primeiro; sem cor = cinza neutro (para as coloridas se
 * destacarem).
 */
function pontosDoDia(marcas, mapa, t) {

  const vistos = new Map();

  for (const m of marcas) {
    const tarefa = mapa[m.idTarefa];
    const corPropria = tarefa?.cor ?? tarefa?.corAgenda ?? null;
    const cor = corPropria ?? t.textoFraco;
    const cheio = m.estado === 'previsto' || m.estado === 'concluida';
    const chave = `${cor}|${cheio}`;

    if (!vistos.has(chave)) {
      vistos.set(chave, { cor, cheio, colorida: !!corPropria });
    }
  }

  return [...vistos.values()].sort((a, b) => Number(b.colorida) - Number(a.colorida));
}


function Legenda({ cor, texto, cheio }) {
  const t = useTema();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
      <View style={[estilos.ponto, { borderColor: cor, backgroundColor: cheio ? cor : 'transparent' }]} />
      <Text style={{ color: t.textoSuave, fontSize: 12 }}>{texto}</Text>
    </View>
  );
}


const estilos = StyleSheet.create({

  topo: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },

  seta: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },

  textoSeta: {
    fontSize: 30,
    lineHeight: 32,
  },

  nomeMes: {
    fontSize: 18,
    fontWeight: 'bold',
  },

  semana: {
    flexDirection: 'row',
  },

  inicial: {
    flex: 1,
    textAlign: 'center',
    fontSize: 12,
    fontWeight: 'bold',
    marginBottom: 4,
  },

  celula: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 4,
    minHeight: 50,
  },

  numero: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },

  pontos: {
    flexDirection: 'row',
    gap: 3,
    marginTop: 3,
    height: 8,
    alignItems: 'center',
  },

  ponto: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    borderWidth: 1.5,
  },

  mais: {
    fontSize: 10,
    lineHeight: 8,
    fontWeight: 'bold',
  },

  legenda: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 14,
    marginTop: 8,
  },
});
