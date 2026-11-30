import { Fragment, useMemo } from 'react';
import { DIAS } from '../utils/constantes.js';
import { CelulaAula } from './QuadroHorario.jsx';

/**
 * Quadro geral estilo mural da escola: blocos de segunda a sexta na esquerda,
 * horários nas linhas e todas as turmas lado a lado em colunas.
 */
export default function QuadroGeral({ turmas, estrutura }) {
  const mapasPorTurma = useMemo(
    () =>
      turmas.map(({ horarios }) => new Map((horarios || []).map((h) => [`${h.dia_semana}-${h.periodo}`, h]))),
    [turmas]
  );

  if (turmas.length === 0 || estrutura.length === 0) return null;

  return (
    <div className="quadro-horario-rolagem quadro-geral-rolagem">
      <table className="quadro-horario quadro-geral">
        <thead>
          <tr>
            <th className="quadro-geral-dia-topo">Dia</th>
            <th className="quadro-periodo quadro-geral-hora-topo">Horário</th>
            {turmas.map(({ turma }) => (
              <th key={turma.id} className="quadro-geral-turma-topo">
                <span>{turma.nome}</span>
                <small>{turma.turno}</small>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {DIAS.map((dia, indiceDia) => (
            <Fragment key={dia.numero}>
              {indiceDia > 0 && (
                <tr className="quadro-geral-separador" aria-hidden="true">
                  <td colSpan={turmas.length + 2} />
                </tr>
              )}
              {estrutura.map((item, indiceItem) => (
                <tr
                  key={`${dia.numero}-${item.tipo}-${item.periodo ?? item.inicio}`}
                  className={item.tipo === 'intervalo' ? 'linha-intervalo' : undefined}
                >
                  {indiceItem === 0 && (
                    <th className="quadro-geral-dia" rowSpan={estrutura.length}>
                      <span>{dia.nome.replace('-feira', '').toUpperCase()}</span>
                    </th>
                  )}

                  {item.tipo === 'intervalo' ? (
                    <>
                      <th className="quadro-periodo quadro-geral-hora quadro-geral-intervalo-hora">
                        {item.nome}
                        <small>
                          {item.inicio} – {item.fim}
                        </small>
                      </th>
                      <td className="quadro-geral-intervalo-celula" colSpan={turmas.length}>
                        {item.nome} · {item.inicio} às {item.fim}
                      </td>
                    </>
                  ) : (
                    <>
                      <th className="quadro-periodo quadro-geral-hora">
                        {item.periodo}ª aula
                        <small>
                          {item.inicio} – {item.fim}
                        </small>
                      </th>
                      {turmas.map(({ turma }, indiceTurma) => {
                        const limiteAulas = Number(turma.aulas_por_dia) || 8;
                        if (item.periodo > limiteAulas) {
                          return (
                            <td key={turma.id} className="quadro-geral-fora">
                              <div className="aula-fora" />
                            </td>
                          );
                        }
                        const aula = mapasPorTurma[indiceTurma].get(`${dia.numero}-${item.periodo}`);
                        return (
                          <td key={turma.id}>
                            <CelulaAula aula={aula} />
                          </td>
                        );
                      })}
                    </>
                  )}
                </tr>
              ))}
            </Fragment>
          ))}
        </tbody>
      </table>
    </div>
  );
}
