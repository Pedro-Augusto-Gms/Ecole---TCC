const bcrypt = require('bcryptjs');
const db = require('../config/db');
const { normalizar } = require('./importacaoService');

/**
 * Cada professor ganha um acesso próprio para bater o ponto pelo celular:
 *   usuário = primeiro nome + último sobrenome   (ex.: "Elisangela Xavier")
 *   senha   = primeiro nome + 123, tudo junto    (ex.: "elisangela123")
 * No login, maiúsculas, minúsculas e acentos não importam (a senha é guardada já normalizada).
 */

function partesDoNome(nome) {
  return String(nome || '').trim().split(/\s+/).filter(Boolean);
}

function usuarioBase(nome) {
  const partes = partesDoNome(nome);
  if (partes.length === 0) return '';
  return partes.length === 1 ? partes[0] : `${partes[0]} ${partes[partes.length - 1]}`;
}

function senhaDoProfessor(nome) {
  return `${normalizar(partesDoNome(nome)[0] || '')}123`;
}

// Cria os acessos que faltam e corrige os de quem mudou de nome. Seguro para rodar várias vezes.
async function sincronizarContas() {
  const professores = (await db.query('SELECT id, nome FROM professores ORDER BY id')).rows;
  const contas = new Map((await db.query(`SELECT id, professor_id, usuario, usuario_chave FROM usuarios WHERE professor_id IS NOT NULL`)).rows.map((c) => [c.professor_id, c]));

  // nomes já usados por quem NÃO é professor (admin, sala dos professores)
  const ocupados = new Set(
    (await db.query('SELECT usuario FROM usuarios WHERE professor_id IS NULL')).rows.map((u) => normalizar(u.usuario))
  );

  let criados = 0;
  let atualizados = 0;

  for (const professor of professores) {
    const base = usuarioBase(professor.nome);
    if (!base) continue;

    let usuario = base;
    let numero = 1;
    while (ocupados.has(normalizar(usuario))) {
      numero += 1; // dois professores com o mesmo "Nome Sobrenome": o segundo vira "Nome Sobrenome 2"
      usuario = `${base} ${numero}`;
    }
    ocupados.add(normalizar(usuario));

    const chave = normalizar(usuario);
    const conta = contas.get(professor.id);
    if (conta && conta.usuario_chave === chave) continue;

    const senhaHash = await bcrypt.hash(senhaDoProfessor(professor.nome), 10);
    if (conta) {
      await db.query('UPDATE usuarios SET nome = $1, usuario = $2, usuario_chave = $3, senha_hash = $4 WHERE id = $5', [professor.nome, usuario, chave, senhaHash, conta.id]);
      atualizados += 1;
    } else {
      await db.query(
        `INSERT INTO usuarios (nome, usuario, usuario_chave, senha_hash, perfil, professor_id) VALUES ($1, $2, $3, $4, 'professor', $5)`,
        [professor.nome, usuario, chave, senhaHash, professor.id]
      );
      criados += 1;
    }
  }
  return { criados, atualizados };
}

// Lista para a gestão entregar aos professores.
async function listarAcessos() {
  const { rows } = await db.query(
    `SELECT u.usuario, p.nome AS professor FROM usuarios u JOIN professores p ON p.id = u.professor_id ORDER BY p.nome`
  );
  return rows.map((r) => ({ professor: r.professor, usuario: r.usuario, senha: senhaDoProfessor(r.professor) }));
}

// Sem travar a resposta nem derrubar nada se falhar (também roda ao iniciar o servidor).
function sincronizarEmSegundoPlano() {
  sincronizarContas().catch((erro) => console.error('Não foi possível atualizar os acessos dos professores:', erro.message));
}

module.exports = { sincronizarContas, sincronizarEmSegundoPlano, listarAcessos, senhaDoProfessor, usuarioBase };
