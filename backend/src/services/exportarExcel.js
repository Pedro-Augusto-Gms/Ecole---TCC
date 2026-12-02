const zlib = require('zlib');
const { DIAS, estruturaDoDia } = require('../config/horarios');

/**
 * Exporta os horários em Excel (.xlsx) no estilo do quadro da escola:
 * um bloco por dia da semana, uma coluna dupla (disciplina | professor) por turma, uma linha por horário.
 * O .xlsx é montado aqui mesmo (é só um zip de XMLs), sem depender de pacotes externos.
 */

// ---------------------------------------------------------------- montagem da planilha (dados)

const ESTILO = { padrao: 0, dia: 1, turma: 2, hora: 3, aula: 4, pausa: 5, vazio: 6 };

function letraDaColuna(indice) {
  let n = indice + 1;
  let letras = '';
  while (n > 0) {
    const resto = (n - 1) % 26;
    letras = String.fromCharCode(65 + resto) + letras;
    n = Math.floor((n - 1) / 26);
  }
  return letras;
}

// turmas: [{ id, nome, aulas_por_dia }]   aulas: [{ turma_id, dia_semana, periodo, disciplina, professor }]
function montarPlanilha(turmas, aulas) {
  const celulas = []; // { linha, coluna, texto, estilo }
  const mesclagens = [];
  const alturas = {}; // linha -> altura
  const ultimaColuna = turmas.length * 2;

  const aulaDe = new Map(aulas.map((a) => [`${a.turma_id}-${a.dia_semana}-${a.periodo}`, a]));
  const estruturas = new Map(turmas.map((t) => [t.id, estruturaDoDia(t.aulas_por_dia)]));

  // Linhas de horário: união dos horários de todas as turmas (turmas de 6 aulas terminam mais cedo)
  const faixas = new Map();
  for (const estrutura of estruturas.values()) {
    for (const item of estrutura) {
      const chave = `${item.tipo}|${item.inicio}|${item.fim}`;
      if (!faixas.has(chave)) faixas.set(chave, item);
    }
  }
  const linhasDeHorario = [...faixas.values()].sort((a, b) => (a.inicio === b.inicio ? (a.tipo === 'aula' ? -1 : 1) : a.inicio < b.inicio ? -1 : 1));

  let linha = 0;
  for (const dia of DIAS) {
    celulas.push({ linha, coluna: 0, texto: dia.nome.toUpperCase(), estilo: ESTILO.dia });
    for (let c = 1; c <= ultimaColuna; c++) celulas.push({ linha, coluna: c, texto: '', estilo: ESTILO.dia });
    mesclagens.push([linha, 0, linha, ultimaColuna]);
    alturas[linha] = 24;
    linha++;

    celulas.push({ linha, coluna: 0, texto: 'Horário', estilo: ESTILO.turma });
    turmas.forEach((turma, i) => {
      celulas.push({ linha, coluna: 1 + i * 2, texto: turma.nome, estilo: ESTILO.turma });
      celulas.push({ linha, coluna: 2 + i * 2, texto: '', estilo: ESTILO.turma });
      mesclagens.push([linha, 1 + i * 2, linha, 2 + i * 2]);
    });
    alturas[linha] = 22;
    linha++;

    for (const faixa of linhasDeHorario) {
      const rotulo = `${faixa.inicio} - ${faixa.fim}`;
      if (faixa.tipo === 'intervalo') {
        celulas.push({ linha, coluna: 0, texto: `${faixa.nome.toUpperCase()} (${rotulo})`, estilo: ESTILO.pausa });
        for (let c = 1; c <= ultimaColuna; c++) celulas.push({ linha, coluna: c, texto: '', estilo: ESTILO.pausa });
        mesclagens.push([linha, 0, linha, ultimaColuna]);
        alturas[linha] = 18;
      } else {
        celulas.push({ linha, coluna: 0, texto: rotulo, estilo: ESTILO.hora });
        turmas.forEach((turma, i) => {
          const item = estruturas.get(turma.id).find((e) => e.tipo === 'aula' && e.inicio === faixa.inicio && e.fim === faixa.fim);
          const aula = item ? aulaDe.get(`${turma.id}-${dia.numero}-${item.periodo}`) : null;
          celulas.push({ linha, coluna: 1 + i * 2, texto: aula ? aula.disciplina : '', estilo: aula ? ESTILO.aula : ESTILO.vazio });
          celulas.push({ linha, coluna: 2 + i * 2, texto: aula ? aula.professor : '', estilo: aula ? ESTILO.aula : ESTILO.vazio });
        });
        alturas[linha] = 30;
      }
      linha++;
    }
    linha++; // linha em branco entre os dias
  }

  return { celulas, mesclagens, alturas, colunas: ultimaColuna + 1 };
}

// ---------------------------------------------------------------- escrita do .xlsx

function xml(texto) {
  return String(texto ?? '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

const ESTILOS_XML = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<fonts count="4">
<font><sz val="10"/><name val="Calibri"/></font>
<font><b/><sz val="12"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>
<font><b/><sz val="10"/><name val="Calibri"/></font>
<font><i/><sz val="9"/><color rgb="FF555555"/><name val="Calibri"/></font>
</fonts>
<fills count="5">
<fill><patternFill patternType="none"/></fill>
<fill><patternFill patternType="gray125"/></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FF0662D8"/><bgColor indexed="64"/></patternFill></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FFDCE9FB"/><bgColor indexed="64"/></patternFill></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FFEDEDED"/><bgColor indexed="64"/></patternFill></fill>
</fills>
<borders count="2">
<border><left/><right/><top/><bottom/><diagonal/></border>
<border><left style="thin"><color rgb="FF8A8A8A"/></left><right style="thin"><color rgb="FF8A8A8A"/></right><top style="thin"><color rgb="FF8A8A8A"/></top><bottom style="thin"><color rgb="FF8A8A8A"/></bottom><diagonal/></border>
</borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="7">
<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
<xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
<xf numFmtId="0" fontId="2" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
<xf numFmtId="0" fontId="2" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
<xf numFmtId="0" fontId="3" fillId="4" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1"/>
</cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;

function xmlDaPlanilha({ celulas, mesclagens, alturas, colunas, larguras: larguras_ }) {
  const porLinha = new Map();
  for (const c of celulas) {
    if (!porLinha.has(c.linha)) porLinha.set(c.linha, []);
    porLinha.get(c.linha).push(c);
  }

  const larguras = larguras_ || Array.from({ length: colunas }, (_, i) => (i === 0 ? 20 : i % 2 === 1 ? 14 : 22));
  const cols = larguras.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('');

  const linhas = [...porLinha.keys()]
    .sort((a, b) => a - b)
    .map((linha) => {
      const itens = porLinha
        .get(linha)
        .sort((a, b) => a.coluna - b.coluna)
        .map((c) => {
          const ref = `${letraDaColuna(c.coluna)}${linha + 1}`;
          return c.texto === ''
            ? `<c r="${ref}" s="${c.estilo}"/>`
            : `<c r="${ref}" s="${c.estilo}" t="inlineStr"><is><t xml:space="preserve">${xml(c.texto)}</t></is></c>`;
        })
        .join('');
      const altura = alturas[linha] ? ` ht="${alturas[linha]}" customHeight="1"` : '';
      return `<row r="${linha + 1}"${altura}>${itens}</row>`;
    })
    .join('');

  const mesclar = mesclagens.length
    ? `<mergeCells count="${mesclagens.length}">${mesclagens
        .map(([l1, c1, l2, c2]) => `<mergeCell ref="${letraDaColuna(c1)}${l1 + 1}:${letraDaColuna(c2)}${l2 + 1}"/>`)
        .join('')}</mergeCells>`
    : '';

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0" showGridLines="0"/></sheetViews><sheetFormatPr defaultRowHeight="15"/><cols>${cols}</cols><sheetData>${linhas}</sheetData>${mesclar}<pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.3" footer="0.3"/><pageSetup orientation="landscape" fitToHeight="0"/></worksheet>`;
}

// CRC32 (necessário no formato zip)
const TABELA_CRC = (() => {
  const tabela = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    tabela[n] = c >>> 0;
  }
  return tabela;
})();

function crc32(buffer) {
  let c = 0xffffffff;
  for (let i = 0; i < buffer.length; i++) c = TABELA_CRC[(c ^ buffer[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function montarZip(arquivos) {
  const partes = [];
  const central = [];
  let posicao = 0;

  for (const { nome, conteudo } of arquivos) {
    const nomeBuf = Buffer.from(nome, 'utf8');
    const bruto = Buffer.from(conteudo, 'utf8');
    const comprimido = zlib.deflateRawSync(bruto);
    const crc = crc32(bruto);

    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6); // nomes em UTF-8
    local.writeUInt16LE(8, 8); // deflate
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(comprimido.length, 18);
    local.writeUInt32LE(bruto.length, 22);
    local.writeUInt16LE(nomeBuf.length, 26);
    partes.push(local, nomeBuf, comprimido);

    const entrada = Buffer.alloc(46);
    entrada.writeUInt32LE(0x02014b50, 0);
    entrada.writeUInt16LE(20, 4);
    entrada.writeUInt16LE(20, 6);
    entrada.writeUInt16LE(0x0800, 8);
    entrada.writeUInt16LE(8, 10);
    entrada.writeUInt32LE(crc, 16);
    entrada.writeUInt32LE(comprimido.length, 20);
    entrada.writeUInt32LE(bruto.length, 24);
    entrada.writeUInt16LE(nomeBuf.length, 28);
    entrada.writeUInt32LE(posicao, 42);
    central.push(entrada, nomeBuf);

    posicao += local.length + nomeBuf.length + comprimido.length;
  }

  const diretorio = Buffer.concat(central);
  const fim = Buffer.alloc(22);
  fim.writeUInt32LE(0x06054b50, 0);
  fim.writeUInt16LE(arquivos.length, 8);
  fim.writeUInt16LE(arquivos.length, 10);
  fim.writeUInt32LE(diretorio.length, 12);
  fim.writeUInt32LE(posicao, 16);
  return Buffer.concat([...partes, diretorio, fim]);
}

function gerarXlsx(turmas, aulas, nomeAba = 'Horário') {
  return empacotar(montarPlanilha(turmas, aulas), nomeAba);
}

// Planilha simples: uma linha de títulos e as linhas de dados (usada no relatório de ponto).
function gerarXlsxTabela(nomeAba, titulos, linhas) {
  const celulas = [];
  titulos.forEach((titulo, c) => celulas.push({ linha: 0, coluna: c, texto: titulo, estilo: ESTILO.turma }));
  linhas.forEach((valores, i) => valores.forEach((texto, c) => celulas.push({ linha: i + 1, coluna: c, texto: String(texto ?? ''), estilo: ESTILO.aula })));
  const larguras = titulos.map((_, c) => (c === 2 ? 36 : 16));
  return empacotar({ celulas, mesclagens: [], alturas: { 0: 22 }, colunas: titulos.length, larguras }, nomeAba);
}

function empacotar(planilha, nomeAba) {
  return montarZip([
    {
      nome: '[Content_Types].xml',
      conteudo: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`,
    },
    {
      nome: '_rels/.rels',
      conteudo: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    },
    {
      nome: 'xl/workbook.xml',
      conteudo: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="${xml(nomeAba)}" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    },
    {
      nome: 'xl/_rels/workbook.xml.rels',
      conteudo: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`,
    },
    { nome: 'xl/styles.xml', conteudo: ESTILOS_XML },
    { nome: 'xl/worksheets/sheet1.xml', conteudo: xmlDaPlanilha(planilha) },
  ]);
}

module.exports = { gerarXlsx, gerarXlsxTabela, montarPlanilha };
