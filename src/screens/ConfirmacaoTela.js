import React, { useState } from 'react';

import {
  ActivityIndicator,
  Image,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';

import { Text } from '../components/Texto';

import CameraCaptura from '../components/CameraCaptura';
import { AvatarTarefa } from '../components/ui';
import { apagarFoto } from '../storage/photoStorage';
import { quando, useTema } from '../theme';


function formatar(iso) {
  return quando(iso) ?? '—';
}


/*
 * ============================================================
 * CONFIRMAÇÃO DA TAREFA
 * ============================================================
 *
 * Parar o alarme não conclui a tarefa: o usuário precisa
 * confirmar aqui que fez. Até lá o alarme volta a cada 5 min.
 *
 * Se a tarefa exige foto, o botão de confirmar só aparece
 * depois que a foto foi tirada.
 *
 * onConfirmar(ocorrencia, fotoTemporaria): se a confirmação
 * falhar, esta tela continua aberta com a foto, para tentar de novo.
 */
export default function ConfirmacaoTela({
  ocorrencia,
  tarefa = null,
  exigeFoto = false,
  onConfirmar,
  onFechar,
}) {

  const t = useTema();
  const [enviando, setEnviando] = useState(false);
  const [cameraAberta, setCameraAberta] = useState(false);
  const [foto, setFoto] = useState(null);

  const pendente = ocorrencia.estado === 'pendente';
  const podeConfirmar = pendente && (!exigeFoto || foto);


  const trocarFoto = (novaUri) => {
    apagarFoto(foto);
    setFoto(novaUri);
  };

  const confirmar = async () => {
    setEnviando(true);
    try {
      await onConfirmar(ocorrencia, foto);
    } finally {
      setEnviando(false);
    }
  };

  const fechar = () => {
    /* Foto tirada e não usada: descarta o temporário. */
    apagarFoto(foto);
    onFechar();
  };


  if (cameraAberta) {
    return (
      <CameraCaptura
        onFoto={uri => {
          trocarFoto(uri);
          setCameraAberta(false);
        }}
        onCancelar={() => setCameraAberta(false)}
      />
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: t.fundo }]}>

      {(tarefa?.cor ?? tarefa?.corAgenda) ? (
        <View style={[styles.faixa, { backgroundColor: tarefa.cor ?? tarefa.corAgenda }]} />
      ) : null}

      {(tarefa?.imagem || tarefa?.icone) ? (
        <View style={styles.avatar}>
          <AvatarTarefa tarefa={tarefa} tamanho={140} />
        </View>
      ) : null}

      <Text style={[styles.rotulo, { color: t.textoSuave }]}>Você fez esta tarefa?</Text>

      <Text style={[styles.titulo, { color: t.texto }]}>{ocorrencia.titulo}</Text>

      <Text style={[styles.detalhe, { color: t.textoSuave }]}>
        Prevista para {formatar(ocorrencia.previsto)}
      </Text>

      {ocorrencia.insistencias > 0 && (
        <Text style={[styles.detalhe, { color: t.textoSuave }]}>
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

      {pendente && exigeFoto && (
        <View style={styles.areaFoto}>

          {foto
            ? <Image source={{ uri: foto }} style={[styles.foto, { backgroundColor: t.cartaoAlt }]} />
            : (
              <Text style={[styles.detalhe, { color: t.textoSuave }]}>
                📷 Esta tarefa precisa de uma foto como comprovação.
              </Text>
            )}

          <TouchableOpacity
            style={[styles.botao, styles.botaoFoto]}
            onPress={() => setCameraAberta(true)}
            disabled={enviando}
            activeOpacity={0.7}
          >
            <Text style={styles.textoBotao}>
              {foto ? 'TIRAR OUTRA FOTO' : 'TIRAR FOTO'}
            </Text>
          </TouchableOpacity>

        </View>
      )}

      {podeConfirmar && (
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
        onPress={fechar}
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

  faixa: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 10,
  },

  avatar: {
    alignItems: 'center',
    marginBottom: 20,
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

  areaFoto: {
    marginTop: 24,
    alignItems: 'stretch',
  },

  foto: {
    width: '100%',
    aspectRatio: 3 / 4,
    maxHeight: 280,
    borderRadius: 10,
    backgroundColor: '#eee',
    resizeMode: 'cover',
  },

  botao: {
    padding: 18,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 20,
  },

  botaoFoto: {
    backgroundColor: '#3498db',
    marginTop: 12,
  },

  botaoConfirmar: {
    backgroundColor: '#27ae60',
    marginTop: 24,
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
