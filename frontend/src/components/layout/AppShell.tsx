import { useEffect } from 'react';
import { Outlet, Navigate, useLocation } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import api from '@/api/client';
import Header from './Header';
import TickerStrip from './TickerStrip';
import Footer from './Footer';
import useAuthStore, { type User } from '@/store/authStore';
import styles from './AppShell.module.css';

export default function AppShell() {
  const location = useLocation();
  const { isAuthenticated, token, setUser } = useAuthStore();

  const { data: me } = useQuery<User>({
    queryKey: ['auth-me', token],
    queryFn: () => api.get('/auth/me').then((r) => r.data),
    enabled: isAuthenticated,
    retry: false,
    staleTime: 5 * 60_000,
  });

  useEffect(() => {
    if (me) setUser(me);
  }, [me, setUser]);

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: `${location.pathname}${location.search}` }} />;
  }

  return (
    <div className={styles.shell}>
      <a href="#main-content" className="skip-link">Skip to main content</a>
      <Header />
      <TickerStrip />
      <main id="main-content" className={styles.main}>
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}
