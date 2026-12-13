import {
  PERSIAN_LEXICON,
  PERSIAN_WORD_SET,
  type WordCategory,
  canFormWord,
  normalizePersian,
  splitPersianLetters,
  toPersianDigits,
} from './persianLexicon.ts';

export type DifficultyLabel = 'خیلی ساده' | 'ساده' | 'متوسط' | 'چالش‌برانگیز' | 'استادانه';

export interface LevelDefinition {
  id: number;
  chapterId: number;
  letters: string[];
  answers: string[];
  answerLengths: number[];
  bonusWords: string[];
  difficulty: DifficultyLabel;
  difficultyScore: number;
  rewardCoins: number;
  category: WordCategory;
  source: 'curated' | 'generated' | 'pack';
}

export interface ChapterDefinition {
  id: number;
  title: string;
  subtitle: string;
  category: WordCategory;
  startLevel: number;
  endLevel: number;
  accentColor: string;
}

export interface LevelPackChunk {
  packId: string;
  levels: LevelDefinition[];
}

export const TOTAL_LEVELS = 5000;

export const CHAPTERS: ChapterDefinition[] = [
  {
    id: 1,
    title: 'سرزمین واژه‌ها',
    subtitle: 'آغاز سفر با واژه‌های آشنا و شیرین فارسی',
    category: 'general',
    startLevel: 1,
    endLevel: 200,
    accentColor: '#0FA3B1',
  },
  {
    id: 2,
    title: 'باغ طبیعت',
    subtitle: 'گل‌ها، فصل‌ها، پرندگان و زیبایی‌های ایران',
    category: 'nature',
    startLevel: 201,
    endLevel: 1000,
    accentColor: '#16A34A',
  },
  {
    id: 3,
    title: 'شهرهای ایران',
    subtitle: 'سفر به دیارهای کهن و سرزمین‌های پرآوازه',
    category: 'cities',
    startLevel: 1001,
    endLevel: 2000,
    accentColor: '#0284C7',
  },
  {
    id: 4,
    title: 'گنجینه تاریخ',
    subtitle: 'ادبیات، فرهنگ، هنر و حکمت ایران‌زمین',
    category: 'history',
    startLevel: 2001,
    endLevel: 3500,
    accentColor: '#D97706',
  },
  {
    id: 5,
    title: 'دنیای خوراکی‌ها',
    subtitle: 'میوه‌ها، ادویه‌ها و خوراک‌های اصیل ایرانی',
    category: 'food',
    startLevel: 3501,
    endLevel: 5000,
    accentColor: '#E11D48',
  },
];

// Fast 32-bit character presence mask for O(1) dictionary pre-filtering
const PERSIAN_ALPHABET_INDEX = new Map<string, number>();
const CORE_CHARS = Array.from('ابپتثجچحخدذرزژسشصضطظعغفقکگلمنوهی');
CORE_CHARS.forEach((ch, idx) => PERSIAN_ALPHABET_INDEX.set(ch, idx));

function computeBitmask(normalized: string): number {
  let mask = 0;
  for (const ch of normalized) {
    const bit = PERSIAN_ALPHABET_INDEX.get(ch);
    if (bit !== undefined) {
      mask |= 1 << bit;
    }
  }
  return mask;
}

interface IndexedLexiconWord {
  word: string;
  normalized: string;
  length: number;
  tier: 1 | 2 | 3 | 4 | 5;
  category: WordCategory;
  mask: number;
  counts: Map<string, number>;
}

function buildCharCounts(normalized: string): Map<string, number> {
  const m = new Map<string, number>();
  for (const ch of normalized) {
    m.set(ch, (m.get(ch) ?? 0) + 1);
  }
  return m;
}

const INDEXED_WORDS: IndexedLexiconWord[] = PERSIAN_LEXICON.map((entry) => ({
  ...entry,
  mask: computeBitmask(entry.normalized),
  counts: buildCharCounts(entry.normalized),
}));

function findAllFormableWords(letters: string[]): IndexedLexiconWord[] {
  const normLetters = letters.map((l) => normalizePersian(l)).filter(Boolean);
  let wheelMask = 0;
  const wheelCounts = new Map<string, number>();
  for (const ch of normLetters) {
    const bit = PERSIAN_ALPHABET_INDEX.get(ch);
    if (bit !== undefined) wheelMask |= 1 << bit;
    wheelCounts.set(ch, (wheelCounts.get(ch) ?? 0) + 1);
  }

  const matches: IndexedLexiconWord[] = [];
  for (const entry of INDEXED_WORDS) {
    if (entry.length > normLetters.length) continue;
    if ((entry.mask & ~wheelMask) !== 0) continue;

    let ok = true;
    for (const [ch, needed] of entry.counts.entries()) {
      if ((wheelCounts.get(ch) ?? 0) < needed) {
        ok = false;
        break;
      }
    }
    if (ok) matches.push(entry);
  }
  return matches;
}

// Handcrafted opening levels (Levels 1-80): wholesome 3+ letter everyday Iranian words with generous spacing
interface CuratedSeed {
  letters: string[];
  answers: string[];
  category?: WordCategory;
}

// Handcrafted opening levels (Levels 1-60): smooth onboarding with crisp Iranian Persian words
const CURATED_SEEDS: CuratedSeed[] = [
  // Levels 1-5: 3-letter wheels (instant onboarding)
  { letters: ['گ', 'ل', 'د'], answers: ['گل', 'دل'], category: 'general' },
  { letters: ['م', 'ا', 'ر'], answers: ['مار', 'رام'], category: 'nature' },
  { letters: ['ن', 'ا', 'ب'], answers: ['آب', 'ناب', 'بان'], category: 'general' },
  { letters: ['ب', 'ا', 'د'], answers: ['آب', 'باد', 'ادب'], category: 'general' },
  { letters: ['ش', 'ا', 'ه', 'م'], answers: ['ماه', 'شاه', 'شام'], category: 'general' },
  // Levels 6-14: 4-5 letter wheels, 3-4 words
  { letters: ['ن', 'و', 'ر', 'ز'], answers: ['نور', 'روز', 'زور'], category: 'general' },
  { letters: ['ب', 'ه', 'ا', 'ر'], answers: ['ابر', 'بار', 'راه', 'بهار'], category: 'nature' },
  { letters: ['د', 'ر', 'ی', 'ا'], answers: ['یار', 'یاد', 'دیر', 'دریا'], category: 'nature' },
  { letters: ['س', 'ی', 'ب', 'ز', 'ه'], answers: ['سبز', 'سیب', 'سبزه'], category: 'nature' },
  { letters: ['ن', 'ا', 'ن', 'و', 'ا'], answers: ['نان', 'نوا', 'آوا', 'نانوا'], category: 'food' },
  { letters: ['ک', 'ت', 'ا', 'ب'], answers: ['تاب', 'باک', 'تاک', 'کتاب'], category: 'general' },
  { letters: ['گ', 'ل', 'ا', 'ب'], answers: ['گل', 'بال', 'گلاب'], category: 'food' },
  { letters: ['س', 'ا', 'ح', 'ل'], answers: ['حال', 'سال', 'ساحل'], category: 'nature' },
  { letters: ['خ', 'ا', 'ن', 'ه'], answers: ['خان', 'خانه'], category: 'general' },
  // Levels 15-36: 5-7 letter wheels, 4-6 words
  { letters: ['ا', 'ی', 'ر', 'ا', 'ن'], answers: ['انار', 'یار', 'نار', 'ایران'], category: 'cities' },
  { letters: ['ش', 'ی', 'ر', 'ا', 'ز'], answers: ['راز', 'شیر', 'زیر', 'شیراز'], category: 'cities' },
  { letters: ['پ', 'ا', 'ی', 'ی', 'ز'], answers: ['پای', 'پیاز', 'زیبا', 'پاییز'], category: 'nature' },
  { letters: ['ج', 'ن', 'گ', 'ل', 'ا'], answers: ['جنگ', 'لنگ', 'گنج', 'جنگل'], category: 'nature' },
  { letters: ['ب', 'ا', 'ر', 'ا', 'ن'], answers: ['ناب', 'انار', 'باران'], category: 'nature' },
  { letters: ['ک', 'ا', 'ش', 'ا', 'ن'], answers: ['کاه', 'شان', 'شانه', 'کاشان'], category: 'cities' },
  { letters: ['ا', 'ا', 'ب', 'ر', 'ش', 'م'], answers: ['آرام', 'آمار', 'بارش', 'مربا', 'آبشار'], category: 'nature' },
  { letters: ['ا', 'ت', 'س', 'م', 'ن', 'ی'], answers: ['تماس', 'ماست', 'نسیم', 'آستین', 'سینما'], category: 'general' },
  { letters: ['ا', 'ز', 'ش', 'پ', 'ک', 'ی'], answers: ['آشپز', 'پاکی', 'پزشک', 'پیاز', 'آشپزی'], category: 'food' },
  { letters: ['ا', 'د', 'ش', 'ن', 'و', 'ی'], answers: ['دانش', 'دنیا', 'شادی', 'شاید', 'آویشن'], category: 'nature' },
  { letters: ['ا', 'ب', 'د', 'ل', 'م', 'و', 'ی'], answers: ['امید', 'لیمو', 'مایل', 'یلدا', 'لوبیا', 'آبلیمو'], category: 'food' },
  { letters: ['ا', 'ا', 'ا', 'ب', 'د', 'م', 'ن'], answers: ['آباد', 'آبان', 'امان', 'دامن', 'بادام', 'آبادان'], category: 'cities' },
  { letters: ['ا', 'ا', 'ر', 'ش', 'ن', 'ک'], answers: ['آشنا', 'اراک', 'انار', 'شکار', 'کنار', 'کاشان'], category: 'general' },
  { letters: ['ا', 'ر', 'م', 'ه', 'ه', 'و', 'ی'], answers: ['امیر', 'رویا', 'ماهی', 'مهره', 'میوه', 'ارومیه'], category: 'cities' },
  { letters: ['ا', 'د', 'د', 'ر', 'ن', 'و'], answers: ['اردو', 'دارو', 'درود', 'درون', 'روان', 'اروند'], category: 'cities' },
  { letters: ['ا', 'د', 'د', 'ر', 'ه', 'ک', 'ی'], answers: ['اردک', 'دریا', 'دیار', 'دیده', 'کارد', 'ارکیده'], category: 'nature' },
  { letters: ['ا', 'ا', 'ت', 'خ', 'د', 'ر', 'ف'], answers: ['افرا', 'دختر', 'درخت', 'دفتر', 'فردا', 'افتخار'], category: 'general' },
  { letters: ['ا', 'ت', 'ز', 'ن', 'ه', 'گ', 'ی'], answers: ['آهنگ', 'آینه', 'تازه', 'نگاه', 'تازگی', 'انگیزه'], category: 'general' },
  { letters: ['خ', 'د', 'ر', 'ش', 'م', 'و', 'ی'], answers: ['خرید', 'خمیر', 'خورش', 'خویش', 'مدیر', 'خورشید'], category: 'nature' },
  { letters: ['ا', 'ح', 'خ', 'ش', 'ل', 'م', 'و'], answers: ['حلوا', 'شامل', 'شمال', 'لواش', 'خاموش', 'خوشحال'], category: 'general' },
  { letters: ['ا', 'د', 'س', 'ه', 'پ', 'ی'], answers: ['ساده', 'سایه', 'سپاه', 'سپید', 'پیدا', 'سپیده'], category: 'nature' },
  { letters: ['د', 'ر', 'س', 'ف', 'ه', 'و', 'ی'], answers: ['رسید', 'سرود', 'سفره', 'سفید', 'فرود', 'فردوسی'], category: 'history' },
  // Levels 37-60: Rich Iranian culture, nature, food & city themes
  { letters: ['ت', 'ه', 'ر', 'ا', 'ن'], answers: ['تار', 'نهر', 'راه', 'تنها', 'تهران'], category: 'cities' },
  { letters: ['گ', 'ل', 'س', 'ت', 'ا', 'ن'], answers: ['گل', 'سال', 'تنگ', 'سنگ', 'گلستان'], category: 'history' },
  { letters: ['ن', 'و', 'ر', 'و', 'ز'], answers: ['نور', 'روز', 'زور', 'نوروز'], category: 'history' },
  { letters: ['م', 'ه', 'ت', 'ا', 'ب'], answers: ['ماه', 'تاب', 'بام', 'مهتاب'], category: 'nature' },
  { letters: ['س', 'ت', 'ا', 'ر', 'ه'], answers: ['تار', 'راه', 'سرا', 'راست', 'ستاره'], category: 'nature' },
  { letters: ['پ', 'ر', 'و', 'ا', 'ن', 'ه'], answers: ['پارو', 'پناه', 'روان', 'پروانه'], category: 'nature' },
  { letters: ['ک', 'ب', 'و', 'ت', 'ر'], answers: ['تور', 'کوب', 'کویر', 'کبوتر'], category: 'nature' },
  { letters: ['ا', 'ص', 'ف', 'ه', 'ا', 'ن'], answers: ['صاف', 'صفا', 'فصل', 'اصفهان'], category: 'cities' },
  { letters: ['ت', 'ب', 'ر', 'ی', 'ز'], answers: ['تیر', 'تیز', 'زیر', 'بریز', 'تبریز'], category: 'cities' },
  { letters: ['م', 'ش', 'ه', 'د', 'ی'], answers: ['مهد', 'همه', 'شهد', 'شادی', 'مشهد'], category: 'cities' },
  { letters: ['ه', 'م', 'د', 'ا', 'ن'], answers: ['دام', 'ماه', 'نام', 'نامه', 'همدان'], category: 'cities' },
  { letters: ['ن', 'ی', 'ل', 'و', 'ف', 'ر'], answers: ['نور', 'فیل', 'نفر', 'فوری', 'نیلوفر'], category: 'nature' },
  { letters: ['ز', 'ع', 'ف', 'ر', 'ا', 'ن'], answers: ['راز', 'عزم', 'نار', 'آذر', 'زعفران'], category: 'food' },
  { letters: ['پ', 'س', 'ت', 'ه', 'ا'], answers: ['پاس', 'تپه', 'پست', 'سپاه', 'پسته'], category: 'food' },
  { letters: ['ا', 'ن', 'گ', 'و', 'ر'], answers: ['گاو', 'نور', 'گور', 'گران', 'انگور'], category: 'food' },
  { letters: ['ز', 'ر', 'د', 'ا', 'ل', 'و'], answers: ['زرد', 'دارو', 'آلو', 'دلاور', 'زردآلو'], category: 'food' },
  { letters: ['خ', 'ر', 'و', 'س', 'ا'], answers: ['سرخ', 'سرا', 'خسرو', 'سوار', 'خروس'], category: 'nature' },
  { letters: ['آ', 'ف', 'ت', 'ا', 'ب'], answers: ['آفت', 'تاب', 'آباد', 'آفتاب'], category: 'nature' },
  { letters: ['ل', 'ب', 'خ', 'ن', 'د'], answers: ['لب', 'دل', 'بند', 'بلند', 'لبخند'], category: 'general' },
  { letters: ['م', 'ه', 'ر', 'ب', 'ا', 'ن'], answers: ['مهر', 'بهار', 'برنا', 'مهربان'], category: 'general' },
  { letters: ['د', 'و', 'س', 'ت', 'ا', 'ن'], answers: ['دست', 'سوت', 'دوست', 'داستان', 'دوستان'], category: 'general' },
  { letters: ['ف', 'ر', 'ه', 'ن', 'گ'], answers: ['فر', 'نهر', 'رنگ', 'نفر', 'فرهنگ'], category: 'history' },
  { letters: ['س', 'ر', 'ز', 'م', 'ی', 'ن'], answers: ['مرز', 'زمین', 'نسیم', 'زرین', 'سرزمین'], category: 'general' },
  { letters: ['س', 'ی', 'م', 'ر', 'غ'], answers: ['سیر', 'سمیر', 'مرغ', 'سرم', 'سیمرغ'], category: 'history' },
];

// External pack registry for manually reviewed JSON level packs
const REGISTERED_PACK_LEVELS = new Map<number, LevelDefinition>();

export function registerLevelPack(pack: LevelPackChunk): number {
  let count = 0;
  for (const lvl of pack.levels) {
    const validAnswers = lvl.answers.filter(
      (ans) =>
        normalizePersian(ans).length >= 3 &&
        PERSIAN_WORD_SET.has(normalizePersian(ans)) &&
        canFormWord(ans, lvl.letters)
    );
    if (validAnswers.length >= 2) {
      REGISTERED_PACK_LEVELS.set(lvl.id, {
        ...lvl,
        answers: validAnswers,
        answerLengths: validAnswers.map((a) => splitPersianLetters(a).length),
        source: 'pack',
      });
      count += 1;
    }
  }
  return count;
}

export function getChapterForLevel(levelId: number): ChapterDefinition {
  const found = CHAPTERS.find((c) => levelId >= c.startLevel && levelId <= c.endLevel);
  return found ?? CHAPTERS[CHAPTERS.length - 1];
}

function getDifficultyForLevel(levelId: number): DifficultyLabel {
  if (levelId <= 40) return 'خیلی ساده';
  if (levelId <= 200) return 'ساده';
  if (levelId <= 700) return 'متوسط';
  if (levelId <= 1500) return 'چالش‌برانگیز';
  return 'استادانه';
}

function computeRewardCoins(levelId: number, answerCount: number): number {
  const chapter = getChapterForLevel(levelId);
  const base =
    chapter.id === 1 ? 10 :
    chapter.id === 2 ? 14 :
    chapter.id === 3 ? 18 :
    chapter.id === 4 ? 22 : 25;
  const bonus = answerCount >= 6 ? 5 : answerCount >= 5 ? 3 : answerCount >= 4 ? 1 : 0;
  const raw = base + bonus;
  // Every 10th level is a Treasure Milestone Stage with 2x coin rewards
  return levelId % 10 === 0 ? raw * 2 : raw;
}

// Deterministic seeded PRNG (Mulberry32) so level generation & shuffles are repeatable
function mulberry32(seed: number) {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function deterministicShuffle<T>(arr: T[], seed: number): T[] {
  const copy = [...arr];
  const rand = mulberry32(seed);
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

interface CandidatePuzzle {
  letters: string[];
  signature: string;
  matches: IndexedLexiconWord[];
  threePlusMatches: IndexedLexiconWord[];
  score: number;
  category: WordCategory;
}

let CACHED_LEVEL_TABLE: LevelDefinition[] | null = null;

function buildVerifiedLevelTable(): LevelDefinition[] {
  if (CACHED_LEVEL_TABLE) return CACHED_LEVEL_TABLE;

  const levels: LevelDefinition[] = [];
  const usedSignatures = new Map<string, number>();
  const wordLastUsedAtLevel = new Map<string, number>();
  const wordUseCount = new Map<string, number>();
  const usedAnswerSets = new Set<string>();

  const recordAnswers = (levelId: number, norms: string[]) => {
    for (const norm of norms) {
      wordLastUsedAtLevel.set(norm, levelId);
      wordUseCount.set(norm, (wordUseCount.get(norm) ?? 0) + 1);
    }
    const answerSetKey = [...norms].sort().join('|');
    usedAnswerSets.add(answerSetKey);
  };

  // 1. Build curated levels 1..CURATED_SEEDS.length
  CURATED_SEEDS.forEach((seed, idx) => {
    const levelId = idx + 1;
    const chapter = getChapterForLevel(levelId);
    const allMatches = findAllFormableWords(seed.letters);
    const matchByNorm = new Map(allMatches.map((m) => [m.normalized, m]));

    const minWordLen = levelId <= 14 ? 2 : 3;
    const validAnswers: string[] = [];
    const seenAns = new Set<string>();
    const maxAnswers = levelId <= 5 ? 3 : levelId <= 14 ? 4 : levelId <= 24 ? 5 : 6;
    for (const ans of seed.answers) {
      const norm = normalizePersian(ans);
      const entry = matchByNorm.get(norm);
      if (entry && entry.length >= minWordLen && !seenAns.has(norm) && validAnswers.length < maxAnswers) {
        seenAns.add(norm);
        validAnswers.push(entry.word);
      }
    }

    // Pad with non-recent words from the same wheel if needed
    if (validAnswers.length < (levelId <= 4 ? 2 : 3)) {
      const candidates = allMatches
        .filter((m) => m.length >= minWordLen && !seenAns.has(m.normalized))
        .sort((a, b) => {
          const useA = wordUseCount.get(a.normalized) ?? 0;
          const useB = wordUseCount.get(b.normalized) ?? 0;
          return useA - useB || a.length - b.length;
        });
      for (const m of candidates) {
        seenAns.add(m.normalized);
        validAnswers.push(m.word);
        if (validAnswers.length >= (levelId <= 4 ? 2 : 3)) break;
      }
    }

    validAnswers.sort((a, b) => splitPersianLetters(a).length - splitPersianLetters(b).length);
    const bonusWords = allMatches
      .filter((m) => !seenAns.has(m.normalized))
      .map((m) => m.word);

    const sig = [...seed.letters].map(normalizePersian).sort().join('');
    usedSignatures.set(sig, (usedSignatures.get(sig) ?? 0) + 1);
    recordAnswers(levelId, validAnswers.map(normalizePersian));

    levels.push({
      id: levelId,
      chapterId: chapter.id,
      letters: deterministicShuffle(seed.letters, levelId * 977 + 13),
      answers: validAnswers,
      answerLengths: validAnswers.map((a) => splitPersianLetters(a).length),
      bonusWords,
      difficulty: getDifficultyForLevel(levelId),
      difficultyScore: levelId,
      rewardCoins: computeRewardCoins(levelId, validAnswers.length),
      category: seed.category ?? chapter.category,
      source: 'curated',
    });
  });

  // 2. Build large pool of verified Persian word-combination puzzles (all with >= 3 four-plus-letter matches)
  const EXTRA_LETTERS = ['ا', 'ر', 'ن', 'م', 'س', 'د', 'ی', 'و', 'ت', 'ب', 'ک', 'ل', 'ه', 'ش', 'پ', 'ز', 'گ', 'خ', 'ج', 'چ'];
  const candidateMap = new Map<string, CandidatePuzzle>();

  const registerCandidate = (rawLetters: string[], preferredCat: WordCategory) => {
    const cleanLetters = rawLetters.map((c) => (c === 'آ' ? 'ا' : c));
    if (cleanLetters.length < 5 || cleanLetters.length > 8) return;
    const sig = [...cleanLetters].map(normalizePersian).sort().join('');
    if (candidateMap.has(sig)) return;

    const matches = findAllFormableWords(cleanLetters);
    const threePlus = matches.filter((m) => m.length >= 3);
    if (threePlus.length < 3) return;

    const avgLen = threePlus.reduce((acc, m) => acc + m.length, 0) / threePlus.length;
    const avgTier = threePlus.reduce((acc, m) => acc + m.tier, 0) / threePlus.length;
    const score =
      cleanLetters.length * 100 +
      Math.round(avgLen * 25) +
      Math.round(avgTier * 30) +
      Math.min(40, threePlus.length * 3);

    candidateMap.set(sig, {
      letters: cleanLetters,
      signature: sig,
      matches,
      threePlusMatches: threePlus,
      score,
      category: preferredCat,
    });
  };

  // Pass A: Build diverse 5-8 letter puzzles across ALL categories & all base words (no alphabetical cutoffs)
  const shuffledBases = deterministicShuffle(
    INDEXED_WORDS.filter((w) => w.length >= 4 && w.length <= 7),
    42069
  );
  for (let bIdx = 0; bIdx < shuffledBases.length; bIdx++) {
    const base = shuffledBases[bIdx];
    const baseChars = splitPersianLetters(base.word);
    if (base.length >= 5) {
      registerCandidate(baseChars, base.category);
    }
    const extOrder = deterministicShuffle(EXTRA_LETTERS, bIdx * 131 + 17);
    const maxExtPerWord = base.length >= 6 ? 5 : 8;
    let addedForBase = 0;
    for (let i = 0; i < extOrder.length && addedForBase < maxExtPerWord; i++) {
      if (candidateMap.size >= 26000) break;
      if (baseChars.length + 1 <= 8) {
        const before = candidateMap.size;
        registerCandidate([...baseChars, extOrder[i]], base.category);
        if (candidateMap.size > before) addedForBase++;
      }
    }
    if (candidateMap.size >= 26000) break;
  }

  // Pass B: Additional two-letter extensions across varied base words for deep chapter variety
  if (candidateMap.size < 22000) {
    for (let bIdx = 0; bIdx < shuffledBases.length; bIdx++) {
      const base = shuffledBases[bIdx];
      if (base.length > 6) continue;
      const baseChars = splitPersianLetters(base.word);
      const extOrder = deterministicShuffle(EXTRA_LETTERS, bIdx * 313 + 9);
      for (let i = 0; i < 6; i++) {
        for (let j = i + 1; j < 7; j++) {
          if (candidateMap.size >= 26000) break;
          if (baseChars.length + 2 <= 8) {
            registerCandidate([...baseChars, extOrder[i], extOrder[j]], base.category);
          }
        }
        if (candidateMap.size >= 26000) break;
      }
      if (candidateMap.size >= 26000) break;
    }
  }

  const sortedCandidates = Array.from(candidateMap.values()).sort((a, b) => a.score - b.score);
  const higherTierCandidates = sortedCandidates.filter((c) => c.letters.length >= 6);
  const expertCandidates = sortedCandidates.filter((c) => c.letters.length >= 7);

  const COOLDOWN_WINDOW = 180;

  // Fill remaining levels (CURATED_SEEDS.length + 1 .. TOTAL_LEVELS) with strong anti-repeat & category balancing
  const generatedStartId = CURATED_SEEDS.length + 1;
  while (levels.length < TOTAL_LEVELS && sortedCandidates.length > 0) {
    const levelId = levels.length + 1;
    const chapter = getChapterForLevel(levelId);

    const progressRatio = (levelId - generatedStartId) / Math.max(1, TOTAL_LEVELS - generatedStartId);
    const pool =
      levelId >= 3600 && expertCandidates.length > 0
        ? expertCandidates
        : levelId >= 1200 && higherTierCandidates.length > 0
        ? higherTierCandidates
        : sortedCandidates;
    const bandIdx = Math.min(pool.length - 1, Math.floor(progressRatio * pool.length));

    const minCount = levelId <= 150 ? 3 : levelId <= 500 ? 4 : levelId <= 1500 ? 5 : 5;
    const maxCount = levelId <= 150 ? 4 : levelId <= 500 ? 5 : levelId <= 1500 ? 6 : 7;

    let bestCandidate: CandidatePuzzle = pool[bandIdx];
    let bestAnswers: IndexedLexiconWord[] = [];
    let bestPenalty = Infinity;

    const scanLimit = Math.min(pool.length, 240);
    for (let offset = 0; offset < scanLimit; offset++) {
      const idx = (bandIdx + offset * 13) % pool.length;
      const cand = pool[idx];
      const sigUses = usedSignatures.get(cand.signature) ?? 0;

      const fresh: IndexedLexiconWord[] = [];
      const cooled: IndexedLexiconWord[] = [];
      const recent: IndexedLexiconWord[] = [];
      const adj: IndexedLexiconWord[] = [];

      for (const w of cand.threePlusMatches) {
        const last = wordLastUsedAtLevel.get(w.normalized) ?? -9999;
        const gap = levelId - last;
        if (gap <= 15) {
          adj.push(w);
        } else if (gap <= COOLDOWN_WINDOW) {
          recent.push(w);
        } else if ((wordUseCount.get(w.normalized) ?? 0) === 0) {
          fresh.push(w);
        } else {
          cooled.push(w);
        }
      }

      // Always sort each bucket so least-used & richer-length words are selected first
      const preferRicherOrder = (a: IndexedLexiconWord, b: IndexedLexiconWord) => {
        const uA = wordUseCount.get(a.normalized) ?? 0;
        const uB = wordUseCount.get(b.normalized) ?? 0;
        if (uA !== uB) return uA - uB;
        if (levelId > 350 && a.length !== b.length) return b.length - a.length;
        return b.tier - a.tier;
      };
      fresh.sort(preferRicherOrder);
      cooled.sort(preferRicherOrder);
      recent.sort(preferRicherOrder);

      const targetCount = Math.min(
        cand.threePlusMatches.length,
        Math.max(minCount, Math.min(maxCount, cand.threePlusMatches.length))
      );

      const picked = [...fresh, ...cooled, ...recent, ...adj].slice(0, targetCount);
      const answerSetKey = picked
        .map((p) => p.normalized)
        .sort()
        .join('|');

      let penalty = sigUses * 300 + (usedAnswerSets.has(answerSetKey) ? 60000 : 0);
      if (cand.category === chapter.category) penalty -= 80;

      for (const w of picked) {
        const last = wordLastUsedAtLevel.get(w.normalized) ?? -9999;
        const gap = levelId - last;
        const uses = wordUseCount.get(w.normalized) ?? 0;
        if (gap <= 5) penalty += 500000;
        else if (gap <= 25) penalty += 15000;
        else if (gap <= COOLDOWN_WINDOW) penalty += (COOLDOWN_WINDOW - gap) * 60;
        penalty += uses * 180 + (uses >= 15 ? (uses - 14) * 2500 : 0);
      }

      if (penalty < bestPenalty) {
        bestPenalty = penalty;
        bestCandidate = cand;
        bestAnswers = picked;
        if (penalty <= -60) break;
      }
    }

    if (bestAnswers.length === 0) {
      const targetCount = Math.min(bestCandidate.threePlusMatches.length, minCount);
      bestAnswers = bestCandidate.threePlusMatches.slice(0, targetCount);
    }

    bestAnswers.sort((a, b) => a.length - b.length || a.word.localeCompare(b.word, 'fa'));

    usedSignatures.set(
      bestCandidate.signature,
      (usedSignatures.get(bestCandidate.signature) ?? 0) + 1
    );
    recordAnswers(
      levelId,
      bestAnswers.map((a) => a.normalized)
    );

    const answerNorms = new Set(bestAnswers.map((a) => a.normalized));
    const bonusWords = bestCandidate.matches
      .filter((m) => !answerNorms.has(m.normalized))
      .map((m) => m.word);

    levels.push({
      id: levelId,
      chapterId: chapter.id,
      letters: deterministicShuffle(bestCandidate.letters, levelId * 2111 + 7),
      answers: bestAnswers.map((a) => a.word),
      answerLengths: bestAnswers.map((a) => splitPersianLetters(a.word).length),
      bonusWords,
      difficulty: getDifficultyForLevel(levelId),
      difficultyScore: bestCandidate.score,
      rewardCoins: computeRewardCoins(levelId, bestAnswers.length),
      category: bestCandidate.category,
      source: 'generated',
    });
  }

  CACHED_LEVEL_TABLE = levels;
  return levels;
}

export function getLevel(levelId: number): LevelDefinition {
  const clamped = Math.max(1, Math.min(TOTAL_LEVELS, Math.floor(levelId)));
  const packOverride = REGISTERED_PACK_LEVELS.get(clamped);
  if (packOverride) return packOverride;

  const table = buildVerifiedLevelTable();
  return table[clamped - 1];
}

export function getLevelsRange(startId: number, count: number): LevelDefinition[] {
  const result: LevelDefinition[] = [];
  const end = Math.min(TOTAL_LEVELS, startId + count - 1);
  for (let id = Math.max(1, startId); id <= end; id++) {
    result.push(getLevel(id));
  }
  return result;
}

export function getDailyChallengeLevel(dateKey: string): LevelDefinition {
  let hash = 2166136261;
  for (let i = 0; i < dateKey.length; i++) {
    hash ^= dateKey.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const index = 500 + (Math.abs(hash) % 1500);
  const base = getLevel(index);
  return {
    ...base,
    id: 9000 + (Math.abs(hash) % 999),
    rewardCoins: 65,
  };
}

export type WordCheckOutcome =
  | { status: 'answer'; matchedWord: string; answerIndex: number }
  | { status: 'already_found'; matchedWord: string }
  | { status: 'bonus'; matchedWord: string }
  | { status: 'already_bonus'; matchedWord: string }
  | { status: 'invalid' };

/**
 * Validates a swiped Persian word against the level's required answers and valid Persian lexicon.
 */
export function evaluateSwipedWord(
  level: LevelDefinition,
  rawWord: string,
  foundAnswers: string[],
  foundBonusWords: string[]
): WordCheckOutcome {
  const norm = normalizePersian(rawWord);
  if (norm.length < 2) return { status: 'invalid' };
  if (!canFormWord(norm, level.letters)) return { status: 'invalid' };

  const answerIndex = level.answers.findIndex((a) => normalizePersian(a) === norm);
  if (answerIndex !== -1) {
    const matchedWord = level.answers[answerIndex];
    const already = foundAnswers.some((f) => normalizePersian(f) === norm);
    if (already) {
      return { status: 'already_found', matchedWord };
    }
    return { status: 'answer', matchedWord, answerIndex };
  }

  const isBonus =
    level.bonusWords.some((b) => normalizePersian(b) === norm) || PERSIAN_WORD_SET.has(norm);
  if (isBonus) {
    const alreadyBonus = foundBonusWords.some((b) => normalizePersian(b) === norm);
    const displayBonus =
      level.bonusWords.find((b) => normalizePersian(b) === norm) ?? rawWord;
    if (alreadyBonus) {
      return { status: 'already_bonus', matchedWord: displayBonus };
    }
    return { status: 'bonus', matchedWord: displayBonus };
  }

  return { status: 'invalid' };
}

export function formatLevelTitle(levelId: number): string {
  return `مرحله ${toPersianDigits(levelId)}`;
}
