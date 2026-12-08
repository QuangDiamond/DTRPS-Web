import { useEffect, useState } from 'react';

/** Dải ảnh tự chuyển (crossfade) từ ảnh các địa điểm đã chọn — không ảnh thì không render gì. */
export default function ImageSlideshow({
  images,
  intervalMs = 4000,
  className = '',
}: {
  images: string[];
  intervalMs?: number;
  className?: string;
}) {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    setIndex(0);
  }, [images.length]);

  useEffect(() => {
    if (images.length < 2) return;
    const timer = window.setInterval(() => {
      setIndex((current) => (current + 1) % images.length);
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [images.length, intervalMs]);

  if (images.length === 0) return null;

  return (
    <div className={`relative overflow-hidden bg-black/10 ${className}`}>
      {images.map((url, i) => (
        <img
          key={`${url}-${i}`}
          src={url}
          alt=""
          className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-1000 ${
            i === index ? 'opacity-100' : 'opacity-0'
          }`}
        />
      ))}
    </div>
  );
}
