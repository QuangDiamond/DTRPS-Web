/**
 * Sinh "mã hệ thống" tự động từ nhãn hiển thị khi admin thêm mới — admin không cần tự nghĩ ra
 * hay hiểu khái niệm "mã", chỉ cần nhập tên hiển thị như bình thường.
 */
export function slugifyCode(label: string, existingCodes: Iterable<string> = []): string {
  const base = label
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 50);

  const taken = new Set(Array.from(existingCodes, (code) => code.toUpperCase()));
  let candidate = base || `OPTION_${Date.now()}`;
  let suffix = 2;
  while (taken.has(candidate)) {
    candidate = `${base || 'OPTION'}_${suffix}`.slice(0, 50);
    suffix += 1;
  }
  return candidate;
}
