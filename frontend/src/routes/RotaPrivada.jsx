import { Navigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext.jsx';
import Layout from '../components/Layout.jsx';

// Só deixa entrar nas páginas internas quem estiver logado.
export default function RotaPrivada() {
  const { autenticado, usuario } = useAuth();
  if (!autenticado) return <Navigate to="/login" replace />;
  // A sala dos professores e cada professor só enxergam a tela de ponto.
  if (usuario?.perfil === 'ponto' || usuario?.perfil === 'professor') return <Navigate to="/ponto" replace />;
  return <Layout />;
}
