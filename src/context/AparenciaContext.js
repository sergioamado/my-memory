import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';

import {
  APARENCIA_PADRAO,
  lerAparencia,
  salvarAparencia,
} from '../storage/prefsStorage';


/*
 * ============================================================
 * APARÊNCIA ESCOLHIDA PELO USUÁRIO
 * ============================================================
 *
 * Estilo das listas, fonte, tamanho do texto e imagem de fundo.
 * useTema() combina isto com o tema claro/escuro.
 */
const AparenciaContext = createContext({
  aparencia: APARENCIA_PADRAO,
  mudarAparencia: () => {},
  carregada: false,
});

export function useAparencia() {
  return useContext(AparenciaContext);
}

export function AparenciaProvider({ children }) {

  const [aparencia, setAparencia] = useState(APARENCIA_PADRAO);
  const [carregada, setCarregada] = useState(false);

  useEffect(() => {
    lerAparencia().then(a => {
      setAparencia(a);
      setCarregada(true);
    });
  }, []);

  const mudarAparencia = useCallback((campos) => {
    setAparencia(atual => {
      const nova = { ...atual, ...campos };
      salvarAparencia(nova).catch(console.error);
      return nova;
    });
  }, []);

  const valor = useMemo(
    () => ({ aparencia, mudarAparencia, carregada }),
    [aparencia, mudarAparencia, carregada]
  );

  return (
    <AparenciaContext.Provider value={valor}>
      {children}
    </AparenciaContext.Provider>
  );
}
