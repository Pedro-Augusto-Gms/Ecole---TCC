/**
 * Leitor direto do "RELATÓRIO DE DISPONIBILIDADES DOS DOCENTES" (PDF gerado pelo sistema da URH).
 * Esse PDF tem texto de verdade (não é foto), então dá para ler pelas posições, sem IA: é instantâneo e exato.
 *
 * Cada docente tem 3 tabelinhas lado a lado (Manhã, Tarde, Noite), com as colunas 2ª, 3ª, 4ª, 5ª, 6ª, Sab
 * e as linhas 1ª a 6ª aula. Um "X" na linha/coluna significa "disponível".
 *
 * Devolve [{ nome, disponibilidade: [{ dia_semana: 1-5, turno: 'manha'|'tarde'|'noite', aula: 1-6 }] }].
 * (2ª = segunda = 1, ..., 6ª = sexta = 5; o sábado é ignorado.)
 */

const DIA_POR_COLUNA = { '2ª': 1, '3ª': 2, '4ª': 3, '5ª': 4, '6ª': 5, Sab: 6 };
const TURNOS = ['manha', 'tarde', 'noite'];

const perto = (a, b, tolerancia) => Math.abs(a - b) <= tolerancia;

function lerPagina(itens) {
  const docentes = itens
    .filter((i) => i.str.trim() === 'Docente:')
    .sort((a, b) => b.y - a.y);
  const resultado = [];

  docentes.forEach((marca, indice) => {
    const limiteDeBaixo = indice + 1 < docentes.length ? docentes[indice + 1].y : -Infinity;
    const naRegiao = (item) => item.y < marca.y + 1 && item.y > limiteDeBaixo - 1;

    // Nome: o texto na mesma linha, à direita de "Docente:"
    const nome = itens
      .filter((i) => perto(i.y, marca.y, 2) && i.x > marca.x + 5)
      .sort((a, b) => a.x - b.x)
      .map((i) => i.str.trim())
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (!nome) return;

    const tabelas = itens
      .filter((i) => i.str.trim() === 'Aulas' && naRegiao(i) && i.y < marca.y)
      .sort((a, b) => a.x - b.x);

    const disponibilidade = [];
    tabelas.forEach((tabela, k) => {
      const x0 = tabela.x;
      const x1 = k + 1 < tabelas.length ? tabelas[k + 1].x : Infinity;
      const naTabela = (i) => i.x > x0 + 20 && i.x < x1 - 2;

      // Colunas: cabeçalhos "2ª".."Sab" na linha do "Aulas"
      const colunas = itens
        .filter((i) => DIA_POR_COLUNA[i.str.trim()] && perto(i.y, tabela.y, 12) && naTabela(i))
        .map((i) => ({ dia: DIA_POR_COLUNA[i.str.trim()], x: i.x }));

      // Linhas: "1ª".."6ª" na primeira coluna, abaixo do cabeçalho
      const linhas = itens
        .filter((i) => /^[1-6]ª$/.test(i.str.trim()) && perto(i.x, x0 + 6, 14) && i.y < tabela.y - 3 && naRegiao(i))
        .map((i) => ({ aula: Number(i.str.trim()[0]), y: i.y }));
      if (colunas.length === 0 || linhas.length === 0) return;

      const turno = TURNOS[k] || 'noite';
      for (const marcaX of itens.filter((i) => i.str.trim().toUpperCase() === 'X' && naTabela(i) && naRegiao(i) && i.y < tabela.y)) {
        const coluna = colunas.reduce((m, c) => (Math.abs(c.x - marcaX.x) < Math.abs(m.x - marcaX.x) ? c : m));
        const linha = linhas.reduce((m, l) => (Math.abs(l.y - marcaX.y) < Math.abs(m.y - marcaX.y) ? l : m));
        if (Math.abs(coluna.x - marcaX.x) > 14 || Math.abs(linha.y - marcaX.y) > 7) continue;
        disponibilidade.push({ dia_semana: coluna.dia, turno, aula: linha.aula });
      }
    });

    resultado.push({ nome, disponibilidade });
  });
  return resultado;
}

// paginas: [[{ str, x, y }, ...], ...]
function lerDisponibilidades(paginas) {
  const docentes = [];
  for (const itens of paginas) docentes.push(...lerPagina(itens));
  return docentes;
}

// Extrai o texto com posições do PDF. Usa o pacote "pdf-parse"; se não estiver instalado, devolve null
// e o sistema volta a usar a IA para ler o arquivo.
async function extrairItensPdf(buffer) {
  let pdfParse;
  try {
    pdfParse = require('pdf-parse');
  } catch {
    return null;
  }
  const paginas = [];
  await pdfParse(buffer, {
    pagerender: async (pagina) => {
      const conteudo = await pagina.getTextContent({ normalizeWhitespace: true });
      paginas.push(
        conteudo.items.filter((t) => t.str && t.str.trim()).map((t) => ({ str: t.str, x: t.transform[4], y: t.transform[5] }))
      );
      return '';
    },
  });
  return paginas;
}

// Tenta ler o PDF como relatório de disponibilidades. Devolve null se não for esse tipo de PDF.
async function lerRelatorioDisponibilidade(buffer) {
  try {
    const paginas = await extrairItensPdf(buffer);
    if (!paginas) return null;
    const docentes = lerDisponibilidades(paginas);
    return docentes.length > 0 ? docentes : null;
  } catch (erro) {
    console.error('Leitura direta do PDF falhou, usando a IA:', erro.message);
    return null;
  }
}

module.exports = { lerDisponibilidades, lerRelatorioDisponibilidade };
