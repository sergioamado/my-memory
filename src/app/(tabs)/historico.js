import React, {
  useCallback,
  useState,
} from 'react';

import {
  ActivityIndicator,
  Image,
  Modal,
  Pressable,
  SectionList,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';

import { Text } from '../../components/Texto';

import { router, useFocusEffect } from 'expo-router';

import { useApp } from '../../context/AppContext';
import {
  AvatarTarefa,
  Cabecalho,
  Chip,
  Vazio,
  estiloItemLista,
} from '../../components/ui';
import { listarTarefas } from '../../services/taskService';
import { listarHistorico } from '../../services/occurrenceService';
import {
  chaveDia,
  diaPorExtenso,
  hora,
  mesmoDia,
  useTema,
} from '../../theme';


const ESTADOS = {
  concluida: { icone: '✅', texto: 'Concluída' },
  perdida: { icone: '❌', texto: 'Perdida' },
  pendente: { icone: '⏳', texto: 'Esperando confirmação' },
};


function tituloDoDia(chave) {
  const [a, m, d] = chave.split('-').map(Number);
  const dia = new Date(a, m - 1, d);
  const ontem = new Date();
  ontem.setDate(ontem.getDate() - 1);
  if (mesmoDia(dia, new Date())) return 'Hoje';
  if (mesmoDia(dia, ontem)) return 'Ontem';
  return diaPorExtenso(dia);
}


/*
 * ============================================================
 * ABA HISTÓRICO
 * ============================================================
 *
 * Tudo o que tocou, agrupado por dia: concluídas (com a foto,
 * quando houver), perdidas e as que esperam confirmação.
 */
export default function HistoricoTela() {

  const t = useTema();
  const { versao } = useApp();

  const [itens, setItens] = useState(null);
  const [filtro, setFiltro] = useState('todas');
  const [fotoAberta, setFotoAberta] = useState(null);
  const [mapa, setMapa] = useState({});


  useFocusEffect(
    useCallback(() => {
      listarHistorico({ limite: 500 }).then(setItens).catch(console.error);
      listarTarefas()
        .then(l => setMapa(Object.fromEntries(l.map(x => [x.id, x]))))
        .catch(console.error);
    }, [versao])
  );


  const filtrados =
    (itens ?? []).filter(oc =>
      filtro === 'todas' ? true : oc.estado === filtro
    );

  /* Agrupa por dia (mais recente primeiro). */
  const secoes = [];
  for (const oc of filtrados) {
    const chave = chaveDia(new Date(oc.previsto));
    const ultima = secoes[secoes.length - 1];
    if (ultima?.chave === chave) ultima.data.push(oc);
    else secoes.push({ chave, title: tituloDoDia(chave), data: [oc] });
  }

  const concluidas = (itens ?? []).filter(o => o.estado === 'concluida').length;
  const total = (itens ?? []).filter(o => o.estado !== 'pendente').length;


  return (
    <View style={{ flex: 1, backgroundColor: t.fundo }}>

      <Cabecalho
        titulo="Histórico"
        subtitulo={
          itens && total > 0
            ? `${concluidas} de ${total} concluída(s) (${Math.round((concluidas / total) * 100)}%)`
            : ' '
        }
      />

      <View style={estilos.filtros}>
        <Chip texto="Todas" ativo={filtro === 'todas'} onPress={() => setFiltro('todas')} />
        <Chip texto="✅ Concluídas" ativo={filtro === 'concluida'} onPress={() => setFiltro('concluida')} />
        <Chip texto="❌ Perdidas" ativo={filtro === 'perdida'} onPress={() => setFiltro('perdida')} />
      </View>

      {itens == null && <ActivityIndicator style={{ marginTop: 40 }} />}

      <SectionList
        sections={secoes}
        keyExtractor={oc => oc.id}
        contentContainerStyle={estilos.conteudo}
        stickySectionHeadersEnabled={false}
        ListEmptyComponent={
          itens ? <Vazio icone="📜" texto="Nada por aqui ainda." /> : null
        }
        renderSectionHeader={({ section }) => (
          <Text style={[estilos.dia, { color: t.textoSuave }]}>{section.title}</Text>
        )}
        renderItem={({ item: oc, index, section }) => {
          const info = ESTADOS[oc.estado] ?? { icone: '•', texto: oc.estado };

          return (
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() =>
                oc.estado === 'pendente'
                  ? router.push(`/confirmar?ocorrencia=${encodeURIComponent(oc.id)}`)
                  : oc.foto && setFotoAberta(oc)
              }
              style={[estilos.item, estiloItemLista(t, index, section.data.length)]}
            >
              {oc.foto
                ? <Image source={{ uri: oc.foto }} style={estilos.miniatura} />
                : mapa[oc.idTarefa]
                  ? <AvatarTarefa tarefa={mapa[oc.idTarefa]} tamanho={54} />
                  : (
                    <View style={[estilos.miniatura, estilos.semFoto, { backgroundColor: t.cartaoAlt }]}>
                      <Text style={{ fontSize: 22 }}>{info.icone}</Text>
                    </View>
                  )}

              <View style={{ flex: 1 }}>
                <Text style={[estilos.nome, { color: t.texto }]} numberOfLines={2}>
                  {oc.titulo}
                </Text>
                <Text style={[estilos.detalhe, { color: t.textoSuave }]}>
                  {info.icone} {info.texto} · {hora(oc.previsto)}
                  {oc.idTarefa?.startsWith('agenda:') ? ' · 📅' : ''}
                </Text>
                {oc.foto && oc.driveId && oc.driveId !== 'sem-arquivo' ? (
                  <Text style={[estilos.detalhe, { color: t.textoFraco }]}>☁️ no Google Drive</Text>
                ) : null}
                {(oc.concluidaEm || oc.insistencias > 0) ? (
                  <Text style={[estilos.detalhe, { color: t.textoFraco }]}>
                    {oc.concluidaEm ? `Confirmada às ${hora(oc.concluidaEm)}` : ''}
                    {oc.concluidaEm && oc.insistencias > 0 ? ' · ' : ''}
                    {oc.insistencias > 0 ? `insistiu ${oc.insistencias}x` : ''}
                  </Text>
                ) : null}
              </View>
            </TouchableOpacity>
          );
        }}
      />

      <Modal
        visible={!!fotoAberta}
        transparent
        animationType="fade"
        onRequestClose={() => setFotoAberta(null)}
      >
        <Pressable style={estilos.fundoFoto} onPress={() => setFotoAberta(null)}>
          {fotoAberta && (
            <>
              <Image source={{ uri: fotoAberta.foto }} style={estilos.fotoGrande} resizeMode="contain" />
              <Text style={estilos.legendaFoto}>
                {fotoAberta.titulo}{'\n'}
                {diaPorExtenso(new Date(fotoAberta.previsto))} · {hora(fotoAberta.previsto)}
              </Text>
              <Text style={estilos.fechar}>Toque para fechar</Text>
            </>
          )}
        </Pressable>
      </Modal>

    </View>
  );
}


const estilos = StyleSheet.create({

  filtros: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 16,
    paddingBottom: 8,
  },

  conteudo: {
    padding: 16,
    paddingTop: 0,
    paddingBottom: 40,
  },

  dia: {
    fontSize: 13,
    fontWeight: 'bold',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginTop: 16,
    marginBottom: 8,
    marginLeft: 4,
  },

  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
  },

  miniatura: {
    width: 54,
    height: 54,
    borderRadius: 10,
  },

  semFoto: {
    alignItems: 'center',
    justifyContent: 'center',
  },

  nome: {
    fontSize: 16,
    fontWeight: '600',
  },

  detalhe: {
    fontSize: 13,
    marginTop: 2,
  },

  fundoFoto: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.92)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },

  fotoGrande: {
    width: '100%',
    height: '75%',
  },

  legendaFoto: {
    color: '#fff',
    fontSize: 16,
    textAlign: 'center',
    marginTop: 16,
  },

  fechar: {
    color: '#aaa',
    marginTop: 12,
  },
});
