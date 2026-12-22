import type { Project, User } from './api';

/** The inputs shared by the new project and edit project forms. */
export function ProjectFields({ project, people }: { project?: Project; people: User[] }) {
  return (
    <>
      <label>
        Key (2 to 6 letters or digits, such as WEB)
        <input name="key" defaultValue={project?.key} minLength={2} maxLength={6} required />
      </label>
      <label>Name<input name="name" defaultValue={project?.name} maxLength={100} required /></label>
      <label>
        Description
        <textarea name="description" defaultValue={project?.description} maxLength={2000} rows={3} />
      </label>
      <label>
        Owner
        <select name="ownerId" defaultValue={project?.ownerId ?? ''} required>
          <option value="" disabled>Choose a person</option>
          {people.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
        </select>
      </label>
    </>
  );
}
