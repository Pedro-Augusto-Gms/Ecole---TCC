const router = require('express').Router();
const autenticar = require('../middlewares/auth');

// Rota pública
router.use('/auth', require('./authRoutes'));
router.use('/publico', require('./publicoRoutes')); // grade dos alunos, sem login

// Tudo abaixo exige login
router.use(autenticar);
router.use('/ponto', require('./pontoRoutes')); // cada rota define quem pode (perfil "ponto" ou admin)

// Daqui para baixo é só da gestão: o usuário da sala dos professores (perfil "ponto") não passa.
router.use(require('../middlewares/perfil')('admin'));
router.use('/dashboard', require('./dashboardRoutes'));
router.use('/professores', require('./professoresRoutes'));
router.use('/turmas', require('./turmasRoutes'));
router.use('/disciplinas', require('./disciplinasRoutes'));
router.use('/horarios', require('./horariosRoutes'));
router.use('/importacao', require('./importacaoRoutes'));

module.exports = router;
