import React, { useState } from 'react';

import {
  Alert,
  Image,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';

import { Text } from './Texto';
import { Botao } from './ui';
import { CORES, ICONES } from '../models/Task';
import { escolherImagem } from '../services/imagePickerService';
import { useTema } from '../theme';


/*
 * ============================================================
 * APARÊNCIA DO ALARME: cor, ícone e imagem
 * ============================================================
 *
 * valor: { cor, icone, imagem }
 * onChange(novoValor)
 * nomeImagem: base do nome do arquivo da imagem (id da tarefa).
 * corPadrao: cor usada quando nenhuma é escolhida (ex.: agenda).
 */
export default function SeletorAparencia({ valor, onChange, nomeImagem, corPadrao }) {

  const t = useTema();
  const [carregando, setCarregando] = useState(false);

  const mudar = (campos) => onChange({ ...valor, ...campos });

  const escolher = async () => {
    setCarregando(true);
    try {
      const uri = await escolherImagem(nomeImagem, { quadrada: true });
      if (uri) mudar({ imagem: uri });
    } catch (erro) {
      Alert.alert('Imagem', String(erro.message ?? erro));
    } finally {
      setCarregando(false);
    }
  };

  const corAtual = valor.cor ?? corPadrao ?? null;


  return (
    <View>

      <Text style={[estilos.rotulo, { color: t.textoSuave }]}>Cor</Text>
      <View style={estilos.grade}>
        <TouchableOpacity
          onPress={() => mudar({ cor: null })}
          style={[
            estilos.cor,
            { backgroundColor: corPadrao ?? t.cartaoAlt, borderColor: valor.cor == null ? t.texto : 'transparent' },
          ]}
          accessibilityLabel="Sem cor"
        >
          {corPadrao ? null : <Text style={{ color: t.textoSuave, fontSize: 18 }}>∅</Text>}
        </TouchableOpacity>

        {CORES.map(c => (
          <TouchableOpacity
            key={c}
            onPress={() => mudar({ cor: c })}
            style={[estilos.cor, { backgroundColor: c, borderColor: valor.cor === c ? t.texto : 'transparent' }]}
          >
            {valor.cor === c ? <Text style={estilos.marca}>✓</Text> : null}
          </TouchableOpacity>
        ))}
      </View>
      {corPadrao ? (
        <Text style={[estilos.ajuda, { color: t.textoFraco }]}>
          A primeira opção é a cor da agenda.
        </Text>
      ) : null}

      <Text style={[estilos.rotulo, { color: t.textoSuave }]}>Ícone</Text>
      <View style={estilos.grade}>
        <TouchableOpacity
          onPress={() => mudar({ icone: null })}
          style={[estilos.icone, { backgroundColor: t.cartaoAlt, borderColor: valor.icone == null ? t.primaria : 'transparent' }]}
        >
          <Text style={{ color: t.textoSuave, fontSize: 13 }}>nenhum</Text>
        </TouchableOpacity>

        {ICONES.map(i => (
          <TouchableOpacity
            key={i}
            onPress={() => mudar({ icone: i })}
            style={[
              estilos.icone,
              {
                backgroundColor: valor.icone === i ? (corAtual ? corAtual + '33' : t.primariaSuave) : t.cartaoAlt,
                borderColor: valor.icone === i ? (corAtual ?? t.primaria) : 'transparent',
              },
            ]}
          >
            <Text style={{ fontSize: 22 }}>{i}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <Text style={[estilos.rotulo, { color: t.textoSuave }]}>Imagem</Text>
      <View style={estilos.linhaImagem}>
        {valor.imagem
          ? <Image source={{ uri: valor.imagem }} style={[estilos.previa, corAtual && { borderColor: corAtual, borderWidth: 3 }]} />
          : (
            <View style={[estilos.previa, estilos.semImagem, { backgroundColor: t.cartaoAlt }]}>
              <Text style={{ fontSize: 28 }}>🖼️</Text>
            </View>
          )}

        <View style={{ flex: 1, gap: 8 }}>
          <Botao
            pequeno
            variante="contorno"
            texto={valor.imagem ? 'Trocar imagem' : 'Escolher imagem'}
            onPress={escolher}
            carregando={carregando}
          />
          {valor.imagem ? (
            <Botao pequeno variante="neutra" texto="Remover" onPress={() => mudar({ imagem: null })} />
          ) : null}
        </View>
      </View>
      <Text style={[estilos.ajuda, { color: t.textoFraco }]}>
        Aparece nas listas e grande na tela do alarme.
      </Text>

    </View>
  );
}


const estilos = StyleSheet.create({

  rotulo: {
    fontSize: 13,
    fontWeight: 'bold',
    marginTop: 12,
    marginBottom: 8,
  },

  ajuda: {
    fontSize: 12,
    marginTop: 6,
  },

  grade: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },

  cor: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },

  marca: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 16,
  },

  icone: {
    minWidth: 44,
    height: 44,
    paddingHorizontal: 6,
    borderRadius: 12,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },

  linhaImagem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },

  previa: {
    width: 84,
    height: 84,
    borderRadius: 42,
  },

  semImagem: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
