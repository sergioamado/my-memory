import React, {
  useEffect,
  useState,
} from 'react';

import {
  Alert,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

import { criarTarefa } from './src/models/Task';

import {
  criarTarefaComAlarme,
  editarTarefa,
  excluirTarefa,
} from './src/services/taskService';

import { verificarPermissoesAlarme } from './src/services/permissionService';


export default function App() {

  const [tarefaTeste, setTarefaTeste] =
    useState(null);


  /*
   * Ao abrir o app, garante as permissões do alarme.
   */
  useEffect(() => {
    verificarPermissoesAlarme().catch(erro =>
      console.error('ERRO AO VERIFICAR PERMISSÕES:', erro)
    );
  }, []);


  /*
   * CRIA ALARME PARA +10 SEGUNDOS
   */
  const criarTeste = async () => {

    try {
const tarefa =
  criarTarefa({

    id:
      `recorrencia_min_${Date.now()}`,

    titulo:
      'Teste recorrência 1 minuto',

    tipo:
      'teste_recorrencia',

    descricao:
      'Alarme recorrente a cada 1 minuto',

    timestamp:
      new Date(
        Date.now() + 10000
      ).toISOString(),

    recorrente:
      true,

    tipoRecorrencia:
      'intervalo',

    intervaloValor:
      1,

    intervaloUnidade:
      'minutos',

  });


      console.log(
        'CRIANDO TAREFA:',
        tarefa
      );


      await criarTarefaComAlarme(
        tarefa
      );


      setTarefaTeste(tarefa);


      console.log(
        'ALARME ORIGINAL CRIADO:',
        tarefa.id
      );


      Alert.alert(
        'Alarme criado',
        'O alarme tocará em 10 segundos.\n\nAgora pressione EDITAR antes que ele toque.'
      );


    } catch (erro) {

      console.error(
        'ERRO AO CRIAR:',
        erro
      );


      Alert.alert(
        'Erro',
        String(erro)
      );
    }
  };


  /*
   * ALTERA O ALARME:
   *
   * +10 segundos
   *       ↓
   * cancela
   *       ↓
   * +20 segundos
   */
  const editarTeste = async () => {

    if (!tarefaTeste) {

      Alert.alert(
        'Aviso',
        'Primeiro crie o alarme.'
      );

      return;
    }


    try {

      const tarefaAnterior =
        tarefaTeste;


      const tarefaAtualizada = {

        ...tarefaAnterior,

        descricao:
          'Horário alterado para +20 segundos',

        timestamp:
  new Date(
    Date.now() + 20000
  ).toISOString(),

      };


      console.log(
        'EDITANDO TAREFA:',
        tarefaAnterior.id
      );


      console.log(
        'HORÁRIO ANTIGO:',
        new Date(
          tarefaAnterior.timestamp
        ).toLocaleTimeString()
      );


      console.log(
        'NOVO HORÁRIO:',
        new Date(
          tarefaAtualizada.timestamp
        ).toLocaleTimeString()
      );


      const resultado =
        await editarTarefa(
          tarefaAtualizada,
          tarefaAnterior
        );


      setTarefaTeste(
        resultado
      );


      console.log(
        'TAREFA EDITADA:',
        resultado
      );


      Alert.alert(
        'Alarme alterado',
        'O alarme antigo foi cancelado.\n\nO novo alarme tocará em aproximadamente 20 segundos.'
      );


    } catch (erro) {

      console.error(
        'ERRO AO EDITAR:',
        erro
      );


      Alert.alert(
        'Erro',
        String(erro)
      );
    }
  };

  /*
 * ============================================================
 * EXCLUIR TAREFA DE TESTE
 * ============================================================
 */
const excluirTeste = async () => {

  if (!tarefaTeste) {

    Alert.alert(
      'Aviso',
      'Primeiro crie uma tarefa.'
    );

    return;
  }

  try {

    const id =
      tarefaTeste.id;

    console.log(
      'INICIANDO EXCLUSÃO:',
      id
    );

    await excluirTarefa(
      id
    );

    setTarefaTeste(
      null
    );

    console.log(
      'TAREFA EXCLUÍDA:',
      id
    );

    Alert.alert(
      'Tarefa excluída',
      'A tarefa foi removida e o alarme foi cancelado.'
    );

  } catch (erro) {

    console.error(
      'ERRO AO EXCLUIR:',
      erro
    );

    Alert.alert(
      'Erro',
      String(erro)
    );
  }
};


  return (
    <View style={styles.container}>

      <Text style={styles.titulo}>
        MyMemory
      </Text>


      <Text style={styles.subtitulo}>
        Teste de edição de alarme
      </Text>


      <TouchableOpacity
        style={styles.botao}
        onPress={criarTeste}
        activeOpacity={0.7}
      >

        <Text style={styles.textoBotao}>
          CRIAR ALARME +10s
        </Text>

      </TouchableOpacity>


      <TouchableOpacity
        style={styles.botaoEditar}
        onPress={editarTeste}
        activeOpacity={0.7}
      >

        <Text style={styles.textoBotao}>
          EDITAR PARA +20s
        </Text>

      </TouchableOpacity>

      <TouchableOpacity
  style={styles.botaoExcluir}
  onPress={excluirTeste}
  activeOpacity={0.7}
>

  <Text style={styles.textoBotao}>
    EXCLUIR TAREFA
  </Text>

</TouchableOpacity>


      {tarefaTeste && (

        <View style={styles.info}>

          <Text style={styles.infoTexto}>
            ID: {tarefaTeste.id}
          </Text>

          <Text style={styles.infoTexto}>
            Horário:{' '}
            {new Date(
              tarefaTeste.timestamp
            ).toLocaleTimeString()}
          </Text>

          <Text style={styles.infoTexto}>
            {tarefaTeste.descricao}
          </Text>

        </View>

      )}

    </View>
  );
}


const styles = StyleSheet.create({

  container: {
    flex: 1,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },


  titulo: {
    fontSize: 28,
    fontWeight: 'bold',
    marginBottom: 10,
  },


  subtitulo: {
    fontSize: 18,
    marginBottom: 40,
  },


  botao: {
    backgroundColor: '#3498db',
    padding: 16,
    borderRadius: 8,
    marginBottom: 20,
    minWidth: 240,
    alignItems: 'center',
  },


  botaoEditar: {
    backgroundColor: '#f39c12',
    padding: 16,
    borderRadius: 8,
    marginBottom: 30,
    minWidth: 240,
    alignItems: 'center',
  },


  textoBotao: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
  },


  info: {
    marginTop: 20,
    padding: 20,
    borderRadius: 8,
    backgroundColor: '#eee',
    width: '100%',
  },


  infoTexto: {
    fontSize: 16,
    marginBottom: 8,
  },

  botaoExcluir: {
  backgroundColor: '#e74c3c',
  padding: 16,
  borderRadius: 8,
  marginBottom: 30,
  minWidth: 240,
  alignItems: 'center',
},

});