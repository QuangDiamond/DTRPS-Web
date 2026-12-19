export type NavVoiceLang = 'vi' | 'en';

/** Bỏ dấu tiếng Việt để giọng đọc tiếng Anh phát âm tên đường/địa danh tự nhiên hơn */
function stripDiacritics(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D');
}

const NAV_PHRASE_RULES: [RegExp, string][] = [
  [/\bTiếp tục đi tới\b/gi, 'Continue to'],
  [/\bBạn đã đến đích\b/gi, 'You have arrived at your destination'],
  [/\bĐiểm đến ở bên phải\b/gi, 'Your destination is on the right'],
  [/\bĐiểm đến ở bên trái\b/gi, 'Your destination is on the left'],
  [/\bĐiểm đến ở phía trước\b/gi, 'Your destination is ahead'],
  [/\bTrong\s+(\d+(?:[.,]\d+)?)\s*(?:ki lô mét|km)\b/gi, 'In $1 kilometers'],
  [/\bTrong\s+(\d+)\s*(?:mét|m)\b/gi, 'In $1 meters'],
  [/\bCòn\s+(\d+(?:[.,]\d+)?)\s*(?:ki lô mét|km)\b/gi, '$1 kilometers remaining'],
  [/\bCòn\s+(\d+)\s*(?:mét|m)\b/gi, '$1 meters remaining'],
  [/\bRẽ ngoặt sang phải\b/gi, 'Make a sharp right'],
  [/\bRẽ ngoặt sang trái\b/gi, 'Make a sharp left'],
  [/\bChếch sang phải\b/gi, 'Keep right'],
  [/\bChếch sang trái\b/gi, 'Keep left'],
  [/\bĐi về bên phải\b/gi, 'Keep right'],
  [/\bĐi về bên trái\b/gi, 'Keep left'],
  [/\bRẽ phải\b/gi, 'Turn right'],
  [/\bRẽ trái\b/gi, 'Turn left'],
  [/\bQuay đầu\b/gi, 'Make a U-turn'],
  [/\bĐi thẳng\b/gi, 'Continue straight'],
  [/\bTiếp tục đi thẳng\b/gi, 'Continue straight'],
  [/\bTiếp tục trên\b/gi, 'Continue on'],
  [/\bTiếp tục theo\b/gi, 'Continue along'],
  [/\bĐi về hướng Đông Bắc\b/gi, 'Head northeast'],
  [/\bĐi về hướng Tây Bắc\b/gi, 'Head northwest'],
  [/\bĐi về hướng Đông Nam\b/gi, 'Head southeast'],
  [/\bĐi về hướng Tây Nam\b/gi, 'Head southwest'],
  [/\bĐi về hướng Bắc\b/gi, 'Head north'],
  [/\bĐi về hướng Nam\b/gi, 'Head south'],
  [/\bĐi về hướng Đông\b/gi, 'Head east'],
  [/\bĐi về hướng Tây\b/gi, 'Head west'],
  [/\bVào vòng xuyến\b/gi, 'Enter the roundabout'],
  [/\bTại vòng xuyến\b/gi, 'At the roundabout'],
  [/\bRa khỏi vòng xuyến\b/gi, 'Exit the roundabout'],
  [/\blối ra thứ\s*(\d+)\b/gi, 'take exit $1'],
  [/\btại ngã tư\b/gi, 'at the intersection'],
  [/\btại ngã ba\b/gi, 'at the junction'],
  [/\bvào đường\b/gi, 'onto'],
  [/\bvào phố\b/gi, 'onto'],
  [/\bvào\b/gi, 'onto'],
  [/\btrên đường\b/gi, 'on'],
  [/\btrên\b/gi, 'on'],
  [/\btheo hướng\b/gi, 'toward'],
  [/\bvề phía\b/gi, 'toward'],
  [/\bQuốc lộ\b/gi, 'National Highway'],
  [/\bCao tốc\b/gi, 'Expressway'],
  [/\bCầu vượt\b/gi, 'Overpass'],
  [/(\d+)\s*phẩy\s*(\d+)/gi, '$1.$2'],
];

/** Dịch nhanh câu chỉ đường Goong (tiếng Việt) sang tiếng Anh tự nhiên để đọc TTS */
export function translateNavSpeechToEn(text: string): string {
  let out = text.trim();
  if (!out) return '';
  for (const [pattern, replacement] of NAV_PHRASE_RULES) {
    out = out.replace(pattern, replacement);
  }
  return stripDiacritics(out).replace(/\s+/g, ' ').trim();
}

/** Tạo câu đọc chỉ đường theo ngôn ngữ đang chọn (VI hoặc EN) */
export function buildStepSpeech(
  instruction: string,
  distanceMeters: number,
  lang: NavVoiceLang = 'vi',
): string {
  const clean = instruction.trim();
  if (!clean) return '';
  if (lang === 'en') {
    const enInstr = translateNavSpeechToEn(clean);
    if (distanceMeters >= 1000) {
      const km = (distanceMeters / 1000).toFixed(1);
      return `In ${km} kilometers, ${enInstr}`;
    }
    if (distanceMeters >= 30) {
      const rounded = Math.round(distanceMeters / 10) * 10;
      return `In ${rounded} meters, ${enInstr}`;
    }
    return enInstr;
  }
  if (distanceMeters >= 1000) {
    const km = (distanceMeters / 1000).toFixed(1).replace('.', ' phẩy ');
    return `Trong ${km} ki lô mét, ${clean}`;
  }
  if (distanceMeters >= 30) {
    const rounded = Math.round(distanceMeters / 10) * 10;
    return `Trong ${rounded} mét, ${clean}`;
  }
  return clean;
}

function pickBestVoice(lang: NavVoiceLang): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;
  const prefix = lang === 'en' ? 'en' : 'vi';
  const exact = lang === 'en' ? 'en-us' : 'vi-vn';
  const matching = voices.filter((voice) => voice.lang.toLowerCase().startsWith(prefix));
  if (!matching.length) return null;
  return (
    matching.find(
      (voice) => voice.lang.toLowerCase() === exact && /google|microsoft|natural/i.test(voice.name),
    ) ??
    matching.find((voice) => voice.lang.toLowerCase() === exact) ??
    matching[0]
  );
}

let activeAudio: HTMLAudioElement | null = null;

function stopActiveAudio(): void {
  if (!activeAudio) return;
  try {
    activeAudio.pause();
    activeAudio.currentTime = 0;
  } catch {
    // Bỏ qua
  }
  activeAudio = null;
}

/**
 * Fallback phát giọng tiếng Việt chuẩn trên Chrome Windows (khi máy chưa cài voice `vi-VN`
 * trong Windows Speech nên Web Speech API bị đọc ngọng bằng giọng tiếng Anh).
 */
function playGoogleTtsFallback(text: string, lang: NavVoiceLang, onError: () => void): void {
  stopActiveAudio();
  const clipped = text.slice(0, 190);
  const url = `https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=${lang}&q=${encodeURIComponent(clipped)}`;
  const audio = new Audio(url);
  audio.playbackRate = 1.05;
  activeAudio = audio;
  audio.onerror = () => {
    if (activeAudio === audio) activeAudio = null;
    onError();
  };
  audio.onended = () => {
    if (activeAudio === audio) activeAudio = null;
  };
  void audio.play().catch(() => {
    if (activeAudio === audio) activeAudio = null;
    onError();
  });
}

function speakWithBrowserSynthesis(
  spoken: string,
  lang: NavVoiceLang,
  voice: SpeechSynthesisVoice | null,
): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(spoken);
    utterance.lang = lang === 'en' ? 'en-US' : 'vi-VN';
    if (voice) utterance.voice = voice;
    utterance.rate = lang === 'en' ? 1.0 : 1.05;
    window.speechSynthesis.speak(utterance);
  } catch {
    // Bỏ qua nếu trình duyệt chặn speechSynthesis
  }
}

/** Đọc chỉ đường song ngữ VI/EN (ưu tiên voice khớp ngôn ngữ; tự dùng Google TTS nếu thiếu voice VI) */
export function speakNavigation(text: string, lang: NavVoiceLang = 'vi'): void {
  if (typeof window === 'undefined' || !text.trim()) return;
  const spoken = lang === 'en' ? translateNavSpeechToEn(text) : text.trim();
  if (!spoken) return;

  stopWebSpeech();

  const voice = pickBestVoice(lang);
  if (voice) {
    speakWithBrowserSynthesis(spoken, lang, voice);
    return;
  }

  // Máy Windows/Chrome không có sẵn voice tiếng Việt → phát audio tiếng Việt chuẩn thay vì đọc ngọng bằng giọng Anh
  if (lang === 'vi') {
    playGoogleTtsFallback(spoken, 'vi', () => speakWithBrowserSynthesis(spoken, 'vi', null));
    return;
  }

  speakWithBrowserSynthesis(spoken, lang, null);
}

/** Tương thích ngược: gọi đọc tiếng Việt */
export function speakWebVi(text: string): void {
  speakNavigation(text, 'vi');
}

/** Dừng đọc ngay (tắt loa, thoát dẫn đường, rời trang). */
export function stopWebSpeech(): void {
  stopActiveAudio();
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Bỏ qua
  }
}
