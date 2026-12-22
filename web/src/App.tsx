import { useState } from 'react';
import { Navigate, NavLink, Route, Routes } from 'react-router';
import { messageOf } from './api';
import { useAuth } from './auth';
import { HomePage } from './pages/HomePage';
import { PeoplePage } from './pages/PeoplePage';
import { SignInPage } from './pages/SignInPage';

export function App() {
  const { user, signOut } = useAuth();
  const [error, setError] = useState('');
  if (!user) return <SignInPage />;

  // Hiding manager pages is only for convenience. The server refuses members itself.
  const isManager = user.role === 'manager';

  return (
    <>
      <header>
        <strong>Task Tracker</strong>
        <nav>
          <NavLink to="/">Home</NavLink>
          {isManager && <NavLink to="/people">People</NavLink>}
        </nav>
        <span className="who">{user.name}</span>
        <button className="plain" onClick={() => signOut().catch((err) => setError(messageOf(err)))}>
          Sign out
        </button>
      </header>
      <main className="page">
        {error && <p className="error" role="alert">{error}</p>}
        <Routes>
          <Route path="/" element={<HomePage />} />
          {isManager && <Route path="/people" element={<PeoplePage />} />}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </>
  );
}
