import React from 'react';

import {
  StyleSheet,
  Text as RNText,
  TextInput as RNTextInput,
} from 'react-native';

import { useTema } from '../theme';


/*
 * ============================================================
 * TEXTO COM A FONTE E O TAMANHO ESCOLHIDOS
 * ============================================================
 *
 * Substitui o Text/TextInput do React Native em todo o app:
 * aplica a fonte (Ajustes -> Aparência) e a escala do texto.
 *
 * Com fonte personalizada, o negrito vem da família "Bold"
 * (no Android, fontWeight numa fonte customizada não funciona).
 */
function ajustar(style, t) {

  const plano = StyleSheet.flatten(style) ?? {};
  const extra = {};

  extra.fontSize = Math.round((plano.fontSize ?? 14) * t.escala * 10) / 10;

  if (plano.lineHeight) {
    extra.lineHeight = Math.round(plano.lineHeight * t.escala);
  }

  if (t.fonteCustom && !plano.fontFamily) {
    extra.fontFamily = t.familia(plano.fontWeight);
    extra.fontWeight = 'normal';
  }

  return extra;
}

export function Text({ style, ...props }) {
  const t = useTema();
  return <RNText {...props} style={[style, ajustar(style, t)]} />;
}

export function TextInput({ style, ...props }) {
  const t = useTema();
  return <RNTextInput {...props} style={[style, ajustar(style, t)]} />;
}
