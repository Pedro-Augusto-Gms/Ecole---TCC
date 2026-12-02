import { useState } from 'react';
import { DIAS } from '../utils/constantes.js';

// Dia da semana de hoje (1 = segunda ... 5 = sexta); fim de semana abre na segunda.
function diaDeHoje() {
  const dia = new Date().getDay();
  return dia >= 1 && dia <= 5 ? dia : 1;
}

// Dia útil de hoje (1 a 5) ou null no fim de semana, e os minutos desde a meia-noite.
function momentoAtual() {
  const agora = new Date();
  const dia = agora.getDay();
  return { dia: dia >= 1 && dia <= 5 ? dia : null, minutos: agora.getHours() * 60 + agora.getMinutes() };
}

function emMinutos(hora) {
  const [h, m] = String(hora).split(':').map(Number);
  return h * 60 + m;
}

// Tabela semanal com os horários reais de cada aula e as linhas de intervalo/almoço.
// No computador/notebook é uma tabela compacta que cabe na tela; no celular vira uma lista de um dia por vez.
// `estrutura` vem da API: [{ tipo: 'aula', periodo, inicio, fim } | { tipo: 'intervalo', nome, inicio, fim }]
export default function QuadroHorario({ horarios, estrutura, destacarForaDisponibilidade = false }) {
  const [diaMobile, setDiaMobile] = useState(diaDeHoje);
  const { dia: hoje, minutos: agoraMin } = momentoAtual();
  const mapa = new Map(horarios.map((h) => [`${h.dia_semana}-${h.periodo}`, h]));

  function renderAula(aula) {
    const fora = destacarForaDisponibilidade && aula.fora_disponibilidade;
    return (
      <div
        className={`aula aula-cor-${aula.disciplina_id % 6} ${fora ? 'aula-fora' : ''}`}
        title={fora ? `${aula.professor} NÃO marcou este horário como disponível` : `${aula.disciplina_completa || aula.disciplina} · ${aula.professor}`}
      >
        <strong>{aula.disciplina}</strong>
        <span>{aula.professor}</span>
        {fora && <small className="aula-aviso">⚠ fora da disponibilidade</small>}
      </div>
    );
  }

  return (
    <>
      {/* Notebook / computador */}
      <div className="quadro-horario-rolagem">
        <table className="quadro-horario">
          <thead>
            <tr>
              <th className="quadro-periodo">Horário</th>
              {DIAS.map((dia) => (
                <th key={dia.numero}>
                  <span className="dia-longo">{dia.nome}</span>
                  <span className="dia-curto">{dia.abreviado}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {estrutura.map((item) =>
              item.tipo === 'intervalo' ? (
                <tr className="linha-intervalo" key={`${item.nome}-${item.inicio}`}>
                  <td colSpan={DIAS.length + 1}>
                    {item.nome} · {item.inicio} às {item.fim}
                  </td>
                </tr>
              ) : (
                <tr key={item.periodo}>
                  <th className="quadro-periodo">
                    {item.periodo}ª aula
                    <small>
                      {item.inicio} – {item.fim}
                    </small>
                  </th>
                  {DIAS.map((dia) => {
                    const aula = mapa.get(`${dia.numero}-${item.periodo}`);
                    return <td key={dia.numero}>{aula ? renderAula(aula) : <div className="aula-vazia">—</div>}</td>;
                  })}
                </tr>
              )
            )}
          </tbody>
        </table>
      </div>

      {/* Celular: um dia por vez */}
      <div className="quadro-dias">
        <div className="quadro-dias-abas" role="tablist">
          {DIAS.map((dia) => (
            <button
              key={dia.numero}
              type="button"
              role="tab"
              aria-selected={diaMobile === dia.numero}
              className={`${diaMobile === dia.numero ? 'ativa' : ''} ${hoje === dia.numero ? 'hoje' : ''}`}
              onClick={() => setDiaMobile(dia.numero)}
              title={hoje === dia.numero ? 'Hoje' : undefined}
            >
              {dia.abreviado}
            </button>
          ))}
        </div>
        <ul className="quadro-dias-lista">
          {estrutura.map((item) =>
            item.tipo === 'intervalo' ? (
              <li className="dia-intervalo" key={`${item.nome}-${item.inicio}`}>
                {item.nome} · {item.inicio} às {item.fim}
              </li>
            ) : (
              <li
                className={`dia-aula ${hoje === diaMobile && agoraMin >= emMinutos(item.inicio) && agoraMin < emMinutos(item.fim) ? 'dia-agora' : ''}`}
                key={item.periodo}
              >
                <div className="dia-hora">
                  <strong>{item.periodo}ª</strong>
                  <small>
                    {item.inicio}
                    <br />
                    {item.fim}
                  </small>
                </div>
                {(() => {
                  const aula = mapa.get(`${diaMobile}-${item.periodo}`);
                  return aula ? renderAula(aula) : <div className="aula-vazia">—</div>;
                })()}
              </li>
            )
          )}
        </ul>
      </div>
    </>
  );
}
