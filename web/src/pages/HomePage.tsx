import { useAuth } from '../auth';

/** A placeholder until the dashboard is built. */
export function HomePage() {
  const { user } = useAuth();
  return (
    <>
      <h1>Hello, {user?.name}</h1>
      <p>You are signed in as a {user?.role}.</p>
    </>
  );
}
