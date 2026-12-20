import type { Role } from './roles';

// Everything the app can reach on Cloudflare. Env comes from wrangler.jsonc
// (run `npx wrangler types` after changing it).
export type Bindings = Env & {
  DEV_USER_EMAIL?: string;
  BACKUPS?: R2Bucket;
};

export type Person = {
  id: number;
  email: string;
  name: string;
  role: Role;
  active: number;
  invited_by: string | null;
  created_at: string;
  last_seen_at: string | null;
};

export type Variables = {
  user: Person;
  mode: 'dark' | 'light';
};

export type AppEnv = { Bindings: Bindings; Variables: Variables };
