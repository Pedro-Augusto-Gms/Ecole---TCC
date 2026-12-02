const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../config/db');
const { normalizar } = require('../services/importacaoService');

// Cada aba do login só aceita o seu tipo de conta: a senha da gestão nunca funciona na aba do professor (e vice-versa).
const PERFIS_POR_TIPO = {
  gestao: ['admin'],
  professor: ['professor', 'ponto'], // "ponto" = computador da sala dos professores
};

exports.login = async (req, res) => {
  const tipo = PERFIS_POR_TIPO[req.body.tipo] ? req.body.tipo : 'gestao';
  const perfisPermitidos = PERFIS_POR_TIPO[tipo];
  const usuario = (req.body.usuario || '').trim();
  const senha = req.body.senha || '';

  if (!usuario || !senha) {
    return res.status(400).json({ mensagem: 'Informe usuário (ou e-mail) e senha.' });
  }

  const { rows } = await db.query(
    'SELECT * FROM usuarios WHERE (LOWER(usuario) = LOWER($1) OR LOWER(email) = LOWER($1)) AND perfil = ANY($2::text[])',
    [usuario, perfisPermitidos]
  );
  let encontrado = rows[0];

  // Professores entram com "Nome Sobrenome" e "nome123": ignora maiúsculas, minúsculas, acentos e espaços a mais.
  if (!encontrado && tipo === 'professor') {
    const porChave = await db.query(`SELECT * FROM usuarios WHERE usuario_chave = $1 AND perfil = 'professor'`, [normalizar(usuario)]);
    encontrado = porChave.rows[0];
  }

  const senhaDigitada = encontrado?.perfil === 'professor' ? normalizar(senha).replace(/\s/g, '') : senha;
  const senhaCorreta = encontrado && (await bcrypt.compare(senhaDigitada, encontrado.senha_hash));
  if (!senhaCorreta) {
    return res.status(401).json({ mensagem: 'Usuário ou senha incorretos.' });
  }

  const token = jwt.sign(
    { id: encontrado.id, nome: encontrado.nome, perfil: encontrado.perfil, professor_id: encontrado.professor_id || null },
    process.env.JWT_SECRET,
    { expiresIn: '8h' }
  );

  res.json({
    token,
    usuario: { id: encontrado.id, nome: encontrado.nome, perfil: encontrado.perfil },
  });
};
