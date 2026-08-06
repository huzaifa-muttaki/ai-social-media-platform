import { Link, NavLink, Outlet } from 'react-router-dom';
import { Zap } from 'lucide-react';
import ThemeToggle from '../ui/ThemeToggle';
import Footer from './Footer';
import './public.css';

const navLinks = [
  { label: 'About', to: '/about' },
  { label: 'Contact', to: '/contact' },
];

/**
 * Shell for the public marketing/legal pages (About, Contact, Privacy, Terms).
 * Completely separate from the authenticated app shell — additive, no impact
 * on protected routes.
 */
export default function PublicLayout() {
  return (
    <div className="public-shell">
      <header className="public-nav">
        <div className="container public-nav__inner">
          <Link to="/" className="public-nav__brand" aria-label="SocialAI home">
            <span className="public-nav__logo"><Zap size={18} /></span>
            <span className="public-nav__name">SocialAI</span>
          </Link>

          <nav className="public-nav__links" aria-label="Primary">
            {navLinks.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                className={({ isActive }) =>
                  `public-nav__link ${isActive ? 'public-nav__link--active' : ''}`
                }
              >
                {link.label}
              </NavLink>
            ))}
          </nav>

          <div className="public-nav__actions">
            <ThemeToggle />
            <Link to="/auth" className="btn btn--filled btn--sm">Sign in</Link>
          </div>
        </div>
      </header>

      <main className="public-main">
        <Outlet />
      </main>

      <Footer />
    </div>
  );
}
