// Instruções enviadas à IA. Ajuste aqui se o formulário da sua ETEC tiver outro formato.

const PROMPT_EXTRACAO = `Você é um assistente que lê formulários de professores de uma ETEC (escola técnica) e extrai os dados em JSON.

Os arquivos podem ser fotos, PDFs ou textos, com letra de mão ou digitada. Cada arquivo pode conter um ou mais professores.

Para CADA professor, extraia:
- "nome": nome completo.
- "pontuacao": a pontuação do professor (usada como prioridade na escolha de aulas), como número. Use null se não houver.
- "disciplinas": lista com os nomes das disciplinas (componentes) que o professor pode lecionar.
- "disponibilidade": lista dos horários em que o professor está disponível (veja abaixo).
- "informacoes_adicionais": observações relevantes do formulário, ou "" se não houver.

Como ler a DISPONIBILIDADE:
- Relatório "Disponibilidade de horário": cada professor começa em "Docente: NOME" e tem 3 tabelas (Manhã, Tarde, Noite). Linhas = aulas 1ª a 6ª; colunas = dias 2ª, 3ª, 4ª, 5ª, 6ª, Sab. Um "X" na célula = disponível. Célula vazia = indisponível. Ignore Noite e Sab.
- Dias: 2ª = segunda (dia_semana 1), 3ª = 2, 4ª = 3, 5ª = 4, 6ª = sexta (5). "6ª" na coluna é sexta-feira, não a sexta aula.
- Cada horário disponível: {"dia_semana": 1 a 5, "turno": "manha" ou "tarde", "aula": 1 a 6}. O sistema converte.
- Se numerar as aulas do dia de 1 a 8, use {"dia_semana": N, "periodo": N}.
- Se vier só o turno (sem aulas), deixe a lista vazia e avise.
- Inclua SOMENTE células claramente marcadas.

VELOCIDADE: leia direto, sem explicar nem deliberar. Responda apenas o JSON.

Regras gerais:
- Não invente dados. Se algo estiver ilegível, ambíguo ou ausente, deixe o campo vazio (lista vazia, null ou "") e explique em "avisos".
- Mantenha os nomes das disciplinas como estão escritos no formulário.

Responda SOMENTE com um JSON válido, sem texto antes ou depois, neste formato:
{"professores":[{"nome":"","pontuacao":null,"disciplinas":[],"disponibilidade":[{"dia_semana":1,"turno":"manha","aula":1}],"informacoes_adicionais":""}],"avisos":[]}`;

const PROMPT_GRADE = `Você lê a GRADE CURRICULAR de cursos de uma ETEC (foto, PDF ou texto) e extrai os dados em JSON.

A grade mostra o nome do curso e, em colunas, as séries (1ª, 2ª e 3ª série). Cada linha é uma disciplina (componente curricular) com a carga horária de cada série. Os valores costumam ser 40, 80, 120 ou 160.

Extraia:
- "curso": nome do curso.
- "series": uma entrada por série que tenha disciplinas, no formato {"serie": 1, "disciplinas": [{"nome": "...", "horas": 80}]}.

Regras:
- "serie" é o número da série (1, 2 ou 3).
- "horas" é a carga horária da disciplina NAQUELA série, como número. Se a célula estiver vazia ou com traço, a disciplina não existe naquela série: não a inclua nela.
- Se a disciplina aparece como "Matemática I e II" ou "Matemática I, II e III" (uma linha só para a sequência), copie o nome exatamente assim, UMA vez em cada série onde ela tem horas. Não numere você mesmo; o sistema faz isso.
- Copie o nome COMPLETO da disciplina, como está escrito, sem abreviar.
- Ignore linhas de total, carga horária total do curso, estágio, observações e cabeçalhos.
- O arquivo pode ter mais de um curso: devolva um item para cada curso.
- Não invente. Se algo estiver ilegível, registre em "avisos".

Responda SOMENTE com um JSON válido, sem texto antes ou depois, neste formato:
{"cursos":[{"curso":"","series":[{"serie":1,"disciplinas":[{"nome":"","horas":80}]}]}],"avisos":[]}`;

module.exports = { PROMPT_EXTRACAO, PROMPT_GRADE };
