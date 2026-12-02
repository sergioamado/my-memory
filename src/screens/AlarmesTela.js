import React, {
  useCallback,
  useEffect,
  useState,
} from 'react';

import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

import { carregarTarefas } from '../storage/taskStorage';

import {
  ativarTarefa,
  desativarTarefa,
} from '../services/taskService';


function quando(iso) {

  if (!iso) return null;

  const d = new Date(iso);
  const hora =
    `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;

  const hoje = new Date();
  const amanha = new Date();
  amanha.setDate(hoje.getDate() + 1);

  if (d.toDateString() === hoje.toDateString()) return `hoje às ${hora}`;
  if (d.toDateString() === amanha.toDateString()) return `amanhã às ${hora}`;

  const data =
    `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;

  return `${data} às ${hora}`;
}


/* Ligado, mas sem próximas ocorrências (única que já tocou...). */
function encerrado(t) {
  return t.habilitada !== false && !t.proximaOcorrencia;
}


/* Ligados primeiro (pelo próximo horário), depois os desligados. */
function ordenar(tarefas) {
  return [...tarefas].sort((a, b) => {
    const la = a.habilitada !== false;
    const lb = b.habilitada !== false;
    if (la !== lb) return la ? -1 : 1;
    const pa = a.proximaOcorrencia ?? '9999';
    const pb = b.proximaOcorrencia ?? '9999';
    return pa.localeCompare(pb) || a.titulo.localeCompare(b.titulo);
  });
}


/*
 * ============================================================
 * LIGAR / DESLIGAR ALARMES
 * ============================================================
 *
 * Lista todos os alarmes (do app e da agenda) com um interruptor
 * cada, como no relógio. Desligar não exclui a tarefa.
 *
 * onAviso(texto, tipo): mostra o resultado sem pedir OK.
 * onFechar(): volta para a tela anterior.
 */
export default function AlarmesTela({ onAviso, onFechar }) {

  const [tarefas, setTarefas] = useState(null);
  /* ids sendo alterados agora (interruptor travado). */
  const [alterando, setAlterando] = useState(new Set());
  const [verEncerrados, setVerEncerrados] = useState(false);


  const carregar = useCallback(async () => {
    setTarefas(ordenar(await carregarTarefas()));
  }, []);

  useEffect(() => {
    carregar();
  }, [carregar]);


  const alternar = async (tarefa, ligar) => {

    setAlterando(atual => new Set(atual).add(tarefa.id));

    try {
      const nova = ligar ? await ativarTarefa(tarefa) : await desativarTarefa(tarefa);

      setTarefas(lista => lista.map(t => (t.id === nova.id ? nova : t)));

      onAviso(
        ligar
          ? `🔔 "${nova.titulo}" ligado` +
            (nova.proximaOcorrencia ? `: toca ${quando(nova.proximaOcorrencia)}` : '')
          : `🔕 "${nova.titulo}" desligado`,
        ligar ? 'sucesso' : 'info'
      );
    } catch (erro) {
      Alert.alert('Não foi possível alterar', String(erro.message ?? erro));
    } finally {
      setAlterando(atual => {
        const s = new Set(atual);
        s.delete(tarefa.id);
        return s;
      });
    }
  };


  const ativos = tarefas?.filter(t => !encerrado(t)) ?? [];
  const encerrados = tarefas?.filter(encerrado) ?? [];
  const ligados = ativos.filter(t => t.habilitada !== false).length;


  return (
    <View style={styles.tela}>

      <View style={styles.topo}>
        <TouchableOpacity onPress={onFechar} style={styles.voltar}>
          <Text style={styles.textoVoltar}>‹ Voltar</Text>
        </TouchableOpacity>

        <Text style={styles.titulo}>Ligar / desligar alarmes</Text>

        {tarefas && (
          <Text style={styles.subtitulo}>
            {ligados} de {ativos.length} ligado(s) · 📱 do app · 📅 da agenda
          </Text>
        )}
      </View>

      {tarefas == null && <ActivityIndicator style={{ marginTop: 40 }} />}

      {tarefas?.length === 0 && (
        <Text style={styles.vazio}>Nenhum alarme cadastrado.</Text>
      )}

      <ScrollView contentContainerStyle={styles.lista}>
        {ativos.map(t => {

          const ligado = t.habilitada !== false;
          const proxima = quando(t.proximaOcorrencia);

          return (
            <View key={t.id} style={[styles.item, !ligado && styles.itemDesligado]}>

              <Text style={styles.origem}>{t.origem === 'agenda' ? '📅' : '📱'}</Text>

              <View style={{ flex: 1 }}>
                <Text
                  style={[styles.nome, !ligado && styles.textoDesligado]}
                  numberOfLines={2}
                >
                  {t.titulo}
                </Text>

                <Text style={styles.detalhe}>
                  {ligado ? `Toca ${proxima}` : 'Desligado'}
                  {t.origem === 'agenda' && t.nomeAgenda ? ` · ${t.nomeAgenda}` : ''}
                </Text>
              </View>

              {alterando.has(t.id)
                ? <ActivityIndicator style={styles.interruptor} />
                : (
                  <Switch
                    style={styles.interruptor}
                    value={ligado}
                    onValueChange={v => alternar(t, v)}
                  />
                )}

            </View>
          );
        })}

        {encerrados.length > 0 && (
          <View style={{ marginTop: 12 }}>
            <TouchableOpacity onPress={() => setVerEncerrados(v => !v)} style={{ paddingVertical: 8 }}>
              <Text style={styles.linkEncerrados}>
                {verEncerrados ? '▲' : '▼'} Encerrados ({encerrados.length})
              </Text>
              <Text style={styles.detalhe}>
                Já tocaram e não têm próximas ocorrências.
              </Text>
            </TouchableOpacity>

            {verEncerrados && encerrados.map(t => (
              <View key={t.id} style={[styles.item, styles.itemDesligado]}>
                <Text style={styles.origem}>{t.origem === 'agenda' ? '📅' : '📱'}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.nome, styles.textoDesligado]} numberOfLines={2}>
                    {t.titulo}
                  </Text>
                  <Text style={styles.detalhe}>Encerrado</Text>
                </View>
              </View>
            ))}
          </View>
        )}

        <Text style={styles.ajuda}>
          Desligar não apaga a tarefa e descarta o que estava esperando
          confirmação. Ao ligar, o alarme volta a partir do próximo horário.
        </Text>
      </ScrollView>

    </View>
  );
}


const styles = StyleSheet.create({

  tela: {
    flex: 1,
    backgroundColor: '#fff',
  },

  topo: {
    paddingTop: 50,
    paddingHorizontal: 20,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },

  voltar: {
    paddingVertical: 6,
    alignSelf: 'flex-start',
  },

  textoVoltar: {
    fontSize: 17,
    color: '#2980b9',
  },

  titulo: {
    fontSize: 24,
    fontWeight: 'bold',
    marginTop: 4,
  },

  subtitulo: {
    fontSize: 13,
    color: '#666',
    marginTop: 4,
  },

  vazio: {
    textAlign: 'center',
    color: '#777',
    marginTop: 40,
  },

  lista: {
    padding: 16,
  },

  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: '#f4f6f8',
    marginBottom: 8,
  },

  itemDesligado: {
    backgroundColor: '#fafafa',
  },

  origem: {
    fontSize: 20,
  },

  nome: {
    fontSize: 16,
    fontWeight: 'bold',
  },

  textoDesligado: {
    color: '#999',
  },

  detalhe: {
    fontSize: 13,
    color: '#666',
    marginTop: 2,
  },

  interruptor: {
    width: 52,
  },

  linkEncerrados: {
    fontSize: 15,
    fontWeight: 'bold',
    color: '#2980b9',
  },

  ajuda: {
    fontSize: 12,
    color: '#888',
    marginTop: 12,
    textAlign: 'center',
  },
});
