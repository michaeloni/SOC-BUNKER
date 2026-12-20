/** @jsxImportSource hono/jsx */
import type { Child } from 'hono/jsx';
import type { Person } from '../lib/types';
import { can, ROLE_INFO } from '../lib/roles';
import { APP_VERSION } from '../lib/whats-new';

export type NavKey = 'home' | 'deal-desk' | 'radar' | 'contacts' | 'promo' | 'help' | 'admin';

type LayoutProps = {
  title: string;
  appName: string;
  orgName: string;
  user?: Person;
  mode: 'dark' | 'light';
  nav?: NavKey;
  /** What the ? panel says on this screen. */
  help?: { title: string; body: Child; guide?: string };
  /** Extra page scripts (ES modules), e.g. the Deal Desk editor. */
  scripts?: string[];
  children: Child;
};

const icons: Record<string, Child> = {
  home: <path d="M4 11 12 4l8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z" />,
  'deal-desk': <path d="M4 7h16v12H4zM9 7V5h6v2M4 12h16" />,
  radar: (
    <>
      <circle cx="12" cy="12" r="8" />
      <circle cx="12" cy="12" r="4" />
      <path d="M12 12 18 6" />
    </>
  ),
  contacts: (
    <>
      <circle cx="12" cy="9" r="3.5" />
      <path d="M5 20a7 7 0 0 1 14 0" />
    </>
  ),
  promo: <path d="M4 10v4h3l6 4V6L7 10zM17 9a4 4 0 0 1 0 6" />,
  help: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M9.6 9.5a2.5 2.5 0 1 1 3.4 2.3c-.6.3-1 .8-1 1.5v.4M12 17h.01" />
    </>
  ),
  admin: (
    <>
      <path d="M12 3 5 6v5c0 4.4 3 8.3 7 9.5 4-1.2 7-5.1 7-9.5V6z" />
      <path d="m9 12 2 2 4-4" />
    </>
  ),
};

function Icon({ name }: { name: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      {icons[name]}
    </svg>
  );
}

type NavItem = { key: NavKey; label: string; href: string; soon?: boolean; cap?: 'admin' | 'tools' };

const NAV: NavItem[] = [
  { key: 'home', label: 'Shows', href: '/' },
  { key: 'deal-desk', label: 'Deal Desk', href: '/deals', cap: 'tools' },
  { key: 'radar', label: 'Tour radar', href: '/radar', cap: 'tools' },
  { key: 'contacts', label: 'Contacts', href: '/contacts', cap: 'tools' },
  { key: 'promo', label: 'Promo kit', href: '/promo', cap: 'tools' },
  { key: 'help', label: 'Help', href: '/help' },
  { key: 'admin', label: 'Admin', href: '/admin', cap: 'admin' },
];

export function Brand({ orgName, appName }: { orgName: string; appName: string }) {
  return (
    <a class="brand" href="/" aria-label={`${orgName} ${appName}, home`}>
      <span class="logo" aria-hidden="true"></span>
      <span class="brand-text">
        <span class="org">{orgName}</span>
        <span class="app-name">{appName}</span>
      </span>
    </a>
  );
}

/** Round sun/moon button. Shows a sun in dark mode (tap for light) and a moon in light mode. */
export function ThemeToggle({ mode }: { mode: 'dark' | 'light' }) {
  return (
    <button
      type="button"
      class="ibtn theme-toggle"
      data-theme-toggle
      aria-label={mode === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
    >
      <svg class="sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true">
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" />
      </svg>
      <svg class="moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" />
      </svg>
    </button>
  );
}

export function Layout(p: LayoutProps) {
  const allowed = NAV.filter((i) => !i.cap || (p.user && can(p.user.role, i.cap)));
  const items = allowed.filter((i) => !i.soon);
  const soon = allowed.filter((i) => i.soon);
  return (
    <html lang="en" data-mode={p.mode}>
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="robots" content="noindex, nofollow" />
        <meta name="color-scheme" content="dark light" />
        <title>{`${p.title} · ${p.appName}`}</title>
        <link rel="icon" href="/brand/favicon.svg" type="image/svg+xml" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin="" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Geist:wght@300;400;500;600&family=Archivo:wdth,wght@125,800&display=swap"
        />
        <link rel="stylesheet" href={`/css/app.css?v=${APP_VERSION}`} />
        <script src={`/js/early.js?v=${APP_VERSION}`}></script>
        <script src={`/js/vendor/idiomorph.js?v=${APP_VERSION}`} defer></script>
        <script src={`/js/app.js?v=${APP_VERSION}`} defer></script>
        {(p.scripts ?? []).map((s) => (
          <script type="module" src={`${s}?v=${APP_VERSION}`}></script>
        ))}
      </head>
      <body>
        <a class="skip" href="#main">
          Skip to content
        </a>
        <div class="shell">
          <aside class="side" id="side">
            <div class="side-top">
              <Brand orgName={p.orgName} appName={p.appName} />
              <button type="button" class="ibtn menu-btn" aria-controls="nav" aria-expanded="false" aria-label="Menu" data-menu>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true">
                  <path d="M4 7h16M4 12h16M4 17h16" />
                </svg>
              </button>
            </div>
            <nav id="nav" class="nav" aria-label="Main">
              <ul>
                {items.map((i) => (
                  <li>
                    <a class="nav-item" href={i.href} aria-current={p.nav === i.key ? 'page' : undefined}>
                      <Icon name={i.key} />
                      <span>{i.label}</span>
                    </a>
                  </li>
                ))}
              </ul>
              {soon.length > 0 && (
                <div class="nav-soon">
                  <div class="nav-label">Coming soon</div>
                  <ul>
                    {soon.map((i) => (
                      <li class="nav-item soon" aria-disabled="true">
                        <span class="soon-dot" aria-hidden="true"></span>
                        <span>{i.label}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <div class="me">
                {p.user && (
                  <>
                    <span class={`av${p.user.role === 'owner' ? ' ring' : ''}`}>{initials(p.user)}</span>
                    <div class="me-text">
                      <div class="me-name">{p.user.name || p.user.email}</div>
                      <small>{ROLE_INFO[p.user.role].label}</small>
                    </div>
                  </>
                )}
                <ThemeToggle mode={p.mode} />
              </div>
            </nav>
          </aside>

          <main id="main" class="main">
            <header class="page-top">
              <h1 class="serif">{p.title}</h1>
              <div class="page-tools">
                {p.help && (
                  <button type="button" class="ibtn" aria-label="Help for this screen" data-help-open>
                    <Icon name="help" />
                  </button>
                )}
              </div>
            </header>
            {p.children}
            <footer class="foot">
              {p.orgName} {p.appName} · v{APP_VERSION} · <a href="/help/whats-new">What’s new</a>
            </footer>
          </main>
        </div>

        {p.help && (
          <dialog class="help-panel" id="help-panel" aria-labelledby="help-title">
            <div class="help-head">
              <h2 id="help-title">{p.help.title}</h2>
              <button type="button" class="ibtn" aria-label="Close help" data-help-close>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true">
                  <path d="M6 6l12 12M18 6 6 18" />
                </svg>
              </button>
            </div>
            <div class="help-body prose">{p.help.body}</div>
            {p.help.guide && (
              <a class="btn" href={p.help.guide}>
                Open the full guide
              </a>
            )}
          </dialog>
        )}
        <div class="toasts" id="toasts" aria-live="polite"></div>
      </body>
    </html>
  );
}

/** A bare page for people who aren't signed in or aren't allowed. */
export function BarePage(p: { title: string; appName: string; orgName: string; mode: 'dark' | 'light'; children: Child }) {
  return (
    <html lang="en" data-mode={p.mode}>
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="robots" content="noindex, nofollow" />
        <title>{`${p.title} · ${p.appName}`}</title>
        <link rel="icon" href="/brand/favicon.svg" type="image/svg+xml" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Geist:wght@300;400;500;600&family=Archivo:wdth,wght@125,800&display=swap"
        />
        <link rel="stylesheet" href={`/css/app.css?v=${APP_VERSION}`} />
      </head>
      <body>
        <main class="bare">
          <Brand orgName={p.orgName} appName={p.appName} />
          <div class="card bare-card">{p.children}</div>
        </main>
      </body>
    </html>
  );
}

export function initials(p: Pick<Person, 'name' | 'email'>): string {
  const src = p.name || p.email.split('@')[0];
  const parts = src.split(/[\s._-]+/).filter(Boolean);
  return ((parts[0]?.[0] ?? '?') + (parts[1]?.[0] ?? '')).toUpperCase();
}
