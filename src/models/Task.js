/*
 * ============================================================
 * MODELO DA TAREFA
 * ============================================================
 *
 * recorrencia: {
 *   tipo: 'unica' | 'diaria' | 'semanal' | 'intervalo' | 'mensal',
 *
 *   horario: '07:00',                         // diaria, semanal, mensal
 *   diasSemana: [1, 3, 5],                    // semanal (1 = seg ... 7 = dom)
 *
 *   intervalo: { valor: 1, unidade: 'minutos' | 'horas' },   // intervalo
 *   janela: { inicio: '08:00', fim: '22:00',                 // intervalo (opcional)
 *             diasSemana: [1, 2, 3, 4, 5] },                 //   (opcional)
 *
 *   mensal: { modo: 'dia', dia: 10 }                         // todo dia 10
 *        ou { modo: 'posicao', posicao: 1, diaSemana: 1 },   // 1ª segunda
 *                                    // posicao: 1..4 ou -1 (última)
 *
 *   termino: null | { ate: 'AAAA-MM-DD' } | { vezes: 10 },
 * }
 *
 * inicio (ISO 8601):
 * - unica: horário do alarme;
 * - intervalo sem janela: primeiro disparo (âncora do intervalo);
 * - demais: a partir de quando o alarme vale.
 *
 * O cálculo das ocorrências é feito pelo módulo nativo, no fuso
 * local do celular. O JS só valida e guarda.
 *
 * confirmacao: como o usuário prova que fez a tarefa
 * - 'simples': basta confirmar no app;
 * - 'foto': precisa tirar uma foto.
 *
 * alarme: como o alarme toca
 *   {
 *     som: null | 'content://...',   // null = som padrão do app
 *     somTitulo: null | 'Nome do som',
 *     volumeCrescente: false,        // começa baixo, máximo em 30 s
 *     vibrar: true,
 *   }
 *
 * habilitada: false = alarme desligado pelo usuário (a tarefa
 * continua salva e pode ser ligada de novo).
 *
 * aparência (opcional, escolhida pelo usuário):
 *   cor: '#RRGGBB' | null     -> listas, calendário e tela do alarme
 *   icone: '💧' | null        -> ícone do alarme
 *   imagem: 'file://' | null  -> imagem do alarme (cópia dentro do app)
 */

export const CORES = [
  '#E53935', '#F4511E', '#FB8C00', '#F9A825', '#7CB342', '#2E7D32',
  '#00897B', '#00ACC1', '#1E88E5', '#3949AB', '#8E24AA', '#D81B60',
  '#6D4C41', '#546E7A',
];

export const ICONES = [
  '💧', '💊', '🏃', '🍎', '🛏️', '📚', '🧘', '🦷', '🐶', '🧹', '💼', '🛒',
  '💰', '📞', '🎂', '🚗', '🌱', '☕', '🍽️', '🚿', '💻', '🎵', '⭐', '❤️',
];

export const ALARME_PADRAO = {
  som: null,
  somTitulo: null,
  volumeCrescente: false,
  vibrar: true,
};

export const TIPOS_CONFIRMACAO = ['simples', 'foto'];

export const TIPOS_RECORRENCIA = [
  'unica',
  'diaria',
  'semanal',
  'intervalo',
  'mensal',
];

const REGEX_HORARIO = /^([01]\d|2[0-3]):[0-5]\d$/;
const REGEX_DATA = /^\d{4}-\d{2}-\d{2}$/;


function erro(mensagem) {
  throw new Error(mensagem);
}

function validarHorario(horario, campo = 'horário') {
  if (!REGEX_HORARIO.test(horario ?? '')) {
    erro(`O ${campo} deve estar no formato HH:mm.`);
  }
}

function validarDiasSemana(dias, obrigatorio) {
  if (dias == null || dias.length === 0) {
    if (obrigatorio) erro('Selecione pelo menos um dia da semana.');
    return;
  }

  if (
    !Array.isArray(dias) ||
    !dias.every(d => Number.isInteger(d) && d >= 1 && d <= 7)
  ) {
    erro('Dias da semana devem ser números de 1 (seg) a 7 (dom).');
  }
}

function minutosDoDia(horario) {
  const [h, m] = horario.split(':').map(Number);
  return h * 60 + m;
}


/*
 * Valida a recorrência e devolve uma cópia normalizada,
 * só com os campos que valem para o tipo escolhido.
 */
export function validarRecorrencia(recorrencia = { tipo: 'unica' }) {

  const { tipo } = recorrencia;

  if (!TIPOS_RECORRENCIA.includes(tipo)) {
    erro(`Tipo de recorrência inválido: ${tipo}`);
  }

  const normalizada = { tipo };

  switch (tipo) {

    case 'unica':
      return normalizada;

    case 'diaria':
      validarHorario(recorrencia.horario);
      normalizada.horario = recorrencia.horario;
      break;

    case 'semanal':
      validarHorario(recorrencia.horario);
      validarDiasSemana(recorrencia.diasSemana, true);
      normalizada.horario = recorrencia.horario;
      normalizada.diasSemana = [...new Set(recorrencia.diasSemana)].sort();
      break;

    case 'intervalo': {
      const { intervalo, janela } = recorrencia;

      if (!intervalo || !Number.isInteger(intervalo.valor) || intervalo.valor <= 0) {
        erro('O intervalo deve ser um número inteiro maior que zero.');
      }

      if (!['minutos', 'horas'].includes(intervalo.unidade)) {
        erro('A unidade do intervalo deve ser minutos ou horas.');
      }

      normalizada.intervalo = {
        valor: intervalo.valor,
        unidade: intervalo.unidade,
      };

      if (janela) {
        validarHorario(janela.inicio, 'início da janela');
        validarHorario(janela.fim, 'fim da janela');

        if (minutosDoDia(janela.inicio) > minutosDoDia(janela.fim)) {
          erro('O início da janela deve ser antes do fim.');
        }

        validarDiasSemana(janela.diasSemana, false);

        normalizada.janela = {
          inicio: janela.inicio,
          fim: janela.fim,
          diasSemana: janela.diasSemana ?? [],
        };
      }
      break;
    }

    case 'mensal': {
      const { mensal } = recorrencia;

      validarHorario(recorrencia.horario);
      normalizada.horario = recorrencia.horario;

      if (mensal?.modo === 'dia') {
        if (!Number.isInteger(mensal.dia) || mensal.dia < 1 || mensal.dia > 31) {
          erro('O dia do mês deve ser de 1 a 31.');
        }
        normalizada.mensal = { modo: 'dia', dia: mensal.dia };

      } else if (mensal?.modo === 'posicao') {
        if (![1, 2, 3, 4, -1].includes(mensal.posicao)) {
          erro('A posição deve ser 1, 2, 3, 4 ou -1 (última).');
        }
        validarDiasSemana([mensal.diaSemana], true);
        normalizada.mensal = {
          modo: 'posicao',
          posicao: mensal.posicao,
          diaSemana: mensal.diaSemana,
        };

      } else {
        erro('Recorrência mensal: modo deve ser "dia" ou "posicao".');
      }
      break;
    }
  }

  /*
   * Término (não se aplica a 'unica').
   */
  const { termino } = recorrencia;

  if (termino?.ate != null) {
    if (!REGEX_DATA.test(termino.ate)) {
      erro('A data de término deve estar no formato AAAA-MM-DD.');
    }
    normalizada.termino = { ate: termino.ate };

  } else if (termino?.vezes != null) {
    if (!Number.isInteger(termino.vezes) || termino.vezes <= 0) {
      erro('O número de vezes deve ser um inteiro maior que zero.');
    }
    normalizada.termino = { vezes: termino.vezes };

  } else {
    normalizada.termino = null;
  }

  return normalizada;
}


/*
 * Valida a configuração do alarme e devolve uma cópia completa
 * (campos ausentes ficam com o padrão).
 */
export function validarAlarme(alarme = {}) {

  const config = { ...ALARME_PADRAO, ...alarme };

  if (config.som != null && typeof config.som !== 'string') {
    erro('O som do alarme é inválido.');
  }

  if (typeof config.volumeCrescente !== 'boolean') {
    erro('volumeCrescente deve ser true ou false.');
  }

  if (typeof config.vibrar !== 'boolean') {
    erro('vibrar deve ser true ou false.');
  }

  return {
    som: config.som,
    somTitulo: config.som == null ? null : (config.somTitulo ?? null),
    volumeCrescente: config.volumeCrescente,
    vibrar: config.vibrar,
  };
}


export function criarTarefa({
  id,
  titulo,
  tipo,
  descricao = '',
  inicio = new Date().toISOString(),
  recorrencia = { tipo: 'unica' },
  confirmacao = 'simples',
  alarme = ALARME_PADRAO,
  habilitada = true,
  cor = null,
  icone = null,
  imagem = null,
}) {

  if (!id) {
    erro('O id da tarefa é obrigatório.');
  }

  if (!titulo) {
    erro('O título da tarefa é obrigatório.');
  }

  if (!TIPOS_CONFIRMACAO.includes(confirmacao)) {
    erro(`Tipo de confirmação inválido: ${confirmacao}`);
  }

  const dataInicio = new Date(inicio);

  if (Number.isNaN(dataInicio.getTime())) {
    erro(`Data de início inválida: ${inicio}`);
  }

  return {
    id,
    titulo,
    tipo,
    descricao,

    // Sempre em ISO 8601 (UTC)
    inicio: dataInicio.toISOString(),

    recorrencia: validarRecorrencia(recorrencia),

    confirmacao,

    alarme: validarAlarme(alarme),

    cor,
    icone,
    imagem,

    habilitada,

    // Tem próxima ocorrência agendada (atualizado pelo nativo).
    ativo: true,

    // Preenchido com o horário calculado pelo módulo nativo.
    proximaOcorrencia: null,
  };
}


/*
 * Configuração enviada ao nativo: som/volume/vibração + aparência
 * da tela do alarme. Evento da agenda sem cor usa a cor da agenda.
 */
export function alarmeParaNativo(tarefa) {
  return {
    ...validarAlarme(tarefa.alarme),
    cor: tarefa.cor ?? tarefa.corAgenda ?? null,
    imagem: tarefa.imagem ?? null,
    icone: tarefa.icone ?? null,
  };
}
