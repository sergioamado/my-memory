export function criarTarefa({
  id,
  titulo,
  tipo,
  descricao = '',
  timestamp,
  recorrente = false,
  intervaloRecorrencia = null,
}) {
  return {
    id,
    titulo,
    tipo,
    descricao,
    timestamp,
    ativo: true,
    recorrente,
    intervaloRecorrencia,
  };
}