import {
  Alert,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

import MyModule from 'my-module';

export default function App() {

  const testarAlarme = async () => {
    try {

      const daquiDezSegundos = Date.now() + 10000;

      console.log(
        'Agendando para:',
        new Date(daquiDezSegundos).toLocaleString()
      );

      const sucesso = await MyModule.agendarAlarme(
        daquiDezSegundos,
        'teste_1',
        'agua'
      );

      console.log('Resultado:', sucesso);

      if (sucesso) {

        Alert.alert(
          'Alarme agendado',
          'Bloqueie a tela e aguarde 10 segundos.'
        );

      } else {

        Alert.alert(
          'Permissão necessária',
          'O Android abriu as configurações. Ative "Permitir alarmes e lembretes" e depois tente novamente.'
        );
      }

    } catch (e) {

      console.error(
        'Erro ao agendar alarme:',
        e
      );

      Alert.alert(
        'Erro',
        String(e)
      );
    }
  };

  return (
    <View style={styles.container}>

      <Text style={styles.titulo}>
        MyMemory no Linux!
      </Text>

      <TouchableOpacity
        style={styles.botao}
        onPress={testarAlarme}
        activeOpacity={0.7}
      >
        <Text style={styles.textoBotao}>
          Testar Alarme (10s)
        </Text>
      </TouchableOpacity>

    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },

  titulo: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 40,
  },

  botao: {
    backgroundColor: '#3498db',
    padding: 16,
    borderRadius: 8,
  },

  textoBotao: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
  },
});