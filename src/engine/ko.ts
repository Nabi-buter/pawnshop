// Korean text helpers: proper particles instead of "을(를)", and natural night ordinals.

const DIGIT_JONG = [true, true, false, true, false, false, true, true, true, false]; // 영 일 이 삼 사 오 육 칠 팔 구
const DIGIT_RIEUL = [false, true, false, false, false, false, false, true, true, false];

function tail(word: string): { jong: boolean; rieul: boolean } {
  const chars = [...word.replace(/<[^>]*>/g, '')];
  for (let i = chars.length - 1; i >= 0; i--) {
    const ch = chars[i];
    const c = ch.charCodeAt(0);
    if (c >= 0xac00 && c <= 0xd7a3) {
      const j = (c - 0xac00) % 28;
      return { jong: j !== 0, rieul: j === 8 };
    }
    if (ch >= '0' && ch <= '9') return { jong: DIGIT_JONG[+ch], rieul: DIGIT_RIEUL[+ch] };
    if (/[a-z]/i.test(ch)) return { jong: /[lmnr]/i.test(ch), rieul: /[lr]/i.test(ch) };
    // skip closing quotes, brackets and punctuation
  }
  return { jong: false, rieul: false };
}

type Pair = '을/를' | '이/가' | '은/는' | '과/와' | '으로/로' | '이다/다' | '아/야' | '이라/라';

/** word + the right particle, e.g. j('시계', '을/를') → '시계를' */
export function j(word: string, pair: Pair): string {
  const t = tail(word);
  const [a, b] = pair.split('/');
  if (pair === '으로/로') return word + (t.jong && !t.rieul ? a : b);
  return word + (t.jong ? a : b);
}

const ORD_UNIT = ['', '첫', '둘', '셋', '넷', '다섯', '여섯', '일곱', '여덟', '아홉'];
const ORD_UNIT_T = ['', '한', '두', '셋', '넷', '다섯', '여섯', '일곱', '여덟', '아홉'];
const ORD_TEN = ['', '열', '스물', '서른', '마흔', '쉰', '예순', '일흔', '여든', '아흔'];

/** 1 → '첫째', 12 → '열두째', 20 → '스무째' */
export function ordinal(n: number): string {
  if (n <= 0 || n >= 100) return `${n}번째`;
  const t = Math.floor(n / 10),
    u = n % 10;
  if (!t) return ORD_UNIT[u] + '째';
  if (!u) return (t === 2 ? '스무' : ORD_TEN[t]) + '째';
  return ORD_TEN[t] + ORD_UNIT_T[u] + '째';
}

/** '셋째 밤' */
export const nightName = (n: number) => `${ordinal(n)} 밤`;

/** 1,234 */
export const num = (n: number) => Math.round(n).toLocaleString('ko-KR');
