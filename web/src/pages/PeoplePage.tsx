import { api, type User } from '../api';
import { Form } from '../Form';
import { PageHeader } from '../ui/PageHeader';
import { Person } from '../ui/Person';
import { useLoad } from '../useLoad';

export function PeoplePage() {
  const { data, error, reload } = useLoad<{ users: User[] }>('/users');

  async function addPerson(values: Record<string, string>) {
    await api('POST', '/users', values);
    await reload();
  }

  if (error) return <p className="error">{error}</p>;
  return (
    <>
      <PageHeader title="People" intro="Everyone who can sign in. A new member sees nothing until you add them to a project." />
      <div className="panel flush">
        <div className="scroll">
          <table>
            <thead>
              <tr><th>Name</th><th>Email</th><th>Role</th></tr>
            </thead>
            <tbody>
              {data?.users.map((user) => (
                <tr key={user.id}><td><Person name={user.name} /></td><td>{user.email}</td><td>{user.role === 'manager' ? 'Manager' : 'Member'}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <section className="panel">
        <h2>Add a person</h2>
        <Form button="Add person" onSubmit={addPerson} clearAfter>
          <label>Name<input name="name" required /></label>
          <label>Email<input name="email" type="email" required /></label>
          <label>
            First password
            <input name="password" type="password" minLength={8} autoComplete="new-password" required />
          </label>
          <label>
            Role
            <select name="role" defaultValue="member">
              <option value="member">Member</option>
              <option value="manager">Manager</option>
            </select>
          </label>
        </Form>
      </section>
    </>
  );
}
