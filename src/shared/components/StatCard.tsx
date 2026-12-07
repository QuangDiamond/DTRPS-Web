import { type ReactNode, useEffect, useState } from 'react';
import Icon from './Icon';

interface StatCardProps {
  label: string;
  value: string;
  icon: string;
  /** Màu nền + màu chữ của ô icon, ví dụ "bg-secondary-container text-on-secondary-container" */
  iconClassName: string;
  footer: ReactNode;
}

const COUNT_UP_MS = 450;

/** Tách số chính trong chuỗi KPI (vd. "478", "4.6", "100,000đ") để chạy đếm mượt từ 0 */
function useCountUp(raw: string): string {
  const [display, setDisplay] = useState(raw);

  useEffect(() => {
    if (
      typeof window === 'undefined' ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      setDisplay(raw);
      return;
    }

    const match = raw.match(/^([^0-9-]*)(-?\d[\d.,]*)(.*)$/);
    if (!match) {
      setDisplay(raw);
      return;
    }

    const [, prefix, numPart, suffix] = match;
    const hasComma = numPart.includes(',');
    const dotParts = numPart.split('.');
    const hasDecimal = dotParts.length === 2 && dotParts[1].length <= 2;
    const decimals = hasDecimal ? dotParts[1].length : 0;
    const target = Number(hasDecimal ? numPart.replace(/,/g, '') : numPart.replace(/[.,]/g, ''));

    if (!Number.isFinite(target) || target === 0) {
      setDisplay(raw);
      return;
    }

    let rafId = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / COUNT_UP_MS);
      const eased = 1 - (1 - progress) ** 3;
      const current = target * eased;
      if (progress >= 1) {
        setDisplay(raw);
        return;
      }
      const formatted = hasDecimal
        ? current.toFixed(decimals)
        : Math.round(current).toLocaleString(hasComma ? 'en-US' : 'vi-VN');
      setDisplay(`${prefix}${formatted}${suffix}`);
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [raw]);

  return display;
}

export default function StatCard({ label, value, icon, iconClassName, footer }: StatCardProps) {
  const animatedValue = useCountUp(value);

  return (
    <div className="admin-card-enter group relative flex flex-col justify-between overflow-hidden rounded-2xl bg-surface-container-lowest p-5 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
      <div className="flex items-start justify-between">
        <div className="flex flex-col">
          <span className="font-label-sm text-label-sm font-semibold tracking-wider text-on-surface-variant uppercase">
            {label}
          </span>
          <span className="mt-1 font-display-sm text-display-sm font-bold tabular-nums text-on-surface">
            {animatedValue}
          </span>
        </div>
        <div
          className={`flex h-11 w-11 items-center justify-center rounded-xl transition-transform duration-200 group-hover:scale-110 ${iconClassName}`}
        >
          <Icon name={icon} className="text-[22px]" />
        </div>
      </div>
      {footer}
    </div>
  );
}
