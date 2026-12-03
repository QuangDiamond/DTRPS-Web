/**
 * Khớp mã Tỉnh / Thành phố trong danh sách hệ thống từ chuỗi địa chỉ Goong Maps
 * (vd. "Hồ Tân Xã, Khu Công Nghệ Cao Hòa Lạc, Thạch Thất, Hà Nội" → mã "HN").
 * Chuẩn hóa bỏ dấu, bỏ tiền tố "Tỉnh" / "Thành phố" / "TP." và hỗ trợ bí danh hay gặp.
 */
const PROVINCE_ALIASES: Record<string, string[]> = {
  'ho chi minh': ['hcm', 'tphcm', 'sai gon', 'saigon'],
  'ha noi': ['hanoi', 'hn'],
  'da nang': ['danang', 'dn'],
  hue: ['thua thien hue', 'tt hue'],
  'hai phong': ['haiphong'],
  'can tho': ['cantho'],
  'ba ria vung tau': ['vung tau', 'brvt'],
  'dak lak': ['dac lac', 'daklak'],
  'dak nong': ['dac nong', 'daknong'],
};

function normalizeAddressPart(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase()
    .replace(/\b(tinh|thanh pho|tp\.?)\s+/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function matchProvinceCodeFromAddress(
  address: string,
  provinces: readonly { code: string; name: string }[],
): string | null {
  if (!address.trim() || provinces.length === 0) return null;

  const indexed = provinces.map((province) => {
    const norm = normalizeAddressPart(province.name);
    return { code: province.code, keys: [norm, ...(PROVINCE_ALIASES[norm] ?? [])] };
  });

  // 1. Ưu tiên khớp theo từng đoạn địa chỉ từ cuối lên đầu (tỉnh/thành thường nằm ở cuối chuỗi Goong)
  const segments = address
    .split(',')
    .map((part) => normalizeAddressPart(part))
    .filter(Boolean)
    .reverse();

  for (const segment of segments) {
    if (segment === 'viet nam' || segment === 'vietnam') continue;
    for (const item of indexed) {
      if (item.keys.some((key) => segment === key || segment.endsWith(` ${key}`))) {
        return item.code;
      }
    }
  }

  // 2. Fallback: khớp chuỗi con trong toàn bộ địa chỉ (ưu tiên tên dài hơn để tránh nhầm)
  const full = normalizeAddressPart(address);
  const byLongest = [...indexed].sort(
    (a, b) => Math.max(...b.keys.map((k) => k.length)) - Math.max(...a.keys.map((k) => k.length)),
  );
  for (const item of byLongest) {
    if (item.keys.some((key) => full.includes(key))) {
      return item.code;
    }
  }

  return null;
}
