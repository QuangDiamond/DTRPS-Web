/**
 * Lựa chọn của màn Lập kế hoạch chuyến đi (giống constants/planTrip.ts của mobile).
 * Danh sách điểm đến lấy từ danh mục tỉnh/thành của hệ thống (GET /api/reference/provinces).
 *
 * Đi cùng ai / ngân sách / nhịp độ / phong cách ăn uống / câu hỏi cá nhân hóa: admin-managed,
 * xem useFormOptions() và usePreferenceQuestions() (GET /api/reference/form-options/{group},
 * /api/reference/preference-questions). Không còn hardcode ở đây.
 */

/** Nhóm + loại hình mặc định khi chưa có sở thích đã lưu */
export const DEFAULT_PLAN_TYPES = { groupCodes: ['fnb', 'attraction'], typeCodes: [] as string[] };

/** Loại hình → tag mà trang Gợi ý điểm đến (dữ liệu mẫu) dùng để xếp hạng */
const TYPE_TAGS: Record<string, string[]> = {
  resort: ['relax'],
  villa: ['relax'],
  hotel: ['relax'],
  homestay: ['nature'],
  restaurant: ['food'],
  cafe: ['food'],
  localEatery: ['food'],
  barPub: ['food'],
  heritage: ['culture'],
  craftVillage: ['culture', 'shopping'],
  scenicSpot: ['nature'],
  park: ['nature'],
  beach: ['beach'],
  amusementPark: ['adventure'],
  checkinSpot: ['adventure'],
  nightMarket: ['shopping', 'food'],
  specialtyStore: ['shopping'],
  souvenirShop: ['shopping'],
};
/** Loại hình mới admin thêm sau này: lấy theo nhóm */
const GROUP_TAGS: Record<string, string> = {
  lodging: 'relax',
  fnb: 'food',
  attraction: 'nature',
  shopping: 'shopping',
};

/**
 * Lựa chọn trong "Sở thích trải nghiệm" → tag sở thích.
 * Nhóm đã tích mà chưa chọn loại hình nào = mọi loại hình của nhóm.
 */
export function typesToInterests(
  groups: { code: string; subtypes: { code: string }[] }[],
  groupCodes: string[],
  typeCodes: string[],
): string[] {
  const tags = new Set<string>();
  for (const group of groups.filter((g) => groupCodes.includes(g.code))) {
    const picked = group.subtypes.filter((s) => typeCodes.includes(s.code));
    for (const type of picked.length > 0 ? picked : group.subtypes) {
      for (const tag of TYPE_TAGS[type.code] ?? [GROUP_TAGS[group.code] ?? 'nature']) tags.add(tag);
    }
  }
  return [...tags];
}

/** Chỉ ánh xạ các hoạt động cụ thể ở câu 3. Không suy diễn mục đích/phong cách thành danh mục. */
export const EXPERIENCE_TO_CATEGORIES: Record<string, readonly string[]> = {
  EXPERIENCE_NATURE: ['park', 'scenicSpot', 'beach'],
  EXPERIENCE_FOOD: ['restaurant', 'localEatery', 'cafe'],
  EXPERIENCE_PHOTO: ['checkinSpot', 'scenicSpot'],
  EXPERIENCE_OUTDOOR: ['park', 'scenicSpot', 'amusementPark', 'beach'],
  EXPERIENCE_ART_CULTURE: ['heritage', 'craftVillage'],
  EXPERIENCE_WELLNESS: ['resort'],
};

