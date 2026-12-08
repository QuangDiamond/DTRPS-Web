import { useEffect, useState } from 'react';
import { Icon } from '@/shared/components';

export interface PlaceHighlight {
  id: number;
  name: string;
  imageUrl: string;
}

/**
 * Dải ngang cố định (tối đa 5) ảnh địa điểm đã chọn — mỗi ô rộng bằng nhau nên dải không bị nhảy
 * khi đổi mục đang "nổi": ảnh của mục đang tới lượt phóng to lồi lên, các mục còn lại thu nhỏ lại.
 */
export default function PlaceHighlightList({
  items,
  intervalMs = 3000,
  className = '',
}: {
  items: PlaceHighlight[];
  intervalMs?: number;
  className?: string;
}) {
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    setActiveIndex(0);
  }, [items.length]);

  useEffect(() => {
    if (items.length < 2) return;
    const timer = window.setInterval(() => {
      setActiveIndex((current) => (current + 1) % items.length);
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [items.length, intervalMs]);

  if (items.length === 0) return null;

  // Luôn xoay mảng sao cho ảnh đang "nổi" nằm đúng giữa dải, các ảnh còn lại trôi dần quanh nó.
  const mid = Math.floor(items.length / 2);
  const ordered = items.map((_, i) => items[(activeIndex - mid + i + items.length) % items.length]);

  return (
    <div className={`flex items-center justify-center gap-4 ${className}`}>
      {ordered.map((item, index) => {
        const active = index === mid;
        const boxClass = active
          ? 'h-40 w-40 shadow-xl ring-2 ring-white'
          : 'h-24 w-24 opacity-70 shadow-sm';
        return (
          <div
            key={item.id}
            className={`relative flex w-28 shrink-0 items-center justify-center ${active ? 'z-10' : ''}`}
          >
            {item.imageUrl ? (
              <div
                className={`overflow-hidden rounded-2xl transition-all duration-500 ease-out ${boxClass}`}
              >
                <img
                  src={item.imageUrl}
                  alt=""
                  className="h-full w-full scale-125 object-cover"
                />
              </div>
            ) : (
              <span
                className={`flex items-center justify-center rounded-2xl bg-white/15 transition-all duration-500 ease-out ${boxClass}`}
              >
                <Icon name="image" className={active ? 'text-[40px]' : 'text-[24px]'} />
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}
