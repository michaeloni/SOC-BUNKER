// "Not here": an address with no page, in the app frame like the Hono version.
import { Shell } from '../components/Shell';
import { cf, currentUser, getMode } from '../lib/session';

export default async function NotFound() {
  const [user, mode, { env }] = await Promise.all([currentUser(), getMode(), cf()]);
  return (
    <Shell title="Not here" appName={env.APP_NAME} orgName={env.ORG_NAME} user={user} mode={mode}>
      <title>{`Not here · ${env.APP_NAME}`}</title>
      <section className="card ">
        <p>There’s nothing at this address, or it isn’t yours to see.</p>
        <a className="btn" href="/">
          Back to home
        </a>
      </section>
    </Shell>
  );
}
