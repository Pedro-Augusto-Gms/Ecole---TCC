import { useEffect, useState } from 'react';
import { FiCheckCircle, FiClock, FiLogOut } from 'react-icons/fi';
import Logo from '../components/Logo.jsx';
import { useAuth } from '../contexts/AuthContext.jsx';
import api, { mensagemErro } from '../services/api.js';

// Tela do celular do professor: só existe uma opção, bater o ponto dele mesmo.
export default function PontoProfessor() {
  const { sair } = useAuth();
  const [dados, setDados] = useState(null);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState('');
  const [ultimo, setUltimo] = useState(null);
  const [agora, setAgora] = useState(() => new Date());

  useEffect(() => {
    const relogio = setInterval(() => setAgora(new Date()), 1000);
    return () => clearInterval(relogio);
  }, []);

  async function carregar() {
    try {
      const { data } = await api.get('/ponto/meu');
      setDados(data);
    } catch (e) {
      setErro(mensagemErro(e));
    }
  }

  useEffect(() => {
    carregar();
  }, []);

  async function baterPonto() {
    setErro('');
    setEnviando(true);
    try {
      const { data } = await api.post('/ponto/registrar', {});
      setUltimo(data);
      await carregar();
    } catch (e) {
      setErro(mensagemErro(e));
    } finally {
      setEnviando(false);
    }
  }

  const hora = agora.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const data = agora.toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long' });
  const primeiroNome = dados?.professor.nome.split(' ')[0];

  return (
    <div className="ponto-pagina">
      <header className="ponto-topo">
        <Logo tamanho="menu" />
        <button type="button" className="botao botao-secundario" onClick={sair}>
          <FiLogOut size={16} /> Sair
        </button>
      </header>

      <main className="ponto-conteudo ponto-celular">
        <div className="ponto-relogio">
          <FiClock size={26} />
          <strong>{hora}</strong>
          <span>{data}</span>
        </div>

        {erro && <div className="alerta alerta-erro">{erro}</div>}

        {dados && (
          <div className="cartao ponto-confirmar">
            <h1>Olá, {primeiroNome}!</h1>
            <p className="texto-suave">{dados.professor.nome}</p>

            <button type="button" className="botao botao-primario ponto-botao-grande ponto-botao-largo" onClick={baterPonto} disabled={enviando}>
              <FiCheckCircle size={24} /> {enviando ? 'Registrando...' : dados.proximo === 'entrada' ? 'Bater ponto de ENTRADA' : 'Bater ponto de SAÍDA'}
            </button>

            {ultimo && (
              <div className="alerta alerta-sucesso ponto-ultimo">
                <FiCheckCircle size={18} />
                <span>
                  {ultimo.tipo === 'entrada' ? 'Entrada' : 'Saída'} registrada às <strong>{ultimo.hora}</strong>.
                </span>
              </div>
            )}

            <div className="ponto-hoje">
              <strong>Seus registros de hoje</strong>
              {dados.hoje.length === 0 ? (
                <p className="texto-suave">Nenhum registro ainda.</p>
              ) : (
                <ul>
                  {dados.hoje.map((registro) => (
                    <li key={registro.id}>
                      <span>{registro.tipo === 'entrada' ? 'Entrada' : 'Saída'}</span>
                      <strong>{registro.hora}</strong>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
