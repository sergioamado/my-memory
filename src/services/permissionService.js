import {
  Alert,
  PermissionsAndroid,
  Platform,
} from 'react-native';

import MyModule from 'my-module';


/*
 * Pergunta ao usuário e, se ele aceitar, abre as Configurações.
 * Resolve quando o usuário escolhe uma opção.
 */
function pedirConfiguracao(titulo, mensagem, abrir) {

  return new Promise(resolve => {

    Alert.alert(
      titulo,
      mensagem,
      [
        {
          text: 'Agora não',
          style: 'cancel',
          onPress: () => resolve(false),
        },
        {
          text: 'Abrir configurações',
          onPress: () => resolve(abrir()),
        },
      ],
      { cancelable: false }
    );
  });
}


/*
 * VERIFICA AS PERMISSÕES NECESSÁRIAS PARA O ALARME
 *
 * 1. Notificações (Android 13+): sem ela o alarme não aparece
 *    com o app fechado.
 * 2. Alarme exato (Android 12+): sem ela o alarme não é agendado.
 * 3. Tela cheia (Android 14+): sem ela o alarme aparece só como
 *    notificação, sem abrir a tela sobre a tela bloqueada.
 *
 * Retorna um resumo do estado de cada permissão.
 */
export async function verificarPermissoesAlarme() {

  if (Platform.OS !== 'android') {
    return {
      notificacao: true,
      alarmeExato: true,
      telaCheia: true,
    };
  }

  let notificacao = true;

  if (Platform.Version >= 33) {

    const resultado =
      await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS
      );

    notificacao =
      resultado === PermissionsAndroid.RESULTS.GRANTED;

    if (!notificacao) {
      Alert.alert(
        'Notificações desativadas',
        'Sem notificações, os alarmes não aparecem quando o app ' +
        'está fechado. Ative nas configurações do app.'
      );
    }
  }

  const alarmeExato =
    MyModule.podeAgendarAlarmeExato();

  if (!alarmeExato) {
    await pedirConfiguracao(
      'Permitir alarmes',
      'O MyMemory precisa de permissão para tocar alarmes no ' +
      'horário exato.',
      () => MyModule.abrirConfiguracaoAlarmeExato()
    );
  }

  const telaCheia =
    MyModule.podeUsarTelaCheia();

  if (!telaCheia) {
    await pedirConfiguracao(
      'Permitir tela de alarme',
      'Para o alarme abrir por cima da tela bloqueada, permita ' +
      'notificações em tela cheia.',
      () => MyModule.abrirConfiguracaoTelaCheia()
    );
  }

  const estado = {
    notificacao,
    alarmeExato,
    telaCheia,
  };

  console.log(
    'PERMISSÕES DO ALARME:',
    estado
  );

  return estado;
}
