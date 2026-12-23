// One-step invites: keeps the Cloudflare Access sign-in list in step with Admin › People.
// Adding someone (or turning them back on) puts their email on the BUNKER app's allow policy; turning someone off takes
// it off. Needs the CF_ACCESS_TOKEN secret (Account › Access: Apps and Policies › Edit). Without it nothing is sent and
// the owner is told to change the list in Cloudflare by hand.
// Safe by design: it finds the app by ACCESS_AUD, only touches plain email rules on one allow policy, keeps every other
// rule and setting as it was, never removes an email listed in `keep` (active owners), and never empties the list.
// Self-contained (no imports) so tests/access-sync.mjs can run it with a fake Cloudflare.

export type SyncEnv = { CF_ACCESS_TOKEN?: string; ACCESS_AUD?: string };
export type SyncResult = { ok: true; changed: boolean } | { ok: false; why: string };

const API = 'https://api.cloudflare.com/client/v4';
/** The policy BUNKER's handbook told owners to make; used first when the app has more than one allow policy. */
const POLICY_NAME = 'BUNKER people';
/** Settings copied back unchanged when a policy is saved, so nothing but the email list moves. */
const KEEP = [
  'name',
  'decision',
  'include',
  'exclude',
  'require',
  'session_duration',
  'approval_required',
  'approval_groups',
  'isolation_required',
  'purpose_justification_required',
  'purpose_justification_prompt',
  'mfa_config',
] as const;

type Rule = { email?: { email?: string } } & Record<string, unknown>;
type Policy = { id: string; name?: string; decision?: string; include?: Rule[]; reusable?: boolean; precedence?: number } & Record<string, unknown>;
type App = { id: string; aud?: string; policies?: Policy[] };

const emailOf = (r: Rule) => (typeof r?.email?.email === 'string' ? r.email.email.toLowerCase() : null);

export async function syncAccess(
  env: SyncEnv,
  change: { add?: string; remove?: string; keep?: string[] },
  fetcher: typeof fetch = fetch,
): Promise<SyncResult> {
  if (!env.CF_ACCESS_TOKEN) return { ok: false, why: 'Cloudflare isn’t connected here' };
  if (!env.ACCESS_AUD) return { ok: false, why: 'the app’s Access tag (ACCESS_AUD) isn’t set' };
  const call = async (path: string, init: RequestInit = {}) => {
    const r = await fetcher(API + path, {
      ...init,
      headers: { Authorization: `Bearer ${env.CF_ACCESS_TOKEN}`, 'Content-Type': 'application/json' },
    });
    const j = (await r.json().catch(() => null)) as { success?: boolean; result?: any; errors?: { message?: string }[] } | null;
    if (!r.ok || !j?.success) throw new Error(j?.errors?.[0]?.message || `Cloudflare answered ${r.status}`);
    return j.result;
  };
  try {
    const accounts = (await call('/accounts')) as { id: string }[];
    if (accounts.length !== 1) return { ok: false, why: `the key reaches ${accounts.length} accounts, expected 1` };
    const acc = accounts[0].id;
    const apps = (await call(`/accounts/${acc}/access/apps?per_page=100`)) as App[];
    const app = apps.find((a) => a.aud === env.ACCESS_AUD);
    if (!app) return { ok: false, why: 'the BUNKER app wasn’t found in Cloudflare Access' };
    const allow = (app.policies ?? []).filter((p) => p.decision === 'allow' && (p.include ?? []).some((r) => emailOf(r)));
    const pol = allow.find((p) => p.name === POLICY_NAME) ?? (allow.length === 1 ? allow[0] : undefined);
    if (!pol) return { ok: false, why: `no single allow policy with emails (looked for “${POLICY_NAME}”)` };

    const add = change.add?.trim().toLowerCase();
    const remove = change.remove?.trim().toLowerCase();
    const keep = new Set((change.keep ?? []).map((e) => e.toLowerCase()));
    let include = [...(pol.include ?? [])];
    const has = (e: string) => include.some((r) => emailOf(r) === e);
    let changed = false;
    if (add && !has(add)) {
      include.push({ email: { email: add } });
      changed = true;
    }
    if (remove && remove !== add && !keep.has(remove) && has(remove)) {
      include = include.filter((r) => emailOf(r) !== remove);
      changed = true;
    }
    if (!changed) return { ok: true, changed: false };
    if (include.length === 0) return { ok: false, why: 'that would leave nobody able to sign in' };

    const body: Record<string, unknown> = {};
    for (const k of KEEP) if (pol[k] !== undefined) body[k] = pol[k];
    body.include = include;
    if (pol.reusable) await call(`/accounts/${acc}/access/policies/${pol.id}`, { method: 'PUT', body: JSON.stringify(body) });
    else {
      if (pol.precedence !== undefined) body.precedence = pol.precedence;
      await call(`/accounts/${acc}/access/apps/${app.id}/policies/${pol.id}`, { method: 'PUT', body: JSON.stringify(body) });
    }
    return { ok: true, changed: true };
  } catch (e) {
    return { ok: false, why: e instanceof Error ? e.message.slice(0, 200) : 'Cloudflare couldn’t be reached' };
  }
}
