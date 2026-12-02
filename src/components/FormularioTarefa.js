import React, { useState } from 'react';

import {
  KeyboardAvoidingView,
  ScrollView,
  StyleSheet,
  Switch,
  TouchableOpacity,
  View,
} from 'react-native';

import { Text, TextInput } from './Texto';

import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import ConfigAlarmeEditor from './ConfigAlarmeEditor';
import SeletorAparencia from './SeletorAparencia';
import { Botao, Cartao, Chip, Segmentado, TituloSecao } from './ui';
import { ALARME_PADRAO } from '../models/Task';
import { descreverRepeticao } from '../models/descricao';
import { dataCurta, useTema } from '../theme';


const TIPOS = [
  { valor: 'unica', rotulo: 'Uma vez' },
  { valor: 'diaria', rotulo: 'Todo dia' },
  { valor: 'semanal', rotulo: 'Dias' },
  { valor: 'intervalo', rotulo: 'Intervalo' },
  { valor: 'mensal', rotulo: 'Mensal' },
];

const DIAS = [
  { valor: 1, rotulo: 'seg' },
  { valor: 2, rotulo: 'ter' },
  { valor: 3, rotulo: 'qua' },
  { valor: 4, rotulo: 'qui' },
  { valor: 5, rotulo: 'sex' },
  { valor: 6, rotulo: 'sáb' },
  { valor: 7, rotulo: 'dom' },
];

const POSICOES = [
  { valor: 1, rotulo: '1ª' },
  { valor: 2, rotulo: '2ª' },
  { valor: 3, rotulo: '3ª' },
  { valor: 4, rotulo: '4ª' },
  { valor: -1, rotulo: 'Última' },
];

const dois = n => String(n).padStart(2, '0');
const paraHorario = d => `${dois(d.getHours())}:${dois(d.getMinutes())}`;
const paraDataISO = d => `${d.getFullYear()}-${dois(d.getMonth() + 1)}-${dois(d.getDate())}`;

function diaSemana(d) {
  const n = d.getDay();
  return n === 0 ? 7 : n;
}

/* Próximo horário "redondo" (a cada 15 min), no mínimo daqui a 10 min. */
function proximoRedondo() {
  const d = new Date(Date.now() + 10 * 60_000);
  d.setSeconds(0, 0);
  d.setMinutes(Math.ceil(d.getMinutes() / 15) * 15);
  return d;
}

function horarioParaDate(horario) {
  const [h, m] = horario.split(':').map(Number);
  const d = new Date();
  d.setHours(h, m, 0, 0);
  return d;
}


/*
 * Estado inicial do formulário: tarefa existente (edição) ou
 * o mais comum (diária, no próximo horário redondo).
 */
function estadoInicial(tarefa, alarmePadrao) {

  const base = proximoRedondo();
  const r = tarefa?.recorrencia ?? { tipo: 'diaria' };
  const inicio = tarefa?.inicio ? new Date(tarefa.inicio) : base;
  const horario = r.horario ?? paraHorario(base);

  return {
    titulo: tarefa?.titulo ?? '',
    tipo: r.tipo === 'agenda' ? 'diaria' : r.tipo,
    dataHora: r.tipo === 'unica' && inicio > new Date() ? inicio : base,
    horario,
    diasSemana: r.diasSemana?.length ? r.diasSemana : [diaSemana(base)],
    intervaloValor: r.intervalo?.valor ?? 1,
    intervaloUnidade: r.intervalo?.unidade ?? 'horas',
    inicioIntervalo: r.tipo === 'intervalo' && inicio > new Date() ? inicio : base,
    janelaAtiva: !!r.janela,
    janelaInicio: r.janela?.inicio ?? '08:00',
    janelaFim: r.janela?.fim ?? '22:00',
    janelaDias: r.janela?.diasSemana ?? [],
    mensalModo: r.mensal?.modo ?? 'dia',
    mensalDia: r.mensal?.dia ?? base.getDate(),
    mensalPosicao: r.mensal?.posicao ?? Math.min(Math.ceil(base.getDate() / 7), 4),
    mensalDiaSemana: r.mensal?.diaSemana ?? diaSemana(base),
    terminoTipo: r.termino?.ate ? 'ate' : r.termino?.vezes ? 'vezes' : 'nunca',
    terminoAte: r.termino?.ate
      ? new Date(`${r.termino.ate}T12:00:00`)
      : new Date(Date.now() + 30 * 86_400_000),
    terminoVezes: r.termino?.vezes ?? 10,
    confirmacao: tarefa?.confirmacao ?? 'simples',
    alarme: tarefa?.alarme ?? alarmePadrao ?? ALARME_PADRAO,
    aparencia: {
      cor: tarefa?.cor ?? null,
      icone: tarefa?.icone ?? null,
      imagem: tarefa?.imagem ?? null,
    },
  };
}


/* Monta { inicio, recorrencia } a partir do formulário. */
export function montarAgendamento(f) {

  let recorrencia;
  let inicio = new Date();

  switch (f.tipo) {
    case 'unica':
      recorrencia = { tipo: 'unica' };
      inicio = f.dataHora;
      break;
    case 'diaria':
      recorrencia = { tipo: 'diaria', horario: f.horario };
      break;
    case 'semanal':
      recorrencia = { tipo: 'semanal', horario: f.horario, diasSemana: f.diasSemana };
      break;
    case 'intervalo':
      recorrencia = {
        tipo: 'intervalo',
        intervalo: { valor: f.intervaloValor, unidade: f.intervaloUnidade },
      };
      if (f.janelaAtiva) {
        recorrencia.janela = {
          inicio: f.janelaInicio,
          fim: f.janelaFim,
          diasSemana: f.janelaDias,
        };
      } else {
        inicio = f.inicioIntervalo;
      }
      break;
    case 'mensal':
      recorrencia = {
        tipo: 'mensal',
        horario: f.horario,
        mensal:
          f.mensalModo === 'dia'
            ? { modo: 'dia', dia: f.mensalDia }
            : { modo: 'posicao', posicao: f.mensalPosicao, diaSemana: f.mensalDiaSemana },
      };
      break;
    default:
      recorrencia = { tipo: 'unica' };
  }

  if (f.tipo !== 'unica') {
    recorrencia.termino =
      f.terminoTipo === 'ate' ? { ate: paraDataISO(f.terminoAte) }
        : f.terminoTipo === 'vezes' ? { vezes: f.terminoVezes }
          : null;
  }

  return { inicio: inicio.toISOString(), recorrencia };
}


/*
 * ============================================================
 * FORMULÁRIO DE TAREFA (criar e editar)
 * ============================================================
 *
 * Uma tela só, com seções. onSalvar({ titulo, inicio,
 * recorrencia, confirmacao, alarme }) devolve uma Promise.
 *
 * extras: conteúdo extra no fim (ações da edição).
 */
export default function FormularioTarefa({ tarefa, alarmePadrao, textoSalvar = 'Salvar', onSalvar, extras }) {

  const t = useTema();
  const insets = useSafeAreaInsets();

  const [f, setF] = useState(() => estadoInicial(tarefa, alarmePadrao));
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState(null);

  const mudar = (campos) => {
    setErro(null);
    setF(atual => ({ ...atual, ...campos }));
  };

  const salvar = async () => {

    if (!f.titulo.trim()) {
      setErro('Dê um nome para a tarefa.');
      return;
    }
    if (f.tipo === 'semanal' && f.diasSemana.length === 0) {
      setErro('Escolha pelo menos um dia da semana.');
      return;
    }
    if (f.tipo === 'unica' && f.dataHora <= new Date()) {
      setErro('Esse horário já passou. Escolha um horário no futuro.');
      return;
    }
    if (f.tipo === 'intervalo' && f.janelaAtiva && f.janelaInicio >= f.janelaFim) {
      setErro('O início da janela deve ser antes do fim.');
      return;
    }

    setSalvando(true);
    try {
      await onSalvar({
        titulo: f.titulo.trim(),
        ...montarAgendamento(f),
        confirmacao: f.confirmacao,
        alarme: f.alarme,
        ...f.aparencia,
      });
    } catch (e) {
      setErro(String(e.message ?? e));
    } finally {
      setSalvando(false);
    }
  };


  let resumo = '';
  try {
    const { inicio, recorrencia } = montarAgendamento(f);
    resumo = descreverRepeticao(recorrencia, inicio);
  } catch {
    resumo = '';
  }


  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: t.fundo }} behavior="height">
      <ScrollView
        contentContainerStyle={estilos.conteudo}
        keyboardShouldPersistTaps="handled"
      >

        <TituloSecao>O quê</TituloSecao>
        <Cartao>
          <TextInput
            value={f.titulo}
            onChangeText={titulo => mudar({ titulo })}
            placeholder="Ex.: Beber água, Tomar remédio..."
            placeholderTextColor={t.textoFraco}
            style={[estilos.campoTitulo, { color: t.texto, borderBottomColor: t.borda }]}
            maxLength={80}
            autoFocus={!tarefa}
          />
        </Cartao>

        <TituloSecao>Quando</TituloSecao>
        <Cartao>
          <View style={[estilos.atalhos, { marginTop: 0 }]}>
            {TIPOS.map(o => (
              <Chip key={o.valor} texto={o.rotulo} ativo={f.tipo === o.valor} onPress={() => mudar({ tipo: o.valor })} />
            ))}
          </View>

          <View style={{ marginTop: 6 }}>

            {f.tipo === 'unica' && (
              <Linha rotulo="Data e hora">
                <Valor texto={dataCurta(f.dataHora)} onPress={() => escolherData(f.dataHora, d => {
                  const novo = new Date(d);
                  novo.setHours(f.dataHora.getHours(), f.dataHora.getMinutes(), 0, 0);
                  mudar({ dataHora: novo });
                }, new Date())} />
                <Valor texto={paraHorario(f.dataHora)} onPress={() => escolherHora(paraHorario(f.dataHora), h => {
                  const novo = new Date(f.dataHora);
                  const [hh, mm] = h.split(':').map(Number);
                  novo.setHours(hh, mm, 0, 0);
                  mudar({ dataHora: novo });
                })} />
              </Linha>
            )}

            {['diaria', 'semanal', 'mensal'].includes(f.tipo) && (
              <Linha rotulo="Horário">
                <Valor grande texto={f.horario} onPress={() => escolherHora(f.horario, horario => mudar({ horario }))} />
              </Linha>
            )}

            {f.tipo === 'semanal' && (
              <>
                <Text style={[estilos.rotulo, { color: t.textoSuave }]}>Dias da semana</Text>
                <SeletorDias valor={f.diasSemana} onChange={diasSemana => mudar({ diasSemana })} />
                <View style={estilos.atalhos}>
                  <Chip texto="Dias úteis" onPress={() => mudar({ diasSemana: [1, 2, 3, 4, 5] })} />
                  <Chip texto="Fim de semana" onPress={() => mudar({ diasSemana: [6, 7] })} />
                  <Chip texto="Todos" onPress={() => mudar({ diasSemana: [1, 2, 3, 4, 5, 6, 7] })} />
                </View>
              </>
            )}

            {f.tipo === 'intervalo' && (
              <>
                <Linha rotulo="A cada">
                  <Contador
                    valor={f.intervaloValor}
                    min={1}
                    max={f.intervaloUnidade === 'horas' ? 24 : 720}
                    onChange={intervaloValor => mudar({ intervaloValor })}
                  />
                </Linha>
                <Segmentado
                  opcoes={[{ valor: 'minutos', rotulo: 'minutos' }, { valor: 'horas', rotulo: 'horas' }]}
                  valor={f.intervaloUnidade}
                  onChange={intervaloUnidade => mudar({ intervaloUnidade })}
                />

                <View style={[estilos.linhaSwitch, { marginTop: 14 }]}>
                  <View style={{ flex: 1 }}>
                    <Text style={[estilos.textoLinha, { color: t.texto }]}>Só num horário do dia</Text>
                    <Text style={[estilos.ajuda, { color: t.textoSuave }]}>
                      Ex.: das 08:00 às 22:00 (não toca de madrugada)
                    </Text>
                  </View>
                  <Switch
                    value={f.janelaAtiva}
                    onValueChange={janelaAtiva => mudar({ janelaAtiva })}
                    trackColor={{ true: t.primaria }}
                    thumbColor="#ffffff"
                  />
                </View>

                {f.janelaAtiva ? (
                  <>
                    <Linha rotulo="Das">
                      <Valor texto={f.janelaInicio} onPress={() => escolherHora(f.janelaInicio, janelaInicio => mudar({ janelaInicio }))} />
                      <Text style={{ color: t.textoSuave }}>às</Text>
                      <Valor texto={f.janelaFim} onPress={() => escolherHora(f.janelaFim, janelaFim => mudar({ janelaFim }))} />
                    </Linha>
                    <Text style={[estilos.rotulo, { color: t.textoSuave }]}>
                      Dias (nenhum marcado = todos)
                    </Text>
                    <SeletorDias valor={f.janelaDias} onChange={janelaDias => mudar({ janelaDias })} />
                  </>
                ) : (
                  <Linha rotulo="Primeiro alarme">
                    <Valor texto={dataCurta(f.inicioIntervalo)} onPress={() => escolherData(f.inicioIntervalo, d => {
                      const novo = new Date(d);
                      novo.setHours(f.inicioIntervalo.getHours(), f.inicioIntervalo.getMinutes(), 0, 0);
                      mudar({ inicioIntervalo: novo });
                    }, new Date())} />
                    <Valor texto={paraHorario(f.inicioIntervalo)} onPress={() => escolherHora(paraHorario(f.inicioIntervalo), h => {
                      const novo = new Date(f.inicioIntervalo);
                      const [hh, mm] = h.split(':').map(Number);
                      novo.setHours(hh, mm, 0, 0);
                      mudar({ inicioIntervalo: novo });
                    })} />
                  </Linha>
                )}
              </>
            )}

            {f.tipo === 'mensal' && (
              <>
                <Segmentado
                  opcoes={[
                    { valor: 'dia', rotulo: 'No dia do mês' },
                    { valor: 'posicao', rotulo: 'Num dia da semana' },
                  ]}
                  valor={f.mensalModo}
                  onChange={mensalModo => mudar({ mensalModo })}
                />

                {f.mensalModo === 'dia' ? (
                  <>
                    <Linha rotulo="Dia">
                      <Contador valor={f.mensalDia} min={1} max={31} onChange={mensalDia => mudar({ mensalDia })} />
                    </Linha>
                    {f.mensalDia > 28 && (
                      <Text style={[estilos.ajuda, { color: t.textoSuave }]}>
                        Nos meses mais curtos, toca no último dia.
                      </Text>
                    )}
                  </>
                ) : (
                  <>
                    <Text style={[estilos.rotulo, { color: t.textoSuave }]}>Qual</Text>
                    <View style={estilos.atalhos}>
                      {POSICOES.map(p => (
                        <Chip
                          key={p.valor}
                          texto={p.rotulo}
                          ativo={f.mensalPosicao === p.valor}
                          onPress={() => mudar({ mensalPosicao: p.valor })}
                        />
                      ))}
                    </View>
                    <SeletorDias
                      unico
                      valor={[f.mensalDiaSemana]}
                      onChange={d => d.length && mudar({ mensalDiaSemana: d[d.length - 1] })}
                    />
                  </>
                )}
              </>
            )}

            {f.tipo !== 'unica' && (
              <>
                <Text style={[estilos.rotulo, { color: t.textoSuave, marginTop: 16 }]}>Termina</Text>
                <Segmentado
                  opcoes={[
                    { valor: 'nunca', rotulo: 'Nunca' },
                    { valor: 'ate', rotulo: 'Numa data' },
                    { valor: 'vezes', rotulo: 'Após N vezes' },
                  ]}
                  valor={f.terminoTipo}
                  onChange={terminoTipo => mudar({ terminoTipo })}
                />
                {f.terminoTipo === 'ate' && (
                  <Linha rotulo="Até">
                    <Valor texto={dataCurta(f.terminoAte)} onPress={() => escolherData(f.terminoAte, terminoAte => mudar({ terminoAte }), new Date())} />
                  </Linha>
                )}
                {f.terminoTipo === 'vezes' && (
                  <Linha rotulo="Vezes">
                    <Contador valor={f.terminoVezes} min={1} max={999} onChange={terminoVezes => mudar({ terminoVezes })} />
                  </Linha>
                )}
              </>
            )}
          </View>

          {resumo ? (
            <View style={[estilos.resumo, { backgroundColor: t.primariaSuave }]}>
              <Text style={{ color: t.primaria, fontWeight: '600' }}>🔁 {resumo}</Text>
            </View>
          ) : null}
        </Cartao>

        <TituloSecao>Como confirmar</TituloSecao>
        <Cartao>
          <Segmentado
            opcoes={[
              { valor: 'simples', rotulo: '✔️ Simples' },
              { valor: 'foto', rotulo: '📷 Com foto' },
            ]}
            valor={f.confirmacao}
            onChange={confirmacao => mudar({ confirmacao })}
          />
          <Text style={[estilos.ajuda, { color: t.textoSuave, marginTop: 8 }]}>
            {f.confirmacao === 'foto'
              ? 'Para concluir, você vai precisar tirar uma foto da tarefa feita.'
              : 'Para concluir, basta confirmar no app que fez a tarefa.'}
          </Text>
        </Cartao>

        <TituloSecao>Aparência</TituloSecao>
        <Cartao>
          <SeletorAparencia
            valor={f.aparencia}
            onChange={aparencia => mudar({ aparencia })}
            nomeImagem={tarefa?.id ?? 'nova'}
          />
        </Cartao>

        <TituloSecao>Alarme</TituloSecao>
        <Cartao>
          <ConfigAlarmeEditor valor={f.alarme} onChange={alarme => mudar({ alarme })} />
        </Cartao>

        {extras}

      </ScrollView>

      <View style={[estilos.rodape, { paddingBottom: insets.bottom + 12, backgroundColor: t.cartao, borderTopColor: t.borda }]}>
        {erro ? <Text style={[estilos.erro, { color: t.perigo }]}>{erro}</Text> : null}
        <Botao texto={textoSalvar} onPress={salvar} carregando={salvando} />
      </View>
    </KeyboardAvoidingView>
  );
}


/*
 * ------------------------------------------------------------
 * CAMPOS
 * ------------------------------------------------------------
 */

function escolherHora(horario, onEscolher) {
  DateTimePickerAndroid.open({
    value: horarioParaDate(horario),
    mode: 'time',
    is24Hour: true,
    onValueChange: (_evento, data) => {
      if (data) onEscolher(paraHorario(data));
    },
  });
}

function escolherData(valor, onEscolher, minimo) {
  DateTimePickerAndroid.open({
    value: valor,
    mode: 'date',
    minimumDate: minimo,
    onValueChange: (_evento, data) => {
      if (data) onEscolher(data);
    },
  });
}


function Linha({ rotulo, children }) {
  const t = useTema();
  return (
    <View style={estilos.linha}>
      <Text style={[estilos.textoLinha, { color: t.texto, flex: 1 }]}>{rotulo}</Text>
      {children}
    </View>
  );
}

function Valor({ texto, onPress, grande }) {
  const t = useTema();
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.7}
      style={[estilos.valor, { backgroundColor: t.primariaSuave }]}
    >
      <Text style={[estilos.textoValor, grande && { fontSize: 24 }, { color: t.primaria }]}>{texto}</Text>
    </TouchableOpacity>
  );
}

function Contador({ valor, min, max, onChange }) {
  const t = useTema();
  const botao = (texto, novo, desativado) => (
    <TouchableOpacity
      onPress={() => onChange(novo)}
      disabled={desativado}
      style={[estilos.passo, { backgroundColor: t.cartaoAlt, opacity: desativado ? 0.4 : 1 }]}
    >
      <Text style={{ color: t.texto, fontSize: 20, fontWeight: 'bold' }}>{texto}</Text>
    </TouchableOpacity>
  );
  return (
    <View style={estilos.contador}>
      {botao('−', Math.max(min, valor - 1), valor <= min)}
      <Text style={[estilos.numero, { color: t.texto }]}>{valor}</Text>
      {botao('+', Math.min(max, valor + 1), valor >= max)}
    </View>
  );
}

/* unico: só um dia marcado por vez. */
function SeletorDias({ valor, onChange, unico }) {
  const t = useTema();
  return (
    <View style={estilos.dias}>
      {DIAS.map(d => {
        const ativo = valor.includes(d.valor);
        return (
          <TouchableOpacity
            key={d.valor}
            onPress={() =>
              onChange(
                unico ? [d.valor]
                  : ativo ? valor.filter(v => v !== d.valor)
                    : [...valor, d.valor].sort()
              )
            }
            style={[
              estilos.dia,
              { backgroundColor: ativo ? t.primaria : t.cartaoAlt, borderColor: ativo ? t.primaria : t.borda },
            ]}
          >
            <Text style={{ color: ativo ? t.sobrePrimaria : t.texto, fontWeight: '600', fontSize: 13 }}>
              {d.rotulo}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}


const estilos = StyleSheet.create({

  conteudo: {
    padding: 16,
    paddingBottom: 40,
  },

  campoTitulo: {
    fontSize: 20,
    paddingVertical: 6,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },

  rotulo: {
    fontSize: 13,
    fontWeight: 'bold',
    marginTop: 12,
    marginBottom: 6,
  },

  linha: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 8,
  },

  linhaSwitch: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },

  textoLinha: {
    fontSize: 16,
  },

  ajuda: {
    fontSize: 13,
  },

  valor: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 10,
  },

  textoValor: {
    fontSize: 17,
    fontWeight: 'bold',
    fontVariant: ['tabular-nums'],
  },

  contador: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },

  passo: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },

  numero: {
    minWidth: 36,
    textAlign: 'center',
    fontSize: 20,
    fontWeight: 'bold',
  },

  dias: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 4,
  },

  dia: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
  },

  atalhos: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginVertical: 10,
  },

  resumo: {
    marginTop: 14,
    padding: 12,
    borderRadius: 10,
  },

  rodape: {
    paddingHorizontal: 16,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },

  erro: {
    marginBottom: 8,
    textAlign: 'center',
    fontWeight: '600',
  },
});
