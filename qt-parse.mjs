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

// ---------- 대비책: 매일성경 홈페이지 (팟캐스트 목록이 늦게 올라오는 날) ----------
// 성서유니온 홈페이지 '오늘의 묵상'이 날짜별로 내주는 정보에서 '본문 주소'(책·장·절)만 읽음.
// 묵상 제목·해설·질문은 성서유니온 저작물이라 읽지도 보관하지도 않음.
// 브라우저인 척하지 않고 아래 이름을 그대로 밝히며, 빠진 날짜만 하루 한두 번 물어봄.
export const SU_URL = 'https://sum.su.or.kr:8888/Ajax/Bible/BodyMatterDetail';
export const SU_AGENT = 'church-bible-qt/1.0 (reads the daily passage reference only)';
const SU_BOOKS = { 창세기: '창', 출애굽기: '출', 레위기: '레', 민수기: '민', 신명기: '신', 여호수아: '수', 사사기: '삿', 룻기: '룻', 사무엘상: '삼상', 사무엘하: '삼하',
  열왕기상: '왕상', 열왕기하: '왕하', 역대상: '대상', 역대하: '대하', 에스라: '스', 느헤미야: '느', 에스더: '에', 욥기: '욥', 시편: '시', 잠언: '잠', 전도서: '전', 아가: '아',
  이사야: '사', 예레미야: '렘', 예레미야애가: '애', 에스겔: '겔', 다니엘: '단', 호세아: '호', 요엘: '욜', 아모스: '암', 오바댜: '옵', 요나: '욘', 미가: '미', 나훔: '나',
  하박국: '합', 스바냐: '습', 학개: '학', 스가랴: '슥', 말라기: '말', 마태복음: '마', 마가복음: '막', 누가복음: '눅', 요한복음: '요', 사도행전: '행', 로마서: '롬',
  고린도전서: '고전', 고린도후서: '고후', 갈라디아서: '갈', 에베소서: '엡', 빌립보서: '빌', 골로새서: '골', 데살로니가전서: '살전', 데살로니가후서: '살후',
  디모데전서: '딤전', 디모데후서: '딤후', 디도서: '딛', 빌레몬서: '몬', 히브리서: '히', 야고보서: '약', 베드로전서: '벧전', 베드로후서: '벧후',
  요한일서: '요일', 요한이서: '요이', 요한삼서: '요삼', 유다서: '유', 요한계시록: '계' };

// 홈페이지 응답 한 건 → { date, ref } (물어본 날짜와 다르거나 알아볼 수 없으면 null — 틀린 본문을 넣느니 비워 둠)
export function parseSuDay(json, date) {
  if (!json || json.Base_de !== date || typeof json.Bible_name !== 'string' || typeof json.Bible_chapter !== 'string') return null;
  const book = SU_BOOKS[json.Bible_name.replace(/\(.*$/, '').trim()];
  if (!book) return null;
  const ref = normalizeRef(book + ' ' + json.Bible_chapter);
  return REF_OK.test(ref) ? { date, ref } : null;
}

// 목록에 없는 오늘·내일 날짜
export function missingDates(items, now = Date.now()) {
  const have = new Set((Array.isArray(items) ? items : []).map(i => i.date));
  return [kstDate(now), kstDate(now, 1)].filter(d => !have.has(d));
}

// 빠진 날짜를 홈페이지에 물어 받은 것만 돌려줌. 실패한 날짜는 건너뜀 (다음 실행 때 다시). onFail(날짜, 이유)로 이유를 알림
export async function fetchSuDays(dates, timeoutMs = 15000, onFail = () => {}) {
  const out = [];
  for (const date of dates) {
    try {
      const res = await fetch(SU_URL, { method: 'POST', signal: AbortSignal.timeout(timeoutMs),
        headers: { 'Content-Type': 'application/json; charset=utf-8', Accept: 'application/json', 'User-Agent': SU_AGENT },
        body: JSON.stringify({ qt_ty: 'QT1', Base_de: date }) });
      if (!res.ok) { onFail(date, 'http ' + res.status); continue; }
      const item = parseSuDay(await res.json(), date);
      if (item) out.push(item); else onFail(date, '알아볼 수 없는 답');
    } catch (e) { onFail(date, String(e && (e.cause && e.cause.code || e.name || e.message))); }
  }
  return out;
}

// 바깥에서 받은 목록(JSON)에서 형식이 맞는 것만 남김: [{ date: 'YYYY-MM-DD', ref: '사 47:1-15' }]
export function cleanItems(list) {
  return (Array.isArray(list) ? list : [])
    .filter(i => i && typeof i.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(i.date) && typeof i.ref === 'string' && REF_OK.test(i.ref))
    .map(i => ({ date: i.date, ref: i.ref }));
}
