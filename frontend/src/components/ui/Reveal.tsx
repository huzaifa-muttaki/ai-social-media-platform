import { type ReactNode } from 'react';
import { useScrollReveal } from '../../hooks/useScrollReveal';

interface RevealProps {
  children: ReactNode;
  className?: string;
  /** Stagger delay step (1–4). */
  delay?: 1 | 2 | 3 | 4;
  as?: 'div' | 'section';
}

/**
 * Wraps content so it fades + slides up the first time it enters the viewport,
 * then stays visible. Thin wrapper over useScrollReveal + the `.reveal` class.
 */
export default function Reveal({ children, className = '', delay, as = 'div' }: RevealProps) {
  const ref = useScrollReveal<HTMLDivElement>();
  const Tag = as;
  const delayClass = delay ? `reveal--d${delay}` : '';
  return (
    <Tag ref={ref} className={`reveal ${delayClass} ${className}`.trim()}>
      {children}
    </Tag>
  );
}
