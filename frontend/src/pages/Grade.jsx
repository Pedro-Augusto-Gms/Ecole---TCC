import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { FiCalendar, FiLogIn, FiDownload } from 'react-icons/fi';
import Logo from '../components/Logo.jsx';
import QuadroHorario from '../components/QuadroHorario.jsx';
import QuadroGeral from '../components/QuadroGeral.jsx';
import EstadoVazio from '../components/EstadoVazio.jsx';
import api, { mensagemErro } from '../services/api.js';
import { baixarArquivo } from '../utils/arquivos.js';

// Página PÚBLICA para os alunos: só mostra as grades que a gestão já publicou. Não pede login.
export default function Grade() {
  const [parametros, setParametros] = useSearchParams();
  const turmaId = parametros.get('turma') || '';
  const ehTodas = turmaId === 'todas';
  const [turmas, setTurmas] = useState(null);
  const [grade, setGrade] = useState(null);
  const [gradeGeral, setGradeGeral] = useState(null);
  const [baixando, setBaixando] = useState('');
  const [erro, setErro] = useState('');

  useEffect(() => {
    api
      .get('/publico/turmas')
      .then(({ data }) => {
        setTurmas(data);
        if (!turmaId && data.length > 0) setParametros({ turma: data[0].id }, { replace: true });
      })
      .catch((e) => setErro(mensagemErro(e)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    setGrade(null);
    setGradeGeral(null);
    if (!turmaId) return;

    let cancelado = false;
    const rota = ehTodas ? '/publico/grade' : `/publico/grade/${turmaId}`;
    api
      .get(rota)
      .then(({ data }) => {
        if (cancelado) return;
        if (ehTodas) setGradeGeral(data);
        else setGrade(data);
      })
      .catch((e) => {
        if (!cancelado) setErro(mensagemErro(e));
      });

    return () => {
      cancelado = true;
    };
  }, [turmaId, ehTodas]);

  const baixarExcel = async (tipo) => {
    setErro('');
    setBaixando(tipo);
    try {
      if (tipo === 'turma') {
        await baixarArquivo(`/publico/grade/${turmaId}/excel`, 'horario-turma.xlsx');
      } else {
        await baixarArquivo('/publico/excel', 'horarios-escola.xlsx');
      }
    } catch (e) {
      setErro(mensagemErro(e));
    } finally {
      setBaixando('');
    }
  };

  return (
    <div className="publico">
      <header className="publico-topo">
        <Logo tamanho="menu" />
        <Link to="/login" className="botao botao-secundario">
          <FiLogIn size={16} /> Área da gestão
        </Link>
      </header>

      <main className={`publico-conteudo${ehTodas ? ' publico-conteudo-largo' : ''}`}>
        <h1>Grade de horários</h1>
        <p className="texto-suave">Escolha a sua turma ou visualize todas as turmas no quadro geral.</p>

        {erro && <div className="alerta alerta-erro">{erro}</div>}

        {turmas && turmas.length === 0 && (
          <div className="cartao">
            <EstadoVazio icone={FiCalendar} titulo="Nenhuma grade publicada ainda" texto="Volte mais tarde: a gestão ainda não publicou os horários." />
          </div>
        )}

        {turmas && turmas.length > 0 && (
          <div className="cartao">
            <div className="publico-barra">
              <label className="campo publico-seletor">
                <span>Turma</span>
                <select value={turmaId} onChange={(e) => setParametros({ turma: e.target.value })}>
                  <option value="todas">Todas as turmas (quadro geral)</option>
                  {turmas.map((turma) => (
                    <option key={turma.id} value={turma.id}>
                      {turma.nome} — {turma.turno}
                    </option>
                  ))}
                </select>
              </label>

              <div className="quadro-rodape-grupo">
                {!ehTodas && grade?.horarios?.length > 0 && (
                  <button
                    type="button"
                    className="botao botao-secundario"
                    onClick={() => baixarExcel('turma')}
                    disabled={baixando !== ''}
                  >
                    <FiDownload size={16} /> {baixando === 'turma' ? 'Baixando...' : 'Baixar Excel (turma)'}
                  </button>
                )}
                <button
                  type="button"
                  className="botao botao-secundario"
                  onClick={() => baixarExcel('geral')}
                  disabled={baixando !== ''}
                >
                  <FiDownload size={16} /> {baixando === 'geral' ? 'Baixando...' : 'Baixar Excel (todas)'}
                </button>
              </div>
            </div>

            {ehTodas ? (
              gradeGeral ? (
                gradeGeral.turmas.length > 0 ? (
                  <QuadroGeral turmas={gradeGeral.turmas} estrutura={gradeGeral.estrutura} />
                ) : (
                  <p className="texto-suave">Nenhuma grade publicada ainda.</p>
                )
              ) : (
                <p className="texto-suave">Carregando...</p>
              )
            ) : grade ? (
              grade.horarios.length > 0 ? (
                <QuadroHorario horarios={grade.horarios} estrutura={grade.estrutura} />
              ) : (
                <p className="texto-suave">Esta turma ainda não tem grade publicada.</p>
              )
            ) : (
              <p className="texto-suave">Carregando...</p>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
