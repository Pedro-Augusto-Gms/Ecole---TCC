import { useEffect, useRef } from 'react';
import { FiTrash2 } from 'react-icons/fi';

// Caixa do cabeçalho: marca/desmarca todos os registros visíveis (fica "meio marcada" quando só alguns estão).
export function CaixaTodos({ selecao }) {
  const ref = useRef(null);
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = selecao.algunsSomente;
  }, [selecao.algunsSomente]);
  return <input ref={ref} type="checkbox" checked={selecao.todos} onChange={selecao.alternarTodos} aria-label="Selecionar todos" title="Selecionar todos" />;
}

export function CaixaLinha({ selecao, id }) {
  return <input type="checkbox" checked={selecao.marcado(id)} onChange={() => selecao.alternar(id)} aria-label="Selecionar" />;
}

// Aparece só quando há itens marcados.
export default function BarraSelecao({ selecao, aoExcluir, ocupado }) {
  if (selecao.quantidade === 0) return null;
  return (
    <div className="barra-selecao">
      <strong>{selecao.quantidade} selecionado(s)</strong>
      <button type="button" className="botao botao-secundario" onClick={selecao.limpar}>
        Limpar seleção
      </button>
      <button type="button" className="botao botao-perigo" onClick={aoExcluir} disabled={ocupado}>
        <FiTrash2 size={16} /> {ocupado ? 'Excluindo...' : 'Excluir selecionados'}
      </button>
    </div>
  );
}
