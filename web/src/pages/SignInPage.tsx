import { useAuth } from '../auth';
import { Form } from '../Form';

export function SignInPage() {
  const { signIn } = useAuth();
  return (
    <main className="sign-in">
      <h1>Task Tracker</h1>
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
    </main>
  );
}
