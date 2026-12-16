// 매일성경(성서유니온) 공식 팟캐스트 목록에서 날짜별 '본문 주소'만 꺼내 qt.json 에 모음.
// 제목·해설은 가져오지 않음. GitHub Actions 가 정해진 시간마다 실행.
import fs from 'node:fs';
import { LOOKUP_URL, LOOKUP_URL_SHORT, parseEpisodes, mergeItems, cleanItems } from './qt-parse.mjs';

const FILE = new URL('./qt.json', import.meta.url);
const FETCH_TIMEOUT_MS = 20000;

async function fetchItems(url) {
  const res = await fetch(url, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
  if (!res.ok) throw new Error(`lookup ${res.status}`);
  const items = parseEpisodes(await res.json());
  if (!items.length) throw new Error('no episodes');
  return items;
}

async function fetchList() {
  try { return await fetchItems(LOOKUP_URL); }
  catch (first) {
    console.error('big list failed:', first.message);
    return await fetchItems(LOOKUP_URL_SHORT);
  }
}

function readOld() {
  if (!fs.existsSync(FILE)) return [];
  try { return cleanItems(JSON.parse(fs.readFileSync(FILE, 'utf8')).items); }
  catch { return []; }
}

const old = readOld();
const items = mergeItems(old, await fetchList());
if (JSON.stringify(items) === JSON.stringify(old)) {
  console.error('no change');
} else {
  fs.writeFileSync(FILE, JSON.stringify({ updated: new Date().toISOString(), items }, null, 1) + '\n');
  console.error('updated, last:', items[items.length - 1].date);
}
