const db = require('../config/db');
const { registrarAtividade } = require('./atividades');

/**
 * Cria o handler de "excluir vários" (POST /excluir-varios com { ids: [...] }).
 * `tabela` vem sempre do código (nunca do usuário). Os dados ligados (horários, vínculos) saem por ON DELETE CASCADE.
 */
function excluirVarios(tabela, rotulo) {
  return async (req, res) => {
    const ids = Array.isArray(req.body.ids) ? [...new Set(req.body.ids.map(Number))] : [];
    if (ids.length === 0 || ids.some((id) => !Number.isInteger(id))) {
      return res.status(400).json({ mensagem: 'Selecione ao menos um item para excluir.' });
    }

    const { rowCount } = await db.query(`DELETE FROM ${tabela} WHERE id = ANY($1::int[])`, [ids]);
    await registrarAtividade(`${rowCount} ${rotulo} excluído(s) em lote`);
    res.json({ excluidos: rowCount });
  };
}

module.exports = { excluirVarios };
