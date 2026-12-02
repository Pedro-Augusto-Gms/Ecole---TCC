const bcrypt = require('bcryptjs');
const db = require('../config/db');
const { registrarAtividade } = require('../utils/atividades');
const { gerarXlsxTabela } = require('../services/exportarExcel');
const { sincronizarContas, listarAcessos } = require('../services/acessosProfessores');

const FUSO = 'America/Sao_Paulo';
const DATA = /^\d{4}-\d{2}-\d{2}$/;

// ------------------------------------------------------------------ tela de bater ponto (perfil "ponto" ou admin)

exports.listarProfessores = async (req, res) => {
  const { rows } = await db.query('SELECT id, nome FROM professores ORDER BY nome');
  res.json(rows);
};

exports.registrar = async (req, res) => {
  // O professor logado no celular só registra o PRÓPRIO ponto (o id vem do login, não do pedido).
  const professorId = req.usuario.perfil === 'professor' ? Number(req.usuario.professor_id) : Number(req.body.professor_id);
  if (!Number.isInteger(professorId)) return res.status(400).json({ mensagem: 'Escolha o seu nome na lista.' });

  const professor = await db.query('SELECT id, nome FROM professores WHERE id = $1', [professorId]);
  if (!professor.rows[0]) return res.status(404).json({ mensagem: 'Professor não encontrado.' });

  // Evita registro duplo por clique repetido
  const recente = await db.query(
    `SELECT 1 FROM registros_ponto WHERE professor_id = $1 AND registrado_em > NOW() - INTERVAL '60 seconds'`,
    [professorId]
  );
  if (recente.rowCount > 0) {
    return res.status(409).json({ mensagem: 'O seu ponto já foi registrado agora há pouco. Aguarde um minuto para registrar de novo.' });
  }

  // 1º registro do dia = entrada, 2º = saída, 3º = entrada...
  const hoje = await db.query(
    `SELECT COUNT(*)::int AS total FROM registros_ponto
      WHERE professor_id = $1
        AND (registrado_em AT TIME ZONE '${FUSO}')::date = (NOW() AT TIME ZONE '${FUSO}')::date`,
    [professorId]
  );
  const tipo = hoje.rows[0].total % 2 === 0 ? 'entrada' : 'saida';

  const { rows } = await db.query(
    `INSERT INTO registros_ponto (professor_id, professor_nome, tipo) VALUES ($1, $2, $3)
     RETURNING id, tipo, to_char(registrado_em AT TIME ZONE '${FUSO}', 'HH24:MI') AS hora,
               to_char(registrado_em AT TIME ZONE '${FUSO}', 'DD/MM/YYYY') AS data`,
    [professorId, professor.rows[0].nome, tipo]
  );
  res.status(201).json({ ...rows[0], professor: professor.rows[0].nome });
};

// Tela do celular do professor: quem ele é e o que já registrou hoje.
exports.meuPonto = async (req, res) => {
  const professorId = Number(req.usuario.professor_id);
  const professor = await db.query('SELECT id, nome FROM professores WHERE id = $1', [professorId]);
  if (!professor.rows[0]) return res.status(404).json({ mensagem: 'Professor não encontrado.' });

  const { rows } = await db.query(
    `SELECT id, tipo, to_char(registrado_em AT TIME ZONE '${FUSO}', 'HH24:MI') AS hora
       FROM registros_ponto
      WHERE professor_id = $1 AND (registrado_em AT TIME ZONE '${FUSO}')::date = (NOW() AT TIME ZONE '${FUSO}')::date
      ORDER BY registrado_em`,
    [professorId]
  );
  res.json({ professor: professor.rows[0], hoje: rows, proximo: rows.length % 2 === 0 ? 'entrada' : 'saida' });
};

// Acessos (login e senha) de cada professor, para a gestão entregar.
exports.acessos = async (req, res) => {
  res.json(await listarAcessos());
};

exports.sincronizarAcessos = async (req, res) => {
  const resultado = await sincronizarContas();
  res.json({ ...resultado, acessos: await listarAcessos() });
};

exports.exportarAcessos = async (req, res) => {
  const acessos = await listarAcessos();
  if (acessos.length === 0) return res.status(400).json({ mensagem: 'Ainda não há acessos de professores.' });
  const arquivo = gerarXlsxTabela('Acessos', ['Professor', 'Usuário', 'Senha'], acessos.map((a) => [a.professor, a.usuario, a.senha]));
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', 'attachment; filename="acessos-professores.xlsx"');
  res.send(arquivo);
};

// ------------------------------------------------------------------ área da gestão (admin)

function filtros(query) {
  const condicoes = [
    `(r.registrado_em AT TIME ZONE '${FUSO}')::date >= COALESCE($1::date, (NOW() AT TIME ZONE '${FUSO}')::date)`,
    `(r.registrado_em AT TIME ZONE '${FUSO}')::date <= COALESCE($2::date, (NOW() AT TIME ZONE '${FUSO}')::date)`,
  ];
  const inicio = DATA.test(query.inicio || '') ? query.inicio : null;
  const fim = DATA.test(query.fim || '') ? query.fim : null;
  const valores = [inicio, fim];
  const professorId = Number(query.professor_id);
  if (Number.isInteger(professorId) && professorId > 0) {
    valores.push(professorId);
    condicoes.push(`r.professor_id = $${valores.length}`);
  }
  return { onde: condicoes.join(' AND '), valores };
}

const COLUNAS = `r.id, r.professor_id, r.professor_nome, r.tipo,
  to_char(r.registrado_em AT TIME ZONE '${FUSO}', 'DD/MM/YYYY') AS data,
  to_char(r.registrado_em AT TIME ZONE '${FUSO}', 'HH24:MI:SS') AS hora`;

exports.listarRegistros = async (req, res) => {
  const { onde, valores } = filtros(req.query);
  const { rows } = await db.query(`SELECT ${COLUNAS} FROM registros_ponto r WHERE ${onde} ORDER BY r.registrado_em DESC LIMIT 3000`, valores);
  res.json(rows);
};

exports.exportar = async (req, res) => {
  const { onde, valores } = filtros(req.query);
  const { rows } = await db.query(`SELECT ${COLUNAS} FROM registros_ponto r WHERE ${onde} ORDER BY r.registrado_em`, valores);
  if (rows.length === 0) return res.status(400).json({ mensagem: 'Não há registros de ponto neste período.' });

  const arquivo = gerarXlsxTabela(
    'Ponto',
    ['Data', 'Hora', 'Professor', 'Registro'],
    rows.map((r) => [r.data, r.hora, r.professor_nome, r.tipo === 'entrada' ? 'Entrada' : 'Saída'])
  );
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', 'attachment; filename="ponto-professores.xlsx"');
  res.send(arquivo);
};

exports.excluirRegistro = async (req, res) => {
  const { rows } = await db.query('DELETE FROM registros_ponto WHERE id = $1 RETURNING professor_nome', [req.params.id]);
  if (!rows[0]) return res.status(404).json({ mensagem: 'Registro não encontrado.' });
  await registrarAtividade(`Registro de ponto de "${rows[0].professor_nome}" excluído`);
  res.status(204).send();
};

// Cria (ou troca a senha do) usuário da sala dos professores, que só enxerga a tela de ponto.
exports.salvarUsuarioPonto = async (req, res) => {
  const usuario = String(req.body.usuario || '').trim();
  const senha = String(req.body.senha || '');
  if (usuario.length < 3) return res.status(400).json({ mensagem: 'O usuário precisa ter ao menos 3 caracteres.' });
  if (senha.length < 6) return res.status(400).json({ mensagem: 'A senha precisa ter ao menos 6 caracteres.' });

  const hash = await bcrypt.hash(senha, 10);
  const existente = await db.query('SELECT id, perfil FROM usuarios WHERE LOWER(usuario) = LOWER($1)', [usuario]);

  if (existente.rows[0]) {
    if (existente.rows[0].perfil !== 'ponto') {
      return res.status(409).json({ mensagem: 'Esse usuário já existe e não é da sala dos professores. Escolha outro nome de usuário.' });
    }
    await db.query('UPDATE usuarios SET senha_hash = $1 WHERE id = $2', [hash, existente.rows[0].id]);
    await registrarAtividade(`Senha do usuário de ponto "${usuario}" alterada`);
    return res.json({ mensagem: 'Senha do usuário da sala dos professores atualizada.' });
  }

  await db.query(`INSERT INTO usuarios (nome, usuario, senha_hash, perfil) VALUES ('Sala dos professores', $1, $2, 'ponto')`, [usuario, hash]);
  await registrarAtividade(`Usuário de ponto "${usuario}" criado`);
  res.status(201).json({ mensagem: 'Usuário da sala dos professores criado.' });
};

exports.usuariosPonto = async (req, res) => {
  const { rows } = await db.query(`SELECT usuario FROM usuarios WHERE perfil = 'ponto' ORDER BY usuario`);
  res.json(rows);
};
