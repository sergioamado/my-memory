import React, {
  useRef,
  useState,
} from 'react';

import {
  ActivityIndicator,
  Linking,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';

import { Text } from './Texto';

import {
  CameraView,
  useCameraPermissions,
} from 'expo-camera';


/*
 * ============================================================
 * CAPTURA DE FOTO
 * ============================================================
 *
 * Tela cheia com a câmera traseira. Chama onFoto(uri) com o
 * arquivo TEMPORÁRIO da foto; quem chama decide se guarda.
 */
export default function CameraCaptura({ onFoto, onCancelar }) {

  const cameraRef = useRef(null);

  const [permissao, pedirPermissao] = useCameraPermissions();
  const [pronta, setPronta] = useState(false);
  const [capturando, setCapturando] = useState(false);
  const [erro, setErro] = useState(null);


  const capturar = async () => {

    if (!pronta || capturando || !cameraRef.current) return;

    setCapturando(true);
    setErro(null);

    try {
      const foto =
        await cameraRef.current.takePictureAsync({ quality: 0.7 });

      onFoto(foto.uri);

    } catch (e) {
      console.error('ERRO AO TIRAR FOTO:', e);
      setErro('Não foi possível tirar a foto. Tente de novo.');
      setCapturando(false);
    }
  };


  /* Ainda carregando o estado da permissão. */
  if (!permissao) {
    return (
      <View style={styles.centro}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  if (!permissao.granted) {
    return (
      <View style={styles.centro}>

        <Text style={styles.mensagem}>
          Para concluir esta tarefa é preciso tirar uma foto.
          Permita o acesso à câmera.
        </Text>

        <TouchableOpacity
          style={styles.botao}
          onPress={
            permissao.canAskAgain
              ? pedirPermissao
              : () => Linking.openSettings()
          }
        >
          <Text style={styles.textoBotao}>
            {permissao.canAskAgain ? 'PERMITIR CÂMERA' : 'ABRIR CONFIGURAÇÕES'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.botao, styles.botaoSecundario]}
          onPress={onCancelar}
        >
          <Text style={styles.textoBotao}>VOLTAR</Text>
        </TouchableOpacity>

      </View>
    );
  }

  return (
    <View style={styles.container}>

      <CameraView
        ref={cameraRef}
        style={StyleSheet.absoluteFill}
        facing="back"
        onCameraReady={() => setPronta(true)}
        onMountError={({ message }) => setErro(message)}
      />

      {erro && <Text style={styles.erro}>{erro}</Text>}

      <View style={styles.barra}>

        <TouchableOpacity
          style={styles.cancelar}
          onPress={onCancelar}
          disabled={capturando}
        >
          <Text style={styles.textoBotao}>Cancelar</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.disparo, (!pronta || capturando) && styles.desativado]}
          onPress={capturar}
          disabled={!pronta || capturando}
          accessibilityLabel="Tirar foto"
        >
          {capturando && <ActivityIndicator color="#333" />}
        </TouchableOpacity>

        {/* Espaço para centralizar o botão de disparo. */}
        <View style={styles.cancelar} />

      </View>

    </View>
  );
}


const styles = StyleSheet.create({

  container: {
    flex: 1,
    backgroundColor: '#000',
  },

  centro: {
    flex: 1,
    justifyContent: 'center',
    padding: 24,
    backgroundColor: '#fff',
  },

  mensagem: {
    fontSize: 18,
    textAlign: 'center',
    marginBottom: 24,
  },

  botao: {
    backgroundColor: '#3498db',
    padding: 16,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 12,
  },

  botaoSecundario: {
    backgroundColor: '#7f8c8d',
  },

  textoBotao: {
    color: '#fff',
    fontSize: 17,
    fontWeight: 'bold',
  },

  erro: {
    position: 'absolute',
    top: 60,
    left: 16,
    right: 16,
    color: '#fff',
    backgroundColor: 'rgba(192, 57, 43, 0.9)',
    padding: 12,
    borderRadius: 8,
    textAlign: 'center',
  },

  barra: {
    position: 'absolute',
    bottom: 40,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
  },

  cancelar: {
    width: 90,
    alignItems: 'center',
  },

  disparo: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: '#fff',
    borderWidth: 5,
    borderColor: 'rgba(255, 255, 255, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },

  desativado: {
    opacity: 0.5,
  },
});
