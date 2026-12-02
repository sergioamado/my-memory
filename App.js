import React, {
  useCallback,
  useEffect,
  useState,
} from 'react';

import {
  Alert,
  AppState,
  Image,
  Linking,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

import { ALARME_PADRAO, criarTarefa } from './src/models/Task';

import {
  alterarConfigAlarme,
  ativarTarefa,
  criarTarefaComAlarme,
  desativarTarefa,
  editarTarefa,
  excluirTarefa,
  pularProximaOcorrencia,
} from './src/services/taskService';

import { verificarPermissoesAlarme } from './src/services/permissionService';

import {
  confirmarOcorrencia,
  exigeFoto,
  listarHistorico,
  listarPendentes,
  obterOcorrencia,
  sincronizar,
} from './src/services/occurrenceService';

import { carregarTarefas } from './src/storage/taskStorage';

import ConfirmacaoTela from './src/screens/ConfirmacaoTela';
import ConfigAlarmeEditor from './src/components/ConfigAlarmeEditor';


/*
 * ============================================================
 * TELA DE TESTE (FASES 2a, 2b, 2c e 2d)
 * ============================================================
 *
 * Cada botão cria UMA tarefa de teste (a anterior é excluída).
 * Os horários são calculados a partir de "agora" para dar para
 * testar em poucos minutos.
 */


/* 'HH:mm' daqui a N minutos (no próximo minuto cheio). */
function horarioDaqui(minutos) {
  const d = new Date(Date.now() + minutos * 60_000);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

/* Dia da semana de hoje no padrão do app: 1 = seg ... 7 = dom. */
function diaSemanaHoje() {
  const d = new Date().getDay();
  return d === 0 ? 7 : d;
}

function emSegundos(segundos) {
  return new Date(Date.now() + segundos * 1000).toISOString();
}

function formatar(iso) {
  return iso ? new Date(iso).toLocaleString() : '—';
}

/* mymemory://confirmar?ocorrencia=<id>  ->  id */
function idDoLink(url) {
  const m = /^mymemory:\/\/confirmar\?ocorrencia=([^&]+)/.exec(url ?? '');
  return m ? decodeURIComponent(m[1]) : null;
}

const NOMES_ESTADO = {
  pendente: '⏳ pendente',
  concluida: '✅ concluída',
  perdida: '❌ perdida',
};


const CENARIOS = [
  {
    nome: 'Única (+10 s)',
    montar: () => ({
      inicio: emSegundos(10),
      recorrencia: { tipo: 'unica' },
    }),
  },
  {
    nome: 'Intervalo 1 min',
    montar: () => ({
      inicio: emSegundos(10),
      recorrencia: {
        tipo: 'intervalo',
        intervalo: { valor: 1, unidade: 'minutos' },
      },
    }),
  },
  {
    nome: 'Intervalo 1 min, 3 vezes',
    montar: () => ({
      inicio: emSegundos(10),
      recorrencia: {
        tipo: 'intervalo',
        intervalo: { valor: 1, unidade: 'minutos' },
        termino: { vezes: 3 },
      },
    }),
  },
  {
    nome: 'Janela: a cada 1 min, nos próximos 3 min',
    montar: () => ({
      recorrencia: {
        tipo: 'intervalo',
        intervalo: { valor: 1, unidade: 'minutos' },
        janela: { inicio: horarioDaqui(1), fim: horarioDaqui(3) },
      },
    }),
  },
  {
    nome: 'Diária (próximo minuto)',
    montar: () => ({
      recorrencia: { tipo: 'diaria', horario: horarioDaqui(1) },
    }),
  },
  {
    nome: 'Semanal (hoje, próximo minuto)',
    montar: () => ({
      recorrencia: {
        tipo: 'semanal',
        horario: horarioDaqui(1),
        diasSemana: [diaSemanaHoje()],
      },
    }),
  },
  {
    nome: 'Mensal: dia de hoje (próximo minuto)',
    montar: () => ({
      recorrencia: {
        tipo: 'mensal',
        horario: horarioDaqui(1),
        mensal: { modo: 'dia', dia: new Date().getDate() },
      },
    }),
  },
  {
    nome: 'Mensal: "Nª <dia da semana>" de hoje',
    montar: () => {
      const n = Math.ceil(new Date().getDate() / 7);
      return {
        recorrencia: {
          tipo: 'mensal',
          horario: horarioDaqui(1),
          mensal: {
            modo: 'posicao',
            posicao: n >= 5 ? -1 : n,
            diaSemana: diaSemanaHoje(),
          },
        },
      };
    },
  },
];


export default function App() {

  const [tarefa, setTarefa] = useState(null);
  const [pendentes, setPendentes] = useState([]);
  const [historico, setHistorico] = useState([]);
  /* { ocorrencia, exigeFoto } */
  const [confirmando, setConfirmando] = useState(null);
  const [comFoto, setComFoto] = useState(false);
  /* Som / volume crescente / vibração das novas tarefas. */
  const [alarme, setAlarme] = useState(ALARME_PADRAO);


  const abrirConfirmacao = useCallback(async (oc) => {
    setConfirmando({
      ocorrencia: oc,
      exigeFoto: await exigeFoto(oc),
    });
  }, []);


  /*
   * Traz do nativo o que aconteceu com o app fechado e
   * recarrega as listas.
   */
  const recarregar = useCallback(async () => {
    try {
      await sincronizar();

      setPendentes(await listarPendentes());
      setHistorico(await listarHistorico({ limite: 20 }));

      const tarefas = await carregarTarefas();
      setTarefa(atual =>
        atual ? (tarefas.find(t => t.id === atual.id) ?? atual) : atual
      );
    } catch (erro) {
      console.error('ERRO AO SINCRONIZAR:', erro);
    }
  }, []);


  /* Abre a confirmação a partir do link vindo do alarme. */
  const abrirLink = useCallback(async (url) => {
    const id = idDoLink(url);
    if (!id) return;

    await recarregar();

    const oc = await obterOcorrencia(id);

    if (oc) {
      await abrirConfirmacao(oc);
    } else {
      Alert.alert('Aviso', 'Ocorrência não encontrada.');
    }
  }, [recarregar, abrirConfirmacao]);


  useEffect(() => {
    verificarPermissoesAlarme().catch(erro =>
      console.error('ERRO AO VERIFICAR PERMISSÕES:', erro)
    );

    recarregar();

    /* App aberto pelo alarme (estava fechado). */
    Linking.getInitialURL().then(abrirLink);

    /* App já aberto, trazido para frente pelo alarme. */
    const assinaturaLink =
      Linking.addEventListener('url', ({ url }) => abrirLink(url));

    /* Voltou para o app: sincroniza. */
    const assinaturaEstado =
      AppState.addEventListener('change', estado => {
        if (estado === 'active') recarregar();
      });

    return () => {
      assinaturaLink.remove();
      assinaturaEstado.remove();
    };
  }, [recarregar, abrirLink]);


  const confirmar = async (oc, fotoTemporaria) => {
    try {
      await confirmarOcorrencia(oc.id, { fotoTemporaria });
      setConfirmando(null);
      Alert.alert('Muito bem!', `"${oc.titulo}" foi concluída.`);
    } catch (erro) {
      Alert.alert('Não foi possível confirmar', String(erro.message ?? erro));
    } finally {
      recarregar();
    }
  };


  const executar = async (acao) => {
    try {
      await acao();
    } catch (erro) {
      console.error(erro);
      Alert.alert('Erro', String(erro.message ?? erro));
    }
  };


  const criar = (cenario) => executar(async () => {

    if (tarefa) {
      await excluirTarefa(tarefa.id);
    }

    const nova =
      criarTarefa({
        id: `teste_${Date.now()}`,
        titulo: comFoto ? `${cenario.nome} 📷` : cenario.nome,
        tipo: 'teste_recorrencia',
        confirmacao: comFoto ? 'foto' : 'simples',
        alarme,
        ...cenario.montar(),
      });

    const agendada = await criarTarefaComAlarme(nova);

    setTarefa(agendada);

    Alert.alert(
      'Alarme criado',
      `Próxima ocorrência:\n${formatar(agendada.proximaOcorrencia)}`
    );
  });


  const atualizar = () => executar(recarregar);


  const pular = () => executar(async () => {
    if (!tarefa) return;

    setTarefa(await pularProximaOcorrencia(tarefa));
  });


  /* Edição: vira um alarme único daqui a 20 segundos. */
  const editar = () => executar(async () => {
    if (!tarefa) return;

    const atualizada =
      criarTarefa({
        ...tarefa,
        titulo: `${tarefa.titulo} (editado)`,
        inicio: emSegundos(20),
        recorrencia: { tipo: 'unica' },
      });

    setTarefa(await editarTarefa(atualizada, tarefa));
  });


  /* Aplica a configuração de alarme escolhida à tarefa atual. */
  const aplicarAlarme = () => executar(async () => {
    if (!tarefa) return;

    setTarefa(await alterarConfigAlarme(tarefa, alarme));
    Alert.alert('Alarme', 'Configuração aplicada à tarefa.');
  });


  const alternarHabilitada = () => executar(async () => {
    if (!tarefa) return;

    setTarefa(
      tarefa.habilitada === false
        ? await ativarTarefa(tarefa)
        : await desativarTarefa(tarefa)
    );
    await recarregar();
  });


  const excluir = () => executar(async () => {
    if (!tarefa) return;

    await excluirTarefa(tarefa.id);
    setTarefa(null);
    await recarregar();
  });


  if (confirmando) {
    return (
      <ConfirmacaoTela
        ocorrencia={confirmando.ocorrencia}
        exigeFoto={confirmando.exigeFoto}
        onConfirmar={confirmar}
        onFechar={() => setConfirmando(null)}
      />
    );
  }


  return (
    <ScrollView contentContainerStyle={styles.container}>

      <Text style={styles.titulo}>MyMemory</Text>
      <Text style={styles.subtitulo}>Teste de recorrência e confirmação</Text>

      {pendentes.length > 0 && (
        <View style={[styles.info, styles.pendentes]}>
          <Text style={styles.infoTitulo}>Para confirmar</Text>

          {pendentes.map(oc => (
            <View key={oc.id} style={styles.itemPendente}>
              <View style={{ flex: 1 }}>
                <Text style={styles.infoTexto}>{oc.titulo}</Text>
                <Text style={styles.infoMenor}>{formatar(oc.previsto)}</Text>
              </View>
              <Acao cor="#27ae60" texto="Concluí" onPress={() => abrirConfirmacao(oc)} />
            </View>
          ))}
        </View>
      )}

      <View style={[styles.linha, styles.escolhaConfirmacao]}>
        <Acao
          cor={comFoto ? '#bdc3c7' : '#27ae60'}
          texto="Confirmação simples"
          onPress={() => setComFoto(false)}
        />
        <Acao
          cor={comFoto ? '#27ae60' : '#bdc3c7'}
          texto="Confirmação com foto 📷"
          onPress={() => setComFoto(true)}
        />
      </View>

      <View style={[styles.info, styles.configAlarme]}>
        <Text style={styles.infoTitulo}>Alarme das novas tarefas</Text>
        <ConfigAlarmeEditor valor={alarme} onChange={setAlarme} />
      </View>

      {CENARIOS.map(cenario => (
        <TouchableOpacity
          key={cenario.nome}
          style={styles.botao}
          onPress={() => criar(cenario)}
          activeOpacity={0.7}
        >
          <Text style={styles.textoBotao}>{cenario.nome}</Text>
        </TouchableOpacity>
      ))}

      {tarefa && (
        <View style={styles.info}>

          <Text style={styles.infoTitulo}>{tarefa.titulo}</Text>

          <Text style={styles.infoTexto}>
            Alarme: {tarefa.habilitada === false ? 'DESLIGADO' : 'ligado'}
            {' · '}Ativo: {tarefa.ativo ? 'sim' : 'não'}
          </Text>

          <Text style={styles.infoTexto}>
            Som: {tarefa.alarme?.somTitulo ?? 'padrão'}
            {tarefa.alarme?.volumeCrescente ? ' · crescente' : ''}
            {tarefa.alarme?.vibrar === false ? ' · sem vibração' : ' · vibra'}
          </Text>

          <Text style={styles.infoTexto}>
            Confirmação: {tarefa.confirmacao === 'foto' ? 'com foto 📷' : 'simples'}
          </Text>

          <Text style={styles.infoTexto}>
            Próxima: {formatar(tarefa.proximaOcorrencia)}
          </Text>

          <Text style={styles.infoCodigo}>
            {JSON.stringify(tarefa.recorrencia, null, 2)}
          </Text>

          <View style={styles.linha}>
            <Acao cor="#7f8c8d" texto="Atualizar" onPress={atualizar} />
            <Acao cor="#8e44ad" texto="Pular próxima" onPress={pular} />
          </View>

          <View style={styles.linha}>
            <Acao cor="#f39c12" texto="Editar (+20 s)" onPress={editar} />
            <Acao cor="#e74c3c" texto="Excluir" onPress={excluir} />
          </View>

          <View style={styles.linha}>
            <Acao cor="#16a085" texto="Aplicar alarme escolhido" onPress={aplicarAlarme} />
            <Acao
              cor={tarefa.habilitada === false ? '#27ae60' : '#34495e'}
              texto={tarefa.habilitada === false ? 'Ligar' : 'Desligar'}
              onPress={alternarHabilitada}
            />
          </View>

        </View>
      )}

      {historico.length > 0 && (
        <View style={styles.info}>
          <Text style={styles.infoTitulo}>Histórico</Text>

          {historico.map(oc => (
            <View key={oc.id} style={styles.itemHistorico}>
              {oc.foto && (
                <Image source={{ uri: oc.foto }} style={styles.miniatura} />
              )}
              <View style={{ flex: 1 }}>
                <Text style={styles.infoTexto}>
                  {NOMES_ESTADO[oc.estado] ?? oc.estado} — {oc.titulo}
                </Text>
                <Text style={styles.infoMenor}>
                  Prevista: {formatar(oc.previsto)}
                  {oc.insistencias > 0 ? ` · insistiu ${oc.insistencias}x` : ''}
                  {oc.concluidaEm ? `\nConcluída: ${formatar(oc.concluidaEm)}` : ''}
                </Text>
              </View>
            </View>
          ))}
        </View>
      )}

    </ScrollView>
  );
}


function Acao({ cor, texto, onPress }) {
  return (
    <TouchableOpacity
      style={[styles.acao, { backgroundColor: cor }]}
      onPress={onPress}
      activeOpacity={0.7}
    >
      <Text style={styles.textoAcao}>{texto}</Text>
    </TouchableOpacity>
  );
}


const styles = StyleSheet.create({

  container: {
    flexGrow: 1,
    backgroundColor: '#fff',
    alignItems: 'center',
    padding: 20,
    paddingTop: 60,
  },

  titulo: {
    fontSize: 28,
    fontWeight: 'bold',
    marginBottom: 4,
  },

  subtitulo: {
    fontSize: 18,
    marginBottom: 24,
  },

  botao: {
    backgroundColor: '#3498db',
    padding: 14,
    borderRadius: 8,
    marginBottom: 10,
    width: '100%',
    alignItems: 'center',
  },

  textoBotao: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },

  info: {
    marginTop: 16,
    padding: 16,
    borderRadius: 8,
    backgroundColor: '#eee',
    width: '100%',
  },

  infoTitulo: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 8,
  },

  infoTexto: {
    fontSize: 16,
    marginBottom: 6,
  },

  infoMenor: {
    fontSize: 13,
    color: '#555',
  },

  pendentes: {
    backgroundColor: '#fdebd0',
    marginTop: 0,
    marginBottom: 16,
  },

  itemPendente: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 8,
  },

  itemHistorico: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderTopWidth: 1,
    borderTopColor: '#ddd',
    paddingVertical: 8,
  },

  miniatura: {
    width: 56,
    height: 56,
    borderRadius: 6,
    backgroundColor: '#ddd',
  },

  configAlarme: {
    marginTop: 0,
    marginBottom: 12,
  },

  escolhaConfirmacao: {
    width: '100%',
    marginTop: 0,
    marginBottom: 12,
  },

  infoCodigo: {
    fontFamily: 'monospace',
    fontSize: 12,
    marginVertical: 8,
  },

  linha: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 10,
  },

  acao: {
    flex: 1,
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
  },

  textoAcao: {
    color: '#fff',
    fontSize: 15,
    fontWeight: 'bold',
  },
});
