const db = require('../config/db');
const { estruturaDoDia } = require('../config/horarios');
const { buscarHorarios } = require('../services/consultasHorarios');

// Rotas PÚBLICAS (sem login): os alunos só consultam as grades já publicadas pela gestão.
exports.turmas = async (req, res) => {
  const { rows } = await db.query(
    `SELECT DISTINCT t.id, t.nome, t.turno
       FROM turmas t JOIN horarios h ON h.turma_id = t.id
      ORDER BY t.nome`
  );
  res.json(rows);
};

// Todas as grades publicadas de uma vez (opção "Todas as salas").
exports.todasAsGrades = async (req, res) => {
  const turmas = await db.query(
    `SELECT DISTINCT t.id, t.nome, t.turno, t.aulas_por_dia
       FROM turmas t JOIN horarios h ON h.turma_id = t.id
      ORDER BY t.nome`
  );
  const grades = [];
  for (const turma of turmas.rows) {
    grades.push({
      turma: { id: turma.id, nome: turma.nome, turno: turma.turno },
      estrutura: estruturaDoDia(turma.aulas_por_dia),
      horarios: await buscarHorarios('publicado', turma.id),
    });
  }
  res.json(grades);
};

exports.grade = async (req, res) => {
  const turma = await db.query('SELECT id, nome, turno, aulas_por_dia FROM turmas WHERE id = $1', [req.params.turmaId]);
  if (!turma.rows[0]) return res.status(404).json({ mensagem: 'Turma não encontrada.' });

  res.json({
    turma: { id: turma.rows[0].id, nome: turma.rows[0].nome, turno: turma.rows[0].turno },
    estrutura: estruturaDoDia(turma.rows[0].aulas_por_dia),
    horarios: await buscarHorarios('publicado', turma.rows[0].id),
  });
};
