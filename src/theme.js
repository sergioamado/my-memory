import { useColorScheme } from 'react-native';

import { useAparencia } from './context/AparenciaContext';

/*
 * ============================================================
 * CORES (claro e escuro, seguindo o celular)
 * ============================================================
 */
const CLARO = {
  escuro: false,
  fundo: '#f2f4f7',
  cartao: '#ffffff',
  cartaoAlt: '#f4f6f8',
  texto: '#1c1f24',
  textoSuave: '#5f6b7a',
  textoFraco: '#9aa4b1',
  borda: '#e3e7ec',
  primaria: '#2f6fed',
  primariaSuave: '#e6efff',
  sucesso: '#1f9d55',
  sucessoSuave: '#e3f6eb',
  perigo: '#d64545',
  perigoSuave: '#fdeaea',
  alerta: '#d98a00',
  alertaSuave: '#fff3dc',
  sobrePrimaria: '#ffffff',
};

const ESCURO = {
  escuro: true,
  fundo: '#0f1216',
  cartao: '#1a1f26',
  cartaoAlt: '#222831',
  texto: '#eef1f5',
  textoSuave: '#a9b3c0',
  textoFraco: '#6b7684',
  borda: '#2c333d',
  primaria: '#5b8cff',
  primariaSuave: '#1d2a44',
  sucesso: '#3cc47c',
  sucessoSuave: '#173326',
  perigo: '#ff6b6b',
  perigoSuave: '#3a1d1f',
  alerta: '#f0a92b',
  alertaSuave: '#3a2c12',
  sobrePrimaria: '#ffffff',
};

/*
 * FONTES (carregadas no layout raiz com useFonts).
 * Para cada estilo: família normal e negrito.
 */
export const FONTES = {
  sistema: { nome: 'Padrão do sistema', normal: undefined, negrito: undefined },
  arredondada: { nome: 'Arredondada', normal: 'Nunito_400Regular', negrito: 'Nunito_700Bold' },
  serifada: { nome: 'Serifada', normal: 'Merriweather_400Regular', negrito: 'Merriweather_700Bold' },
  manuscrita: { nome: 'Manuscrita', normal: 'PatrickHand_400Regular', negrito: 'PatrickHand_400Regular' },
};

export const ESCALAS_TEXTO = { P: 0.9, M: 1, G: 1.15 };

/* Quanto da cor de fundo cobre a imagem (mais = imagem mais suave). */
export const COBERTURA_FUNDO = { suave: 'E0', media: 'B3', forte: '66' };


/*
 * Tema atual: cores (claro/escuro) + aparência escolhida.
 *
 * - familia(peso): fontFamily para o peso ('bold', '600'...);
 * - escala: multiplicador do tamanho do texto;
 * - estiloLista: 'cartoes' | 'linhas' | 'listrado';
 * - temFundo: há imagem de fundo (o fundo das telas fica transparente).
 */
export function useTema() {

  const escuro = useColorScheme() === 'dark';
  const { aparencia } = useAparencia();

  const cores = escuro ? ESCURO : CLARO;
  const fonte = FONTES[aparencia.fonte] ?? FONTES.sistema;
  const temFundo = !!aparencia.fundo;

  return {
    ...cores,
    fundoSolido: cores.fundo,
    fundo: temFundo ? 'transparent' : cores.fundo,
    temFundo,
    estiloLista: aparencia.estiloLista,
    escala: ESCALAS_TEXTO[aparencia.tamanhoTexto] ?? 1,
    fonteCustom: !!fonte.normal,
    familia: (peso) => {
      const negrito = peso === 'bold' || Number(peso) >= 600;
      return negrito ? fonte.negrito : fonte.normal;
    },
  };
}


/*
 * Datas no padrão brasileiro.
 */
export const DIAS_CURTOS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
export const MESES = [
  'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
  'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro',
];

const dois = n => String(n).padStart(2, '0');

export function hora(iso) {
  const d = new Date(iso);
  return `${dois(d.getHours())}:${dois(d.getMinutes())}`;
}

export function dataCurta(d) {
  return `${dois(d.getDate())}/${dois(d.getMonth() + 1)}/${d.getFullYear()}`;
}

/* 'AAAA-MM-DD' no fuso local */
export function chaveDia(d) {
  return `${d.getFullYear()}-${dois(d.getMonth() + 1)}-${dois(d.getDate())}`;
}

export function mesmoDia(a, b) {
  return chaveDia(a) === chaveDia(b);
}

/* "hoje às 14:00", "amanhã às 07:30", "15/01/2027 às 17:00" */
export function quando(iso) {
  if (!iso) return null;
  const d = new Date(iso);
  const hoje = new Date();
  const amanha = new Date();
  amanha.setDate(hoje.getDate() + 1);
  if (mesmoDia(d, hoje)) return `hoje às ${hora(iso)}`;
  if (mesmoDia(d, amanha)) return `amanhã às ${hora(iso)}`;
  return `${dataCurta(d)} às ${hora(iso)}`;
}

/* "quarta, 2 de dezembro" */
export function diaPorExtenso(d) {
  const nomes = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
  return `${nomes[d.getDay()]}, ${d.getDate()} de ${MESES[d.getMonth()]}`;
}
