import { Sparkles, Calendar, BarChart3, Share2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import Reveal from '../../components/ui/Reveal';

const pillars = [
  { icon: <Sparkles size={20} />, ai: true, title: 'AI-assisted content', text: 'Generate captions, hashtags, and on-brand copy in seconds.' },
  { icon: <Calendar size={20} />, ai: false, title: 'Effortless scheduling', text: 'Plan and publish across platforms from one calendar.' },
  { icon: <BarChart3 size={20} />, ai: false, title: 'Clear analytics', text: 'Understand what works with focused, readable insights.' },
  { icon: <Share2 size={20} />, ai: false, title: 'Unified accounts', text: 'Connect every profile and manage them in one place.' },
];

export default function About() {
  return (
    <>
      <section className="hero container">
        <Reveal>
          <span className="hero__eyebrow"><Sparkles size={14} /> Our story</span>
        </Reveal>
        <Reveal delay={1}>
          <h1 className="hero__title">Social media, handled with intent.</h1>
        </Reveal>
        <Reveal delay={2}>
          <p className="hero__subtitle">
            SocialAI helps teams plan, create, and measure their social presence
            without the busywork — thoughtfully designed, quietly powerful.
          </p>
        </Reveal>
        <Reveal delay={3}>
          <div className="hero__actions">
            <Link to="/auth" className="btn btn--filled btn--lg">Get started</Link>
            <Link to="/contact" className="btn btn--outline btn--lg">Talk to us</Link>
          </div>
        </Reveal>
      </section>

      <section className="section container">
        <Reveal className="section-head">
          <h2 className="section-head__title">What we believe in</h2>
          <p className="section-head__text">
            Placeholder copy — the full story lives here soon. For now, the
            principles that shape the product.
          </p>
        </Reveal>

        <div className="feature-grid">
          {pillars.map((p, i) => (
            <Reveal key={p.title} delay={((i % 3) + 1) as 1 | 2 | 3} className="card card--interactive feature-card">
              <span className={`feature-card__icon ${p.ai ? 'feature-card__icon--ai' : ''}`}>{p.icon}</span>
              <span className="feature-card__title">{p.title}</span>
              <span className="feature-card__text">{p.text}</span>
            </Reveal>
          ))}
        </div>
      </section>

      <section className="section--tight container">
        <Reveal className="card">
          <div className="section-head" style={{ marginBottom: 'var(--space-4)' }}>
            <h2 className="section-head__title">More coming soon</h2>
            <p className="section-head__text">This section is intentionally a placeholder.</p>
          </div>
          <div className="placeholder-lines" style={{ maxWidth: 560, margin: '0 auto' }}>
            <div className="placeholder-line placeholder-line--80" />
            <div className="placeholder-line" />
            <div className="placeholder-line placeholder-line--60" />
          </div>
        </Reveal>
      </section>
    </>
  );
}
