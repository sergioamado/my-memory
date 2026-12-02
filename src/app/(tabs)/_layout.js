import React, { useCallback, useState } from 'react';

import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';

import { useApp } from '../../context/AppContext';
import { listarPendentes } from '../../services/occurrenceService';
import { useTema } from '../../theme';


function icone(nome) {
  return ({ color, size, focused }) => (
    <Ionicons name={focused ? nome : `${nome}-outline`} size={size} color={color} />
  );
}


export default function TabsLayout() {

  const t = useTema();
  const { versao } = useApp();
  const [pendentes, setPendentes] = useState(0);

  /* Número no ícone de Hoje: quantas esperam confirmação. */
  useFocusEffect(
    useCallback(() => {
      listarPendentes().then(l => setPendentes(l.length)).catch(() => {});
    }, [versao])
  );

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: t.primaria,
        tabBarInactiveTintColor: t.textoFraco,
        tabBarStyle: { backgroundColor: t.cartao, borderTopColor: t.borda },
        tabBarLabelStyle: {
          fontSize: 12,
          fontWeight: '600',
          ...(t.fonteCustom ? { fontFamily: t.familia('600'), fontWeight: 'normal' } : {}),
        },
        sceneStyle: { backgroundColor: t.fundo },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Hoje',
          tabBarIcon: icone('today'),
          tabBarBadge: pendentes > 0 ? pendentes : undefined,
        }}
      />
      <Tabs.Screen
        name="tarefas"
        options={{ title: 'Tarefas', tabBarIcon: icone('alarm') }}
      />
      <Tabs.Screen
        name="historico"
        options={{ title: 'Histórico', tabBarIcon: icone('time') }}
      />
      <Tabs.Screen
        name="ajustes"
        options={{ title: 'Ajustes', tabBarIcon: icone('settings') }}
      />
    </Tabs>
  );
}
