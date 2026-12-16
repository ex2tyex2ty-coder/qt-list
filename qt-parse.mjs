// 매일성경(성서유니온) 오늘의 QT '본문 주소' 읽기
//
// 출처: 성서유니온이 직접 올리는 공식 팟캐스트 '매일성경_성서유니온'의 에피소드 제목.
//   예) "[매일성경] 12/08 보좌에서 티끌로(사 47:1 - 47:15)"
// 애플 팟캐스트 공개 조회 API(iTunes Lookup)로 목록을 받아 '날짜'와 '본문 주소'만 꺼냄.
// 제목(묵상 제목)·해설은 성서유니온 저작물이라 가져오지 않음.

export const PODCAST_ID = 1400669736; // 매일성경_성서유니온 · (사)한국성서유니온선교회
const lookupUrl = (limit) => `https://itunes.apple.com/lookup?id=${PODCAST_ID}&country=kr&entity=podcastEpisode&limit=${limit}`;
export const LOOKUP_URL = lookupUrl(60);
// 큰 목록이 실패할 때 쓰는 작은 목록 (한국어·중국어가 하루에 하나씩이라 20개면 열흘치)
export const LOOKUP_URL_SHORT = lookupUrl(20);

const TITLE = /^\[매일성경\]\s*(\d{1,2})\s*\/\s*(\d{1,2})\b.*\(([^()]*\d+\s*:\s*\d+[^()]*)\)\s*$/;
const REF_OK = /^[가-힣0-9]{1,8}[ ]\d{1,3}:\d{1,3}(-\d{1,3}(:\d{1,3})?)?$/;

// 한국 시간 기준 연·월
function kstYearMonth(iso) {
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return null;
  const d = new Date(t + 9 * 3600 * 1000);
  return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1 };
}

// "사 47:1 - 47:15" → "사 47:1-15",  "롬 8:38 - 9:2" → "롬 8:38-9:2"
export function normalizeRef(s) {
  let ref = String(s).replace(/\s*-\s*/g, '-').replace(/\s*:\s*/g, ':').replace(/\s+/g, ' ').trim();
  const m = ref.match(/^(\S+) (\d+):(\d+)-(\d+):(\d+)$/);
  if (m && m[2] === m[4]) ref = `${m[1]} ${m[2]}:${m[3]}-${m[5]}`;
  return ref;
}

// iTunes Lookup 응답 → [{ date: 'YYYY-MM-DD', ref: '사 47:1-15' }] (날짜순)
export function parseEpisodes(json) {
  const byDate = new Map();
  for (const r of (json && Array.isArray(json.results)) ? json.results : []) {
    if (!r || r.wrapperType !== 'podcastEpisode' || typeof r.trackName !== 'string') continue;
    const m = r.trackName.trim().match(TITLE);
    if (!m) continue;
    const mon = +m[1], day = +m[2];
    if (mon < 1 || mon > 12 || day < 1 || day > 31) continue;
    const rel = kstYearMonth(r.releaseDate);
    if (!rel) continue;
    // 제목에는 월/일만 있으므로 올린 날의 연도를 쓰고, 연말·연초를 넘나들면 보정
    let y = rel.y;
    if (mon < rel.m - 6) y += 1; else if (mon > rel.m + 6) y -= 1;
    const ref = normalizeRef(m[3]);
    if (!REF_OK.test(ref)) continue;
    const date = `${y}-${String(mon).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    if (!byDate.has(date)) byDate.set(date, { date, ref });
  }
  return [...byDate.values()].sort((a, b) => (a.date < b.date ? -1 : 1));
}

const KEEP_DAYS = 60;   // 보관하는 날짜 수

// 지난 목록에 새 목록을 덮어 합침 (작은 목록만 받아도 지난 날짜가 사라지지 않도록)
export function mergeItems(oldItems, newItems) {
  const byDate = new Map();
  for (const it of [...(Array.isArray(oldItems) ? oldItems : []), ...newItems]) byDate.set(it.date, it);
  return [...byDate.values()].sort((a, b) => (a.date < b.date ? -1 : 1)).slice(-KEEP_DAYS);
}

// 한국 시간 기준 날짜 'YYYY-MM-DD' (addDays: 며칠 뒤)
export function kstDate(now = Date.now(), addDays = 0) {
  return new Date(now + 9 * 3600 * 1000 + addDays * 86400 * 1000).toISOString().slice(0, 10);
}

// 보관된 목록 점검: 오늘 본문이 없으면 'missing-today', 내일 본문(보통 하루 먼저 올라옴)이 없으면 'missing-tomorrow', 아니면 'ok'
export function checkList(body, now = Date.now()) {
  const dates = new Set((body && Array.isArray(body.items) ? body.items : []).map(i => i.date));
  if (!dates.has(kstDate(now))) return 'missing-today';
  if (!dates.has(kstDate(now, 1))) return 'missing-tomorrow';
  return 'ok';
}

// 바깥에서 받은 목록(JSON)에서 형식이 맞는 것만 남김: [{ date: 'YYYY-MM-DD', ref: '사 47:1-15' }]
export function cleanItems(list) {
  return (Array.isArray(list) ? list : [])
    .filter(i => i && typeof i.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(i.date) && typeof i.ref === 'string' && REF_OK.test(i.ref))
    .map(i => ({ date: i.date, ref: i.ref }));
}
