import { useEffect, useState } from 'react';
import { FiDownload, FiTrash2, FiClock, FiKey, FiUsers } from 'react-icons/fi';
import PageHeader from '../components/PageHeader.jsx';
import EstadoVazio from '../components/EstadoVazio.jsx';
import api, { mensagemErro } from '../services/api.js';

// Data de hoje no formato do <input type="date">, no fuso de Brasília.
function hoje() {
  return new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
}

export default function PontoRegistros() {
  const [inicio, setInicio] = useState(hoje());
  const [fim, setFim] = useState(hoje());
  const [professorId, setProfessorId] = useState('');
  const [professores, setProfessores] = useState([]);
  const [registros, setRegistros] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');
  const [sucesso, setSucesso] = useState('');

  const [usuariosPonto, setUsuariosPonto] = useState([]);
  const [novoUsuario, setNovoUsuario] = useState('sala-professores');
  const [novaSenha, setNovaSenha] = useState('');
  const [salvandoUsuario, setSalvandoUsuario] = useState(false);

  const [acessos, setAcessos] = useState([]);
  const [sincronizando, setSincronizando] = useState(false);

  const parametros = { inicio, fim, ...(professorId ? { professor_id: professorId } : {}) };

  async function carregar() {
    setCarregando(true);
    setErro('');
    try {
      const { data } = await api.get('/ponto/registros', { params: parametros });
      setRegistros(data);
    } catch (e) {
      setErro(mensagemErro(e));
    } finally {
      setCarregando(false);
    }
  }

  async function carregarUsuarios() {
    try {
      const { data } = await api.get('/ponto/usuarios');
      setUsuariosPonto(data);
    } catch {
      /* a lista é só informativa */
    }
  }

  async function carregarAcessos() {
    try {
      const { data } = await api.get('/ponto/acessos');
      setAcessos(data);
    } catch {
      /* informativo */
    }
  }

  async function atualizarAcessos() {
    setErro('');
    setSucesso('');
    setSincronizando(true);
    try {
      const { data } = await api.post('/ponto/acessos/sincronizar');
      setAcessos(data.acessos);
      setSucesso(`Acessos conferidos: ${data.criados} criado(s), ${data.atualizados} atualizado(s).`);
    } catch (e) {
      setErro(mensagemErro(e));
    } finally {
      setSincronizando(false);
    }
  }

  async function baixarAcessos() {
    try {
      const resposta = await api.get('/ponto/acessos/exportar', { responseType: 'blob' });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(resposta.data);
      link.download = 'acessos-professores.xlsx';
      link.click();
      URL.revokeObjectURL(link.href);
    } catch (e) {
      setErro('Não foi possível baixar a lista de acessos.');
    }
  }

  useEffect(() => {
    api.get('/professores').then(({ data }) => setProfessores(data)).catch(() => {});
    carregarUsuarios();
    carregarAcessos();
  }, []);

  useEffect(() => {
    carregar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inicio, fim, professorId]);

  async function baixarExcel() {
    setErro('');
    try {
      const resposta = await api.get('/ponto/exportar', { params: parametros, responseType: 'blob' });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(resposta.data);
      link.download = `ponto-${inicio}_a_${fim}.xlsx`;
      link.click();
      URL.revokeObjectURL(link.href);
    } catch (e) {
      let mensagem = 'Não foi possível baixar o Excel.';
      try {
        mensagem = JSON.parse(await e.response.data.text()).mensagem || mensagem;
      } catch {
        /* mantém a mensagem padrão */
      }
      setErro(mensagem);
    }
  }

  async function excluir(registro) {
    if (!window.confirm(`Excluir o registro de ${registro.professor_nome} (${registro.data} ${registro.hora})?`)) return;
    try {
      await api.delete(`/ponto/registros/${registro.id}`);
      await carregar();
    } catch (e) {
      setErro(mensagemErro(e));
    }
  }

  async function salvarUsuario(evento) {
    evento.preventDefault();
    setErro('');
    setSucesso('');
    setSalvandoUsuario(true);
    try {
      const { data } = await api.post('/ponto/usuarios', { usuario: novoUsuario, senha: novaSenha });
      setSucesso(data.mensagem);
      setNovaSenha('');
      carregarUsuarios();
    } catch (e) {
      setErro(mensagemErro(e));
    } finally {
      setSalvandoUsuario(false);
    }
  }

  return (
    <>
      <PageHeader titulo="Registro de ponto" subtitulo="Veja quem bateu o ponto na sala dos professores e baixe a planilha." />

      {erro && <div className="alerta alerta-erro">{erro}</div>}
      {sucesso && <div className="alerta alerta-sucesso">{sucesso}</div>}

      <div className="cartao">
        <div className="linha-campos">
          <label className="campo">
            <span>De</span>
            <input type="date" value={inicio} max={fim} onChange={(e) => setInicio(e.target.value || hoje())} />
          </label>
          <label className="campo">
            <span>Até</span>
            <input type="date" value={fim} min={inicio} onChange={(e) => setFim(e.target.value || hoje())} />
          </label>
          <label className="campo">
            <span>Professor</span>
            <select value={professorId} onChange={(e) => setProfessorId(e.target.value)}>
              <option value="">Todos</option>
              {professores.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nome}
                </option>
              ))}
            </select>
          </label>
          <button type="button" className="botao botao-primario" onClick={baixarExcel} disabled={registros.length === 0}>
            <FiDownload size={16} /> Baixar Excel
          </button>
        </div>

        {carregando ? (
          <p className="texto-suave">Carregando...</p>
        ) : registros.length === 0 ? (
          <EstadoVazio icone={FiClock} titulo="Nenhum registro neste período" texto="Quando os professores baterem o ponto, os registros aparecem aqui." />
        ) : (
          <div className="tabela-rolagem">
            <table className="tabela">
              <thead>
                <tr>
                  <th>Data</th>
                  <th>Hora</th>
                  <th>Professor</th>
                  <th>Registro</th>
                  <th className="coluna-acoes">Ações</th>
                </tr>
              </thead>
              <tbody>
                {registros.map((registro) => (
                  <tr key={registro.id}>
                    <td>{registro.data}</td>
                    <td>{registro.hora}</td>
                    <td>{registro.professor_nome}</td>
                    <td>{registro.tipo === 'entrada' ? 'Entrada' : 'Saída'}</td>
                    <td className="coluna-acoes">
                      <button type="button" className="botao-icone perigo" title="Excluir registro" onClick={() => excluir(registro)}>
                        <FiTrash2 size={18} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="cartao">
        <h2 className="cartao-titulo">
          <FiUsers size={18} /> Acesso de cada professor (celular)
        </h2>
        <p className="texto-suave previa-nota">
          Cada professor tem um acesso próprio: <strong>usuário</strong> = primeiro nome + último sobrenome e <strong>senha</strong> = primeiro nome + 123, tudo junto
          (ex.: Elisangela Xavier / elisangela123). Maiúsculas e minúsculas não importam. Ao entrar com ele no celular, o professor vê só o botão de bater o ponto dele,
          em {window.location.origin}/login.
        </p>
        <div className="linha-campos">
          <button type="button" className="botao botao-secundario" onClick={atualizarAcessos} disabled={sincronizando}>
            {sincronizando ? 'Conferindo...' : 'Atualizar acessos'}
          </button>
          <button type="button" className="botao botao-primario" onClick={baixarAcessos} disabled={acessos.length === 0}>
            <FiDownload size={16} /> Baixar lista (Excel)
          </button>
        </div>
        {acessos.length > 0 && (
          <div className="tabela-rolagem">
            <table className="tabela">
              <thead>
                <tr>
                  <th>Professor</th>
                  <th>Usuário</th>
                  <th>Senha</th>
                </tr>
              </thead>
              <tbody>
                {acessos.map((acesso) => (
                  <tr key={acesso.usuario}>
                    <td>{acesso.professor}</td>
                    <td>{acesso.usuario}</td>
                    <td>{acesso.senha}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="cartao">
        <h2 className="cartao-titulo">
          <FiKey size={18} /> Acesso da sala dos professores
        </h2>
        <p className="texto-suave previa-nota">
          Crie um usuário só para o computador da sala dos professores. Ele entra e vê apenas a tela de bater ponto, sem acesso a mais nada do sistema.
          Para trocar a senha, informe o mesmo usuário com uma senha nova.
          {usuariosPonto.length > 0 && <> Já existe: <strong>{usuariosPonto.map((u) => u.usuario).join(', ')}</strong>.</>}
        </p>
        <form className="linha-campos" onSubmit={salvarUsuario}>
          <label className="campo">
            <span>Usuário</span>
            <input type="text" value={novoUsuario} onChange={(e) => setNovoUsuario(e.target.value)} required minLength={3} />
          </label>
          <label className="campo">
            <span>Senha (mín. 6 caracteres)</span>
            <input type="password" value={novaSenha} onChange={(e) => setNovaSenha(e.target.value)} required minLength={6} autoComplete="new-password" />
          </label>
          <button type="submit" className="botao botao-primario" disabled={salvandoUsuario}>
            {salvandoUsuario ? 'Salvando...' : 'Criar / trocar senha'}
          </button>
        </form>
        <p className="texto-suave previa-nota">Link da tela de ponto: {window.location.origin}/ponto</p>
      </div>
    </>
  );
}
