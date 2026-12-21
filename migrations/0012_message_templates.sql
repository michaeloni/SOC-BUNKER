-- Message templates for Contacts: wording with {placeholders} filled from the contact and a deal.
-- The app never sends them: Copy, or open in your own email. Owners edit them in Admin › Messages.
CREATE TABLE IF NOT EXISTS message_templates (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  for_kind TEXT NOT NULL DEFAULT 'any',
  subject TEXT NOT NULL DEFAULT '',
  body TEXT NOT NULL DEFAULT '',
  sort INTEGER NOT NULL DEFAULT 0,
  updated_by TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
);

INSERT INTO message_templates (name, for_kind, subject, body, sort) VALUES
('Agent: first offer', 'agent', 'Offer: {artist} in {city} on {date}', 'Hi {first_name},

I''m {my_name} with {my_org} in {city}. We put on afterparties and club nights, and we''d love to bring {artist} to {venue} on {date}.

Our offer is {offer}. The room holds {capacity}, and we cover promo, security and hospitality.

I can send the full offer letter with the ticket scaling. Is {date} open, and what would {artist} need to make it work?

Thanks,
{my_name}
{my_org}', 0),
('Agent: follow-up', 'agent', 'Re: Offer: {artist} in {city} on {date}', 'Hi {first_name},

Following up on our offer for {artist} at {venue} on {date} ({offer}). We''re flexible on the date and happy to talk terms if that helps.

Where are you at with it?

Thanks,
{my_name}
{my_org}', 1),
('Venue: hold a date', 'venue', 'Hold request: {date} at {venue}', 'Hi {first_name},

I''m {my_name} with {my_org}. We''re putting together a night with {artist} and would like to hold {date} at {venue}.

We''re planning for around {capacity} people. Could you send your terms for a ticketed night: the split or rental fee, any bar minimum, and which costs you cover (security, door, sound)?

Thanks,
{my_name}
{my_org}', 2);
