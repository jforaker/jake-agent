import { useEffect, useRef } from 'react';

/**
 * The agent's state as an instrument trace. Flat while idle; moves only while
 * a request is actually in flight. Static under prefers-reduced-motion.
 */
export function Trace({
  active,
  className = '',
}: {
  active: boolean;
  className?: string;
}) {
  const path = useRef<SVGPathElement>(null);

  useEffect(() => {
    const el = path.current;
    if (!el) return;
    const width = 600;
    const mid = 14;
    const draw = (t: number, amplitude: number) => {
      let d = `M0,${mid}`;
      for (let x = 0; x <= width; x += 6) {
        const envelope = Math.sin((x / width) * Math.PI);
        const y =
          mid +
          amplitude *
            envelope *
            (Math.sin(x / 19 + t * 3.1) * 0.6 +
              Math.sin(x / 7.3 - t * 5.3) * 0.4);
        d += ` L${x},${y.toFixed(2)}`;
      }
      el.setAttribute('d', d);
    };

    const reduced = window.matchMedia?.(
      '(prefers-reduced-motion: reduce)',
    ).matches;
    if (!active || reduced) {
      draw(0, active ? 4 : 0);
      return;
    }
    let frame = 0;
    let amplitude = 0;
    const start = performance.now();
    const tick = (now: number) => {
      amplitude = Math.min(amplitude + 0.6, 9);
      draw((now - start) / 1000, amplitude);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [active]);

  return (
    <svg
      className={`trace${active ? ' is-active' : ''} ${className}`}
      viewBox="0 0 600 28"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <path ref={path} d="M0,14 L600,14" />
    </svg>
  );
}
