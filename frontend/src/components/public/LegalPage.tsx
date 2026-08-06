import Reveal from '../ui/Reveal';

interface LegalSection {
  heading: string;
  body: string;
}

interface LegalPageProps {
  title: string;
  updated: string;
  sections: LegalSection[];
}

/**
 * Shared layout for placeholder legal pages (Privacy, Terms) so the two pages
 * don't duplicate markup or styles.
 */
export default function LegalPage({ title, updated, sections }: LegalPageProps) {
  return (
    <section className="section container">
      <div className="prose">
        <Reveal>
          <h1 className="hero__title" style={{ fontSize: 'clamp(30px, 5vw, 44px)', textAlign: 'left', margin: '0 0 8px' }}>
            {title}
          </h1>
          <p className="prose__meta">Last updated {updated} · Placeholder content</p>
        </Reveal>

        {sections.map((s, i) => (
          <Reveal key={s.heading} delay={((i % 3) + 1) as 1 | 2 | 3}>
            <h2>{s.heading}</h2>
            <p>{s.body}</p>
          </Reveal>
        ))}
      </div>
    </section>
  );
}
