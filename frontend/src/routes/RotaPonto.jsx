import { Navigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext.jsx';
import Ponto from '../pages/Ponto.jsx';
import PontoProfessor from '../pages/PontoProfessor.jsx';

// Telas de ponto, sem o menu da gestão:
//  - professor logado no celular: só o ponto dele;
//  - computador da sala dos professores (e a gestão): lista de professores.
export default function RotaPonto() {
  const { autenticado, usuario } = useAuth();
  if (!autenticado) return <Navigate to="/login" replace />;
  return usuario?.perfil === 'professor' ? <PontoProfessor /> : <Ponto />;
}
