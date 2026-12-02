import { useEffect, useMemo, useState } from 'react';
import { FiCheckCircle, FiClock, FiLogOut, FiSearch } from 'react-icons/fi';
import Logo from '../components/Logo.jsx';
import { useAuth } from '../contexts/AuthContext.jsx';
import api, { mensagemErro } from '../services/api.js';
import { normalizar } from '../utils/arquivos.js';

// Tela do computador da sala dos professores: o professor escolhe o próprio nome e bate o ponto.
export default function Ponto() {
  const { usuario, sair } = useAuth();
  const [professores, setProfessores] = useState(null);
  const [busca, setBusca] = useState('');
  const [escolhido, setEscolhido] = useState(null);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState('');
  const [registro, setRegistro] = useState(null);
  const [agora, setAgora] = useState(() => new Date());

  useEffect(() => {
    const relogio = setInterval(() => setAgora(new Date()), 1000);
    return () => clearInterval(relogio);
  }, []);

  useEffect(() => {
    api
      .get('/ponto/professores')
      .then(({ data }) => setProfessores(data))
      .catch((e) => setErro(mensagemErro(e)));
  }, []);

  // Depois de registrar, volta sozinho para a lista (o próximo professor já pode usar).
  useEffect(() => {
    if (!registro) return undefined;
    const espera = setTimeout(() => {
      setRegistro(null);
      setEscolhido(null);
      setBusca('');
    }, 6000);
    return () => clearTimeout(espera);
  }, [registro]);

  const filtrados = useMemo(
    () => (professores || []).filter((p) => normalizar(p.nome).includes(normalizar(busca))),
    [professores, busca]
  );

  async function baterPonto() {
    setErro('');
    setEnviando(true);
    try {
      const { data } = await api.post('/ponto/registrar', { professor_id: escolhido.id });
      setRegistro(data);
    } catch (e) {
      setErro(mensagemErro(e));
    } finally {
      setEnviando(false);
    }
  }

  const hora = agora.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const data = agora.toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' });

  return (
    <div className="ponto-pagina">
      <header className="ponto-topo">
        <Logo tamanho="menu" />
        <button type="button" className="botao botao-secundario" onClick={sair} title={`Sair (${usuario?.nome || ''})`}>
          <FiLogOut size={16} /> Sair
        </button>
      </header>

      <main className="ponto-conteudo">
        <div className="ponto-relogio">
          <FiClock size={28} />
          <strong>{hora}</strong>
          <span>{data}</span>
        </div>

        {registro ? (
          <div className="ponto-sucesso">
            <FiCheckCircle size={64} />
            <h1>{registro.tipo === 'entrada' ? 'Entrada registrada!' : 'Saída registrada!'}</h1>
            <p>
              {registro.professor}
              <br />
              {registro.data} às <strong>{registro.hora}</strong>
            </p>
          </div>
        ) : escolhido ? (
          <div className="cartao ponto-confirmar">
            <h1>Você é {escolhido.nome}?</h1>
            {erro && <div className="alerta alerta-erro">{erro}</div>}
            <div className="ponto-botoes">
              <button type="button" className="botao botao-primario ponto-botao-grande" onClick={baterPonto} disabled={enviando}>
                <FiCheckCircle size={22} /> {enviando ? 'Registrando...' : 'Bater ponto'}
              </button>
              <button
                type="button"
                className="botao botao-secundario ponto-botao-grande"
                onClick={() => {
                  setEscolhido(null);
                  setErro('');
                }}
                disabled={enviando}
              >
                Não sou eu
              </button>
            </div>
          </div>
        ) : (
          <div className="cartao">
            <h1 className="ponto-titulo">Quem é você?</h1>
            <p className="texto-suave">Toque no seu nome para bater o ponto.</p>
            {erro && <div className="alerta alerta-erro">{erro}</div>}

            <label className="ponto-busca">
              <FiSearch size={18} />
              <input type="search" placeholder="Buscar o seu nome..." value={busca} onChange={(e) => setBusca(e.target.value)} autoFocus />
            </label>

            {professores === null && !erro ? (
              <p className="texto-suave">Carregando...</p>
            ) : filtrados.length === 0 ? (
              <p className="texto-suave">Nenhum professor encontrado.</p>
            ) : (
              <div className="ponto-lista">
                {filtrados.map((professor) => (
                  <button key={professor.id} type="button" className="ponto-professor" onClick={() => setEscolhido(professor)}>
                    {professor.nome}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
