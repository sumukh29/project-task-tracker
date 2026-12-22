import { useAuth } from '../auth';
import { Form } from '../Form';
import { Brand } from '../ui/Brand';

export function SignInPage() {
  const { signIn } = useAuth();
  return (
    <main className="sign-in">
      <title>Sign in | Task Tracker</title>
      <div className="panel">
        <Brand />
        <h1>Sign in</h1>
        <p className="muted">Projects, deadlines and workload in one place.</p>
        <Form button="Sign in" onSubmit={({ email = '', password = '' }) => signIn(email, password)}>
          <label>
            Email
            <input name="email" type="email" autoComplete="username" required autoFocus />
          </label>
          <label>
            Password
            <input name="password" type="password" autoComplete="current-password" required />
          </label>
        </Form>
      </div>
    </main>
  );
}
