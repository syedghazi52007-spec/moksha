'use client';

import { useEffect, useState } from 'react';

export default function ScrollProgress() {
  const [pct, setPct] = useState(0);

  useEffect(() => {
    const onScroll = () => {
      const h = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      setPct(Math.min(100, Math.max(0, (window.scrollY / h) * 100)));
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <div
      className="fixed left-0 top-0 z-[120] h-[2.5px] pointer-events-none"
      style={{
        width: `${pct}%`,
        background: 'linear-gradient(90deg, #8E6E44, #EBD8BC, #C9A679)',
        boxShadow: '0 0 12px rgba(235, 216, 188, 0.65)',
      }}
    />
  );
}
