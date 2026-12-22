function initials(name: string): string {
  const words = name.trim().split(/\s+/);
  const last = words.length > 1 ? words[words.length - 1] : '';
  return [words[0], last].map((word) => [...(word ?? '')][0] ?? '').join('').toUpperCase();
}

export function Avatar({ name }: { name: string }) {
  return <span className="avatar" aria-hidden="true">{initials(name)}</span>;
}

export function Person({ name }: { name: string }) {
  return <span className="person"><Avatar name={name} /> {name}</span>;
}
