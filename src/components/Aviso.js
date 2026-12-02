import React, { useEffect, useRef } from 'react';

import {
  Animated,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';

import { Text } from './Texto';


/*
 * ============================================================
 * AVISO (some sozinho)
 * ============================================================
 *
 * Faixa no topo da tela para confirmações ("alarme criado",
 * "agenda sincronizada"). Não precisa tocar em OK: some depois
 * de alguns segundos. Tocar nela fecha na hora.
 *
 * aviso: { texto, tipo: 'sucesso' | 'info' } | null
 */
const DURACAO_MS = 4000;

const CORES = {
  sucesso: '#27ae60',
  info: '#2c3e50',
};

export default function Aviso({ aviso, onFechar }) {

  const opacidade = useRef(new Animated.Value(0)).current;

  useEffect(() => {

    if (!aviso) return undefined;

    opacidade.setValue(0);
    Animated.timing(opacidade, {
      toValue: 1,
      duration: 200,
      useNativeDriver: true,
    }).start();

    const timer = setTimeout(onFechar, DURACAO_MS);
    return () => clearTimeout(timer);
  }, [aviso, onFechar, opacidade]);

  if (!aviso) return null;

  return (
    <Animated.View
      style={[
        styles.faixa,
        { backgroundColor: CORES[aviso.tipo] ?? CORES.info, opacity: opacidade },
      ]}
    >
      <TouchableOpacity onPress={onFechar} activeOpacity={0.8}>
        <Text style={styles.texto}>{aviso.texto}</Text>
      </TouchableOpacity>
    </Animated.View>
  );
}


const styles = StyleSheet.create({

  faixa: {
    position: 'absolute',
    top: 40,
    left: 16,
    right: 16,
    padding: 14,
    borderRadius: 10,
    elevation: 6,
    zIndex: 10,
  },

  texto: {
    color: '#fff',
    fontSize: 15,
    fontWeight: 'bold',
    textAlign: 'center',
  },
});
