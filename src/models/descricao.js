/*
 * Descrição em português da repetição de uma tarefa:
 * "Todo dia às 08:00", "Seg, qua e sex às 07:30"...
 */
const NOMES_DIA = { 1: 'seg', 2: 'ter', 3: 'qua', 4: 'qui', 5: 'sex', 6: 'sáb', 7: 'dom' };
const NOMES_DIA_LONGO = {
  1: 'segunda', 2: 'terça', 3: 'quarta', 4: 'quinta', 5: 'sexta', 6: 'sábado', 7: 'domingo',
};
const POSICOES = { 1: '1ª', 2: '2ª', 3: '3ª', 4: '4ª', [-1]: 'última' };

const dois = n => String(n).padStart(2, '0');

function lista(itens) {
  if (itens.length <= 1) return itens.join('');
  return `${itens.slice(0, -1).join(', ')} e ${itens[itens.length - 1]}`;
}

function dataHora(iso) {
  const d = new Date(iso);
  return `${dois(d.getDate())}/${dois(d.getMonth() + 1)}/${d.getFullYear()} às ${dois(d.getHours())}:${dois(d.getMinutes())}`;
}

export function descreverRepeticao(recorrencia, inicio) {

  const r = recorrencia ?? { tipo: 'unica' };
  let texto;

  switch (r.tipo) {
    case 'unica':
      texto = `Uma vez, ${dataHora(inicio)}`;
      break;

    case 'diaria':
      texto = `Todo dia às ${r.horario}`;
      break;

    case 'semanal': {
      const dias = [...(r.diasSemana ?? [])].sort();
      const todos = dias.length === 7;
      const uteis = dias.join(',') === '1,2,3,4,5';
      texto =
        todos ? `Todo dia às ${r.horario}`
          : uteis ? `Dias úteis às ${r.horario}`
            : `${lista(dias.map(d => NOMES_DIA[d]))} às ${r.horario}`;
      texto = texto[0].toUpperCase() + texto.slice(1);
      break;
    }

    case 'intervalo': {
      const { valor, unidade } = r.intervalo ?? {};
      const un = unidade === 'horas' ? (valor === 1 ? 'hora' : 'horas') : (valor === 1 ? 'minuto' : 'minutos');
      texto = `A cada ${valor} ${un}`;
      if (r.janela) {
        texto += `, das ${r.janela.inicio} às ${r.janela.fim}`;
        if (r.janela.diasSemana?.length && r.janela.diasSemana.length < 7) {
          texto += ` (${lista([...r.janela.diasSemana].sort().map(d => NOMES_DIA[d]))})`;
        }
      }
      break;
    }

    case 'mensal':
      texto =
        r.mensal?.modo === 'posicao'
          ? `Todo mês na ${POSICOES[r.mensal.posicao]} ${NOMES_DIA_LONGO[r.mensal.diaSemana]} às ${r.horario}`
          : `Todo dia ${r.mensal?.dia} do mês às ${r.horario}`;
      break;

    case 'agenda':
      texto = 'Segue o evento da agenda';
      break;

    default:
      texto = r.tipo;
  }

  if (r.termino?.ate) {
    const [a, m, d] = r.termino.ate.split('-');
    texto += `, até ${d}/${m}/${a}`;
  } else if (r.termino?.vezes) {
    texto += `, ${r.termino.vezes} vez(es)`;
  }

  return texto;
}
