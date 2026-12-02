// Libera a rota só para os perfis informados. O perfil vem do token (assinado no login).
// Perfis: "admin" (gestão, vê tudo) e "ponto" (computador da sala dos professores, só bate ponto).
module.exports = function exigirPerfil(...perfisPermitidos) {
  return (req, res, next) => {
    if (!perfisPermitidos.includes(req.usuario?.perfil)) {
      return res.status(403).json({ mensagem: 'Você não tem permissão para acessar esta área.' });
    }
    next();
  };
};
