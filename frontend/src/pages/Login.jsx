import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { FiUser, FiLock, FiAlertCircle, FiCalendar, FiShield, FiZap, FiArrowRight } from 'react-icons/fi';
import Logo from '../components/Logo.jsx';
import { useAuth } from '../contexts/AuthContext.jsx';
import { mensagemErro } from '../services/api.js';

const ABAS = [
  { id: 'gestao', rotulo: 'Gestão' },
  { id: 'aluno', rotulo: 'Aluno' },
  { id: 'professor', rotulo: 'Professor' },
];

const TEXTOS = {
  gestao: {
    subtitulo: 'Acesse o painel administrativo para continuar.',
    campo: 'Usuário ou e-mail',
    exemplo: 'seu.usuario',
    vazio: 'Preencha o usuário (ou e-mail) e a senha.',
  },
  professor: {
    subtitulo: 'Entre para bater o seu ponto.',
    campo: 'Nome e sobrenome',
    exemplo: 'Nome Sobrenome',
    vazio: 'Preencha o seu nome e a senha.',
  },
};

export default function Login() {
  const { autenticado, entrar } = useAuth();
  const navegar = useNavigate();
  const [identificador, setIdentificador] = useState('');
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState('');
  const [carregando, setCarregando] = useState(false);
  const [tipo, setTipo] = useState(() => {
    try {
      const salvo = localStorage.getItem('ecole_aba_login');
      return salvo === 'professor' ? 'professor' : 'gestao';
    } catch {
      return 'gestao';
    }
  });

  function trocarAba(novoTipo) {
    setTipo(novoTipo);
    setErro('');
    setSenha('');
  }

  if (autenticado) return <Navigate to="/" replace />;

  async function aoEnviar(evento) {
    evento.preventDefault();
    setErro('');

    if (!identificador.trim() || !senha) {
      setErro(TEXTOS[tipo].vazio);
      return;
    }

    setCarregando(true);
    try {
      await entrar(identificador.trim(), senha, tipo);
      navegar('/', { replace: true });
    } catch (e) {
      setErro(mensagemErro(e));
    } finally {
      setCarregando(false);
    }
  }

  return (
    <div className="login">
      <section className="login-destaque">
        <div className="login-destaque-conteudo">
          <span className="login-selo">Gestão de horários · ETEC</span>
          <h2>Horários escolares sem conflitos, em poucos cliques.</h2>
          <p>
            Cadastre professores, turmas e disciplinas e deixe o ÉCOLE organizar a grade semanal respeitando a
            disponibilidade de cada professor.
          </p>

          <ul className="login-beneficios">
            <li>
              <FiCalendar size={20} />
              <span>Grade semanal organizada por turma</span>
            </li>
            <li>
              <FiShield size={20} />
              <span>Prevenção de conflitos entre professores</span>
            </li>
            <li>
              <FiZap size={20} />
              <span>Menos trabalho manual para a coordenação</span>
            </li>
          </ul>
        </div>
        <div className="login-circulo login-circulo-a" />
        <div className="login-circulo login-circulo-b" />
      </section>

      <section className="login-formulario-area">
        <form className="login-card" onSubmit={aoEnviar} noValidate>
          <div className="login-logo">
            <Logo tamanho="login" />
          </div>

          <div className="login-abas" role="tablist">
            {ABAS.map((aba) => (
              <button
                key={aba.id}
                type="button"
                role="tab"
                aria-selected={tipo === aba.id}
                className={tipo === aba.id ? 'ativa' : ''}
                onClick={() => trocarAba(aba.id)}
              >
                {aba.rotulo}
              </button>
            ))}
          </div>

          <h1>{tipo === 'aluno' ? 'Olá, aluno(a)!' : 'Bem-vindo(a) de volta'}</h1>
          <p className="login-subtitulo">
            {tipo === 'aluno' ? 'Veja o horário da sua turma. Não precisa de login.' : TEXTOS[tipo].subtitulo}
          </p>

          {tipo === 'aluno' ? (
            <>
              <Link to="/grade" className="botao botao-primario botao-bloco">
                <FiCalendar size={18} /> Ver horários <FiArrowRight size={18} />
              </Link>
              <small className="login-rodape">ÉCOLE · Sistema de geração de horários escolares</small>
            </>
          ) : (
            <>

          {erro && (
            <div className="alerta alerta-erro" role="alert">
              <FiAlertCircle size={18} />
              <span>{erro}</span>
            </div>
          )}

          <label className="campo">
            <span>{TEXTOS[tipo].campo}</span>
            <div className="campo-com-icone">
              <FiUser size={18} />
              <input
                type="text"
                value={identificador}
                onChange={(e) => setIdentificador(e.target.value)}
                placeholder={TEXTOS[tipo].exemplo}
                autoComplete="username"
                autoFocus
              />
            </div>
          </label>

          <label className="campo">
            <span>Senha</span>
            <div className="campo-com-icone">
              <FiLock size={18} />
              <input
                type="password"
                value={senha}
                onChange={(e) => setSenha(e.target.value)}
                placeholder="••••••••"
                autoComplete="current-password"
              />
            </div>
          </label>

          <button type="submit" className="botao botao-primario botao-bloco" disabled={carregando}>
            {carregando ? 'Entrando...' : 'Entrar'}
          </button>

          <small className="login-rodape">ÉCOLE · Sistema de geração de horários escolares</small>
            </>
          )}
        </form>
      </section>
    </div>
  );
}
