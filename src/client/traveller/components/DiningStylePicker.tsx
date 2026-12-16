import type { DiningStyle } from '@/client/api/tripFlowApi';

const options: { id: DiningStyle; label: string }[] = [
  { id: 'VEGETARIAN', label: 'Ăn chay' },
  { id: 'LOCAL', label: 'Ẩm thực địa phương' },
  { id: 'INTERNATIONAL', label: 'Ẩm thực quốc tế' },
  { id: 'SEAFOOD', label: 'Hải sản' },
  { id: 'BUFFET', label: 'Buffet' },
  { id: 'FAST_FOOD', label: 'Đồ ăn nhanh' },
  { id: 'PASTRIES', label: 'Bánh ngọt' },
];

export default function DiningStylePicker({
  value,
  onChange,
}: {
  value: DiningStyle[];
  onChange: (value: DiningStyle[]) => void;
}) {
  const buttonClass = (selected: boolean) =>
    `min-h-9 rounded-full border px-3 py-1.5 text-xs font-semibold transition-all duration-150 active:scale-95 focus-visible:outline-2 focus-visible:outline-[#0891B2] ${
      selected
        ? 'border-[#0891B2] bg-[#E1F9FB] text-[#0E7490]'
        : 'border-[#E3E7F0] bg-[#F8F8FF] text-[#506581] hover:border-[#0891B2]'
    }`;

  return (
    <div role="group" aria-label="Phong cách ăn uống" className="flex flex-wrap gap-2">
      <button
        type="button"
        aria-pressed={value.length === 0}
        className={buttonClass(value.length === 0)}
        onClick={() => onChange([])}
      >
        Mọi phong cách
      </button>
      {options.map(({ id, label }) => {
        const selected = value.includes(id);
        return (
          <button
            key={id}
            type="button"
            aria-pressed={selected}
            className={buttonClass(selected)}
            onClick={() =>
              onChange(selected ? value.filter((item) => item !== id) : [...value, id])
            }
          >
            {label}
          </button>
        );
      })}
    </div>
  );
}
