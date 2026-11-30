const { Pool } = require('pg');
require('dotenv').config();

// Hospedagem (Neon/Render): usa DATABASE_URL. Local: usa DB_HOST, DB_PORT etc.
const url = process.env.DATABASE_URL;

// Bancos gratuitos (Neon) dormem e derrubam conexões paradas: conexões curtas e keep-alive evitam usar uma conexão já morta.
const opcoesComuns = { max: 5, idleTimeoutMillis: 10000, connectionTimeoutMillis: 30000, keepAlive: true };

const pool = new Pool({
  ...opcoesComuns,
  ...(url
    ? {
        connectionString: url,
        // O Neon exige SSL. Se a URL já traz sslmode, ele é respeitado.
        ssl: /sslmode=/.test(url) ? undefined : { rejectUnauthorized: false },
      }
    : {
        host: process.env.DB_HOST || 'localhost',
        port: Number(process.env.DB_PORT) || 5432,
        database: process.env.DB_NAME || 'ecole',
        user: process.env.DB_USER || 'postgres',
        password: process.env.DB_PASSWORD,
      }),
});

// Bancos gratuitos "dormem" e derrubam conexões ociosas. Sem este tratamento, o Node encerraria o servidor.
pool.on('error', (erro) => console.error('Conexão ociosa com o banco encerrada:', erro.message));

// Executa uma função dentro de uma transação (BEGIN / COMMIT / ROLLBACK).
pool.transacao = async function transacao(funcao) {
  const cliente = await pool.connect();
  try {
    await cliente.query('BEGIN');
    const resultado = await funcao(cliente);
    await cliente.query('COMMIT');
    return resultado;
  } catch (erro) {
    await cliente.query('ROLLBACK');
    throw erro;
  } finally {
    cliente.release();
  }
};

// Erros passageiros (banco acordando, conexão derrubada): tenta mais uma vez antes de falhar.
function transitorio(erro) {
  return (
    ['ECONNRESET', 'ETIMEDOUT', 'EPIPE', '57P01', '57P03', '08000', '08003', '08006'].includes(erro.code) ||
    /Connection terminated|ended unexpectedly|timeout exceeded/i.test(erro.message || '')
  );
}

const consultar = pool.query.bind(pool);
pool.query = async (...args) => {
  try {
    return await consultar(...args);
  } catch (erro) {
    if (!transitorio(erro)) throw erro;
    await new Promise((resolver) => setTimeout(resolver, 2000));
    return consultar(...args);
  }
};

module.exports = pool;
