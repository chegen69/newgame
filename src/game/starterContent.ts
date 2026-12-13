import { normalizePersian } from './persian';
import { ChapterDefinition, DailyProverb, LevelDefinition, LexiconEntry } from './types';

export const STARTER_CHAPTERS: ChapterDefinition[] = [
  { id: 1, title: 'سرزمین واژه‌ها', subtitle: 'آغاز سفر با واژه‌های آشنا و شیرین فارسی', category: 'general', startLevel: 1, endLevel: 200, accentColor: '#0FA3B1' },
  { id: 2, title: 'باغ طبیعت', subtitle: 'گل‌ها، فصل‌ها، پرندگان و زیبایی‌های ایران', category: 'nature', startLevel: 201, endLevel: 1000, accentColor: '#16A34A' },
  { id: 3, title: 'شهرهای ایران', subtitle: 'سفر به دیارهای کهن و سرزمین‌های پرآوازه', category: 'cities', startLevel: 1001, endLevel: 2000, accentColor: '#0284C7' },
  { id: 4, title: 'گنجینه تاریخ', subtitle: 'ادبیات، فرهنگ، هنر و حکمت ایران‌زمین', category: 'history', startLevel: 2001, endLevel: 3500, accentColor: '#D97706' },
  { id: 5, title: 'دنیای خوراکی‌ها', subtitle: 'میوه‌ها، ادویه‌ها و خوراک‌های اصیل ایرانی', category: 'food', startLevel: 3501, endLevel: 5000, accentColor: '#E11D48' },
];

export const STARTER_LEVELS: LevelDefinition[] = [
  { id: 1, chapterId: 1, letters: ['گ', 'ل', 'د'], answers: ['گل', 'دل'], difficulty: 'خیلی ساده', difficultyScore: 1, rewardCoins: 10, category: 'general', source: 'curated' },
  { id: 2, chapterId: 1, letters: ['م', 'ا', 'ر'], answers: ['مار', 'رام'], difficulty: 'خیلی ساده', difficultyScore: 2, rewardCoins: 10, category: 'nature', source: 'curated' },
  { id: 3, chapterId: 1, letters: ['ن', 'ا', 'ب'], answers: ['آب', 'ناب'], difficulty: 'خیلی ساده', difficultyScore: 3, rewardCoins: 10, category: 'general', source: 'curated' },
  { id: 4, chapterId: 1, letters: ['ا', 'ب', 'د'], answers: ['آب', 'باد'], difficulty: 'خیلی ساده', difficultyScore: 4, rewardCoins: 10, category: 'general', source: 'curated' },
  { id: 5, chapterId: 1, letters: ['ش', 'ه', 'ا', 'م'], answers: ['ماه', 'شاه', 'شام'], difficulty: 'خیلی ساده', difficultyScore: 5, rewardCoins: 10, category: 'general', source: 'curated' },
  { id: 6, chapterId: 1, letters: ['ز', 'ر', 'ن', 'و'], answers: ['نور', 'روز', 'زور'], difficulty: 'خیلی ساده', difficultyScore: 6, rewardCoins: 10, category: 'general', source: 'curated' },
  { id: 7, chapterId: 1, letters: ['ا', 'ر', 'ه', 'ب'], answers: ['ابر', 'بار', 'راه', 'بهار'], difficulty: 'خیلی ساده', difficultyScore: 7, rewardCoins: 11, category: 'nature', source: 'curated' },
  { id: 8, chapterId: 1, letters: ['ی', 'ر', 'د', 'ا'], answers: ['یار', 'یاد', 'دیر', 'دریا'], difficulty: 'خیلی ساده', difficultyScore: 8, rewardCoins: 11, category: 'nature', source: 'curated' },
  { id: 9, chapterId: 1, letters: ['ب', 'ی', 'ز', 'س', 'ه'], answers: ['سبز', 'سیب', 'سبزه'], difficulty: 'خیلی ساده', difficultyScore: 9, rewardCoins: 10, category: 'nature', source: 'curated' },
  { id: 10, chapterId: 1, letters: ['ن', 'ا', 'ن', 'ا', 'و'], answers: ['نان', 'نوا', 'آوا', 'نانوا'], difficulty: 'خیلی ساده', difficultyScore: 10, rewardCoins: 22, category: 'food', source: 'curated' },
];

export const STARTER_PROVERBS: DailyProverb[] = [
  { text: 'نابرده رنج، گنج میسر نمی‌شود', meaning: 'هیچ گنجی بدون تلاش به دست نمی‌آید؛ پشتکار کلید همه موفقیت‌هاست.', source: 'حکیم ابوالقاسم فردوسی' },
  { text: 'صبر تلخ است ولیکن برِ شیرین دارد', meaning: 'شکیبایی در آغاز دشوار است اما میوه‌ای دلپذیر و ماندگار دارد.', source: 'سعدی شیرازی' },
  { text: 'هرگز نمیرد آن که دلش زنده شد به عشق / ثبت است بر جریدهٔ عالم دوام ما', meaning: 'عاشق کار و آرزوهایت باش؛ عشق، نام تو را جاودانه می‌کند.', source: 'حافظ شیرازی' },
];

export const STARTER_MEANINGS_MAP = new Map<string, string>([
  [normalizePersian('گل'), 'زیباترین بخش خوشبو و رنگارنگ گیاه.'],
  [normalizePersian('دل'), 'قلب؛ مرکز احساسات و مهر.'],
  [normalizePersian('مار'), 'خزنده‌ای بی‌دست‌وپا با بدنی دراز و فلس‌دار.'],
  [normalizePersian('رام'), 'آرام، مطیع و خوگرفته با انسان.'],
  [normalizePersian('آب'), 'مایه حیات؛ مایع شفاف و گوارا.'],
  [normalizePersian('ناب'), 'خالص، اصیل و بی‌غش.'],
  [normalizePersian('باد'), 'جریان هوا در طبیعت؛ نسیم تند.'],
  [normalizePersian('ماه'), 'قمر تابان زمین در آسمان شب؛ همچنین یک دوازدهم سال.'],
  [normalizePersian('شاه'), 'پادشاه و فرمانروا؛ بهترین و بزرگ‌ترین از هر چیز.'],
  [normalizePersian('شام'), 'هنگام غروب و سرشب؛ همچنین وعده غذای شب.'],
]);

export function buildStarterLexicon(): Map<string, LexiconEntry> {
  const map = new Map<string, LexiconEntry>();
  for (const lvl of STARTER_LEVELS) {
    for (const word of lvl.answers) {
      const norm = normalizePersian(word);
      if (!map.has(norm)) {
        map.set(norm, {
          word,
          normalized: norm,
          length: word.length,
          tier: 1,
          category: lvl.category,
        });
      }
    }
  }
  return map;
}
