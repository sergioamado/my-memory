import React, {
  useCallback,
  useEffect,
  useState,
} from 'react';

import {
  ActivityIndicator,
  Alert,
  Image,
  PermissionsAndroid,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  TouchableOpacity,
  View,
} from 'react-native';

import { Text } from '../../components/Texto';

import * as Linking from 'expo-linking';
import { router, useFocusEffect } from 'expo-router';

import MyModule from 'my-module';

import { useApp } from '../../context/AppContext';
import ConfigAlarmeEditor from '../../components/ConfigAlarmeEditor';
import {
  Botao,
  Cabecalho,
  Cartao,
  Segmentado,
  TituloSecao,
} from '../../components/ui';
import { useAparencia } from '../../context/AparenciaContext';
import { escolherImagem } from '../../services/imagePickerService';
import {
  conectarDrive,
  contarFotosNaFila,
  desconectarDrive,
  lerDrive,
  mudarDrive,
  processarFilaDrive,
} from '../../services/driveService';
import { apagarImagem } from '../../storage/imageStorage';
import {
  descreverResumo,
  listarAgendas,
  pedirPermissaoAgenda,
  podeLerAgenda,
  salvarAgendasSelecionadas,
} from '../../services/calendarService';
import {
  lerAlarmePadrao,
  salvarAlarmePadrao,
} from '../../storage/prefsStorage';
import { FONTES, useTema } from '../../theme';


/*
 * ============================================================
 * ABA AJUSTES
 * ============================================================
 *
 * - Agenda do celular: quais agendas viram alarme.
 * - Alarme padrão das tarefas novas (som, volume, vibração).
 * - Permissões: o que falta para o alarme funcionar.
 * - Testes: cenários rápidos (tela antiga de testes).
 */
export default function AjustesTela() {

  const t = useTema();
  const { versao } = useApp();

  return (
    <View style={{ flex: 1, backgroundColor: t.fundo }}>
      <Cabecalho titulo="Ajustes" />

      <ScrollView contentContainerStyle={estilos.conteudo}>
        <SecaoAparencia />
        <SecaoAgenda versao={versao} />
        <SecaoDrive versao={versao} />
        <SecaoAlarmePadrao />
        <SecaoPermissoes versao={versao} />

        <TituloSecao>Desenvolvimento</TituloSecao>
        <Cartao>
          <Linha
            titulo="🧪 Testes"
            detalhe="Cenários rápidos de alarme (+10 s, intervalo 1 min...)"
            onPress={() => router.push('/testes')}
          />
        </Cartao>
      </ScrollView>
    </View>
  );
}


function Linha({ titulo, detalhe, onPress, direita }) {
  const t = useTema();
  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={!onPress}
      activeOpacity={0.6}
      style={estilos.linha}
    >
      <View style={{ flex: 1 }}>
        <Text style={[estilos.tituloLinha, { color: t.texto }]}>{titulo}</Text>
        {detalhe ? <Text style={[estilos.detalhe, { color: t.textoSuave }]}>{detalhe}</Text> : null}
      </View>
      {direita ?? (onPress ? <Text style={{ color: t.textoFraco, fontSize: 22 }}>›</Text> : null)}
    </TouchableOpacity>
  );
}


/*
 * ------------------------------------------------------------
 * APARÊNCIA: listas, fonte, tamanho do texto e fundo
 * ------------------------------------------------------------
 */
function SecaoAparencia() {

  const t = useTema();
  const { aparencia, mudarAparencia } = useAparencia();
  const [carregando, setCarregando] = useState(false);

  const escolherFundo = async () => {
    setCarregando(true);
    try {
      const uri = await escolherImagem('fundo');
      if (uri) {
        apagarImagem(aparencia.fundo);
        mudarAparencia({ fundo: uri });
      }
    } catch (erro) {
      Alert.alert('Imagem', String(erro.message ?? erro));
    } finally {
      setCarregando(false);
    }
  };

  const removerFundo = () => {
    apagarImagem(aparencia.fundo);
    mudarAparencia({ fundo: null });
  };

  return (
    <>
      <TituloSecao>🎨 Aparência</TituloSecao>
      <Cartao>

        <Text style={[estilos.rotulo, { color: t.textoSuave }]}>Separação das listas</Text>
        <Segmentado
          opcoes={[
            { valor: 'cartoes', rotulo: 'Cartões' },
            { valor: 'linhas', rotulo: 'Linhas' },
            { valor: 'listrado', rotulo: 'Listrado' },
          ]}
          valor={aparencia.estiloLista}
          onChange={estiloLista => mudarAparencia({ estiloLista })}
        />

        <Text style={[estilos.rotulo, { color: t.textoSuave }]}>Fonte</Text>
        <View style={estilos.fontes}>
          {Object.entries(FONTES).map(([chave, f]) => {
            const ativa = aparencia.fonte === chave;
            return (
              <TouchableOpacity
                key={chave}
                onPress={() => mudarAparencia({ fonte: chave })}
                style={[
                  estilos.fonte,
                  { backgroundColor: ativa ? t.primariaSuave : t.cartaoAlt, borderColor: ativa ? t.primaria : t.borda },
                ]}
              >
                <Text style={{ fontFamily: f.normal ?? "sans-serif", fontSize: 17, color: t.texto }}>{f.nome}</Text>
                <Text style={{ fontFamily: f.normal ?? "sans-serif", fontSize: 13, color: t.textoSuave }}>Beber água às 08:00</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <Text style={[estilos.rotulo, { color: t.textoSuave }]}>Tamanho do texto</Text>
        <Segmentado
          opcoes={[
            { valor: 'P', rotulo: 'Pequeno' },
            { valor: 'M', rotulo: 'Médio' },
            { valor: 'G', rotulo: 'Grande' },
          ]}
          valor={aparencia.tamanhoTexto}
          onChange={tamanhoTexto => mudarAparencia({ tamanhoTexto })}
        />

        <Text style={[estilos.rotulo, { color: t.textoSuave }]}>Imagem de fundo</Text>
        <View style={estilos.linhaFundo}>
          {aparencia.fundo
            ? <Image source={{ uri: aparencia.fundo }} style={estilos.previaFundo} />
            : (
              <View style={[estilos.previaFundo, { backgroundColor: t.cartaoAlt, alignItems: 'center', justifyContent: 'center' }]}>
                <Text style={{ fontSize: 26 }}>🖼️</Text>
              </View>
            )}
          <View style={{ flex: 1, gap: 8 }}>
            <Botao
              pequeno
              variante="contorno"
              texto={aparencia.fundo ? 'Trocar imagem' : 'Escolher imagem'}
              onPress={escolherFundo}
              carregando={carregando}
            />
            {aparencia.fundo ? (
              <Botao pequeno variante="neutra" texto="Remover" onPress={removerFundo} />
            ) : null}
          </View>
        </View>

        {aparencia.fundo ? (
          <>
            <Text style={[estilos.rotulo, { color: t.textoSuave }]}>Quanto a imagem aparece</Text>
            <Segmentado
              opcoes={[
                { valor: 'suave', rotulo: 'Pouco' },
                { valor: 'media', rotulo: 'Médio' },
                { valor: 'forte', rotulo: 'Muito' },
              ]}
              valor={aparencia.fundoIntensidade}
              onChange={fundoIntensidade => mudarAparencia({ fundoIntensidade })}
            />
          </>
        ) : null}

      </Cartao>
    </>
  );
}


/*
 * ------------------------------------------------------------
 * AGENDA DO CELULAR
 * ------------------------------------------------------------
 */
function SecaoAgenda({ versao }) {

  const t = useTema();
  const { avisar, recarregar } = useApp();

  const [permitido, setPermitido] = useState(podeLerAgenda());
  const [agendas, setAgendas] = useState(null);
  const [mudou, setMudou] = useState(false);
  const [salvando, setSalvando] = useState(false);

  const carregar = useCallback(async () => {
    const pode = podeLerAgenda();
    setPermitido(pode);
    if (pode) {
      setAgendas(await listarAgendas());
      setMudou(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      carregar().catch(console.error);
    }, [carregar, versao])
  );

  const permitir = async () => {
    if (await pedirPermissaoAgenda()) {
      await carregar();
    } else {
      Alert.alert(
        'Agenda',
        'Sem permissão para ler a agenda. Você pode liberar nas configurações do app.',
        [
          { text: 'Agora não', style: 'cancel' },
          { text: 'Abrir configurações', onPress: () => Linking.openSettings() },
        ]
      );
    }
  };

  const marcar = (id) => {
    setAgendas(lista => lista.map(a => (a.id === id ? { ...a, selecionada: !a.selecionada } : a)));
    setMudou(true);
  };

  const salvar = async () => {
    setSalvando(true);
    try {
      const resumo =
        await salvarAgendasSelecionadas(agendas.filter(a => a.selecionada).map(a => a.id));
      const mudancas = descreverResumo(resumo);
      avisar(`📅 ${resumo.eventos} evento(s) da agenda` + (mudancas ? `: ${mudancas}` : ''));
      setMudou(false);
      await recarregar();
    } catch (erro) {
      Alert.alert('Erro', String(erro.message ?? erro));
    } finally {
      setSalvando(false);
    }
  };

  const sincronizarAgora = async () => {
    setSalvando(true);
    await recarregar();
    setSalvando(false);
    avisar('📅 Agenda sincronizada', 'info');
  };


  /* Agrupa por conta (Google, local...). */
  const porConta = {};
  for (const a of agendas ?? []) {
    (porConta[a.conta || 'Neste celular'] ??= []).push(a);
  }

  const selecionadas = (agendas ?? []).filter(a => a.selecionada).length;


  return (
    <>
      <TituloSecao>📅 Agenda do celular</TituloSecao>
      <Cartao>
        {!permitido ? (
          <>
            <Text style={[estilos.texto, { color: t.textoSuave }]}>
              Importe os eventos do Google Agenda (e de outras agendas do celular) como
              alarmes. Nada é alterado na sua agenda.
            </Text>
            <Botao texto="Permitir leitura da agenda" onPress={permitir} style={{ marginTop: 12 }} />
          </>
        ) : agendas == null ? (
          <ActivityIndicator />
        ) : agendas.length === 0 ? (
          <Text style={[estilos.texto, { color: t.textoSuave }]}>
            Nenhuma agenda no celular. Confira se a conta Google está sincronizando a Agenda
            (Configurações → Contas).
          </Text>
        ) : (
          <>
            <Text style={[estilos.texto, { color: t.textoSuave, marginBottom: 6 }]}>
              Os eventos das agendas marcadas viram alarmes (no lembrete do evento).
              {selecionadas > 0 ? ` ${selecionadas} marcada(s).` : ''}
            </Text>

            {Object.entries(porConta).map(([conta, lista]) => (
              <View key={conta}>
                <Text style={[estilos.conta, { color: t.textoFraco }]}>{conta}</Text>
                {lista.map(a => (
                  <View key={a.id} style={estilos.agenda}>
                    <View style={[estilos.cor, { backgroundColor: a.cor }]} />
                    <Text style={[estilos.nomeAgenda, { color: t.texto }]} numberOfLines={1}>
                      {a.nome}
                    </Text>
                    <Switch
                      value={a.selecionada}
                      onValueChange={() => marcar(a.id)}
                      trackColor={{ true: t.primaria }}
                      thumbColor="#ffffff"
                    />
                  </View>
                ))}
              </View>
            ))}

            <View style={estilos.acoes}>
              {mudou
                ? <Botao texto="Salvar e importar" onPress={salvar} carregando={salvando} style={{ flex: 1 }} />
                : (
                  <Botao
                    variante="neutra"
                    texto="Sincronizar agora"
                    onPress={sincronizarAgora}
                    carregando={salvando}
                    style={{ flex: 1 }}
                  />
                )}
            </View>
          </>
        )}
      </Cartao>
    </>
  );
}


/*
 * ------------------------------------------------------------
 * GOOGLE DRIVE
 * ------------------------------------------------------------
 */
const MOTIVOS_DRIVE = {
  'sem-wifi': 'Aguardando Wi-Fi.',
  'sem-internet': 'Sem internet no momento.',
  reconectar: 'O Google pediu para conectar de novo.',
  desligado: 'Envio automático desligado.',
};

function SecaoDrive({ versao }) {

  const t = useTema();
  const { avisar } = useApp();

  const [config, setConfig] = useState(null);
  const [naFila, setNaFila] = useState(0);
  const [ocupado, setOcupado] = useState(false);

  const carregar = useCallback(async () => {
    setConfig(await lerDrive());
    setNaFila(await contarFotosNaFila());
  }, []);

  useFocusEffect(
    useCallback(() => {
      carregar().catch(console.error);
    }, [carregar, versao])
  );

  const mudar = async (campos) => setConfig(await mudarDrive(campos));

  const conectar = async () => {
    setOcupado(true);
    try {
      if (await conectarDrive()) {
        avisar('☁️ Google Drive conectado');
        await carregar();
        enviarAgora(true);
      } else {
        avisar('Conexão com o Drive cancelada.', 'info');
      }
    } catch (erro) {
      Alert.alert(
        'Não foi possível conectar',
        `${erro.message ?? erro}\n\nConfira se o app está cadastrado no Google Cloud ` +
        '(Drive API ativada e cliente OAuth Android com o pacote e o SHA-1 certos).'
      );
    } finally {
      setOcupado(false);
    }
  };

  const desconectar = () => {
    Alert.alert(
      'Desconectar do Drive',
      'As fotos já enviadas continuam no seu Drive. Para remover o acesso do app, ' +
      'use também myaccount.google.com → Segurança → Apps de terceiros.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Desconectar',
          style: 'destructive',
          onPress: async () => {
            await desconectarDrive();
            await carregar();
          },
        },
      ]
    );
  };

  const enviarAgora = async (silencioso = false) => {
    setOcupado(true);
    try {
      const r = await processarFilaDrive({ manual: true });
      if (r.enviadas > 0) avisar(`☁️ ${r.enviadas} foto(s) enviada(s)`);
      else if (!silencioso && r.motivo) avisar(MOTIVOS_DRIVE[r.motivo] ?? `Erro: ${r.erro ?? ''}`, 'info');
      else if (!silencioso) avisar('Nenhuma foto para enviar.', 'info');
      await carregar();
    } finally {
      setOcupado(false);
    }
  };

  if (!config) return null;

  return (
    <>
      <TituloSecao>☁️ Google Drive</TituloSecao>
      <Cartao>
        {!config.conectado ? (
          <>
            <Text style={[estilos.texto, { color: t.textoSuave }]}>
              Envie as fotos de comprovação para uma pasta "MyMemory" no seu Google Drive
              (uma subpasta por tarefa). As fotos continuam no celular. O app só tem acesso
              aos arquivos que ele mesmo criar.
            </Text>
            <Botao texto="Conectar ao Google Drive" onPress={conectar} carregando={ocupado} style={{ marginTop: 12 }} />
          </>
        ) : (
          <>
            <Linha
              titulo="✅ Conectado"
              detalhe={
                naFila > 0
                  ? `${naFila} foto(s) aguardando envio`
                  : 'Todas as fotos foram enviadas'
              }
            />
            <Linha
              titulo="Enviar automaticamente"
              detalhe="Depois de confirmar uma tarefa com foto"
              direita={
                <Switch
                  value={config.automatico}
                  onValueChange={automatico => mudar({ automatico })}
                  trackColor={{ true: t.primaria }}
                  thumbColor="#ffffff"
                />
              }
            />
            <Linha
              titulo="Só no Wi-Fi"
              detalhe="Não usa os dados móveis"
              direita={
                <Switch
                  value={config.soWifi}
                  onValueChange={soWifi => mudar({ soWifi })}
                  trackColor={{ true: t.primaria }}
                  thumbColor="#ffffff"
                />
              }
            />
            <View style={estilos.acoes}>
              <Botao
                variante="neutra"
                texto="Enviar agora"
                onPress={() => enviarAgora(false)}
                carregando={ocupado}
                desativado={naFila === 0}
                style={{ flex: 1 }}
              />
              <Botao variante="contorno" texto="Desconectar" onPress={desconectar} style={{ flex: 1, marginLeft: 10 }} />
            </View>
          </>
        )}
      </Cartao>
    </>
  );
}


/*
 * ------------------------------------------------------------
 * ALARME PADRÃO DAS TAREFAS NOVAS
 * ------------------------------------------------------------
 */
function SecaoAlarmePadrao() {

  const t = useTema();
  const [alarme, setAlarme] = useState(null);

  useEffect(() => {
    lerAlarmePadrao().then(setAlarme);
  }, []);

  const mudar = (novo) => {
    setAlarme(novo);
    salvarAlarmePadrao(novo).catch(console.error);
  };

  return (
    <>
      <TituloSecao>🔔 Alarme padrão</TituloSecao>
      <Cartao>
        <Text style={[estilos.texto, { color: t.textoSuave, marginBottom: 4 }]}>
          Usado nas tarefas novas (dá para mudar em cada tarefa).
        </Text>
        {alarme && <ConfigAlarmeEditor valor={alarme} onChange={mudar} />}
      </Cartao>
    </>
  );
}


/*
 * ------------------------------------------------------------
 * PERMISSÕES
 * ------------------------------------------------------------
 */
function SecaoPermissoes({ versao }) {

  const t = useTema();
  const [estado, setEstado] = useState(null);

  const verificar = useCallback(async () => {
    let notificacao = true;
    if (Platform.OS === 'android' && Platform.Version >= 33) {
      notificacao = await PermissionsAndroid.check(
        PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS
      );
    }
    setEstado({
      notificacao,
      alarmeExato: MyModule.podeAgendarAlarmeExato(),
      telaCheia: MyModule.podeUsarTelaCheia(),
      agenda: podeLerAgenda(),
    });
  }, []);

  useFocusEffect(
    useCallback(() => {
      verificar().catch(console.error);
    }, [verificar, versao])
  );

  if (!estado) return null;

  const itens = [
    {
      chave: 'notificacao',
      titulo: 'Notificações',
      detalhe: 'Para o alarme aparecer com o app fechado.',
      corrigir: () => Linking.openSettings(),
    },
    {
      chave: 'alarmeExato',
      titulo: 'Alarmes no horário exato',
      detalhe: 'Sem ela, os alarmes não são agendados.',
      corrigir: () => MyModule.abrirConfiguracaoAlarmeExato(),
    },
    {
      chave: 'telaCheia',
      titulo: 'Tela do alarme',
      detalhe: 'Abre o alarme por cima da tela bloqueada.',
      corrigir: () => MyModule.abrirConfiguracaoTelaCheia(),
    },
    {
      chave: 'agenda',
      titulo: 'Agenda (opcional)',
      detalhe: 'Para importar eventos do Google Agenda.',
      corrigir: () => Linking.openSettings(),
    },
  ];

  return (
    <>
      <TituloSecao>🛡️ Permissões</TituloSecao>
      <Cartao>
        {itens.map(p => (
          <Linha
            key={p.chave}
            titulo={`${estado[p.chave] ? '✅' : '⚠️'}  ${p.titulo}`}
            detalhe={p.detalhe}
            direita={
              estado[p.chave]
                ? <Text style={{ color: t.sucesso, fontWeight: 'bold' }}>OK</Text>
                : <Botao pequeno texto="Corrigir" onPress={p.corrigir} />
            }
          />
        ))}
      </Cartao>
    </>
  );
}


const estilos = StyleSheet.create({

  conteudo: {
    padding: 16,
    paddingTop: 0,
    paddingBottom: 40,
  },

  texto: {
    fontSize: 14,
    lineHeight: 20,
  },

  linha: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
  },

  tituloLinha: {
    fontSize: 16,
    fontWeight: '600',
  },

  detalhe: {
    fontSize: 13,
    marginTop: 2,
  },

  conta: {
    fontSize: 12,
    fontWeight: 'bold',
    marginTop: 12,
    marginBottom: 2,
  },

  agenda: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 4,
  },

  cor: {
    width: 14,
    height: 14,
    borderRadius: 7,
  },

  nomeAgenda: {
    flex: 1,
    fontSize: 15,
  },

  acoes: {
    flexDirection: 'row',
    marginTop: 12,
  },

  rotulo: {
    fontSize: 13,
    fontWeight: 'bold',
    marginTop: 14,
    marginBottom: 8,
  },

  fontes: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },

  fonte: {
    width: '48%',
    flexGrow: 1,
    padding: 10,
    borderRadius: 12,
    borderWidth: 1.5,
  },

  linhaFundo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },

  previaFundo: {
    width: 70,
    height: 110,
    borderRadius: 10,
  },
});
