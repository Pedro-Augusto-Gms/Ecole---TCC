require('dotenv').config();
const path = require('path');
const fs = require('fs');
const express = require('express');
const cors = require('cors');
const rotas = require('./routes');

if (!process.env.JWT_SECRET) {
  console.error('Defina JWT_SECRET no arquivo backend/.env (copie de .env.example).');
  process.exit(1);
}

const app = express();

app.use(cors());
// Limite maior porque as fotos dos formulários chegam em base64 na importação por IA.
app.use(express.json({ limit: '40mb' }));

app.get('/api/saude', (req, res) => res.json({ status: 'ok', sistema: 'ÉCOLE' }));
app.use('/api', rotas);

// Em produção, a própria API entrega o site (frontend/dist, gerado por "npm run build").
// Assim o sistema inteiro fica em um único endereço.
const pastaSite = path.join(__dirname, '..', '..', 'frontend', 'dist');
if (fs.existsSync(path.join(pastaSite, 'index.html'))) {
  app.use(express.static(pastaSite));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) return next();
    res.sendFile(path.join(pastaSite, 'index.html'));
  });
}

app.use((req, res) => res.status(404).json({ mensagem: 'Rota não encontrada.' }));

// Tratamento central de erros
// eslint-disable-next-line no-unused-vars
app.use((erro, req, res, next) => {
  console.error(erro);
  // Mostra o motivo na tela para facilitar achar o problema (projeto escolar; sem dados sensíveis na mensagem).
  const motivo = erro.detail || erro.message || '';
  res.status(500).json({ mensagem: `Erro interno do servidor${motivo ? `: ${String(motivo).slice(0, 200)}` : '.'}` });
});

// Ao iniciar, aplica o database/schema.sql (todo idempotente). Assim o banco hospedado (Neon) ganha as
// tabelas e colunas novas sozinho a cada deploy, sem precisar rodar "npm run db:init" na mão.
async function garantirBanco() {
  const db = require('./config/db');
  try {
    const sql = fs.readFileSync(path.join(__dirname, '..', '..', 'database', 'schema.sql'), 'utf8');
    await db.query(sql);
    console.log('Banco conferido: tabelas e colunas em dia.');
    require('./services/acessosProfessores').sincronizarEmSegundoPlano();
    require('./services/gestores').garantirGestoresEmSegundoPlano();
  } catch (erro) {
    console.error('Não foi possível conferir o banco ao iniciar:', erro.message);
  }
}

const PORTA = process.env.PORT || 3001;
// Abre a porta na hora; a conferência do banco roda em segundo plano (assim o site não fica fora do ar esperando o banco).
app.listen(PORTA, () => {
  console.log(`API do ÉCOLE rodando em http://localhost:${PORTA}`);
  garantirBanco();
});
