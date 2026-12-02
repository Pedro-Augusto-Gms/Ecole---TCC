const router = require('express').Router();
const controlador = require('../controllers/pontoController');
const asyncHandler = require('../utils/asyncHandler');
const exigirPerfil = require('../middlewares/perfil');

// Computador da sala dos professores (perfil "ponto") e gestão
router.get('/professores', exigirPerfil('ponto', 'admin'), asyncHandler(controlador.listarProfessores));
router.post('/registrar', exigirPerfil('ponto', 'admin', 'professor'), asyncHandler(controlador.registrar));
router.get('/meu', exigirPerfil('professor'), asyncHandler(controlador.meuPonto));

// Só a gestão
router.get('/registros', exigirPerfil('admin'), asyncHandler(controlador.listarRegistros));
router.get('/exportar', exigirPerfil('admin'), asyncHandler(controlador.exportar));
router.delete('/registros/:id', exigirPerfil('admin'), asyncHandler(controlador.excluirRegistro));
router.get('/acessos', exigirPerfil('admin'), asyncHandler(controlador.acessos));
router.post('/acessos/sincronizar', exigirPerfil('admin'), asyncHandler(controlador.sincronizarAcessos));
router.get('/acessos/exportar', exigirPerfil('admin'), asyncHandler(controlador.exportarAcessos));
router.get('/usuarios', exigirPerfil('admin'), asyncHandler(controlador.usuariosPonto));
router.post('/usuarios', exigirPerfil('admin'), asyncHandler(controlador.salvarUsuarioPonto));

module.exports = router;
