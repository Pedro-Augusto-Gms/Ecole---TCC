const { DIAS, intervaloDoPeriodo } = require('../config/horarios');

/**
 * Gerador de horários (algoritmo guloso). Continua isolado aqui para ser evoluído no TCC
 * sem mexer em controllers ou frontend.
 *
 * Entrada:
 *  - disciplinas: [{ id, nome, aulas_semanais }]                    disciplinas da turma
 *  - professores: [{ id, pontuacao, disciplinas: [ids], disponibilidade: [{ dia_semana, periodo }] }]
 *  - ocupacaoExterna: [{ professor_id, dia_semana, periodo }]       aulas em OUTRAS turmas
 *  - periodosPorDia: aulas por dia da turma (define os horários reais de cada aula)
 *  - restricoes: [{ disciplina_id?, professor_id?, depois_de?, antes_de?, dias_permitidos?, dias_proibidos? }]
 *      depois_de/antes_de em minutos desde 00:00. Uma regra vale para a aula quando a disciplina e o
 *      professor citados (se houver) coincidem com os dela.
 *
 * Saída: { alocacoes: [{ dia_semana, periodo, disciplina_id, professor_id }], pendencias: [...], ajustes: [...] }
 *
 * Matérias com 2+ aulas/semana ganham aulas seguidas (3 aulas = dupla + 1 em outro dia; 4 = duas duplas).
 * Duas fases: (1) só dentro da disponibilidade dos professores; (2) as aulas que sobraram são colocadas
 * no horário livre MAIS PRÓXIMO da disponibilidade do professor, e cada uma vira um aviso em "ajustes".
 *
 * Regras: turma sem duas aulas no mesmo horário; professor só na sua disponibilidade e em uma turma
 * por vez; aulas da disciplina espalhadas pelos dias; maior pontuação tem prioridade; restrições da gestão.
 */
function gerarHorario({ disciplinas, professores, ocupacaoExterna, periodosPorDia, restricoes = [] }) {
  const chave = (dia, periodo) => `${dia}-${periodo}`;

  const professoresPreparados = professores
    .map((professor) => ({
      id: professor.id,
      nome: professor.nome || `Professor ${professor.id}`,
      pontuacao: Number(professor.pontuacao) || 0,
      disciplinas: professor.disciplinas,
      disponibilidade: new Set(professor.disponibilidade.map((d) => chave(d.dia_semana, d.periodo))),
    }))
    .sort((a, b) => b.pontuacao - a.pontuacao);

  const professorOcupado = new Set(ocupacaoExterna.map((o) => `${o.professor_id}-${chave(o.dia_semana, o.periodo)}`));
  const gradeTurma = new Set();
  const alocacoes = [];
  const pendencias = [];
  const ajustes = [];

  // Regras da gestão que BARRAM esta aula (lista vazia = aula permitida).
  function regrasQueBarram(disciplinaId, professorId, dia, periodo, extra = 0, tambem = []) {
    const horario = intervaloDoPeriodo(periodosPorDia, periodo);
    if (!horario) return [{ descricao: 'horário inexistente' }];
    const barram = [];
    for (const regra of restricoes) {
      if (regra.disciplina_id && regra.disciplina_id !== disciplinaId) continue;
      if (regra.professor_id && regra.professor_id !== professorId) continue;
      let barra = false;
      if (regra.depois_de != null && horario.inicio < regra.depois_de) barra = true;
      if (regra.antes_de != null && horario.fim > regra.antes_de) barra = true;
      if (regra.dias_permitidos && regra.dias_permitidos.length && !regra.dias_permitidos.includes(dia)) barra = true;
      if (regra.dias_proibidos && regra.dias_proibidos.includes(dia)) barra = true;
      if (regra.max_aulas_dia != null) {
        const jaNoDia = alocacoes.filter(
          (a) =>
            a.dia_semana === dia &&
            (!regra.disciplina_id || a.disciplina_id === regra.disciplina_id) &&
            (!regra.professor_id || a.professor_id === regra.professor_id)
        ).length;
        if (jaNoDia + extra >= regra.max_aulas_dia) barra = true;
      }
      if (regra.aulas_seguidas) {
        // Sem janelas: a aula precisa encostar em outra aula do professor no mesmo dia (de qualquer turma).
        const contigua = (conjunto) => conjunto.size === 0 || Math.max(...conjunto) - Math.min(...conjunto) + 1 === conjunto.size;
        const jaOcupados = new Set();
        for (let p = 1; p <= 8; p++) if (professorOcupado.has(`${professorId}-${dia}-${p}`)) jaOcupados.add(p);
        const comAula = new Set([...jaOcupados, ...tambem, periodo]);
        // Se o dia dele já tinha janelas antes (outras turmas), não dá para consertar aqui: a regra não barra.
        if (contigua(jaOcupados) && !contigua(comAula)) barra = true;
      }
      if (barra) barram.push(regra);
    }
    return barram;
  }

  // A aula respeita todas as regras da gestão que se aplicam a ela?
  function permitido(disciplinaId, professorId, dia, periodo, extra = 0, tambem = []) {
    return regrasQueBarram(disciplinaId, professorId, dia, periodo, extra, tambem).length === 0;
  }

  // Disciplinas com mais aulas primeiro (são as mais difíceis de encaixar)
  // Matérias de professores que a gestão proibiu de sair da disponibilidade vêm PRIMEIRO: elas têm menos
  // opções, então escolhem horário antes; as demais se acomodam em volta (e é nelas que a flexibilidade acontece).
  const protegida = (disciplina) =>
    professoresPreparados.some((p) => p.disciplinas.includes(disciplina.id) && soNaDisponibilidade(disciplina.id, p.id));
  const ordenadas = [...disciplinas].sort(
    (a, b) => Number(protegida(b)) - Number(protegida(a)) || b.aulas_semanais - a.aulas_semanais
  );

  const NOMES_DIAS = Object.fromEntries(DIAS.map((d) => [d.numero, d.nome.replace('-feira', '')]));
  const estado = new Map(); // disciplina.id -> { aulasPorDia, alocadas }
  const totalPorDia = {}; // aulas já colocadas em cada dia da turma (para equilibrar a semana)
  const posicao = new Map(ordenadas.map((d, i) => [d.id, i]));

  // Custo de usar um dia para esta matéria: quanto menor, melhor. Evita repetir a matéria no mesmo dia
  // e em dias vizinhos (nada de Português na segunda e na terça), equilibra os dias da turma e
  // faz cada matéria começar num dia diferente, para a semana ficar misturada.
  function custoDoDia(disciplina, dia) {
    const { aulasPorDia } = estado.get(disciplina.id);
    const mesmoDia = aulasPorDia[dia] || 0;
    const vizinhos = (aulasPorDia[dia - 1] || 0) + (aulasPorDia[dia + 1] || 0);
    const rodizio = (((dia - 1 - (posicao.get(disciplina.id) || 0)) % 5) + 5) % 5;
    return mesmoDia * 100 + vizinhos * 10 + (totalPorDia[dia] || 0) + rodizio * 0.3;
  }

  function alocar(disciplina, professor, dia, periodo, foraDaDisponibilidade) {
    const slot = chave(dia, periodo);
    const situacao = estado.get(disciplina.id);
    gradeTurma.add(slot);
    professorOcupado.add(`${professor.id}-${slot}`);
    situacao.aulasPorDia[dia] = (situacao.aulasPorDia[dia] || 0) + 1;
    totalPorDia[dia] = (totalPorDia[dia] || 0) + 1;
    situacao.alocadas++;
    alocacoes.push({ dia_semana: dia, periodo, disciplina_id: disciplina.id, professor_id: professor.id });
    if (foraDaDisponibilidade) {
      ajustes.push({
        disciplina: disciplina.nome,
        professor: professor.nome,
        dia_semana: dia,
        periodo,
        mensagem: `${disciplina.nome}: aula na ${NOMES_DIAS[dia]}, ${periodo}ª aula, FORA da disponibilidade de ${professor.nome} (foi o horário livre mais próximo do que foi marcado).`,
      });
    }
  }

  // A gestão proibiu aulas fora da disponibilidade para este professor/disciplina?
  function soNaDisponibilidade(disciplinaId, professorId) {
    return restricoes.some(
      (r) =>
        r.somente_disponibilidade &&
        (!r.disciplina_id || r.disciplina_id === disciplinaId) &&
        (!r.professor_id || r.professor_id === professorId)
    );
  }

  // Duas aulas são "seguidas" se a segunda começa quando a primeira termina (sem intervalo ou almoço no meio).
  function seguidos(periodo) {
    const a = intervaloDoPeriodo(periodosPorDia, periodo);
    const b = intervaloDoPeriodo(periodosPorDia, periodo + 1);
    return Boolean(a && b && a.fim === b.inicio);
  }

  // 2 aulas = 1 dupla; 3 = dupla + 1; 4 = 2 duplas; 5 = 2 duplas + 1... (1 aula por semana fica sozinha)
  function blocosDaDisciplina(aulas) {
    const blocos = Array(Math.floor(aulas / 2)).fill(2);
    if (aulas % 2) blocos.push(1);
    return blocos;
  }

  // Uma aula avulsa dentro da disponibilidade, preferindo um dia em que a matéria ainda não tenha aula.
  function tentarAvulsa(disciplina, candidatos) {
    let melhor = null;
    for (const dia of DIAS) {
      for (let periodo = 1; periodo <= periodosPorDia; periodo++) {
        const slot = chave(dia.numero, periodo);
        if (gradeTurma.has(slot)) continue;
        const professor = candidatos.find(
          (c) => c.disponibilidade.has(slot) && !professorOcupado.has(`${c.id}-${slot}`) && permitido(disciplina.id, c.id, dia.numero, periodo)
        );
        if (!professor) continue;
        const carga = custoDoDia(disciplina, dia.numero) + periodo * 0.01;
        if (!melhor || carga < melhor.carga) melhor = { dia: dia.numero, periodo, professor, carga };
      }
    }
    if (!melhor) return false;
    alocar(disciplina, melhor.professor, melhor.dia, melhor.periodo, false);
    return true;
  }

  // Duas aulas seguidas, com o mesmo professor, no mesmo dia. `estrito`: ambas dentro da disponibilidade.
  function tentarDupla(disciplina, candidatos, estrito) {
    const estadoDisciplina = estado.get(disciplina.id);
    let melhor = null;
    for (const dia of DIAS) {
      for (let periodo = 1; periodo < periodosPorDia; periodo++) {
        if (!seguidos(periodo)) continue;
        const slotA = chave(dia.numero, periodo);
        const slotB = chave(dia.numero, periodo + 1);
        if (gradeTurma.has(slotA) || gradeTurma.has(slotB)) continue;
        for (const professor of candidatos) {
          if (professorOcupado.has(`${professor.id}-${slotA}`) || professorOcupado.has(`${professor.id}-${slotB}`)) continue;
          if (
            !permitido(disciplina.id, professor.id, dia.numero, periodo, 0, [periodo + 1]) ||
            !permitido(disciplina.id, professor.id, dia.numero, periodo + 1, 1, [periodo])
          )
            continue;
          if (!estrito && soNaDisponibilidade(disciplina.id, professor.id) && !(professor.disponibilidade.has(slotA) && professor.disponibilidade.has(slotB))) continue;
          if (estrito && !(professor.disponibilidade.has(slotA) && professor.disponibilidade.has(slotB))) continue;
          const custo =
            custoDoDia(disciplina, dia.numero) +
            (estrito ? 0 : distancia(professor, dia.numero, periodo) + distancia(professor, dia.numero, periodo + 1)) +
            periodo * 0.01;
          if (!melhor || custo < melhor.custo) melhor = { dia: dia.numero, periodo, professor, custo };
        }
      }
    }
    if (!melhor) return false;
    for (const periodo of [melhor.periodo, melhor.periodo + 1]) {
      alocar(disciplina, melhor.professor, melhor.dia, periodo, !melhor.professor.disponibilidade.has(chave(melhor.dia, periodo)));
    }
    estadoDisciplina.temDupla = true;
    return true;
  }

  // Fase 1: só dentro da disponibilidade. Disciplinas com mais aulas primeiro (são as mais difíceis de encaixar).
  for (const disciplina of ordenadas) {
    estado.set(disciplina.id, { aulasPorDia: {}, alocadas: 0, temDupla: false });
    const candidatos = professoresPreparados.filter((p) => p.disciplinas.includes(disciplina.id));
    if (candidatos.length === 0) continue;

    for (const bloco of blocosDaDisciplina(disciplina.aulas_semanais)) {
      if (bloco === 2 && tentarDupla(disciplina, candidatos, true)) continue;
      // Sem dupla possível (ou aula única): coloca avulsas
      for (let i = 0; i < bloco; i++) {
        if (!tentarAvulsa(disciplina, candidatos)) break;
      }
    }
  }

  // Distância do horário até a disponibilidade do professor: mesmo dia conta pela diferença de aulas;
  // outro dia pesa mais. Sem nenhuma disponibilidade informada, qualquer horário vale igual.
  function distancia(professor, dia, periodo) {
    if (professor.disponibilidade.size === 0) return 50;
    let menor = Infinity;
    for (const item of professor.disponibilidade) {
      const [d, p] = item.split('-').map(Number);
      const valor = d === dia ? Math.abs(p - periodo) : 10 + Math.abs(d - dia) * 2 + Math.abs(p - periodo) * 0.1;
      if (valor < menor) menor = valor;
    }
    return menor;
  }

  // Fase 2: o que sobrou vai para o horário livre mais próximo da disponibilidade, com aviso.
  for (const disciplina of ordenadas) {
    const candidatos = professoresPreparados.filter((p) => p.disciplinas.includes(disciplina.id));
    if (candidatos.length === 0) {
      pendencias.push({ disciplina: disciplina.nome, aulas_faltando: disciplina.aulas_semanais, motivo: 'Nenhum professor vinculado a esta disciplina.' });
      continue;
    }

    while (estado.get(disciplina.id).alocadas < disciplina.aulas_semanais) {
      const { alocadas, temDupla } = estado.get(disciplina.id);
      if (!temDupla && disciplina.aulas_semanais - alocadas >= 2 && tentarDupla(disciplina, candidatos, false)) continue;
      let melhor = null;

      for (const dia of DIAS) {
        for (let periodo = 1; periodo <= periodosPorDia; periodo++) {
          const slot = chave(dia.numero, periodo);
          if (gradeTurma.has(slot)) continue;
          for (const professor of candidatos) {
            if (professorOcupado.has(`${professor.id}-${slot}`)) continue;
            if (!permitido(disciplina.id, professor.id, dia.numero, periodo)) continue;
            if (soNaDisponibilidade(disciplina.id, professor.id) && !professor.disponibilidade.has(slot)) continue;
            const custo = distancia(professor, dia.numero, periodo) + custoDoDia(disciplina, dia.numero) * 0.5;
            if (!melhor || custo < melhor.custo) melhor = { dia: dia.numero, periodo, professor, custo };
          }
        }
      }

      if (!melhor) break;
      alocar(disciplina, melhor.professor, melhor.dia, melhor.periodo, !melhor.professor.disponibilidade.has(chave(melhor.dia, melhor.periodo)));
    }

    // Fase 3 (último recurso): a matéria nunca fica sem aula por causa de uma regra. Se só sobrou horário que
    // quebra alguma regra da gestão, usa o que menos incomoda e avisa qual regra foi quebrada.
    while (estado.get(disciplina.id).alocadas < disciplina.aulas_semanais) {
      let melhor = null;
      for (const dia of DIAS) {
        for (let periodo = 1; periodo <= periodosPorDia; periodo++) {
          const slot = chave(dia.numero, periodo);
          if (gradeTurma.has(slot)) continue;
          for (const professor of candidatos) {
            if (professorOcupado.has(`${professor.id}-${slot}`)) continue;
            const foraDisp = !professor.disponibilidade.has(slot);
            // "Somente na disponibilidade" é inegociável: nunca é quebrada, nem como último recurso.
            if (foraDisp && soNaDisponibilidade(disciplina.id, professor.id)) continue;
            const quebradas = regrasQueBarram(disciplina.id, professor.id, dia.numero, periodo);
            const quebraSoDisp = false;
            const custo = quebradas.length * 100 + distancia(professor, dia.numero, periodo) + custoDoDia(disciplina, dia.numero) * 0.5;
            if (!melhor || custo < melhor.custo) melhor = { dia: dia.numero, periodo, professor, custo, quebradas, foraDisp, quebraSoDisp };
          }
        }
      }
      if (!melhor) break;
      alocar(disciplina, melhor.professor, melhor.dia, melhor.periodo, false);
      const motivos = melhor.quebradas.map((r) => `"${r.descricao || 'regra da gestão'}"`);
      if (melhor.quebraSoDisp) motivos.push('"somente na disponibilidade"');
      ajustes.push({
        disciplina: disciplina.nome,
        professor: melhor.professor.nome,
        dia_semana: melhor.dia,
        periodo: melhor.periodo,
        regra_quebrada: true,
        mensagem: `${disciplina.nome}: aula na ${NOMES_DIAS[melhor.dia]}, ${melhor.periodo}ª aula, com ${melhor.professor.nome}${
          motivos.length ? `, QUEBROU a regra ${motivos.join(' e ')}` : ''
        }${melhor.foraDisp ? ' (fora da disponibilidade)' : ''}. Não havia outro horário livre e, sem isso, a matéria ficaria sem essa aula.`,
      });
    }

    const faltando = disciplina.aulas_semanais - estado.get(disciplina.id).alocadas;
    if (faltando > 0) {
      pendencias.push({
        disciplina: disciplina.nome,
        aulas_faltando: faltando,
        motivo: protegida(disciplina)
          ? 'A regra "somente na disponibilidade" não permite outros horários, e a disponibilidade do professor não tem horários livres suficientes nesta turma. Aumente a disponibilidade dele ou remova a regra.'
          : restricoes.length
          ? 'Não há mais horário livre na turma ou os professores já estão ocupados em outras turmas, considerando as regras pedidas (inclusive as que proíbem sair da disponibilidade ou limitam aulas por dia).'
          : 'Não há mais horário livre na turma ou os professores já estão ocupados em outras turmas.',
      });
    }
  }

  return { alocacoes, pendencias, ajustes };
}

module.exports = { gerarHorario };
