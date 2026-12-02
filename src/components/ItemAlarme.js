import React from 'react';

import {
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';

import { Text } from './Texto';
import { AvatarTarefa } from './ui';
import { useTema } from '../theme';


const ESTADOS = {
  concluida: { icone: '✅', texto: 'concluída' },
  perdida: { icone: '❌', texto: 'perdida' },
  pendente: { icone: '⏳', texto: 'esperando confirmação' },
};


/*
 * Uma linha da linha do tempo: horário, avatar do alarme (imagem,
 * ícone ou origem 📱/📅 na cor escolhida), título e, opcionalmente,
 * o estado (histórico).
 *
 * tarefa: a tarefa do alarme (para cor/ícone/imagem), se existir.
 * indice: posição na lista (para o estilo listrado e as linhas).
 */
export default function ItemAlarme({
  hora,
  origem,
  titulo,
  detalhe,
  estado,
  onPress,
  direita,
  tarefa,
  indice = 0,
}) {

  const t = useTema();
  const info = estado ? ESTADOS[estado] : null;
  const passado = estado === 'concluida' || estado === 'perdida';
  const cor = tarefa?.cor ?? tarefa?.corAgenda ?? null;

  const separacao =
    t.estiloLista === 'listrado'
      ? {
        backgroundColor: indice % 2 === 1 ? t.cartaoAlt : 'transparent',
        borderRadius: 10,
        paddingHorizontal: 8,
      }
      : {
        borderTopWidth: indice === 0 ? 0 : StyleSheet.hairlineWidth,
        borderTopColor: t.borda,
      };

  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={!onPress}
      activeOpacity={0.6}
      style={[estilos.linha, separacao]}
    >
      {cor ? <View style={[estilos.barra, { backgroundColor: cor }]} /> : null}

      <Text style={[estilos.hora, { color: passado ? t.textoFraco : t.texto }]}>{hora}</Text>

      <AvatarTarefa tarefa={tarefa} origem={origem} tamanho={30} />

      <View style={{ flex: 1 }}>
        <Text
          style={[estilos.titulo, { color: passado ? t.textoSuave : t.texto }]}
          numberOfLines={2}
        >
          {titulo}
        </Text>

        {(info || detalhe || origem === 'agenda') ? (
          <Text style={[estilos.detalhe, { color: t.textoSuave }]} numberOfLines={1}>
            {info ? `${info.icone} ${info.texto}` : ''}
            {info && detalhe ? ' · ' : ''}
            {detalhe ?? ''}
            {origem === 'agenda' ? `${info || detalhe ? ' · ' : ''}📅 agenda` : ''}
          </Text>
        ) : null}
      </View>

      {direita}
    </TouchableOpacity>
  );
}


const estilos = StyleSheet.create({

  linha: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
  },

  barra: {
    width: 4,
    alignSelf: 'stretch',
    borderRadius: 2,
  },

  hora: {
    width: 52,
    fontSize: 17,
    fontWeight: 'bold',
    fontVariant: ['tabular-nums'],
  },

  titulo: {
    fontSize: 16,
  },

  detalhe: {
    fontSize: 13,
    marginTop: 2,
  },
});
