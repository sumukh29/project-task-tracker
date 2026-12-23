import { useState } from 'react';
import { Navigate, NavLink, Route, Routes } from 'react-router';
import { messageOf } from './api';
import { AlertsLink } from './AlertsLink';
import { useAuth } from './auth';
import { AlertsPage } from './pages/AlertsPage';
import { DashboardPage } from './pages/DashboardPage';
import { PeoplePage } from './pages/PeoplePage';
import { ProjectPage } from './pages/ProjectPage';
import { ProjectsPage } from './pages/ProjectsPage';
import { SignInPage } from './pages/SignInPage';
import { TaskPage } from './pages/TaskPage';
import { TasksPage } from './pages/TasksPage';
import { Brand } from './ui/Brand';
import { Icon } from './ui/Icon';
import { Avatar } from './ui/Person';

export function App() {
  const { user, signOut } = useAuth();
  const [error, setError] = useState('');
  if (!user) return <SignInPage />;

  // Hiding manager pages is only for convenience. The server refuses members itself.
  const isManager = user.role === 'manager';

  return (
    <div className="shell">
      <header className="menu">
        <Brand />
        <nav>
          <NavLink to="/"><Icon name="dashboard" />Dashboard</NavLink>
          <NavLink to="/my-tasks?status=open"><Icon name="mine" />My tasks</NavLink>
          <NavLink to="/tasks?status=open" end><Icon name="tasks" />All tasks</NavLink>
          <NavLink to="/projects"><Icon name="projects" />Projects</NavLink>
          <AlertsLink />
          {isManager && <NavLink to="/people"><Icon name="people" />People</NavLink>}
        </nav>
        <div className="account">
          <Avatar name={user.name} />
          <div>
            <strong>{user.name}</strong>
            <span className="muted-role small">{isManager ? 'Manager' : 'Member'}</span>
          </div>
          <button onClick={() => signOut().catch((err) => setError(messageOf(err)))}>Sign out</button>
        </div>
      </header>
      <main className="page">
        {error && <p className="error" role="alert">{error}</p>}
        <Routes>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/alerts" element={<AlertsPage />} />
          <Route path="/projects" element={<ProjectsPage />} />
          <Route path="/projects/:id" element={<ProjectPage />} />
          <Route path="/my-tasks" element={<TasksPage key="mine" mine />} />
          <Route path="/tasks" element={<TasksPage key="all" />} />
          <Route path="/tasks/:id" element={<TaskPage />} />
          {isManager && <Route path="/people" element={<PeoplePage />} />}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </div>
  );
}
