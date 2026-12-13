import { useEffect, useState, useCallback } from 'react';
import { Flame, Trophy, X, Zap } from 'lucide-react';
import { toPersianDigits, normalizePersian, canFormWord } from '../game/persian';
import { soundEngine } from '../game/sound';
import { CoinEmblem } from './Icons';

interface SpeedChallengeModalProps {
  lexiconWords: string[];
  onFinishScore: (wordsCount: number, coinsEarned: number) => void;
  onClose: () => void;
}

const SPEED_CHALLENGE_DURATION = 60; // seconds

const WORD_BANK = [
  { letters: ['گ', 'ل', 'د'], answers: ['گل', 'دل'] },
  { letters: ['م', 'ا', 'ر'], answers: ['مار', 'رام'] },
  { letters: ['ن', 'ا', 'ب'], answers: ['آب', 'ناب'] },
  { letters: ['ا', 'ر', 'ه', 'ب'], answers: ['ابر', 'بار', 'راه'] },
  { letters: ['ی', 'ر', 'د', 'ا'], answers: ['یار', 'یاد', 'دیر'] },
  { letters: ['ش', 'ه', 'ا', 'م'], answers: ['ماه', 'شاه', 'شام'] },
  { letters: ['ز', 'ر', 'ن', 'و'], answers: ['نور', 'روز', 'زور'] },
  { letters: ['ب', 'ی', 'ز', 'س'], answers: ['سیب', 'سبز'] },
];

export function SpeedChallengeModal({
  lexiconWords,
  onFinishScore,
  onClose,
}: SpeedChallengeModalProps) {
  const [timeLeft, setTimeLeft] = useState(SPEED_CHALLENGE_DURATION);
  const [isActive, setIsActive] = useState(false);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [solvedCount, setSolvedCount] = useState(0);
  const [draft, setDraft] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  const currentPuzzle = WORD_BANK[currentIdx % WORD_BANK.length];

  useEffect(() => {
    setIsActive(true);
  }, []);

  useEffect(() => {
    if (!isActive || timeLeft <= 0) return;
    const timer = window.setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) {
          setIsActive(false);
          soundEngine.playLevelComplete();
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [isActive, timeLeft]);

  const handleSubmit = useCallback((word: string) => {
    if (!isActive || timeLeft <= 0) return;
    const norm = normalizePersian(word);
    if (norm.length < 2) return;

    const matched = currentPuzzle.answers.some((ans) => normalizePersian(ans) === norm);
    if (matched) {
      soundEngine.playWordFound();
      setSolvedCount((c) => {
        const next = c + 1;
        if (next % currentPuzzle.answers.length === 0) {
          setCurrentIdx((i) => i + 1);
        }
        return next;
      });
      setDraft('');
      setFeedback(`آفرین! «${word}» (+۵ سکه)`);
      window.setTimeout(() => setFeedback(null), 1000);
    } else {
      soundEngine.playInvalid();
      setFeedback('این واژه در معما نیست');
      window.setTimeout(() => setFeedback(null), 800);
    }
  }, [isActive, timeLeft, currentPuzzle]);

  const handleFinish = () => {
    const coins = solvedCount * 5 + (solvedCount >= 10 ? 50 : 0);
    onFinishScore(solvedCount, coins);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#04120F]/82 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="speed-challenge-title"
    >
      <div className="w-full max-w-md rounded-3xl bg-[#0B2B26] border-2 border-[#F5C451]/75 p-5 text-center shadow-2xl">
        <div className="flex items-center justify-between mb-3">
          <h2 id="speed-challenge-title" className="text-xl font-black text-[#F5C451] flex items-center gap-2">
            <Zap className="w-5 h-5 text-[#1AB6AD] fill-current" />
            <span>چالش سرعت واژگان (۶۰ ثانیه)</span>
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن چالش سرعت"
            className="p-1.5 rounded-xl bg-[#0F3831] text-[#BDD3CC] hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {timeLeft > 0 ? (
          <>
            <div className="flex items-center justify-between mb-4 rounded-2xl bg-[#08211C] border border-white/10 px-4 py-3">
              <div className="flex items-center gap-1.5 text-sm font-black text-[#F5C451]">
                <Flame className="w-4 h-4 text-orange-400 fill-current" />
                <span>امتیاز: {toPersianDigits(solvedCount)} واژه</span>
              </div>
              <div className={`text-base font-black tabular-nums ${timeLeft <= 10 ? 'text-red-400 animate-pulse' : 'text-[#1AB6AD]'}`}>
                ⏱️ {toPersianDigits(timeLeft)} ثانیه
              </div>
            </div>

            <div className="rounded-2xl bg-[#08211C] border border-[#1AB6AD]/40 p-4 mb-4">
              <div className="text-xs text-[#BDD3CC] mb-2">حروف موجود روی چرخ:</div>
              <div className="flex items-center justify-center gap-2.5 mb-3">
                {currentPuzzle.letters.map((ch, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      soundEngine.playSelect(idx);
                      setDraft((d) => d + ch);
                    }}
                    className="w-12 h-12 rounded-2xl bg-[#FBF4E4] hover:bg-[#FFF8EB] text-[#11312B] font-black text-xl border-2 border-[#D8B463] shadow cursor-pointer active:scale-95 transition"
                  >
                    {ch}
                  </button>
                ))}
              </div>

              <div className="min-h-9 flex items-center justify-center mb-2">
                {draft ? (
                  <div className="rounded-xl bg-[#F5C451] text-[#17221E] font-black text-lg px-4 py-1">
                    {draft}
                  </div>
                ) : (
                  <span className="text-xs text-[#9BB7AE]">برای ساخت کلمه روی حروف بالا بزنید</span>
                )}
              </div>

              {feedback && (
                <div className="text-xs font-black text-[#F5C451] mb-2">{feedback}</div>
              )}

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={draft.length < 2}
                  onClick={() => handleSubmit(draft)}
                  className="flex-1 rounded-xl bg-[#1AB6AD] hover:bg-[#22CEC4] disabled:opacity-40 text-[#06201D] font-black text-sm py-2.5 cursor-pointer"
                >
                  ثبت واژه
                </button>
                <button
                  type="button"
                  onClick={() => setDraft('')}
                  className="rounded-xl bg-[#0F3831] hover:bg-[#174D44] border border-white/15 text-[#BDD3CC] font-bold text-xs px-3 py-2.5 cursor-pointer"
                >
                  پاک کردن
                </button>
              </div>
            </div>
          </>
        ) : (
          <div className="py-6 space-y-4">
            <Trophy className="w-14 h-14 text-[#F5C451] mx-auto animate-bounce" />
            <h3 className="text-2xl font-black text-[#FBF4E4]">چالش سرعت به پایان رسید!</h3>
            <p className="text-sm text-[#BDD3CC]">
              شما موفق شدید <span className="text-[#F5C451] font-black">{toPersianDigits(solvedCount)}</span> واژه را در ۶۰ ثانیه پیدا کنید.
            </p>
            <div className="rounded-2xl bg-[#12493F] border border-[#1AB6AD] p-3 text-sm font-black text-[#F5C451] flex items-center justify-center gap-2">
              <CoinEmblem className="w-5 h-5" />
              <span>پاداش دریافتی: +{toPersianDigits(solvedCount * 5 + (solvedCount >= 10 ? 50 : 0))} سکه طلا</span>
            </div>

            <button
              type="button"
              onClick={handleFinish}
              className="w-full rounded-2xl bg-[#F5C451] hover:bg-[#FFD369] text-[#17221E] font-black text-base py-3.5 cursor-pointer shadow-lg"
            >
              تایید و دریافت پاداش
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
