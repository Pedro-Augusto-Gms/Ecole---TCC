const bcrypt = require('bcryptjs');
const db = require('../config/db');

// Contas de gestão que o sistema garante a cada início (úteis no Render, onde não há terminal para criar usuários).
// A conta só é CRIADA se não existir: a senha de uma conta que já existe nunca é trocada por aqui.
const GESTORES = [{ nome: 'Pedro', usuario: 'pedro', senha: 'pedro123' }];

// Contas de gestão que devem deixar de existir. Só são apagadas se sobrar outra conta de gestão.
const USUARIOS_REMOVIDOS = ['admin'];

async function garantirGestores() {
  for (const gestor of GESTORES) {
    const existe = await db.query('SELECT 1 FROM usuarios WHERE LOWER(usuario) = LOWER($1)', [gestor.usuario]);
    if (existe.rowCount > 0) continue;
    const hash = await bcrypt.hash(gestor.senha, 10);
    await db.query(`INSERT INTO usuarios (nome, usuario, senha_hash, perfil) VALUES ($1, $2, $3, 'admin')`, [gestor.nome, gestor.usuario, hash]);
    console.log(`Usuário de gestão "${gestor.usuario}" criado.`);
  }

  for (const usuario of USUARIOS_REMOVIDOS) {
    const outros = await db.query(`SELECT 1 FROM usuarios WHERE perfil = 'admin' AND LOWER(usuario) <> LOWER($1) LIMIT 1`, [usuario]);
    if (outros.rowCount === 0) continue; // nunca deixa o sistema sem nenhuma conta de gestão
    const { rowCount } = await db.query(`DELETE FROM usuarios WHERE perfil = 'admin' AND LOWER(usuario) = LOWER($1)`, [usuario]);
    if (rowCount > 0) console.log(`Usuário "${usuario}" removido.`);
  }
}

function garantirGestoresEmSegundoPlano() {
  garantirGestores().catch((erro) => console.error('Não foi possível atualizar as contas de gestão:', erro.message));
}

module.exports = { garantirGestores, garantirGestoresEmSegundoPlano };
