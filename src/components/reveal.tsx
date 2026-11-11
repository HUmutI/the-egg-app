/**
 * A short fade + rise on first paint. Pure CSS (see `.reveal` in
 * globals.css): nothing waits for scroll or for JavaScript, so content is
 * never hidden below the fold, and the delay is capped so a list is fully
 * visible within ~300ms. Reduced-motion users get no animation at all.
 */
export function Reveal({
  children,
  delay = 0,
  className,
}: {
  children: React.ReactNode;
  delay?: number;
  className?: string;
}) {
  return (
    <div
      className={`reveal ${className ?? ""}`}
      style={delay ? { animationDelay: `${Math.min(delay, 0.15)}s` } : undefined}
    >
      {children}
    </div>
  );
}
