import React, {
  useCallback,
  useEffect,
  useState,
} from 'react';

import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';

import { Text } from '../../components/Texto';

import { router, useFocusEffect } from 'expo-router';

import { useApp } from '../../context/AppContext';
import CalendarioMes from '../../components/CalendarioMes';
import ItemAlarme from '../../components/ItemAlarme';
import {
  AvatarTarefa,
  BotaoFlutuante,
  Botao,
  Cabecalho,
  Cartao,
  Segmentado,
  TituloSecao,
  Vazio,
} from '../../components/ui';
import {
  listarHistoricoPeriodo,
  listarPendentes,
} from '../../services/occurrenceService';
import {
  contarAlarmesPorDia,
  listarAlarmesPeriodo,
  listarTarefas,
} from '../../services/taskService';
import {
  lerVisualizacao,
  salvarVisualizacao,
} from '../../storage/prefsStorage';
import {
  chaveDia,
  dataCurta,
  diaPorExtenso,
  hora,
  mesmoDia,
  useTema,
} from '../../theme';


const LIMITE_LISTA = 12;

function inicioDoDia(d) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function fimDoDia(d) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999);
}

/* { idTarefa: tarefa } para mostrar cor, ícone e imagem. */
function useMapaTarefas(versao) {
  const [mapa, setMapa] = useState({});
  useFocusEffect(
    useCallback(() => {
      listarTarefas()
        .then(l => setMapa(Object.fromEntries(l.map(x => [x.id, x]))))
        .catch(console.error);
    }, [versao])
  );
  return mapa;
}

function abrirTarefa(id) {
  router.push(`/tarefa/${encodeURIComponent(id)}`);
}

function abrirConfirmacao(id) {
  router.push(`/confirmar?ocorrencia=${encodeURIComponent(id)}`);
}


/*
 * ============================================================
 * ABA HOJE
 * ============================================================
 *
 * Duas visualizações (o app lembra a escolha):
 * - LISTA: o que espera confirmação e o que ainda toca hoje;
 * - CALENDÁRIO: o mês em grade; tocar num dia mostra a lista
 *   dele (passado = histórico, futuro = alarmes previstos).
 */
export default function HojeTela() {

  const t = useTema();
  const { versao, recarregar } = useApp();

  const [visualizacao, setVisualizacao] = useState(null);
  const [pendentes, setPendentes] = useState([]);
  const [atualizando, setAtualizando] = useState(false);
  const mapa = useMapaTarefas(versao);

  useEffect(() => {
    lerVisualizacao().then(setVisualizacao);
  }, []);

  const trocarVisualizacao = (v) => {
    setVisualizacao(v);
    salvarVisualizacao(v);
  };

  useFocusEffect(
    useCallback(() => {
      listarPendentes().then(setPendentes).catch(console.error);
    }, [versao])
  );

  const puxarParaAtualizar = async () => {
    setAtualizando(true);
    await recarregar();
    setAtualizando(false);
  };


  return (
    <View style={{ flex: 1, backgroundColor: t.fundo }}>

      <Cabecalho
        titulo={visualizacao === 'calendario' ? 'Calendário' : 'Hoje'}
        subtitulo={diaPorExtenso(new Date())}
      />

      <View style={estilos.alternar}>
        <Segmentado
          opcoes={[
            { valor: 'lista', rotulo: '☰  Lista' },
            { valor: 'calendario', rotulo: '▦  Calendário' },
          ]}
          valor={visualizacao}
          onChange={trocarVisualizacao}
        />
      </View>

      <ScrollView
        contentContainerStyle={estilos.conteudo}
        refreshControl={
          <RefreshControl refreshing={atualizando} onRefresh={puxarParaAtualizar} />
        }
      >

        {pendentes.length > 0 && (
          <Cartao style={{ backgroundColor: t.alertaSuave, borderColor: t.alerta }}>
            <Text style={[estilos.tituloCartao, { color: t.texto }]}>
              ⏳ Para confirmar ({pendentes.length})
            </Text>

            {pendentes.map(oc => (
              <View key={oc.id} style={[estilos.pendente, { borderTopColor: t.borda }]}>
                <AvatarTarefa
                  tarefa={mapa[oc.idTarefa]}
                  origem={oc.idTarefa.startsWith('agenda:') ? 'agenda' : 'app'}
                  tamanho={36}
                />
                <View style={{ flex: 1 }}>
                  <Text style={[estilos.nomePendente, { color: t.texto }]} numberOfLines={2}>
                    {oc.titulo}
                  </Text>
                  <Text style={{ color: t.textoSuave, fontSize: 13 }}>
                    Tocou às {hora(oc.previsto)}
                    {!mesmoDia(new Date(oc.previsto), new Date())
                      ? ` de ${dataCurta(new Date(oc.previsto))}`
                      : ''}
                    {oc.insistencias > 0 ? ` · insistiu ${oc.insistencias}x` : ''}
                  </Text>
                </View>
                <Botao
                  pequeno
                  variante="sucesso"
                  texto="Concluí"
                  onPress={() => abrirConfirmacao(oc.id)}
                />
              </View>
            ))}
          </Cartao>
        )}

        {visualizacao === 'lista' && <VisaoLista versao={versao} mapa={mapa} />}
        {visualizacao === 'calendario' && <VisaoCalendario versao={versao} mapa={mapa} />}

      </ScrollView>

      <BotaoFlutuante onPress={() => router.push('/tarefa/nova')} />
    </View>
  );
}


/*
 * ------------------------------------------------------------
 * LISTA: ainda hoje + amanhã
 * ------------------------------------------------------------
 */
function VisaoLista({ versao, mapa }) {

  const t = useTema();
  const [hoje, setHoje] = useState(null);
  const [amanha, setAmanha] = useState([]);
  const [verTodos, setVerTodos] = useState(false);

  useFocusEffect(
    useCallback(() => {
      const agora = new Date();
      const diaSeguinte = new Date(agora);
      diaSeguinte.setDate(agora.getDate() + 1);

      listarAlarmesPeriodo(agora, fimDoDia(agora)).then(setHoje).catch(console.error);
      listarAlarmesPeriodo(inicioDoDia(diaSeguinte), fimDoDia(diaSeguinte))
        .then(setAmanha)
        .catch(console.error);
    }, [versao])
  );

  if (hoje == null) return null;

  const visiveis = verTodos ? hoje : hoje.slice(0, LIMITE_LISTA);

  return (
    <>
      <TituloSecao>⏰ Ainda hoje</TituloSecao>
      <Cartao>
        {hoje.length === 0
          ? <Vazio icone="🌙" texto="Nenhum alarme até o fim do dia." />
          : visiveis.map((a, i) => (
            <ItemAlarme
              indice={i}
              tarefa={mapa[a.idTarefa]}
              key={`${a.idTarefa}@${a.horario}`}
              hora={hora(a.horario)}
              origem={a.origem}
              titulo={a.titulo}
              detalhe={a.adiado ? 'adiado' : null}
              onPress={() => abrirTarefa(a.idTarefa)}
            />
          ))}

        {hoje.length > LIMITE_LISTA && (
          <Text
            onPress={() => setVerTodos(v => !v)}
            style={[estilos.link, { color: t.primaria }]}
          >
            {verTodos ? 'Mostrar menos' : `Mostrar todos (${hoje.length})`}
          </Text>
        )}
      </Cartao>

      {amanha.length > 0 && (
        <>
          <TituloSecao>Amanhã</TituloSecao>
          <Cartao>
            {amanha.slice(0, 6).map((a, i) => (
              <ItemAlarme
                indice={i}
                tarefa={mapa[a.idTarefa]}
                key={`${a.idTarefa}@${a.horario}`}
                hora={hora(a.horario)}
                origem={a.origem}
                titulo={a.titulo}
                onPress={() => abrirTarefa(a.idTarefa)}
              />
            ))}
            {amanha.length > 6 && (
              <Text style={[estilos.mais, { color: t.textoSuave }]}>
                + {amanha.length - 6} alarme(s) amanhã
              </Text>
            )}
          </Cartao>
        </>
      )}

      <Text style={[estilos.legenda, { color: t.textoFraco }]}>📱 do app · 📅 da agenda</Text>
    </>
  );
}


/*
 * ------------------------------------------------------------
 * CALENDÁRIO: mês em grade + lista do dia escolhido
 * ------------------------------------------------------------
 */
function VisaoCalendario({ versao, mapa }) {

  const t = useTema();
  const [mes, setMes] = useState(() => new Date());
  const [selecionado, setSelecionado] = useState(() => new Date());
  const [marcadores, setMarcadores] = useState({});
  const [doDia, setDoDia] = useState(null);


  /* Marcadores do mês: histórico (passado) + previsão (futuro). */
  useFocusEffect(
    useCallback(() => {
      let ativo = true;

      (async () => {
        const inicio = new Date(mes.getFullYear(), mes.getMonth(), 1);
        const fim = new Date(mes.getFullYear(), mes.getMonth() + 1, 0, 23, 59, 59, 999);
        const agora = new Date();

        /*
         * { 'AAAA-MM-DD': [{ idTarefa, estado }] } — um ponto por
         * tarefa e estado ('previsto', 'concluida', 'perdida', 'pendente').
         */
        const novos = {};
        const marcar = (chave, idTarefa, estado) => {
          const lista = (novos[chave] ??= []);
          if (!lista.some(m => m.idTarefa === idTarefa && m.estado === estado)) {
            lista.push({ idTarefa, estado });
          }
        };

        const historico = await listarHistoricoPeriodo(inicio.toISOString(), fim.toISOString());
        for (const oc of historico) {
          marcar(chaveDia(new Date(oc.previsto)), oc.idTarefa, oc.estado);
        }

        if (fim > agora) {
          const porDia = await contarAlarmesPorDia(inicio > agora ? inicio : agora, fim);
          for (const [chave, tarefas] of Object.entries(porDia)) {
            for (const idTarefa of Object.keys(tarefas)) marcar(chave, idTarefa, 'previsto');
          }
        }

        if (ativo) setMarcadores(novos);
      })().catch(console.error);

      return () => { ativo = false; };
    }, [mes, versao])
  );


  /* Lista do dia escolhido. */
  useFocusEffect(
    useCallback(() => {
      let ativo = true;

      (async () => {
        const inicio = inicioDoDia(selecionado);
        const fim = fimDoDia(selecionado);
        const agora = new Date();

        const historico =
          (await listarHistoricoPeriodo(inicio.toISOString(), fim.toISOString()))
            .map(oc => ({
              chave: oc.id,
              horario: oc.previsto,
              titulo: oc.titulo,
              origem: oc.idTarefa.startsWith('agenda:') ? 'agenda' : 'app',
              estado: oc.estado,
              idTarefa: oc.idTarefa,
              idOcorrencia: oc.id,
            }));

        const previstos =
          fim > agora
            ? (await listarAlarmesPeriodo(inicio > agora ? inicio : agora, fim)).map(a => ({
              chave: `${a.idTarefa}@${a.horario}`,
              horario: a.horario,
              titulo: a.titulo,
              origem: a.origem,
              estado: null,
              idTarefa: a.idTarefa,
            }))
            : [];

        const todos =
          [...historico, ...previstos].sort((a, b) => a.horario.localeCompare(b.horario));

        if (ativo) setDoDia(todos);
      })().catch(console.error);

      return () => { ativo = false; };
    }, [selecionado, versao])
  );


  const mudarMes = (delta) => {
    const novo = new Date(mes.getFullYear(), mes.getMonth() + delta, 1);
    setMes(novo);
    setSelecionado(
      novo.getMonth() === new Date().getMonth() && novo.getFullYear() === new Date().getFullYear()
        ? new Date()
        : novo
    );
  };

  const ehHoje = mesmoDia(selecionado, new Date());


  return (
    <>
      <Cartao>
        <CalendarioMes
          mes={mes}
          marcadores={marcadores}
          mapa={mapa}
          selecionado={selecionado}
          onSelecionar={setSelecionado}
          onMudarMes={mudarMes}
        />
      </Cartao>

      <TituloSecao
        direita={!ehHoje ? (
          <Text
            onPress={() => {
              setMes(new Date());
              setSelecionado(new Date());
            }}
            style={{ color: t.primaria, fontWeight: 'bold' }}
          >
            Ir para hoje
          </Text>
        ) : null}
      >
        {ehHoje ? 'Hoje' : diaPorExtenso(selecionado)}
      </TituloSecao>

      <Cartao>
        {doDia == null
          ? null
          : doDia.length === 0
            ? <Vazio icone="🗓️" texto="Nada neste dia." />
            : doDia.slice(0, 200).map((item, i) => (
              <ItemAlarme
                indice={i}
                tarefa={mapa[item.idTarefa]}
                key={item.chave}
                hora={hora(item.horario)}
                origem={item.origem}
                titulo={item.titulo}
                estado={item.estado}
                onPress={() =>
                  item.estado === 'pendente'
                    ? abrirConfirmacao(item.idOcorrencia)
                    : abrirTarefa(item.idTarefa)
                }
              />
            ))}

        {doDia?.length > 200 && (
          <Text style={[estilos.mais, { color: t.textoSuave }]}>
            + {doDia.length - 200} alarme(s) neste dia
          </Text>
        )}
      </Cartao>
    </>
  );
}


const estilos = StyleSheet.create({

  alternar: {
    paddingHorizontal: 16,
    paddingBottom: 8,
  },

  conteudo: {
    padding: 16,
    paddingTop: 8,
    paddingBottom: 100,
  },

  tituloCartao: {
    fontSize: 17,
    fontWeight: 'bold',
    marginBottom: 4,
  },

  pendente: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingTop: 10,
    marginTop: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
  },

  nomePendente: {
    fontSize: 16,
    fontWeight: '600',
  },

  link: {
    fontWeight: 'bold',
    paddingTop: 10,
  },

  mais: {
    paddingTop: 10,
    fontSize: 13,
  },

  legenda: {
    textAlign: 'center',
    fontSize: 12,
    marginTop: 4,
  },
});
