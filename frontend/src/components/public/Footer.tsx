import { Link } from 'react-router-dom';
import { Zap } from 'lucide-react';

const linkGroups = [
  {
    title: 'Product',
    links: [
      { label: 'About', to: '/about' },
      { label: 'Contact', to: '/contact' },
    ],
  },
  {
    title: 'Legal',
    links: [
      { label: 'Privacy Policy', to: '/privacy' },
      { label: 'Terms of Service', to: '/terms' },
    ],
  },
];

export default function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer className="public-footer">
      <div className="container public-footer__inner">
        <div className="public-footer__brand">
          <div className="public-footer__logo">
            <Zap size={18} />
            <span>SocialAI</span>
          </div>
          <p className="public-footer__tagline">
            AI-assisted social media management for modern teams.
          </p>
        </div>

        <nav className="public-footer__links" aria-label="Footer">
          {linkGroups.map((group) => (
            <div key={group.title} className="public-footer__col">
              <span className="public-footer__col-title">{group.title}</span>
              {group.links.map((link) => (
                <Link key={link.to} to={link.to} className="public-footer__link">
                  {link.label}
                </Link>
              ))}
            </div>
          ))}
        </nav>
      </div>

      <div className="container public-footer__bottom">
        <span>© {year} SocialAI. All rights reserved.</span>
        <span className="public-footer__note">Crafted with care.</span>
      </div>
    </footer>
  );
}
