// The page frame for Next.js pages: menu, header, ? panel, footer and the pop-up area.
// public/js/app.js drives the menu, the sun/moon
// button and the ? panel through the data- attributes here.
import type { ReactNode } from 'react';
import type { Person } from '../lib/types';
import { can, ROLE_INFO } from '../lib/roles';
import { APP_VERSION } from '../lib/whats-new';
import { initials } from '../lib/initials';

export type NavKey = 'home' | 'shows' | 'deal-desk' | 'radar' | 'contacts' | 'promo' | 'site' | 'help' | 'admin';

const icons: Record<string, ReactNode> = {
  home: <path d="M4 11 12 4l8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z" />,
  shows: (
    <>
      <rect x="4" y="5" width="4.5" height="14" rx="1.5" />
      <rect x="10.5" y="5" width="4.5" height="9" rx="1.5" />
      <path d="M19 5v6" />
    </>
  ),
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
  site: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M3.5 12h17M12 3.5c5 5 5 12 0 17M12 3.5c-5 5-5 12 0 17" />
    </>
  ),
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
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {icons[name]}
    </svg>
  );
}

const NAV: { key: NavKey; label: string; href: string; cap?: 'admin' | 'tools' | 'site' }[] = [
  { key: 'home', label: 'Home', href: '/' },
  { key: 'shows', label: 'Shows', href: '/shows', cap: 'tools' },
  { key: 'deal-desk', label: 'Deal Desk', href: '/deals', cap: 'tools' },
  { key: 'radar', label: 'Touring near us', href: '/radar', cap: 'tools' },
  { key: 'contacts', label: 'Contacts', href: '/contacts', cap: 'tools' },
  { key: 'promo', label: 'Promo kit', href: '/promo', cap: 'tools' },
  { key: 'site', label: 'The site', href: '/site', cap: 'site' },
  { key: 'help', label: 'Help', href: '/help' },
  { key: 'admin', label: 'Admin', href: '/admin', cap: 'admin' },
];

function ThemeToggle({ mode }: { mode: 'dark' | 'light' }) {
  return (
    <button type="button" className="ibtn theme-toggle" data-theme-toggle aria-label={mode === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}>
      <svg className="sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" />
      </svg>
      <svg className="moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" />
      </svg>
    </button>
  );
}

export type ShellProps = {
  title: string;
  appName: string;
  orgName: string;
  user: Person;
  mode: 'dark' | 'light';
  nav?: NavKey;
  /** What the ? panel says on this screen. */
  help?: { title: string; body: ReactNode; guide?: string };
  /** The page's main action, beside the ? button (e.g. + New show on the home page). */
  action?: ReactNode;
  children: ReactNode;
};

export function Shell(p: ShellProps) {
  const items = NAV.filter((i) => !i.cap || can(p.user.role, i.cap));
  return (
    <>
      <a className="skip" href="#main">
        Skip to content
      </a>
      <div className="shell">
        <aside className="side" id="side">
          <div className="side-top">
            <a className="brand" href="/" aria-label={`${p.orgName} ${p.appName}, home`}>
              <span className="logo" aria-hidden="true"></span>
              <span className="brand-text">
                <span className="org">{p.orgName}</span>
                <span className="app-name">{p.appName}</span>
              </span>
            </a>
            <button type="button" className="ibtn menu-btn" aria-controls="nav" aria-expanded="false" aria-label="Menu" data-menu>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
                <path d="M4 7h16M4 12h16M4 17h16" />
              </svg>
            </button>
          </div>
          <nav id="nav" className="nav" aria-label="Main">
            <ul>
              {items.map((i) => (
                <li key={i.key}>
                  <a className="nav-item" href={i.href} aria-current={p.nav === i.key ? 'page' : undefined}>
                    <Icon name={i.key} />
                    <span>{i.label}</span>
                  </a>
                </li>
              ))}
            </ul>
            <div className="me">
              <span className={`av${p.user.role === 'owner' ? ' ring' : ''}`}>{initials(p.user)}</span>
              <div className="me-text">
                <div className="me-name">{p.user.name || p.user.email}</div>
                <small>{ROLE_INFO[p.user.role].label}</small>
              </div>
              <ThemeToggle mode={p.mode} />
            </div>
          </nav>
        </aside>

        <main id="main" className="main">
          <header className="page-top">
            <h1 className="serif">{p.title}</h1>
            <div className="page-tools">
              {p.action}
              {p.help && (
                <button type="button" className="ibtn" aria-label="Help for this screen" data-tip="How this screen works" data-help-open>
                  <Icon name="help" />
                </button>
              )}
            </div>
          </header>
          {p.children}
          <footer className="foot">
            {p.orgName} {p.appName} · v{APP_VERSION} · <a href="/help/whats-new">What’s new</a>
          </footer>
        </main>
      </div>

      {p.help && (
        <dialog className="help-panel" id="help-panel" aria-labelledby="help-title">
          <div className="help-head">
            <h2 id="help-title">{p.help.title}</h2>
            <button type="button" className="ibtn" aria-label="Close help" data-help-close>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
                <path d="M6 6l12 12M18 6 6 18" />
              </svg>
            </button>
          </div>
          <div className="help-body prose">{p.help.body}</div>
          {p.help.guide && (
            <a className="btn" href={p.help.guide}>
              Open the full guide
            </a>
          )}
        </dialog>
      )}
      {/* app.js fills this before React starts; innerHTML keeps React from checking it. */}
      <div className="toasts" id="toasts" aria-live="polite" suppressHydrationWarning dangerouslySetInnerHTML={{ __html: '' }} />
    </>
  );
}
