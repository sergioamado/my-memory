import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import { AppState, View } from 'react-native';

import Aviso from '../components/Aviso';
import { sincronizar } from '../services/occurrenceService';
import { descreverResumo } from '../services/calendarService';
import { processarFilaDrive } from '../services/driveService';


/*
 * ============================================================
 * ESTADO GLOBAL DO APP
 * ============================================================
 *
 * - avisar(texto, tipo): aviso que some sozinho, em qualquer tela;
 * - recarregar(): traz do nativo o que aconteceu (alarmes que
 *   tocaram, agenda) e avisa as telas para recarregarem;
 * - versao: muda a cada recarga (as telas dependem dela).
 */
const AppContext = createContext(null);

export function useApp() {
  return useContext(AppContext);
}


export function AppProvider({ children }) {

  const [aviso, setAviso] = useState(null);
  const [versao, setVersao] = useState(0);
  const emAndamento = useRef(null);

  const avisar = useCallback((texto, tipo = 'sucesso') => {
    setAviso({ texto, tipo });
  }, []);

  const fecharAviso = useCallback(() => setAviso(null), []);


  const recarregar = useCallback(() => {

    if (!emAndamento.current) {
      emAndamento.current = (async () => {
        try {
          const { agenda } = await sincronizar();

          /* Só avisa quando a agenda trouxe mudança. */
          const mudancas = descreverResumo(agenda);
          if (mudancas) avisar(`📅 Agenda: ${mudancas}`);
        } catch (erro) {
          console.error('ERRO AO SINCRONIZAR:', erro);
        } finally {
          emAndamento.current = null;
          setVersao(v => v + 1);
        }

        /* Fotos de comprovação para o Drive (em segundo plano). */
        processarFilaDrive()
          .then(r => {
            if (r.enviadas > 0) {
              avisar(`☁️ ${r.enviadas} foto(s) enviada(s) ao Google Drive`, 'info');
              setVersao(v => v + 1);
            }
          })
          .catch(erro => console.error('ERRO NO ENVIO AO DRIVE:', erro));
      })();
    }

    return emAndamento.current;
  }, [avisar]);


  /* Ao abrir e ao voltar para o app. */
  useEffect(() => {
    recarregar();

    const assinatura =
      AppState.addEventListener('change', estado => {
        if (estado === 'active') recarregar();
      });

    return () => assinatura.remove();
  }, [recarregar]);


  const valor = useMemo(
    () => ({ avisar, recarregar, versao }),
    [avisar, recarregar, versao]
  );

  return (
    <AppContext.Provider value={valor}>
      <View style={{ flex: 1 }}>
        {children}
        <Aviso aviso={aviso} onFechar={fecharAviso} />
      </View>
    </AppContext.Provider>
  );
}
