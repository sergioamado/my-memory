import React from 'react';

import {
  ActivityIndicator,
  Image,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';

import { Text } from './Texto';

import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTema } from '../theme';


/*
 * ============================================================
 * PEÇAS DE INTERFACE (seguem o tema claro/escuro)
 * ============================================================
 */


/* Cabeçalho das abas: título grande + conteúdo à direita. */
export function Cabecalho({ titulo, subtitulo, direita }) {
  const t = useTema();
  const insets = useSafeAreaInsets();

  return (
    <View style={[estilos.cabecalho, { paddingTop: insets.top + 12, backgroundColor: t.fundo }]}>
      <View style={{ flex: 1 }}>
        <Text style={[estilos.tituloGrande, { color: t.texto }]}>{titulo}</Text>
        {subtitulo ? (
          <Text style={[estilos.subtitulo, { color: t.textoSuave }]}>{subtitulo}</Text>
        ) : null}
      </View>
      {direita}
    </View>
  );
}


export function Cartao({ children, style }) {
  const t = useTema();
  return (
    <View style={[estilos.cartao, { backgroundColor: t.cartao, borderColor: t.borda }, style]}>
      {children}
    </View>
  );
}


export function TituloSecao({ children, direita }) {
  const t = useTema();
  return (
    <View style={estilos.tituloSecao}>
      <Text style={[estilos.textoSecao, { color: t.textoSuave }]}>{children}</Text>
      {direita}
    </View>
  );
}


/* variante: 'primaria' | 'sucesso' | 'perigo' | 'neutra' | 'contorno' */
export function Botao({ texto, onPress, variante = 'primaria', carregando, desativado, style, pequeno }) {
  const t = useTema();

  const fundo = {
    primaria: t.primaria,
    sucesso: t.sucesso,
    perigo: t.perigo,
    neutra: t.cartaoAlt,
    contorno: 'transparent',
  }[variante];

  const corTexto =
    variante === 'neutra' ? t.texto
      : variante === 'contorno' ? t.primaria
        : t.sobrePrimaria;

  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={desativado || carregando}
      activeOpacity={0.75}
      style={[
        estilos.botao,
        pequeno && estilos.botaoPequeno,
        { backgroundColor: fundo, opacity: desativado ? 0.5 : 1 },
        variante === 'contorno' && { borderWidth: 1.5, borderColor: t.primaria },
        style,
      ]}
    >
      {carregando
        ? <ActivityIndicator color={corTexto} />
        : <Text style={[estilos.textoBotao, pequeno && { fontSize: 14 }, { color: corTexto }]}>{texto}</Text>}
    </TouchableOpacity>
  );
}


/* Opções lado a lado (uma escolhida). */
export function Segmentado({ opcoes, valor, onChange }) {
  const t = useTema();
  return (
    <View style={[estilos.segmentado, { backgroundColor: t.cartaoAlt }]}>
      {opcoes.map(o => {
        const ativo = o.valor === valor;
        return (
          <TouchableOpacity
            key={String(o.valor)}
            onPress={() => onChange(o.valor)}
            style={[estilos.segmento, ativo && { backgroundColor: t.cartao, elevation: 2 }]}
            activeOpacity={0.8}
          >
            <Text
              style={[estilos.textoSegmento, { color: ativo ? t.texto : t.textoSuave }]}
              numberOfLines={1}
            >
              {o.rotulo}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}


export function Chip({ texto, ativo, onPress }) {
  const t = useTema();
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.75}
      style={[
        estilos.chip,
        {
          backgroundColor: ativo ? t.primaria : t.cartaoAlt,
          borderColor: ativo ? t.primaria : t.borda,
        },
      ]}
    >
      <Text style={{ color: ativo ? t.sobrePrimaria : t.texto, fontWeight: '600' }}>{texto}</Text>
    </TouchableOpacity>
  );
}


export function Vazio({ icone = '🗓️', texto }) {
  const t = useTema();
  return (
    <View style={estilos.vazio}>
      <Text style={{ fontSize: 32 }}>{icone}</Text>
      <Text style={[estilos.textoVazio, { color: t.textoSuave }]}>{texto}</Text>
    </View>
  );
}


/* Botão + flutuante. */
export function BotaoFlutuante({ onPress, rotulo = '+' }) {
  const t = useTema();
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.85}
      style={[estilos.flutuante, { backgroundColor: t.primaria }]}
      accessibilityLabel="Nova tarefa"
    >
      <Text style={estilos.textoFlutuante}>{rotulo}</Text>
    </TouchableOpacity>
  );
}


/*
 * Avatar do alarme: imagem escolhida, ou ícone num círculo da cor
 * do alarme, ou a origem (📱 app / 📅 agenda).
 */
export function AvatarTarefa({ tarefa, origem, tamanho = 40 }) {
  const t = useTema();
  const cor = tarefa?.cor ?? tarefa?.corAgenda ?? null;
  const redondo = { width: tamanho, height: tamanho, borderRadius: tamanho / 2 };

  if (tarefa?.imagem) {
    return (
      <Image
        source={{ uri: tarefa.imagem }}
        style={[redondo, cor && { borderWidth: 2.5, borderColor: cor }]}
      />
    );
  }

  const ehAgenda = (tarefa?.origem ?? origem) === 'agenda';

  return (
    <View
      style={[
        redondo,
        estilos.avatar,
        { backgroundColor: cor ? cor + '33' : t.cartaoAlt, borderColor: cor ?? 'transparent' },
      ]}
    >
      <Text style={{ fontSize: tamanho * 0.5 }}>
        {tarefa?.icone ?? (ehAgenda ? '📅' : '📱')}
      </Text>
    </View>
  );
}


/*
 * Estilo de uma linha de lista conforme Ajustes -> Aparência:
 * - cartoes: cada item num cartão separado;
 * - linhas: itens colados com uma linha separando;
 * - listrado: itens colados com fundo alternado (zebra).
 */
export function estiloItemLista(t, indice, total) {

  if (t.estiloLista === 'cartoes') {
    return {
      backgroundColor: t.cartao,
      borderRadius: 14,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: t.borda,
      marginBottom: 8,
    };
  }

  const primeiro = indice === 0;
  const ultimo = indice === total - 1;

  return {
    backgroundColor:
      t.estiloLista === 'listrado' && indice % 2 === 1 ? t.cartaoAlt : t.cartao,
    borderTopLeftRadius: primeiro ? 14 : 0,
    borderTopRightRadius: primeiro ? 14 : 0,
    borderBottomLeftRadius: ultimo ? 14 : 0,
    borderBottomRightRadius: ultimo ? 14 : 0,
    borderBottomWidth: t.estiloLista === 'linhas' && !ultimo ? StyleSheet.hairlineWidth : 0,
    borderColor: t.borda,
    marginBottom: ultimo ? 8 : 0,
  };
}


const estilos = StyleSheet.create({

  avatar: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
  },

  cabecalho: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: 20,
    paddingBottom: 12,
    gap: 12,
  },

  tituloGrande: {
    fontSize: 30,
    fontWeight: 'bold',
  },

  subtitulo: {
    fontSize: 15,
    marginTop: 2,
  },

  cartao: {
    borderRadius: 16,
    padding: 16,
    borderWidth: StyleSheet.hairlineWidth,
    marginBottom: 12,
  },

  tituloSecao: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
    marginBottom: 8,
    paddingHorizontal: 4,
  },

  textoSecao: {
    fontSize: 13,
    fontWeight: 'bold',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },

  botao: {
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },

  botaoPequeno: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 10,
  },

  textoBotao: {
    fontSize: 16,
    fontWeight: 'bold',
  },

  segmentado: {
    flexDirection: 'row',
    borderRadius: 12,
    padding: 3,
  },

  segmento: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 6,
    borderRadius: 10,
    alignItems: 'center',
  },

  textoSegmento: {
    fontSize: 14,
    fontWeight: '600',
  },

  chip: {
    paddingVertical: 7,
    paddingHorizontal: 14,
    borderRadius: 20,
    borderWidth: 1,
  },

  vazio: {
    alignItems: 'center',
    paddingVertical: 28,
    gap: 8,
  },

  textoVazio: {
    fontSize: 15,
    textAlign: 'center',
  },

  flutuante: {
    position: 'absolute',
    right: 20,
    bottom: 20,
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 6,
  },

  textoFlutuante: {
    color: '#fff',
    fontSize: 32,
    lineHeight: 36,
    fontWeight: '300',
  },
});
