import { useEffect, useState, type FormEvent } from 'react';
import { api, messageOf, type User } from '../api';

export function PeoplePage() {
  const [users, setUsers] = useState<User[]>([]);
  const [error, setError] = useState('');

  async function load() {
    try {
      setUsers((await api<{ users: User[] }>('GET', '/users')).users);
    } catch (err) {
      setError(messageOf(err));
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function addPerson(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setError('');
    try {
      await api('POST', '/users', Object.fromEntries(new FormData(form)));
      form.reset();
      await load();
    } catch (err) {
      setError(messageOf(err));
    }
  }

  return (
    <>
      <h1>People</h1>
      <table>
        <thead>
          <tr><th>Name</th><th>Email</th><th>Role</th></tr>
        </thead>
        <tbody>
          {users.map((user) => (
            <tr key={user.id}><td>{user.name}</td><td>{user.email}</td><td>{user.role}</td></tr>
          ))}
        </tbody>
      </table>

      <h2>Add a person</h2>
      <form onSubmit={addPerson}>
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
        {error && <p className="error" role="alert">{error}</p>}
        <button>Add person</button>
      </form>
    </>
  );
}
