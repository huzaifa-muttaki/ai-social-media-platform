import { useLocation } from 'react-router-dom';
import { Search, Bell, Menu, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import ThemeToggle from './ui/ThemeToggle';
import './Topbar.css';

interface TopbarProps {
  actions?: React.ReactNode;
  onMenuClick?: () => void;
}

const PAGE_TITLES: Record<string, string> = {
  '/': 'Overview',
  '/analytics': 'Analytics',
  '/accounts': 'Accounts',
  '/publish': 'Compose',
  '/calendar': 'Calendar',
  '/engagement': 'Inbox',
};

export default function Topbar({ actions, onMenuClick }: TopbarProps) {
  const location = useLocation();
  const { user } = useAuth();

  const title = PAGE_TITLES[location.pathname] ?? 'Overview';

  // Real user data only — no fake names. Fall back to a generic avatar.
  const name = user?.user_metadata?.full_name || user?.email?.split('@')[0] || '';
  const email = user?.email || '';
  const initials = name
    ? name.split(' ').map((n: string) => n[0]).join('').toUpperCase().slice(0, 2)
    : '';

  return (
    <header className="topbar" id="topbar">
      <div className="topbar__left">
        <button
          className="topbar__menu-btn"
          onClick={onMenuClick}
          aria-label="Open navigation"
        >
          <Menu size={20} />
        </button>
        <h1 className="topbar__title">{title}</h1>
      </div>

      <div className="topbar__search" role="search">
        <Search size={16} className="topbar__search-icon" />
        <input
          type="text"
          className="topbar__search-input"
          placeholder="Search…"
          aria-label="Search"
        />
        <kbd className="topbar__search-kbd">⌘K</kbd>
      </div>

      <div className="topbar__actions">
        {actions}
        <button className="topbar__icon-btn" aria-label="Notifications" title="Notifications">
          <Bell size={18} />
          <span className="topbar__icon-dot" aria-hidden="true" />
        </button>
        <ThemeToggle />
        <div className="topbar__divider" aria-hidden="true" />
        <div className="topbar__user" title={email || 'Account'}>
          <div className="topbar__avatar" aria-hidden={!!initials}>
            {initials ? <span>{initials}</span> : <User size={16} />}
          </div>
          {name && (
            <div className="topbar__user-info">
              <span className="topbar__user-name">{name}</span>
              {email && <span className="topbar__user-email">{email}</span>}
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
