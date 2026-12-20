import type { DiningStyle } from '@/client/api/tripFlowApi';
import { useFormOptions } from '@/client/traveller/useFormOptions';

export default function DiningStylePicker({
  value,
  onChange,
  catalogue,
}: {
  value: DiningStyle[];
  catalogue?: ReturnType<typeof useFormOptions>;
  onChange: (value: DiningStyle[]) => void;
}) {
  const ownCatalogue = useFormOptions('DINING_STYLE', !catalogue);
  const { options, loading, failed, reload } = catalogue ?? ownCatalogue;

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
      {options.map(({ code, label }) => {
        const id = code as DiningStyle;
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
      {!loading && !failed && value.filter((code) => !options.some((option) => option.code === code)).map((code) => (
        <button key={code} type="button" className={buttonClass(true)} onClick={() => onChange(value.filter((item) => item !== code))}>
          {code} · Đã ngừng sử dụng (bấm để bỏ)
        </button>
      ))}
      {loading && <span className="text-[11px] text-[#617580]">Đang tải...</span>}
      {failed && (
        <button className="text-xs text-[#B42318] underline" type="button" onClick={reload}>
          Không tải được danh sách phong cách. Thử lại
        </button>
      )}
    </div>
  );
}
