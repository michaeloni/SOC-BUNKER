-- Enter it once, it fills in everywhere.
-- A venue contact keeps its address, capacity and usual terms; picking it on a deal copies them in.
ALTER TABLE contacts ADD COLUMN address TEXT NOT NULL DEFAULT '';
ALTER TABLE contacts ADD COLUMN capacity INTEGER NOT NULL DEFAULT 0;
ALTER TABLE contacts ADD COLUMN usual_terms TEXT NOT NULL DEFAULT '';
-- Each deal keeps its own copy of the artist's agent (who the offer letter goes to).
ALTER TABLE events ADD COLUMN agent_name TEXT NOT NULL DEFAULT '';
ALTER TABLE events ADD COLUMN agent_email TEXT NOT NULL DEFAULT '';
