// Links from a typed name to Contacts: the Deal Desk venue, artist, lineup and backers, and the Promo kit street team.
// Matching is by name, any case, against active contacts. A name that isn't in Contacts gets "+ Add to Contacts",
// which opens the new-contact form filled in. Both open in a new tab, so nothing typed on the page is lost.

export type ContactRef = { id: number; name: string; kind: string };

const find = (people: ContactRef[], name: string) => {
  const n = name.trim().toLowerCase();
  return n ? people.find((p) => p.name.toLowerCase() === n) : undefined;
};

/** Names in a list like a lineup: split on commas, slashes, "&", "b2b" and new lines. */
export const splitNames = (s: string) =>
  s
    .split(/,|\n|\s\/\s|\s&\s|\sb2b\s/i)
    .map((x) => x.trim())
    .filter(Boolean);

export function ContactLink({ name, people, kind, label }: { name: string; people: ContactRef[]; kind: string; label?: boolean }) {
  const n = name.trim();
  if (!n) return null;
  const c = find(people, n);
  return c ? (
    <a className="clink" href={`/contacts/${c.id}`} target="_blank" rel="noopener" title="Open in Contacts (new tab)">
      {label ? `In Contacts: ${c.name}` : c.name}
    </a>
  ) : (
    <a className="clink clink-new" href={`/contacts/new?kind=${kind}&name=${encodeURIComponent(n)}`} target="_blank" rel="noopener">
      + Add {n} to Contacts
    </a>
  );
}

/** The line under a field: the contact, or the offer to add it. Shows the saved value. */
export function ContactHint({ name, people, kind, extra }: { name: string; people: ContactRef[]; kind: string; extra?: React.ReactNode }) {
  const names = kind === 'artist' ? splitNames(name) : [name.trim()].filter(Boolean);
  if (!names.length) return null;
  return (
    <span className="contact-hint">
      {names.map((n, i) => (
        <span key={n}>
          {i > 0 && ' · '}
          <ContactLink name={n} people={people} kind={kind} label={names.length === 1} />
        </span>
      ))}
      {extra}
    </span>
  );
}

/** Suggestions for a text box (use list="…" on the input). */
export function PeopleList({ id, people, kinds }: { id: string; people: ContactRef[]; kinds?: string[] }) {
  return (
    <datalist id={id}>
      {people
        .filter((p) => !kinds || kinds.includes(p.kind))
        .map((p) => (
          <option key={p.id} value={p.name} />
        ))}
    </datalist>
  );
}
