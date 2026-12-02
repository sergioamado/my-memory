import React, {
  useCallback,
  useState,
} from 'react';

import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Switch,
  TouchableOpacity,
  View,
} from 'react-native';

import { Text } from '../../components/Texto';

import { router, useFocusEffect } from 'expo-router';

import { useApp } from '../../context/AppContext';
import {
  AvatarTarefa,
  BotaoFlutuante,
  Cabecalho,
  Chip,
  Vazio,
  estiloItemLista,
} from '../../components/ui';
import {
  ativarTarefa,
  desativarTarefa,
  listarTarefas,
} from '../../services/taskService';
import { quando, useTema } from '../../theme';


const NOMES_REPETICAO = {
  unica: 'Uma vez',
  diaria: 'Todo dia',
  semanal: 'Dias da semana',
  intervalo: 'Intervalo',
  mensal: 'Todo mês',
  agenda: 'Da agenda',
};

/* Ligado, mas sem próximas ocorrências (única que já tocou...). */
function encerrada(t) {
  return t.habilitada !== false && !t.proximaOcorrencia;
}

/* Ligados primeiro (pelo próximo horário), depois os desligados. */
function ordenar(lista) {
  return [...lista].sort((a, b) => {
    const la = a.habilitada !== false;
    const lb = b.habilitada !== false;
    if (la !== lb) return la ? -1 : 1;
    return (a.proximaOcorrencia ?? '9999').localeCompare(b.proximaOcorrencia ?? '9999')
      || a.titulo.localeCompare(b.titulo);
  });
}


/*
 * ============================================================
 * ABA TAREFAS
 * ============================================================
 *
 * Todas as tarefas (do app e da agenda) com interruptor para
 * ligar/desligar. Tocar abre a tarefa.
 */
export default function TarefasTela() {

  const t = useTema();
  const { versao, avisar } = useApp();

  const [tarefas, setTarefas] = useState(null);
  const [filtro, setFiltro] = useState('todas');
  const [alterando, setAlterando] = useState(new Set());
  const [verEncerradas, setVerEncerradas] = useState(false);


  useFocusEffect(
    useCallback(() => {
      listarTarefas().then(l => setTarefas(ordenar(l))).catch(console.error);
    }, [versao])
  );


  const alternar = async (tarefa, ligar) => {

    setAlterando(a => new Set(a).add(tarefa.id));

    try {
      const nova = ligar ? await ativarTarefa(tarefa) : await desativarTarefa(tarefa);
      setTarefas(lista => lista.map(x => (x.id === nova.id ? nova : x)));

      avisar(
        ligar
          ? `🔔 "${nova.titulo}" ligado` +
            (nova.proximaOcorrencia ? `: toca ${quando(nova.proximaOcorrencia)}` : '')
          : `🔕 "${nova.titulo}" desligado`,
        ligar ? 'sucesso' : 'info'
      );
    } catch (erro) {
      Alert.alert('Não foi possível alterar', String(erro.message ?? erro));
    } finally {
      setAlterando(a => {
        const s = new Set(a);
        s.delete(tarefa.id);
        return s;
      });
    }
  };


  const filtradas =
    (tarefas ?? []).filter(x =>
      filtro === 'todas' ? true
        : filtro === 'agenda' ? x.origem === 'agenda'
          : x.origem !== 'agenda'
    );

  const ativas = filtradas.filter(x => !encerrada(x));
  const encerradas = filtradas.filter(encerrada);
  const ligadas = ativas.filter(x => x.habilitada !== false).length;


  return (
    <View style={{ flex: 1, backgroundColor: t.fundo }}>

      <Cabecalho
        titulo="Tarefas"
        subtitulo={tarefas ? `${ligadas} de ${ativas.length} alarme(s) ligado(s)` : ' '}
      />

      <View style={estilos.filtros}>
        <Chip texto="Todas" ativo={filtro === 'todas'} onPress={() => setFiltro('todas')} />
        <Chip texto="📱 App" ativo={filtro === 'app'} onPress={() => setFiltro('app')} />
        <Chip texto="📅 Agenda" ativo={filtro === 'agenda'} onPress={() => setFiltro('agenda')} />
      </View>

      <ScrollView contentContainerStyle={estilos.conteudo}>

        {tarefas == null && <ActivityIndicator style={{ marginTop: 40 }} />}

        {tarefas && ativas.length === 0 && encerradas.length === 0 && (
          <Vazio
            icone="⏰"
            texto={
              filtro === 'agenda'
                ? 'Nenhum evento importado.\nEscolha agendas em Ajustes.'
                : 'Nenhuma tarefa ainda.\nToque em + para criar.'
            }
          />
        )}

        {ativas.map((x, i) => {
          const ligado = x.habilitada !== false;

          return (
            <TouchableOpacity
              key={x.id}
              activeOpacity={0.7}
              onPress={() => router.push(`/tarefa/${encodeURIComponent(x.id)}`)}
              style={[estilos.item, estiloItemLista(t, i, ativas.length)]}
            >
              {(x.cor ?? x.corAgenda)
                ? <View style={[estilos.barra, { backgroundColor: x.cor ?? x.corAgenda }]} />
                : null}
              <AvatarTarefa tarefa={x} />

              <View style={{ flex: 1 }}>
                <Text
                  style={[estilos.nome, { color: ligado ? t.texto : t.textoFraco }]}
                  numberOfLines={2}
                >
                  {x.titulo}{x.confirmacao === 'foto' ? ' 📷' : ''}
                </Text>
                <Text style={[estilos.detalhe, { color: t.textoSuave }]} numberOfLines={1}>
                  {ligado ? `Toca ${quando(x.proximaOcorrencia)}` : 'Desligado'}
                  {' · '}
                  {x.origem === 'agenda'
                    ? (x.nomeAgenda ?? 'Agenda')
                    : NOMES_REPETICAO[x.recorrencia?.tipo] ?? ''}
                </Text>
              </View>

              {alterando.has(x.id)
                ? <ActivityIndicator style={{ width: 52 }} />
                : (
                  <Switch
                    value={ligado}
                    onValueChange={v => alternar(x, v)}
                    trackColor={{ true: t.primaria }}
                    thumbColor="#ffffff"
                  />
                )}
            </TouchableOpacity>
          );
        })}

        {encerradas.length > 0 && (
          <View style={{ marginTop: 8 }}>
            <TouchableOpacity onPress={() => setVerEncerradas(v => !v)} style={{ paddingVertical: 10 }}>
              <Text style={{ color: t.primaria, fontWeight: 'bold', fontSize: 15 }}>
                {verEncerradas ? '▲' : '▼'} Encerradas ({encerradas.length})
              </Text>
              <Text style={{ color: t.textoSuave, fontSize: 13 }}>
                Já tocaram e não têm próximas ocorrências.
              </Text>
            </TouchableOpacity>

            {verEncerradas && encerradas.map((x, i) => (
              <TouchableOpacity
                key={x.id}
                activeOpacity={0.7}
                onPress={() => router.push(`/tarefa/${encodeURIComponent(x.id)}`)}
                style={[estilos.item, estiloItemLista(t, i, encerradas.length), { opacity: 0.7 }]}
              >
                <AvatarTarefa tarefa={x} />
                <View style={{ flex: 1 }}>
                  <Text style={[estilos.nome, { color: t.textoFraco }]} numberOfLines={2}>
                    {x.titulo}
                  </Text>
                  <Text style={[estilos.detalhe, { color: t.textoSuave }]}>Encerrada</Text>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        )}

      </ScrollView>

      <BotaoFlutuante onPress={() => router.push('/tarefa/nova')} />
    </View>
  );
}


const estilos = StyleSheet.create({

  filtros: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 16,
    paddingBottom: 8,
  },

  conteudo: {
    padding: 16,
    paddingTop: 8,
    paddingBottom: 100,
  },

  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    overflow: 'hidden',
  },

  barra: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 5,
  },

  nome: {
    fontSize: 16,
    fontWeight: 'bold',
  },

  detalhe: {
    fontSize: 13,
    marginTop: 2,
  },
});
