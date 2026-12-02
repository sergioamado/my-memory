import React, { useEffect } from 'react';

import { ImageBackground, View } from 'react-native';

import {
  DarkTheme,
  DefaultTheme,
  Stack,
  ThemeProvider,
} from 'expo-router';

import { useFonts } from 'expo-font';
import { StatusBar } from 'expo-status-bar';

import { AppProvider } from '../context/AppContext';
import { AparenciaProvider, useAparencia } from '../context/AparenciaContext';
import { verificarPermissoesAlarme } from '../services/permissionService';
import { COBERTURA_FUNDO, useTema } from '../theme';


/*
 * Fontes oferecidas em Ajustes -> Aparência (só normal e negrito,
 * para não pesar o app).
 */
const ARQUIVOS_FONTES = {
  Nunito_400Regular: require('@expo-google-fonts/nunito/400Regular/Nunito_400Regular.ttf'),
  Nunito_700Bold: require('@expo-google-fonts/nunito/700Bold/Nunito_700Bold.ttf'),
  Merriweather_400Regular: require('@expo-google-fonts/merriweather/400Regular/Merriweather_400Regular.ttf'),
  Merriweather_700Bold: require('@expo-google-fonts/merriweather/700Bold/Merriweather_700Bold.ttf'),
  PatrickHand_400Regular: require('@expo-google-fonts/patrick-hand/400Regular/PatrickHand_400Regular.ttf'),
};


/*
 * ============================================================
 * LAYOUT RAIZ
 * ============================================================
 *
 * Abas (Hoje, Tarefas, Histórico, Ajustes) e, por cima delas:
 * formulário, detalhes da tarefa, confirmação e testes.
 *
 * O link do alarme (mymemory://confirmar?ocorrencia=<id>) abre
 * a rota /confirmar automaticamente.
 */
export default function RootLayout() {

  const [fontesProntas] = useFonts(ARQUIVOS_FONTES);

  useEffect(() => {
    verificarPermissoesAlarme().catch(erro =>
      console.error('ERRO AO VERIFICAR PERMISSÕES:', erro)
    );
  }, []);

  return (
    <AparenciaProvider>
      {fontesProntas ? <Conteudo /> : null}
    </AparenciaProvider>
  );
}


function Conteudo() {

  const t = useTema();
  const { aparencia, carregada } = useAparencia();

  if (!carregada) return null;

  const base = t.escuro ? DarkTheme : DefaultTheme;

  const tema = {
    ...base,
    colors: {
      ...base.colors,
      primary: t.primaria,
      background: t.fundo,
      card: t.cartao,
      text: t.texto,
      border: t.borda,
    },
  };

  const titulo = {
    fontWeight: 'bold',
    ...(t.fonteCustom ? { fontFamily: t.familia('bold'), fontWeight: 'normal' } : {}),
  };

  const app = (
    <ThemeProvider value={tema}>
      <AppProvider>
        <StatusBar style={t.escuro ? 'light' : 'dark'} />

        <Stack
          screenOptions={{
            headerTitleStyle: titulo,
            contentStyle: { backgroundColor: t.fundo },
          }}
        >
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen
            name="tarefa/nova"
            options={{ title: 'Nova tarefa', presentation: 'modal' }}
          />
          <Stack.Screen name="tarefa/[id]" options={{ title: 'Tarefa' }} />
          <Stack.Screen name="confirmar" options={{ headerShown: false }} />
          <Stack.Screen name="testes" options={{ title: 'Testes' }} />
        </Stack>
      </AppProvider>
    </ThemeProvider>
  );

  if (!aparencia.fundo) {
    return <View style={{ flex: 1, backgroundColor: t.fundoSolido }}>{app}</View>;
  }

  /* Imagem de fundo + véu da cor do tema (mantém o texto legível). */
  return (
    <ImageBackground source={{ uri: aparencia.fundo }} style={{ flex: 1 }} resizeMode="cover">
      <View
        style={{
          flex: 1,
          backgroundColor: t.fundoSolido + (COBERTURA_FUNDO[aparencia.fundoIntensidade] ?? 'B3'),
        }}
      >
        {app}
      </View>
    </ImageBackground>
  );
}
