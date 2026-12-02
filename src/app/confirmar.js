import React, { useCallback, useEffect, useState } from 'react';

import { ActivityIndicator, View } from 'react-native';

import { router, useLocalSearchParams } from 'expo-router';

import { useApp } from '../context/AppContext';
import ConfirmacaoTela from '../screens/ConfirmacaoTela';
import { Botao, Vazio } from '../components/ui';
import {
  buscarOcorrencia,
  confirmarOcorrencia,
  exigeFoto,
} from '../services/occurrenceService';
import { obterTarefa } from '../services/taskService';
import { useTema } from '../theme';


/*
 * ============================================================
 * CONFIRMAR UMA OCORRÊNCIA
 * ============================================================
 *
 * Aberta pelo botão "Concluí" no app ou pelo link do alarme:
 * mymemory://confirmar?ocorrencia=<id>
 */
export default function ConfirmarRota() {

  const t = useTema();
  const { ocorrencia: id } = useLocalSearchParams();
  const { avisar, recarregar } = useApp();

  const [dados, setDados] = useState(null);


  useEffect(() => {
    let ativo = true;

    (async () => {
      const oc = id ? await buscarOcorrencia(String(id)) : null;
      const foto = oc ? await exigeFoto(oc) : false;
      const tarefa = oc ? await obterTarefa(oc.idTarefa) : null;
      if (ativo) setDados({ oc, foto, tarefa });
    })().catch(console.error);

    return () => { ativo = false; };
  }, [id]);


  const sair = useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }, []);

  const confirmar = async (oc, fotoTemporaria) => {
    try {
      await confirmarOcorrencia(oc.id, { fotoTemporaria });
      avisar(`✅ Muito bem! "${oc.titulo}" foi concluída.`);
      recarregar();
      sair();
    } catch (erro) {
      avisar(`⚠️ ${erro.message ?? erro}`, 'info');
      recarregar();
    }
  };


  if (!dados) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', backgroundColor: t.fundo }}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  if (!dados.oc) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', backgroundColor: t.fundo }}>
        <Vazio icone="🤔" texto={'Esta ocorrência não foi encontrada.\n(Talvez a tarefa tenha sido excluída.)'} />
        <View style={{ paddingHorizontal: 40 }}>
          <Botao texto="Voltar" onPress={sair} />
        </View>
      </View>
    );
  }

  return (
    <ConfirmacaoTela
      ocorrencia={dados.oc}
      tarefa={dados.tarefa}
      exigeFoto={dados.foto}
      onConfirmar={confirmar}
      onFechar={sair}
    />
  );
}
