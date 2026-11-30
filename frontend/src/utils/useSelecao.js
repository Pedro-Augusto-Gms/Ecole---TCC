import { useState } from 'react';

// Controla quais linhas de uma tabela estão marcadas. `lista` é o que está visível (já filtrado pela busca).
export function useSelecao(lista) {
  const [marcados, setMarcados] = useState(() => new Set());

  const visiveis = lista.filter((item) => marcados.has(item.id));
  const todos = lista.length > 0 && visiveis.length === lista.length;

  function alternar(id) {
    setMarcados((atual) => {
      const novo = new Set(atual);
      if (novo.has(id)) novo.delete(id);
      else novo.add(id);
      return novo;
    });
  }

  function alternarTodos() {
    setMarcados(todos ? new Set() : new Set(lista.map((item) => item.id)));
  }

  return {
    ids: visiveis.map((item) => item.id),
    quantidade: visiveis.length,
    todos,
    algunsSomente: visiveis.length > 0 && !todos,
    marcado: (id) => marcados.has(id),
    alternar,
    alternarTodos,
    limpar: () => setMarcados(new Set()),
  };
}
