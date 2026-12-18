const VIETNAMESE_CHAR_RE =
  /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđÀÁẠẢÃÂẦẤẬẨẪĂẰẮẶẲẴÈÉẸẺẼÊỀẾỆỂỄÌÍỊỈĨÒÓỌỎÕÔỒỐỘỔỖƠỜỚỢỞỠÙÚỤỦŨƯỪỨỰỬỮỲÝỴỶỸĐ]/;

/** Bỏ dấu tiếng Việt chuẩn (VD: Bún Chả Hương Liên → Bun Cha Huong Lien) */
export function stripVietnameseDiacritics(text: string): string {
  if (!VIETNAMESE_CHAR_RE.test(text)) return text;
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D');
}

function normalizeLookupKey(text: string): string {
  return text
    .replace(/[–—]/g, '-')
    .replace(/\s*-\s*/g, ' - ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

/**
 * Lớp 1: Từ điển ngoại lệ cho các địa danh nổi tiếng ở Việt Nam có tên tiếng Anh đặc thù.
 * Key đã được chuẩn hóa chữ thường, 1 khoảng trắng, dấu gạch ngang thống nhất.
 */
const FAMOUS_PLACE_EXCEPTIONS: Record<string, string> = {
  // Hà Nội
  'văn miếu - quốc tử giám': 'Temple of Literature',
  'văn miếu quốc tử giám': 'Temple of Literature',
  'văn miếu': 'Temple of Literature',
  'lăng chủ tịch hồ chí minh': 'Ho Chi Minh Mausoleum',
  'lăng hồ chí minh': 'Ho Chi Minh Mausoleum',
  'lăng bác': 'Ho Chi Minh Mausoleum',
  'hồ gươm': 'Hoan Kiem Lake',
  'hồ hoàn kiếm': 'Hoan Kiem Lake',
  'phố đi bộ hồ gươm': 'Hoan Kiem Walking Street',
  'phố đi bộ hồ hoàn kiếm': 'Hoan Kiem Walking Street',
  'phố cổ hà nội': 'Hanoi Old Quarter',
  'chùa một cột': 'One Pillar Pagoda',
  'nhà tù hỏa lò': 'Hoa Lo Prison',
  'di tích nhà tù hỏa lò': 'Hoa Lo Prison',
  'hoàng thành thăng long': 'Imperial Citadel of Thang Long',
  'nhà hát lớn hà nội': 'Hanoi Opera House',
  'nhà hát lớn': 'Hanoi Opera House',
  'nhà thờ lớn hà nội': "St. Joseph's Cathedral",
  'nhà thờ lớn': "St. Joseph's Cathedral",
  'hồ tây': 'West Lake',
  'chùa trấn quốc': 'Tran Quoc Pagoda',
  'chùa hương': 'Huong Pagoda',
  'cầu long biên': 'Long Bien Bridge',
  'cầu thê húc': 'The Huc Bridge',
  'đền ngọc sơn': 'Ngoc Son Temple',
  'bảo tàng dân tộc học việt nam': 'Vietnam Museum of Ethnology',
  'bảo tàng dân tộc học': 'Vietnam Museum of Ethnology',
  'bảo tàng phụ nữ việt nam': "Vietnamese Women's Museum",
  'bảo tàng lịch sử quốc gia': 'Vietnam National Museum of History',
  'quảng trường ba đình': 'Ba Dinh Square',
  'làng gốm bát tràng': 'Bat Trang Pottery Village',
  'chợ đồng xuân': 'Dong Xuan Market',
  'phố đường tàu hà nội': 'Hanoi Train Street',

  // Miền Bắc (Quảng Ninh, Ninh Bình, Lào Cai, Hải Phòng, Cao Bằng, Hà Giang)
  'vịnh hạ long': 'Ha Long Bay',
  'vịnh lan hạ': 'Lan Ha Bay',
  'đảo cát bà': 'Cat Ba Island',
  'quần thể danh thắng tràng an': 'Trang An Landscape Complex',
  'khu du lịch tràng an': 'Trang An Landscape Complex',
  'tam cốc - bích động': 'Tam Coc - Bich Dong',
  'tam cốc bích động': 'Tam Coc - Bich Dong',
  'hang múa': 'Mua Cave',
  'chùa bái đính': 'Bai Dinh Pagoda',
  'cố đô hoa lư': 'Hoa Lu Ancient Capital',
  'đỉnh fansipan': 'Fansipan Peak',
  'bản cát cát': 'Cat Cat Village',
  'thung lũng mường hoa': 'Muong Hoa Valley',
  'đèo ô quy hồ': 'O Quy Ho Pass',
  'đèo mã pí lèng': 'Ma Pi Leng Pass',
  'thác bản giốc': 'Ban Gioc Waterfall',
  'cao nguyên đá đồng văn': 'Dong Van Karst Plateau',

  // Miền Trung & Tây Nguyên (Huế, Đà Nẵng, Hội An, Quảng Bình, Nha Trang, Đà Lạt, Bình Thuận)
  'đại nội huế': 'Hue Imperial City',
  'hoàng thành huế': 'Hue Imperial City',
  'kinh thành huế': 'Hue Imperial City',
  'chùa thiên mụ': 'Thien Mu Pagoda',
  'cầu trường tiền': 'Truong Tien Bridge',
  'cầu tràng tiền': 'Truong Tien Bridge',
  'sông hương': 'Perfume River',
  'cầu rồng': 'Dragon Bridge',
  'cầu vàng': 'Golden Bridge',
  'cầu tình yêu': 'Love Bridge',
  'ngũ hành sơn': 'Marble Mountains',
  'bán đảo sơn trà': 'Son Tra Peninsula',
  'bãi biển mỹ khê': 'My Khe Beach',
  'biển mỹ khê': 'My Khe Beach',
  'bà nà hills': 'Ba Na Hills',
  'phố cổ hội an': 'Hoi An Ancient Town',
  'chùa cầu': 'Japanese Covered Bridge',
  'chùa cầu hội an': 'Japanese Covered Bridge',
  'thánh địa mỹ sơn': 'My Son Sanctuary',
  'động phong nha': 'Phong Nha Cave',
  'động thiên đường': 'Paradise Cave',
  'hang sơn đoòng': 'Son Doong Cave',
  'tháp bà ponagar': 'Po Nagar Cham Towers',
  'vịnh nha trang': 'Nha Trang Bay',
  'chợ đêm đà lạt': 'Da Lat Night Market',
  'hồ xuân hương': 'Xuan Huong Lake',
  'thung lũng tình yêu': 'Valley of Love',
  'đồi chè cầu đất': 'Cau Dat Tea Hill',
  'đồi cát bay mũi né': 'Mui Ne Sand Dunes',
  'đồi cát mũi né': 'Mui Ne Sand Dunes',

  // Miền Nam (TP.HCM, Cần Thơ, Phú Quốc, Vũng Tàu)
  'chợ bến thành': 'Ben Thanh Market',
  'dinh độc lập': 'Independence Palace',
  'hội trường thống nhất': 'Independence Palace',
  'nhà thờ đức bà': 'Notre-Dame Cathedral of Saigon',
  'nhà thờ đức bà sài gòn': 'Notre-Dame Cathedral of Saigon',
  'bưu điện trung tâm sài gòn': 'Saigon Central Post Office',
  'bưu điện thành phố': 'Saigon Central Post Office',
  'bảo tàng chứng tích chiến tranh': 'War Remnants Museum',
  'phố đi bộ nguyễn huệ': 'Nguyen Hue Walking Street',
  'phố tây bùi viện': 'Bui Vien Walking Street',
  'phố đi bộ bùi viện': 'Bui Vien Walking Street',
  'địa đạo củ chi': 'Cu Chi Tunnels',
  'chợ nổi cái răng': 'Cai Rang Floating Market',
  'bến ninh kiều': 'Ninh Kieu Wharf',
  'đảo phú quốc': 'Phu Quoc Island',
  'bãi sao': 'Sao Beach',
  'bãi dài': 'Long Beach',
  'tượng chúa kitô vua': 'Christ the King Statue',

  // Ngoại lệ tránh bị đảo nhầm bởi tiền tố "Hồ" / "Cầu"
  'hồ chí minh': 'Ho Chi Minh City',
  'tp. hồ chí minh': 'Ho Chi Minh City',
  'tp hồ chí minh': 'Ho Chi Minh City',
  'thành phố hồ chí minh': 'Ho Chi Minh City',
  'cầu giấy': 'Cau Giay',
};

interface PrefixRule {
  prefix: string;
  suffixEn: string;
  /** Các hậu tố tiếng Anh tương đương — nếu tên riêng đã chứa sẵn thì không lặp lại */
  duplicateSuffixes?: string[];
}

/**
 * Lớp 2: Quy tắc đảo tiền tố địa danh phổ biến (sắp xếp từ dài → ngắn để ưu tiên cụm nhiều từ).
 * VD: "Vịnh Hạ Long" → "Ha Long Bay", "Chùa Hương" → "Huong Pagoda".
 */
const PLACE_PREFIX_RULES: PrefixRule[] = [
  { prefix: 'khu du lịch sinh thái', suffixEn: 'Eco-Tourism Area' },
  {
    prefix: 'khu vui chơi giải trí',
    suffixEn: 'Amusement Park',
    duplicateSuffixes: ['park', 'land'],
  },
  {
    prefix: 'trung tâm thương mại',
    suffixEn: 'Shopping Mall',
    duplicateSuffixes: ['mall', 'plaza', 'center'],
  },
  {
    prefix: 'trung tâm giải trí',
    suffixEn: 'Entertainment Center',
    duplicateSuffixes: ['entertainment center', 'center'],
  },
  {
    prefix: 'khu vui chơi',
    suffixEn: 'Amusement Park',
    duplicateSuffixes: ['park', 'land', 'playground'],
  },
  { prefix: 'khu nghỉ dưỡng', suffixEn: 'Resort', duplicateSuffixes: ['resort'] },
  { prefix: 'vườn quốc gia', suffixEn: 'National Park', duplicateSuffixes: ['national park'] },
  {
    prefix: 'suối nước nóng',
    suffixEn: 'Hot Springs',
    duplicateSuffixes: ['hot springs', 'hot spring'],
  },
  { prefix: 'khu bảo tồn', suffixEn: 'Nature Reserve', duplicateSuffixes: ['reserve'] },
  {
    prefix: 'khu du lịch',
    suffixEn: 'Tourist Area',
    duplicateSuffixes: ['tourist area', 'resort'],
  },
  { prefix: 'quảng trường', suffixEn: 'Square', duplicateSuffixes: ['square'] },
  { prefix: 'nhà thờ lớn', suffixEn: 'Cathedral', duplicateSuffixes: ['cathedral'] },
  { prefix: 'quán cà phê', suffixEn: 'Cafe', duplicateSuffixes: ['cafe', 'coffee'] },
  { prefix: 'quán cafe', suffixEn: 'Cafe', duplicateSuffixes: ['cafe', 'coffee'] },
  { prefix: 'phố đi bộ', suffixEn: 'Walking Street', duplicateSuffixes: ['walking street'] },
  { prefix: 'hoàng thành', suffixEn: 'Imperial Citadel', duplicateSuffixes: ['citadel'] },
  { prefix: 'bến thuyền', suffixEn: 'Boat Pier', duplicateSuffixes: ['pier', 'wharf'] },
  { prefix: 'cao nguyên', suffixEn: 'Plateau', duplicateSuffixes: ['plateau'] },
  { prefix: 'thung lũng', suffixEn: 'Valley', duplicateSuffixes: ['valley'] },
  { prefix: 'khách sạn', suffixEn: 'Hotel', duplicateSuffixes: ['hotel', 'resort'] },
  {
    prefix: 'nhà hàng',
    suffixEn: 'Restaurant',
    duplicateSuffixes: ['restaurant', 'bistro', 'kitchen'],
  },
  { prefix: 'công viên', suffixEn: 'Park', duplicateSuffixes: ['park'] },
  { prefix: 'bảo tàng', suffixEn: 'Museum', duplicateSuffixes: ['museum'] },
  { prefix: 'bãi biển', suffixEn: 'Beach', duplicateSuffixes: ['beach'] },
  { prefix: 'quần đảo', suffixEn: 'Archipelago', duplicateSuffixes: ['archipelago', 'islands'] },
  { prefix: 'bán đảo', suffixEn: 'Peninsula', duplicateSuffixes: ['peninsula'] },
  { prefix: 'nhà thờ', suffixEn: 'Church', duplicateSuffixes: ['church', 'cathedral'] },
  {
    prefix: 'nhà nghỉ',
    suffixEn: 'Guesthouse',
    duplicateSuffixes: ['guesthouse', 'hostel', 'homestay', 'motel'],
  },
  {
    prefix: 'nhà cổ',
    suffixEn: 'Ancient House',
    duplicateSuffixes: ['ancient house', 'old house'],
  },
  { prefix: 'thành cổ', suffixEn: 'Ancient Citadel', duplicateSuffixes: ['citadel'] },
  { prefix: 'làng cổ', suffixEn: 'Ancient Village', duplicateSuffixes: ['village'] },
  { prefix: 'làng nghề', suffixEn: 'Craft Village', duplicateSuffixes: ['village'] },
  { prefix: 'phố cổ', suffixEn: 'Old Quarter', duplicateSuffixes: ['old quarter', 'ancient town'] },
  { prefix: 'chợ đêm', suffixEn: 'Night Market', duplicateSuffixes: ['night market'] },
  { prefix: 'chợ nổi', suffixEn: 'Floating Market', duplicateSuffixes: ['floating market'] },
  { prefix: 'bến tàu', suffixEn: 'Pier', duplicateSuffixes: ['pier', 'port', 'harbor'] },
  { prefix: 'quán ăn', suffixEn: 'Eatery', duplicateSuffixes: ['restaurant', 'eatery', 'kitchen'] },
  { prefix: 'cà phê', suffixEn: 'Cafe', duplicateSuffixes: ['cafe', 'coffee'] },
  { prefix: 'vịnh', suffixEn: 'Bay', duplicateSuffixes: ['bay'] },
  { prefix: 'chùa', suffixEn: 'Pagoda', duplicateSuffixes: ['pagoda', 'temple'] },
  { prefix: 'đền', suffixEn: 'Temple', duplicateSuffixes: ['temple', 'shrine'] },
  { prefix: 'đình', suffixEn: 'Communal House' },
  { prefix: 'miếu', suffixEn: 'Shrine', duplicateSuffixes: ['shrine', 'temple'] },
  { prefix: 'lăng', suffixEn: 'Tomb', duplicateSuffixes: ['tomb', 'mausoleum'] },
  { prefix: 'tháp', suffixEn: 'Tower', duplicateSuffixes: ['tower', 'towers'] },
  { prefix: 'hồ', suffixEn: 'Lake', duplicateSuffixes: ['lake'] },
  { prefix: 'biển', suffixEn: 'Beach', duplicateSuffixes: ['beach'] },
  { prefix: 'đảo', suffixEn: 'Island', duplicateSuffixes: ['island'] },
  { prefix: 'núi', suffixEn: 'Mountain', duplicateSuffixes: ['mountain', 'mount'] },
  { prefix: 'đỉnh', suffixEn: 'Peak', duplicateSuffixes: ['peak'] },
  { prefix: 'đồi', suffixEn: 'Hill', duplicateSuffixes: ['hill', 'hills'] },
  { prefix: 'thác', suffixEn: 'Waterfall', duplicateSuffixes: ['waterfall', 'falls'] },
  { prefix: 'suối', suffixEn: 'Stream', duplicateSuffixes: ['stream', 'spring'] },
  { prefix: 'sông', suffixEn: 'River', duplicateSuffixes: ['river'] },
  { prefix: 'hang', suffixEn: 'Cave', duplicateSuffixes: ['cave', 'grotto'] },
  { prefix: 'động', suffixEn: 'Cave', duplicateSuffixes: ['cave', 'grotto'] },
  { prefix: 'đèo', suffixEn: 'Pass', duplicateSuffixes: ['pass'] },
  { prefix: 'mũi', suffixEn: 'Cape', duplicateSuffixes: ['cape'] },
  { prefix: 'rừng', suffixEn: 'Forest', duplicateSuffixes: ['forest'] },
  { prefix: 'vườn', suffixEn: 'Garden', duplicateSuffixes: ['garden', 'park'] },
  { prefix: 'chợ', suffixEn: 'Market', duplicateSuffixes: ['market'] },
  { prefix: 'cầu', suffixEn: 'Bridge', duplicateSuffixes: ['bridge'] },
  { prefix: 'làng', suffixEn: 'Village', duplicateSuffixes: ['village'] },
  { prefix: 'bản', suffixEn: 'Village', duplicateSuffixes: ['village'] },
  { prefix: 'cảng', suffixEn: 'Port', duplicateSuffixes: ['port', 'harbor'] },
  { prefix: 'bến', suffixEn: 'Wharf', duplicateSuffixes: ['wharf', 'pier'] },
  { prefix: 'dinh', suffixEn: 'Palace', duplicateSuffixes: ['palace'] },
];

const UPPERCASE_OR_DIGIT_START_RE = /^[\p{Lu}0-9]/u;
const SENTENCE_PUNCT_RE = /[.?!;\n]/;
const PROPER_NAME_BLOCK_PUNCT_RE = /[.?!;,:\n]/;
const SENTENCE_WORD_RE =
  /(?:^|\s)(?:là|được|nhưng|rất|không|những|các|giúp|khi|để|bạn|nhiều|đang|đã|sẽ|vừa|cũng|hoặc|nên|cần|với|cho|của|trong|tại|một|người|hôm nay|ngày mai|phù hợp)(?=\s|$)/i;

const VN_PROVINCES_ASCII = new Set([
  'an giang',
  'ba ria - vung tau',
  'ba ria vung tau',
  'bac giang',
  'bac kan',
  'bac lieu',
  'bac ninh',
  'ben tre',
  'binh dinh',
  'binh duong',
  'binh phuoc',
  'binh thuan',
  'ca mau',
  'can tho',
  'cao bang',
  'da nang',
  'dak lak',
  'dak nong',
  'dien bien',
  'dong nai',
  'dong thap',
  'gia lai',
  'ha giang',
  'ha nam',
  'ha noi',
  'hanoi',
  'ha tinh',
  'hai duong',
  'hai phong',
  'hau giang',
  'ho chi minh',
  'ho chi minh city',
  'tp. ho chi minh',
  'tp ho chi minh',
  'hoa binh',
  'hung yen',
  'khanh hoa',
  'kien giang',
  'kon tum',
  'lai chau',
  'lam dong',
  'lang son',
  'lao cai',
  'long an',
  'nam dinh',
  'nghe an',
  'ninh binh',
  'ninh thuan',
  'phu tho',
  'phu yen',
  'quang binh',
  'quang nam',
  'quang ngai',
  'quang ninh',
  'quang tri',
  'soc trang',
  'son la',
  'tay ninh',
  'thai binh',
  'thai nguyen',
  'thanh hoa',
  'thua thien hue',
  'hue',
  'tien giang',
  'tra vinh',
  'tuyen quang',
  'vinh long',
  'vinh phuc',
  'yen bai',
  'viet nam',
  'vietnam',
]);

const ADDRESS_START_RE =
  /^(?:khu vực trung tâm|trung tâm thành phố|số\s+\d|\d+[\w/-]*\s+(?:đường|phố|ngõ|hẻm|tổ|khu)|đường\s+|phố\s+|phường\s+|quận\s+|huyện\s+|xã\s+|thôn\s+|ấp\s+|tổ\s+)/i;

function formatAddressSegment(raw: string): string {
  const seg = raw.trim();
  if (!seg) return '';
  const lower = seg.toLowerCase();
  if (lower === 'khu vực trung tâm') return 'Central area';
  if (lower === 'trung tâm thành phố') return 'City center';

  const exc = FAMOUS_PLACE_EXCEPTIONS[normalizeLookupKey(seg)];
  if (exc) return exc;

  let m: RegExpMatchArray | null;
  if ((m = seg.match(/^(\d+[\w/-]*)\s+(?:đường|phố)\s+(.+)$/i))) {
    const rest = stripVietnameseDiacritics(m[2].trim());
    return `${m[1]} ${rest} St`;
  }
  if ((m = seg.match(/^(?:đường|phố)\s+(.+)$/i))) {
    const rest = stripVietnameseDiacritics(m[1].trim());
    return /\b(?:st|street|rd|road|ave)\b$/i.test(rest) ? rest : `${rest} St`;
  }
  if ((m = seg.match(/^phường\s+(\d+)$/i))) {
    return `Ward ${m[1]}`;
  }
  if ((m = seg.match(/^phường\s+(.+)$/i))) {
    return `${stripVietnameseDiacritics(m[1].trim())} Ward`;
  }
  if ((m = seg.match(/^quận\s+(\d+)$/i))) {
    return `District ${m[1]}`;
  }
  if ((m = seg.match(/^quận\s+(.+)$/i))) {
    return `${stripVietnameseDiacritics(m[1].trim())} District`;
  }
  if ((m = seg.match(/^huyện\s+(.+)$/i))) {
    return `${stripVietnameseDiacritics(m[1].trim())} District`;
  }
  if ((m = seg.match(/^xã\s+(.+)$/i))) {
    return `${stripVietnameseDiacritics(m[1].trim())} Commune`;
  }
  if ((m = seg.match(/^thôn\s+(\d+)$/i))) {
    return `Hamlet ${m[1]}`;
  }
  if ((m = seg.match(/^(?:thành phố|tp\.?)\s+(.+)$/i))) {
    const cityRaw = m[1].trim();
    return (
      FAMOUS_PLACE_EXCEPTIONS[normalizeLookupKey(cityRaw)] ?? stripVietnameseDiacritics(cityRaw)
    );
  }
  if ((m = seg.match(/^tỉnh\s+(.+)$/i))) {
    const provRaw = m[1].trim();
    return (
      FAMOUS_PLACE_EXCEPTIONS[normalizeLookupKey(provRaw)] ?? stripVietnameseDiacritics(provRaw)
    );
  }
  return stripVietnameseDiacritics(seg);
}

/**
 * Nhận diện và chuẩn hóa địa chỉ Việt Nam dạng phân tách bằng dấu phẩy (VD: "575 Đường Điện Biên Phủ, Đà Nẵng",
 * "Cá Koi, Thôn 9, Thạch Thất, Hà Nội", "Khu vực trung tâm, Quảng Ninh").
 */
export function translateAddressViToEn(input: string): string | null {
  const normalized = input.replace(/\s+/g, ' ').trim();
  if (!normalized || !normalized.includes(',') || normalized.length > 140) return null;
  if (SENTENCE_PUNCT_RE.test(normalized)) return null;

  const parts = normalized
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length < 2) return null;

  const lastAscii = stripVietnameseDiacritics(parts[parts.length - 1])
    .toLowerCase()
    .replace(/^(?:tinh|thanh pho|tp\.?)\s+/, '');
  const looksLikeAddress = VN_PROVINCES_ASCII.has(lastAscii) || ADDRESS_START_RE.test(normalized);
  if (!looksLikeAddress) return null;

  return parts.map(formatAddressSegment).join(', ');
}

function isLikelyShortProperName(core: string): boolean {
  if (!core || core.length > 70 || PROPER_NAME_BLOCK_PUNCT_RE.test(core)) return false;
  const words = core.split(/\s+/).filter((w) => /[A-Za-zÀ-ỹ0-9]/.test(w));
  if (words.length === 0 || words.length > 9) return false;
  if (SENTENCE_WORD_RE.test(core)) return false;
  if (words.length >= 2) {
    // Tên riêng tiếng Việt luôn viết hoa các từ chính (VD: "Đồng Tiến Bakery - 161 Hải Phòng");
    // cụm mô tả thường chỉ viết hoa chữ đầu (VD: "Miễn phí tham quan") → trả false để API dịch sang tiếng Anh.
    const capCount = words.filter((w) => UPPERCASE_OR_DIGIT_START_RE.test(w)).length;
    if (capCount / words.length < 0.6) return false;
  }
  return true;
}

function applyPrefixInversion(core: string): string | null {
  // Không đảo các câu văn dài hoặc có dấu chấm câu
  if (core.length > 90 || PROPER_NAME_BLOCK_PUNCT_RE.test(core)) return null;

  const lower = core.toLowerCase();
  for (const rule of PLACE_PREFIX_RULES) {
    const prefixWithSpace = `${rule.prefix} `;
    if (!lower.startsWith(prefixWithSpace)) continue;

    const remainder = core.slice(prefixWithSpace.length).trim();
    if (!remainder) continue;

    // Bảo vệ câu UI thường (VD: "Hồ sơ của tôi", "Đảo ngược", "Bản đồ vệ tinh"):
    // phần tên riêng theo sau tiền tố phải bắt đầu bằng chữ hoa hoặc chữ số.
    if (!UPPERCASE_OR_DIGIT_START_RE.test(remainder)) continue;

    const asciiRemainder = stripVietnameseDiacritics(remainder);
    const lowerRemainder = asciiRemainder.toLowerCase();
    const dupes = rule.duplicateSuffixes ?? [rule.suffixEn.toLowerCase()];
    if (dupes.some((s) => lowerRemainder.endsWith(` ${s}`) || lowerRemainder === s)) {
      return asciiRemainder;
    }

    return `${asciiRemainder} ${rule.suffixEn}`;
  }

  return null;
}

/**
 * Thử chuẩn hóa địa chỉ / tên địa điểm / tên riêng ngắn tiếng Việt sang tiếng Anh:
 * Trả về `null` nếu đây là câu văn, mô tả, nhận xét để chuyển sang API dịch tự động.
 */
export function tryTranslatePlaceNameViToEn(input: string): string | null {
  const normalized = input.replace(/\s+/g, ' ').trim();
  if (!normalized) return null;

  // Địa chỉ phân tách dấu phẩy kết thúc bằng tỉnh/thành hoặc bắt đầu bằng đơn vị hành chính
  if (normalized.includes(',')) {
    const addr = translateAddressViToEn(normalized);
    if (addr) return addr;
  }

  // Tách hậu tố trong ngoặc đơn nếu có, VD: "Chùa Hương (Hà Nội)" → "Huong Pagoda (Ha Noi)"
  let core = normalized;
  let parenSuffix = '';
  const parenMatch = normalized.match(/^(.+?)\s*\(([^()]+)\)$/);
  if (parenMatch) {
    core = parenMatch[1].trim();
    const innerRaw = parenMatch[2].trim();
    const innerKey = normalizeLookupKey(innerRaw);
    const innerEn = FAMOUS_PLACE_EXCEPTIONS[innerKey] ?? stripVietnameseDiacritics(innerRaw);
    parenSuffix = ` (${innerEn})`;
  }

  // Lớp 1: Từ điển ngoại lệ (thử cả chuỗi đầy đủ trước, sau đó thử phần lõi trước ngoặc)
  const fullException = FAMOUS_PLACE_EXCEPTIONS[normalizeLookupKey(normalized)];
  if (fullException) return fullException;

  const coreException = FAMOUS_PLACE_EXCEPTIONS[normalizeLookupKey(core)];
  if (coreException) return `${coreException}${parenSuffix}`;

  // Lớp 2: Quy tắc đảo tiền tố địa danh
  const inverted = applyPrefixInversion(core);
  if (inverted) return `${inverted}${parenSuffix}`;

  // Lớp 3: Chỉ fallback bỏ dấu khi là tên riêng ngắn; câu văn / mô tả trả null để dịch ngữ nghĩa
  if (isLikelyShortProperName(core)) {
    return stripVietnameseDiacritics(input);
  }
  return null;
}

/**
 * Chuẩn hóa tên địa điểm tiếng Việt sang tiếng Anh (dùng khi caller chắc chắn đây là tên địa điểm).
 */
export function translatePlaceNameViToEn(input: string): string {
  return tryTranslatePlaceNameViToEn(input) ?? stripVietnameseDiacritics(input);
}
