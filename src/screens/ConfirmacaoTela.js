import React, { useState } from 'react';

import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';


function formatar(iso) {
  return iso ? new Date(iso).toLocaleString() : '—';
}


/*
 * ============================================================
 * CONFIRMAÇÃO DA TAREFA
 * ============================================================
 *
 * Parar o alarme não conclui a tarefa: o usuário precisa
 * confirmar aqui que fez. Até lá o alarme volta a cada 5 min.
 *
 * (Fase 2c: tarefas com foto obrigatória vão pedir a foto aqui.)
 */
export default function ConfirmacaoTela({
  ocorrencia,
  onConfirmar,
  onFechar,
}) {

  const [enviando, setEnviando] = useState(false);

  const pendente = ocorrencia.estado === 'pendente';

  const confirmar = async () => {
    setEnviando(true);
    try {
      await onConfirmar(ocorrencia);
    } finally {
      setEnviando(false);
    }
  };

  return (
    <View style={styles.container}>

      <Text style={styles.rotulo}>Você fez esta tarefa?</Text>

      <Text style={styles.titulo}>{ocorrencia.titulo}</Text>

      <Text style={styles.detalhe}>
        Prevista para {formatar(ocorrencia.previsto)}
      </Text>

      {ocorrencia.insistencias > 0 && (
        <Text style={styles.detalhe}>
          O alarme já insistiu {ocorrencia.insistencias}{' '}
          {ocorrencia.insistencias === 1 ? 'vez' : 'vezes'}
        </Text>
      )}

      {!pendente && (
        <Text style={styles.aviso}>
          {ocorrencia.estado === 'concluida'
            ? 'Esta tarefa já foi confirmada.'
            : 'O prazo passou: a próxima ocorrência já tocou.'}
        </Text>
      )}

      {pendente && (
        <TouchableOpacity
          style={[styles.botao, styles.botaoConfirmar]}
          onPress={confirmar}
          disabled={enviando}
          activeOpacity={0.7}
        >
          {enviando
            ? <ActivityIndicator color="#fff" />
            : <Text style={styles.textoBotao}>SIM, EU FIZ</Text>}
        </TouchableOpacity>
      )}

      <TouchableOpacity
        style={[styles.botao, styles.botaoFechar]}
        onPress={onFechar}
        disabled={enviando}
        activeOpacity={0.7}
      >
        <Text style={styles.textoBotao}>
          {pendente ? 'AINDA NÃO (volta em 5 min)' : 'FECHAR'}
        </Text>
      </TouchableOpacity>

    </View>
  );
}


const styles = StyleSheet.create({

  container: {
    flex: 1,
    backgroundColor: '#fff',
    justifyContent: 'center',
    padding: 24,
  },

  rotulo: {
    fontSize: 18,
    textAlign: 'center',
    color: '#555',
    marginBottom: 12,
  },

  titulo: {
    fontSize: 28,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 16,
  },

  detalhe: {
    fontSize: 16,
    textAlign: 'center',
    color: '#555',
    marginBottom: 6,
  },

  aviso: {
    fontSize: 16,
    textAlign: 'center',
    color: '#c0392b',
    marginTop: 16,
  },

  botao: {
    padding: 18,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 20,
  },

  botaoConfirmar: {
    backgroundColor: '#27ae60',
    marginTop: 40,
  },

  botaoFechar: {
    backgroundColor: '#7f8c8d',
  },

  textoBotao: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
  },
});
