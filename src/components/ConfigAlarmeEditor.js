import React, {
  useEffect,
  useState,
} from 'react';

import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Switch,
  TouchableOpacity,
  View,
} from 'react-native';

import { Text } from './Texto';

import {
  listarSons,
  pararPrevia,
  tocarPrevia,
} from '../services/soundService';

import { useTema } from '../theme';


/*
 * ============================================================
 * CONFIGURAÇÃO DO ALARME
 * ============================================================
 *
 * Som (com prévia), volume crescente e vibração.
 *
 * valor: { som, somTitulo, volumeCrescente, vibrar }
 * onChange(novoValor)
 */
export default function ConfigAlarmeEditor({ valor, onChange }) {

  const t = useTema();

  const [sons, setSons] = useState(null);
  const [listaAberta, setListaAberta] = useState(false);
  /* uri do som tocando a prévia ('padrao' para o padrão). */
  const [tocando, setTocando] = useState(null);

  /* A prévia não pode continuar tocando ao sair da tela. */
  useEffect(() => () => pararPrevia(), []);


  const abrirLista = async () => {

    if (listaAberta) {
      fecharLista();
      return;
    }

    setListaAberta(true);

    if (!sons) {
      try {
        setSons(await listarSons());
      } catch (erro) {
        console.error('ERRO AO LISTAR SONS:', erro);
        setSons([]);
      }
    }
  };

  const fecharLista = () => {
    pararPrevia();
    setTocando(null);
    setListaAberta(false);
  };

  const chave = (uri) => uri ?? 'padrao';

  const alternarPrevia = async (som) => {

    if (tocando === chave(som.uri)) {
      pararPrevia();
      setTocando(null);
      return;
    }

    const ok = await tocarPrevia(som.uri, valor.volumeCrescente);
    setTocando(ok ? chave(som.uri) : null);
  };

  const escolher = (som) => {
    onChange({ ...valor, som: som.uri, somTitulo: som.uri ? som.titulo : null });
    fecharLista();
  };


  return (
    <View>

      <TouchableOpacity
        style={styles.linhaSom}
        onPress={abrirLista}
        activeOpacity={0.7}
      >
        <Text style={[styles.rotulo, { color: t.texto }]}>Som</Text>
        <Text style={[styles.valorSom, { color: t.primaria }]} numberOfLines={1}>
          {valor.somTitulo ?? 'Padrão do MyMemory'} {listaAberta ? '▲' : '▼'}
        </Text>
      </TouchableOpacity>

      {listaAberta && (
        <View style={[styles.lista, { backgroundColor: t.cartaoAlt }]}>
          {sons == null
            ? <ActivityIndicator style={{ margin: 12 }} />
            : (
              <ScrollView nestedScrollEnabled style={{ maxHeight: 260 }}>
                {sons.map(som => {

                  const escolhido = chave(som.uri) === chave(valor.som);
                  const emPrevia = tocando === chave(som.uri);

                  return (
                    <View key={chave(som.uri)} style={[styles.itemSom, { borderBottomColor: t.borda }]}>

                      <TouchableOpacity
                        style={styles.botaoPrevia}
                        onPress={() => alternarPrevia(som)}
                      >
                        <Text style={[styles.textoPrevia, { color: t.primaria }]}>{emPrevia ? '■' : '▶'}</Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={{ flex: 1 }}
                        onPress={() => escolher(som)}
                      >
                        <Text style={[styles.tituloSom, { color: t.texto }, escolhido && { color: t.sucesso, fontWeight: 'bold' }]}>
                          {escolhido ? '✓ ' : ''}{som.titulo}
                        </Text>
                      </TouchableOpacity>

                    </View>
                  );
                })}
              </ScrollView>
            )}
        </View>
      )}

      <View style={styles.linhaOpcao}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.rotulo, { color: t.texto }]}>Volume crescente</Text>
          <Text style={[styles.ajuda, { color: t.textoSuave }]}>Começa baixo e chega ao máximo em 30 s</Text>
        </View>
        <Switch
          value={valor.volumeCrescente}
          trackColor={{ true: t.primaria }}
          thumbColor="#ffffff"
          onValueChange={v => onChange({ ...valor, volumeCrescente: v })}
        />
      </View>

      <View style={styles.linhaOpcao}>
        <Text style={[styles.rotulo, { flex: 1, color: t.texto }]}>Vibrar</Text>
        <Switch
          value={valor.vibrar}
          trackColor={{ true: t.primaria }}
          thumbColor="#ffffff"
          onValueChange={v => onChange({ ...valor, vibrar: v })}
        />
      </View>

    </View>
  );
}


const styles = StyleSheet.create({

  linhaSom: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    gap: 12,
  },

  rotulo: {
    fontSize: 16,
  },

  valorSom: {
    flex: 1,
    fontSize: 16,
    textAlign: 'right',
    color: '#2980b9',
  },

  lista: {
    backgroundColor: '#fff',
    borderRadius: 8,
    marginBottom: 8,
  },

  itemSom: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },

  botaoPrevia: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },

  textoPrevia: {
    fontSize: 18,
    color: '#2980b9',
  },

  tituloSom: {
    fontSize: 15,
    paddingVertical: 12,
  },

  escolhido: {
    fontWeight: 'bold',
    color: '#27ae60',
  },

  linhaOpcao: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
  },

  ajuda: {
    fontSize: 12,
    color: '#777',
  },
});
