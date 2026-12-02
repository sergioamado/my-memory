import React, { useEffect, useState } from 'react';

import { router } from 'expo-router';

import { useApp } from '../../context/AppContext';
import FormularioTarefa from '../../components/FormularioTarefa';
import { criarTarefa } from '../../models/Task';
import { criarTarefaComAlarme } from '../../services/taskService';
import { lerAlarmePadrao } from '../../storage/prefsStorage';
import { quando } from '../../theme';


/*
 * NOVA TAREFA (abre por cima das abas)
 */
export default function NovaTarefaTela() {

  const { avisar, recarregar } = useApp();
  const [alarmePadrao, setAlarmePadrao] = useState(undefined);

  useEffect(() => {
    lerAlarmePadrao().then(setAlarmePadrao);
  }, []);

  const salvar = async (campos) => {

    const tarefa =
      criarTarefa({
        id: `tarefa_${Date.now()}`,
        tipo: 'tarefa',
        ...campos,
      });

    const criada = await criarTarefaComAlarme(tarefa);

    avisar(`⏰ "${criada.titulo}" criada: toca ${quando(criada.proximaOcorrencia)}`);
    recarregar();
    router.back();
  };

  /* Espera o alarme padrão para montar o formulário já com ele. */
  if (alarmePadrao === undefined) return null;

  return (
    <FormularioTarefa
      alarmePadrao={alarmePadrao}
      textoSalvar="Criar tarefa"
      onSalvar={salvar}
    />
  );
}
