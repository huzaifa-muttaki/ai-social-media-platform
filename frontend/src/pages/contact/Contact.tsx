import { Mail, MapPin, Clock, Info } from 'lucide-react';
import Reveal from '../../components/ui/Reveal';

export default function Contact() {
  return (
    <>
      <section className="hero container">
        <Reveal>
          <span className="hero__eyebrow"><Mail size={14} /> Contact</span>
        </Reveal>
        <Reveal delay={1}>
          <h1 className="hero__title">Get in touch.</h1>
        </Reveal>
        <Reveal delay={2}>
          <p className="hero__subtitle">
            Questions, feedback, or partnership ideas — we'd love to hear from you.
          </p>
        </Reveal>
      </section>

      <section className="section--tight container">
        <div className="contact-grid">
          {/* Form — intentionally disabled for now (no backend yet). */}
          <Reveal className="card">
            <form className="contact-form" onSubmit={(e) => e.preventDefault()} aria-label="Contact form">
              <div className="field">
                <label className="field__label" htmlFor="c-name">Name</label>
                <input id="c-name" className="input" type="text" placeholder="Your name" disabled />
              </div>
              <div className="field">
                <label className="field__label" htmlFor="c-email">Email</label>
                <input id="c-email" className="input" type="email" placeholder="you@company.com" disabled />
              </div>
              <div className="field">
                <label className="field__label" htmlFor="c-message">Message</label>
                <textarea id="c-message" className="input" rows={5} placeholder="How can we help?" disabled />
              </div>
              <button type="submit" className="btn btn--filled" disabled>Send message</button>
              <span className="contact-note"><Info size={14} /> Form submission is coming soon.</span>
            </form>
          </Reveal>

          <Reveal delay={1} className="contact-aside">
            <div className="card feature-card">
              <span className="feature-card__icon"><Mail size={20} /></span>
              <span className="feature-card__title">Email</span>
              <span className="feature-card__text">hello@example.com</span>
            </div>
            <div className="card feature-card">
              <span className="feature-card__icon"><MapPin size={20} /></span>
              <span className="feature-card__title">Location</span>
              <span className="feature-card__text">Remote-first — everywhere.</span>
            </div>
            <div className="card feature-card">
              <span className="feature-card__icon"><Clock size={20} /></span>
              <span className="feature-card__title">Response time</span>
              <span className="feature-card__text">Typically within one business day.</span>
            </div>
          </Reveal>
        </div>
      </section>
    </>
  );
}
