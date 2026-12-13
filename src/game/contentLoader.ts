import { normalizePersian } from './persian';
import {
  buildStarterLexicon,
  STARTER_CHAPTERS,
  STARTER_LEVELS,
  STARTER_MEANINGS_MAP,
  STARTER_PROVERBS,
} from './starterContent';
import {
  ChapterDefinition,
  DailyProverb,
  LevelDefinition,
  LevelsJsonBundle,
  LexiconEntry,
  LexiconJsonBundle,
  MeaningsJsonBundle,
} from './types';

export interface GameContent {
  chapters: ChapterDefinition[];
  levels: LevelDefinition[];
  levelsById: Map<number, LevelDefinition>;
  lexiconByNormalized: Map<string, LexiconEntry>;
  meaningsByNormalized: Map<string, string>;
  proverbs: DailyProverb[];
  isFullBundleLoaded: boolean;
}

let cachedContent: GameContent | null = null;

export function getStarterContent(): GameContent {
  const levelsById = new Map<number, LevelDefinition>();
  for (const lvl of STARTER_LEVELS) {
    levelsById.set(lvl.id, lvl);
  }
  return {
    chapters: STARTER_CHAPTERS,
    levels: STARTER_LEVELS,
    levelsById,
    lexiconByNormalized: buildStarterLexicon(),
    meaningsByNormalized: STARTER_MEANINGS_MAP,
    proverbs: STARTER_PROVERBS,
    isFullBundleLoaded: false,
  };
}

export async function loadGameContent(): Promise<GameContent> {
  if (cachedContent) return cachedContent;

  const [levelsRes, lexiconRes, meaningsRes] = await Promise.all([
    fetch('./game-assets/data/levels_5000.json'),
    fetch('./game-assets/data/lexicon.json'),
    fetch('./game-assets/data/meanings.json'),
  ]);

  if (!levelsRes.ok || !lexiconRes.ok || !meaningsRes.ok) {
    throw new Error('خطا در بارگذاری داده‌های مراحل و فرهنگ لغت');
  }

  const [levelsBundle, lexiconBundle, meaningsBundle] = (await Promise.all([
    levelsRes.json(),
    lexiconRes.json(),
    meaningsRes.json(),
  ])) as [LevelsJsonBundle, LexiconJsonBundle, MeaningsJsonBundle];

  const levels: LevelDefinition[] = levelsBundle.levels.map((raw) => ({
    id: raw.id,
    chapterId: raw.c,
    letters: raw.l,
    answers: raw.a,
    difficulty: raw.d,
    difficultyScore: raw.s,
    rewardCoins: raw.r,
    category: raw.cat,
    source: raw.src,
  }));

  const levelsById = new Map<number, LevelDefinition>();
  for (const lvl of levels) {
    levelsById.set(lvl.id, lvl);
  }

  const lexiconByNormalized = new Map<string, LexiconEntry>();
  for (const entry of lexiconBundle.words) {
    const norm = normalizePersian(entry.n || entry.w);
    if (!lexiconByNormalized.has(norm)) {
      lexiconByNormalized.set(norm, {
        word: entry.w,
        normalized: norm,
        length: entry.l,
        tier: entry.t,
        category: entry.c,
      });
    }
  }

  const meaningsByNormalized = new Map<string, string>();
  for (const [k, v] of Object.entries(meaningsBundle.meanings)) {
    meaningsByNormalized.set(normalizePersian(k), v);
  }

  cachedContent = {
    chapters: levelsBundle.chapters,
    levels,
    levelsById,
    lexiconByNormalized,
    meaningsByNormalized,
    proverbs: meaningsBundle.proverbs,
    isFullBundleLoaded: true,
  };

  return cachedContent;
}

export function getProverbForDate(proverbs: DailyProverb[], dateKey: string): DailyProverb {
  if (proverbs.length === 0) {
    return STARTER_PROVERBS[0];
  }
  let hash = 0;
  for (let i = 0; i < dateKey.length; i += 1) {
    hash = (hash * 31 + dateKey.charCodeAt(i)) >>> 0;
  }
  return proverbs[hash % proverbs.length];
}
