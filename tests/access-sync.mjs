// Tests lib/accessSync.ts against a fake Cloudflare (no network). Run: node tests/access-sync.mjs
import { syncAccess } from '../lib/accessSync.ts';

let fails = 0;
const ok = (cond, msg) => { if (!cond) { fails++; console.log('FAIL', msg); } };

function fakeCf({ reusable = false, accounts = 1, policies } = {}) {
  const state = {
    puts: [],
    policies: policies ?? [
      { id: 'p1', name: 'BUNKER people', decision: 'allow', reusable, precedence: 1, session_duration: '24h', include: [{ email: { email: 'owner@x.com' } }, { email: { email: 'old@x.com' } }], exclude: [], require: [] },
    ],
  };
  const res = (result, status = 200) => new Response(JSON.stringify({ success: status < 400, result, errors: status < 400 ? [] : [{ message: 'nope' }] }), { status });
  const fetcher = async (url, init = {}) => {
    const u = new URL(url);
    if (init.headers?.Authorization !== 'Bearer T') return res(null, 403);
    if (u.pathname === '/client/v4/accounts') return res(Array.from({ length: accounts }, (_, i) => ({ id: 'acc' + i })));
    if (u.pathname === '/client/v4/accounts/acc0/access/apps') return res([{ id: 'other', aud: 'zzz', policies: [] }, { id: 'app1', aud: 'AUD', policies: state.policies }]);
    if (init.method === 'PUT') {
      state.puts.push({ path: u.pathname, body: JSON.parse(init.body) });
      state.policies[0].include = JSON.parse(init.body).include;
      return res({});
    }
    return res(null, 404);
  };
  return { state, fetcher };
}
const env = { CF_ACCESS_TOKEN: 'T', ACCESS_AUD: 'AUD' };
const emails = (s) => s.policies[0].include.map((r) => r.email.email);

{ const r = await syncAccess({ ACCESS_AUD: 'AUD' }, { add: 'a@x.com' }); ok(!r.ok && /isn’t connected/.test(r.why), 'no token: nothing sent'); }
{ const { state, fetcher } = fakeCf(); const r = await syncAccess(env, { add: 'New@X.com' }, fetcher);
  ok(r.ok && r.changed, 'add works'); ok(emails(state).includes('new@x.com'), 'email lower-cased and added');
  ok(state.puts[0].path === '/client/v4/accounts/acc0/access/apps/app1/policies/p1', 'app policy path');
  ok(state.puts[0].body.session_duration === '24h' && state.puts[0].body.precedence === 1 && state.puts[0].body.name === 'BUNKER people', 'other settings kept'); }
{ const { state, fetcher } = fakeCf(); const r = await syncAccess(env, { add: 'owner@x.com' }, fetcher); ok(r.ok && !r.changed && state.puts.length === 0, 'already there: no write'); }
{ const { state, fetcher } = fakeCf(); const r = await syncAccess(env, { remove: 'old@x.com', keep: ['owner@x.com'] }, fetcher);
  ok(r.ok && r.changed && !emails(state).includes('old@x.com') && emails(state).includes('owner@x.com'), 'remove works, owner stays'); }
{ const { state, fetcher } = fakeCf(); const r = await syncAccess(env, { remove: 'owner@x.com', keep: ['owner@x.com'] }, fetcher); ok(r.ok && !r.changed && state.puts.length === 0, 'active owner never removed'); }
{ const { fetcher } = fakeCf({ policies: [{ id: 'p1', name: 'BUNKER people', decision: 'allow', include: [{ email: { email: 'only@x.com' } }] }] });
  const r = await syncAccess(env, { remove: 'only@x.com' }, fetcher); ok(!r.ok && /nobody/.test(r.why), 'never empties the list'); }
{ const { state, fetcher } = fakeCf({ reusable: true }); await syncAccess(env, { add: 'b@x.com' }, fetcher);
  ok(state.puts[0].path === '/client/v4/accounts/acc0/access/policies/p1' && state.puts[0].body.precedence === undefined, 'reusable policy path'); }
{ const { fetcher } = fakeCf({ accounts: 2 }); const r = await syncAccess(env, { add: 'b@x.com' }, fetcher); ok(!r.ok && /2 accounts/.test(r.why), 'refuses a key for several accounts'); }
{ const { fetcher } = fakeCf(); const r = await syncAccess({ ...env, ACCESS_AUD: 'nope' }, { add: 'b@x.com' }, fetcher); ok(!r.ok && /wasn’t found/.test(r.why), 'wrong app: refused'); }
{ const { fetcher } = fakeCf(); const r = await syncAccess({ ...env, CF_ACCESS_TOKEN: 'bad' }, { add: 'b@x.com' }, fetcher); ok(!r.ok && r.why === 'nope', 'bad key: error passed on'); }
{ const { state, fetcher } = fakeCf({ policies: [{ id: 'p9', name: 'Other', decision: 'allow', include: [{ email: { email: 'o@x.com' } }, { email_domain: { domain: 'x.com' } }] }] });
  const r = await syncAccess(env, { add: 'c@x.com' }, fetcher); ok(r.ok && state.policies[0].include.some((x) => x.email_domain), 'one other-named allow policy used, non-email rules kept'); }
{ const { fetcher } = fakeCf({ policies: [{ id: 'a', name: 'A', decision: 'allow', include: [{ email: { email: 'a@x.com' } }] }, { id: 'b', name: 'B', decision: 'allow', include: [{ email: { email: 'b@x.com' } }] }] });
  const r = await syncAccess(env, { add: 'c@x.com' }, fetcher); ok(!r.ok && /no single/.test(r.why), 'two unnamed allow policies: refuses to guess'); }

console.log(fails ? `${fails} failed` : '13 checks: all passed');
process.exit(fails ? 1 : 0);
