const router = require('express').Router();
const controlador = require('../controllers/disciplinasController');
const asyncHandler = require('../utils/asyncHandler');
const { excluirVarios } = require('../utils/exclusaoEmMassa');

router.get('/', asyncHandler(controlador.listar));
router.post('/excluir-varios', asyncHandler(excluirVarios('disciplinas', 'disciplina(s)')));
router.get('/:id', asyncHandler(controlador.buscar));
router.post('/', asyncHandler(controlador.criar));
router.put('/:id', asyncHandler(controlador.atualizar));
router.delete('/:id', asyncHandler(controlador.excluir));

module.exports = router;
