import type { Role } from './roles';

// Everything the app can reach on Cloudflare. Env comes from wrangler.jsonc
// (run `npx wrangler types` after changing it).
export type Bindings = Env & {
  DEV_USER_EMAIL?: string;
  /** "on" lets partners into their own shows (lib/showGate.ts). Not set online until partner logins launch. */
  GUEST_LOGINS?: string;
  BACKUPS?: R2Bucket;
  /** Flyer pictures (show_files). Not connected online until the bunker-files bucket exists. */
  FILES?: R2Bucket;
  /** Photos and clips for sonsofcrisis.com (site_media): private originals and their web copies. */
  SITE?: R2Bucket;
  /** Turns originals into web copies: the soc-converter Worker (converter/). */
  CONVERTER?: Fetcher;
  /** Secret: lets Admin › People add and remove emails on the Cloudflare Access sign-in list (lib/accessSync.ts). */
  CF_ACCESS_TOKEN?: string;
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
