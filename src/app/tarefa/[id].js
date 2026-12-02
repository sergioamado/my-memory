import React, { useCallback, useState } from 'react';

import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Switch,
  View,
} from 'react-native';

import { Text } from '../../components/Texto';

import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';

import { useApp } from '../../context/AppContext';
import ConfigAlarmeEditor from '../../components/ConfigAlarmeEditor';
import FormularioTarefa from '../../components/FormularioTarefa';
import SeletorAparencia from '../../components/SeletorAparencia';
import { apagarImagem } from '../../storage/imageStorage';
import {
  Botao,
  Cartao,
  Segmentado,
  TituloSecao,
  Vazio,
} from '../../components/ui';
import { criarTarefa } from '../../models/Task';
import {
  alterarAparencia,
  alterarConfigAlarme,
  alterarConfirmacao,
  ativarTarefa,
  desativarTarefa,
  editarTarefa,
  excluirTarefa,
  obterTarefa,
  pularProximaOcorrencia,
} from '../../services/taskService';
import { quando, useTema } from '../../theme';


/*
 * ============================================================
 * TAREFA (detalhes / edição)
 * ============================================================
 *
 * - Do app: formulário completo + ligar/desligar, pular a
 *   próxima e excluir.
 * - Da agenda: título e horário vêm da agenda (somente leitura);
 *   dá para ligar/desligar, escolher confirmação e som.
 */
export default function TarefaRota() {

  const t = useTema();
  const { id } = useLocalSearchParams();
  const { versao } = useApp();
  const [tarefa, setTarefa] = useState(undefined);

  useFocusEffect(
    useCallback(() => {
      obterTarefa(String(id)).then(setTarefa).catch(console.error);
    }, [id, versao])
  );

  if (tarefa === undefined) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', backgroundColor: t.fundo }}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  if (tarefa === null) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', backgroundColor: t.fundo }}>
        <Vazio icone="🤔" texto="Tarefa não encontrada." />
      </View>
    );
  }

  return tarefa.origem === 'agenda'
    ? <DetalhesAgenda tarefa={tarefa} onMudou={setTarefa} />
    : <EdicaoApp key={tarefa.id} tarefa={tarefa} onMudou={setTarefa} />;
}


/* Liga/desliga com aviso. */
function useAlternar(onMudou) {
  const { avisar, recarregar } = useApp();

  return async (tarefa, ligar) => {
    try {
      const nova = ligar ? await ativarTarefa(tarefa) : await desativarTarefa(tarefa);
      onMudou(nova);
      avisar(
        ligar
          ? `🔔 Alarme ligado${nova.proximaOcorrencia ? `: toca ${quando(nova.proximaOcorrencia)}` : ''}`
          : '🔕 Alarme desligado',
        ligar ? 'sucesso' : 'info'
      );
      recarregar();
    } catch (erro) {
      Alert.alert('Não foi possível alterar', String(erro.message ?? erro));
    }
  };
}


function CartaoEstado({ tarefa, onAlternar }) {
  const t = useTema();
  const ligado = tarefa.habilitada !== false;

  return (
    <Cartao>
      <View style={estilos.linha}>
        <View style={{ flex: 1 }}>
          <Text style={[estilos.forte, { color: t.texto }]}>
            {ligado ? '🔔 Alarme ligado' : '🔕 Alarme desligado'}
          </Text>
          <Text style={{ color: t.textoSuave, marginTop: 2 }}>
            {!ligado
              ? 'Não vai tocar até ser ligado de novo.'
              : tarefa.proximaOcorrencia
                ? `Próximo: ${quando(tarefa.proximaOcorrencia)}`
                : 'Sem próximas ocorrências.'}
          </Text>
        </View>
        <Switch
          value={ligado}
          onValueChange={v => onAlternar(tarefa, v)}
          trackColor={{ true: t.primaria }}
          thumbColor="#ffffff"
        />
      </View>
    </Cartao>
  );
}


/*
 * ------------------------------------------------------------
 * TAREFA DO APP
 * ------------------------------------------------------------
 */
function EdicaoApp({ tarefa, onMudou }) {

  const t = useTema();
  const { avisar, recarregar } = useApp();
  const alternar = useAlternar(onMudou);

  const salvar = async (campos) => {
    const atualizada = criarTarefa({ ...tarefa, ...campos });
    const salva = await editarTarefa(atualizada, tarefa);

    /* Imagem trocada ou removida: apaga a antiga. */
    if (tarefa.imagem && tarefa.imagem !== salva.imagem) {
      apagarImagem(tarefa.imagem);
    }
    avisar(`✏️ Tarefa salva: toca ${quando(salva.proximaOcorrencia)}`);
    recarregar();
    router.back();
  };

  const pular = async () => {
    try {
      const nova = await pularProximaOcorrencia(tarefa);
      onMudou(nova);
      avisar(
        nova.proximaOcorrencia
          ? `⏭ Pulada. Próximo: ${quando(nova.proximaOcorrencia)}`
          : '⏭ Pulada. Não há outras ocorrências.',
        'info'
      );
      recarregar();
    } catch (erro) {
      Alert.alert('Não foi possível pular', String(erro.message ?? erro));
    }
  };

  const excluir = () => {
    Alert.alert(
      'Excluir tarefa',
      `Excluir "${tarefa.titulo}"? O alarme para de tocar. O histórico é mantido.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Excluir',
          style: 'destructive',
          onPress: async () => {
            try {
              await excluirTarefa(tarefa.id);
              avisar(`🗑 "${tarefa.titulo}" excluída`, 'info');
              recarregar();
              router.back();
            } catch (erro) {
              Alert.alert('Não foi possível excluir', String(erro.message ?? erro));
            }
          },
        },
      ]
    );
  };

  const recorrente = tarefa.recorrencia?.tipo !== 'unica';

  return (
    <>
      <Stack.Screen options={{ title: 'Editar tarefa' }} />
      <FormularioTarefa
        tarefa={tarefa}
        textoSalvar="Salvar alterações"
        onSalvar={salvar}
        extras={
          <>
            <TituloSecao>Estado</TituloSecao>
            <CartaoEstado tarefa={tarefa} onAlternar={alternar} />

            <View style={estilos.acoes}>
              {recorrente && tarefa.habilitada !== false && tarefa.proximaOcorrencia && (
                <Botao variante="neutra" texto="⏭ Pular a próxima" onPress={pular} style={{ flex: 1 }} />
              )}
              <Botao variante="perigo" texto="🗑 Excluir" onPress={excluir} style={{ flex: 1 }} />
            </View>

            <Text style={[estilos.nota, { color: t.textoFraco }]}>
              Ao salvar, a contagem de “vezes” recomeça e o alarme é ligado.
            </Text>
          </>
        }
      />
    </>
  );
}


/*
 * ------------------------------------------------------------
 * EVENTO DA AGENDA
 * ------------------------------------------------------------
 */
function DetalhesAgenda({ tarefa, onMudou }) {

  const t = useTema();
  const { avisar, recarregar } = useApp();
  const alternar = useAlternar(onMudou);

  const [confirmacao, setConfirmacao] = useState(tarefa.confirmacao ?? 'simples');
  const [alarme, setAlarme] = useState(tarefa.alarme);
  const [aparencia, setAparencia] = useState({
    cor: tarefa.cor ?? null,
    icone: tarefa.icone ?? null,
    imagem: tarefa.imagem ?? null,
  });
  const [salvando, setSalvando] = useState(false);

  const mudou =
    confirmacao !== (tarefa.confirmacao ?? 'simples') ||
    JSON.stringify(alarme) !== JSON.stringify(tarefa.alarme) ||
    aparencia.cor !== (tarefa.cor ?? null) ||
    aparencia.icone !== (tarefa.icone ?? null) ||
    aparencia.imagem !== (tarefa.imagem ?? null);

  const salvar = async () => {
    setSalvando(true);
    try {
      let nova = await alterarConfirmacao(tarefa, confirmacao);
      nova = await alterarConfigAlarme(nova, alarme);
      nova = await alterarAparencia(nova, aparencia);
      onMudou(nova);
      avisar('🔔 Preferências do evento salvas');
      recarregar();
    } catch (erro) {
      Alert.alert('Erro', String(erro.message ?? erro));
    } finally {
      setSalvando(false);
    }
  };

  return (
    <ScrollView
      style={{ backgroundColor: t.fundo }}
      contentContainerStyle={estilos.conteudo}
    >
      <Stack.Screen options={{ title: 'Evento da agenda' }} />

      <Cartao>
        <Text style={[estilos.titulo, { color: t.texto }]}>📅 {tarefa.titulo}</Text>
        <Text style={{ color: t.textoSuave, marginTop: 4 }}>
          {tarefa.nomeAgenda ? `Agenda: ${tarefa.nomeAgenda}` : 'Agenda do celular'}
        </Text>
        <Text style={{ color: t.textoSuave, marginTop: 8, fontSize: 13 }}>
          Título e horários vêm da agenda: para mudar, edite o evento no Google Agenda.
          O alarme toca no lembrete do evento.
        </Text>
      </Cartao>

      <CartaoEstado tarefa={tarefa} onAlternar={alternar} />

      <TituloSecao>Como confirmar</TituloSecao>
      <Cartao>
        <Segmentado
          opcoes={[
            { valor: 'simples', rotulo: '✔️ Simples' },
            { valor: 'foto', rotulo: '📷 Com foto' },
          ]}
          valor={confirmacao}
          onChange={setConfirmacao}
        />
      </Cartao>

      <TituloSecao>Aparência</TituloSecao>
      <Cartao>
        <SeletorAparencia
          valor={aparencia}
          onChange={setAparencia}
          nomeImagem={tarefa.id}
          corPadrao={tarefa.corAgenda}
        />
      </Cartao>

      <TituloSecao>Alarme</TituloSecao>
      <Cartao>
        <ConfigAlarmeEditor valor={alarme} onChange={setAlarme} />
      </Cartao>

      <Botao texto="Salvar" onPress={salvar} carregando={salvando} desativado={!mudou} />
    </ScrollView>
  );
}


const estilos = StyleSheet.create({

  conteudo: {
    padding: 16,
    paddingBottom: 40,
  },

  linha: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },

  forte: {
    fontSize: 16,
    fontWeight: 'bold',
  },

  titulo: {
    fontSize: 22,
    fontWeight: 'bold',
  },

  acoes: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 8,
  },

  nota: {
    fontSize: 12,
    textAlign: 'center',
    marginTop: 4,
  },
});
