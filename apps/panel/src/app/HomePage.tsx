import { useEffect } from 'react';
import { useNavigate } from 'react-router';
import { useAuth } from '@/features/auth/model/auth';

/** `/`: con sesión va al Starter, que reparte por rol. Sin sesión, el guard del layout raíz manda a /login. */
export default function HomePage() {
  const { userId } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (userId) navigate('/starter', { replace: true });
  }, [userId, navigate]);

  return null;
}
