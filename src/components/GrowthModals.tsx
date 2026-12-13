import { CheckCircle2, Compass, Gift, Heart, Lock, Sparkles, Star, Tv, X } from 'lucide-react';
import { useState } from 'react';
import { toPersianDigits } from '../game/persian';
import {
  getLandmarkStates,
  getSpinAvailability,
  IranLandmarkCard,
  pickSpinWheelSlice,
  SPIN_WHEEL_SLICES,
} from '../game/progression';
import { soundEngine } from '../game/sound';
import { PlayerProgress } from '../game/types';
import { CoinEmblem } from './Icons';

interface SpinWheelModalProps {
  progress: PlayerProgress;
  todayKey: string;
  onSpinReward: (coins: number, isAdSpin: boolean) => void;
  onClose: () => void;
}

export function SpinWheelModal({
  progress,
  todayKey,
  onSpinReward,
  onClose,
}: SpinWheelModalProps) {
  const [rotationDeg, setRotationDeg] = useState(0);
  const [isSpinning, setIsSpinning] = useState(false);
  const [wonCoins, setWonCoins] = useState<number | null>(null);

  const avail = getSpinAvailability(progress, todayKey);
  const sliceCount = SPIN_WHEEL_SLICES.length;
  const sliceAngle = 360 / sliceCount;

  const triggerSpin = (isAdSpin: boolean) => {
    if (isSpinning) return;
    if (!isAdSpin && !avail.canFreeSpin) return;
    if (isAdSpin && !avail.canAdSpin) return;

    const chosen = pickSpinWheelSlice();
    setIsSpinning(true);
    setWonCoins(null);

    // Audio ticks during rotation
    let tickCount = 0;
    const tickInterval = window.setInterval(() => {
      tickCount++;
      soundEngine.playSelect(tickCount % 7);
      if (tickCount >= 18) {
        clearInterval(tickInterval);
      }
    }, 140);

    // Slice center sits at slice.index * sliceAngle + sliceAngle / 2 clockwise from top (12 o'clock)
    const targetSliceCenter = chosen.index * sliceAngle + sliceAngle / 2;
    const baseSpins = 360 * 6;
    const currentMod = rotationDeg % 360;
    const deltaToTop = (360 - targetSliceCenter - currentMod + 360) % 360;
    const nextRotation = rotationDeg + baseSpins + deltaToTop;

    setRotationDeg(nextRotation);
    window.setTimeout(() => {
      clearInterval(tickInterval);
      setIsSpinning(false);
      setWonCoins(chosen.coins);
      soundEngine.playBonusWord();
      onSpinReward(chosen.coins, isAdSpin);
    }, 3100);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#04120F]/78 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="spin-modal-title"
    >
      <div className="w-full max-w-md rounded-3xl bg-[#0B2B26] border-2 border-[#F5C451]/70 p-5 text-center shadow-2xl">
        <div className="flex items-center justify-between mb-3">
          <h2 id="spin-modal-title" className="text-xl font-black text-[#F5C451] flex items-center gap-2">
            <Gift className="w-5 h-5" />
            <span>گردونه شانس روزانه</span>
          </h2>
          <button
            type="button"
            disabled={isSpinning}
            onClick={onClose}
            aria-label="بستن گردونه شانس"
            className="p-1.5 rounded-xl bg-[#0F3831] text-[#BDD3CC] hover:text-white cursor-pointer disabled:opacity-40"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-xs text-[#BDD3CC] mb-4">
          هر روز یک چرخش رایگان و یک چرخش جایزه‌دار با شانس برنده شدن تا ۱۰۰ سکه!
        </p>

        {/* Wheel + Top Indicator */}
        <div className="relative mx-auto w-64 h-64 mb-4 flex items-center justify-center">
          {/* Pointer Triangle */}
          <div
            className="absolute -top-2.5 left-1/2 -translate-x-1/2 z-20"
            aria-hidden="true"
          >
            <div className="w-0 h-0 border-l-[12px] border-l-transparent border-r-[12px] border-r-transparent border-t-[20px] border-t-[#F5C451] drop-shadow-md" />
          </div>

          <div
            data-testid="spin-wheel-disc"
            style={{
              transform: `rotate(${rotationDeg}deg)`,
              transition: isSpinning
                ? 'transform 3100ms cubic-bezier(0.12, 0.9, 0.18, 1)'
                : 'none',
            }}
            className={`w-60 h-60 rounded-full border-4 border-[#F5C451] overflow-hidden relative transition-shadow ${
              isSpinning
                ? 'shadow-[0_0_42px_rgba(245,196,81,0.7)] ring-4 ring-[#F5C451]/50'
                : 'shadow-[0_0_28px_rgba(245,196,81,0.3)]'
            }`}
          >
            <svg viewBox="0 0 200 200" className="w-full h-full">
              {SPIN_WHEEL_SLICES.map((slice, idx) => {
                const startDeg = idx * sliceAngle - 90;
                const endDeg = (idx + 1) * sliceAngle - 90;
                const startRad = (startDeg * Math.PI) / 180;
                const endRad = (endDeg * Math.PI) / 180;
                const x1 = 100 + 100 * Math.cos(startRad);
                const y1 = 100 + 100 * Math.sin(startRad);
                const x2 = 100 + 100 * Math.cos(endRad);
                const y2 = 100 + 100 * Math.sin(endRad);
                const midDeg = idx * sliceAngle + sliceAngle / 2 - 90;
                const midRad = (midDeg * Math.PI) / 180;
                const tx = 100 + 64 * Math.cos(midRad);
                const ty = 100 + 64 * Math.sin(midRad);

                return (
                  <g key={slice.index}>
                    <path
                      d={`M 100 100 L ${x1} ${y1} A 100 100 0 0 1 ${x2} ${y2} Z`}
                      fill={slice.color}
                      stroke="#F5C451"
                      strokeWidth="1.4"
                    />
                    <text
                      x={tx}
                      y={ty}
                      fill="#FFF8EB"
                      fontSize="14"
                      fontWeight="900"
                      textAnchor="middle"
                      dominantBaseline="central"
                      transform={`rotate(${midDeg + 90} ${tx} ${ty})`}
                    >
                      {slice.label}
                    </text>
                  </g>
                );
              })}
              <circle cx="100" cy="100" r="20" fill="#F5C451" stroke="#FFF1C1" strokeWidth="3" />
            </svg>
          </div>
        </div>

        {wonCoins !== null && (
          <div
            data-testid="spin-result-banner"
            className="mb-3 rounded-2xl bg-[#12493F] border-2 border-[#F5C451] px-4 py-3 text-sm font-black text-[#F5C451] flex items-center justify-center gap-2 animate-word-complete shadow-[0_0_24px_rgba(245,196,81,0.5)]"
          >
            <Sparkles className="w-5 h-5 text-[#F5C451]" />
            <span>تبریک! +{toPersianDigits(wonCoins)} سکه برنده شدید</span>
          </div>
        )}

        {avail.canFreeSpin ? (
          <button
            type="button"
            data-testid="spin-free-btn"
            disabled={isSpinning}
            onClick={() => triggerSpin(false)}
            className="w-full rounded-2xl bg-[#F5C451] hover:bg-[#FFD369] disabled:opacity-50 text-[#17221E] font-black text-base py-3.5 cursor-pointer"
          >
            {isSpinning ? 'در حال چرخش…' : 'چرخش رایگان امروز'}
          </button>
        ) : avail.canAdSpin ? (
          <button
            type="button"
            data-testid="spin-ad-btn"
            disabled={isSpinning}
            onClick={() => triggerSpin(true)}
            className="w-full flex items-center justify-center gap-2 rounded-2xl bg-[#16A34A] hover:bg-[#22C55E] disabled:opacity-50 text-white font-black text-sm py-3.5 cursor-pointer"
          >
            <Tv className="w-4 h-4" />
            <span>{isSpinning ? 'در حال چرخش…' : 'چرخش دوباره با تماشای تبلیغ'}</span>
          </button>
        ) : (
          <div className="rounded-2xl bg-[#08211C] border border-white/10 py-3 px-4 text-xs font-bold text-[#9BB7AE]">
            هر ۲ چرخش امروز انجام شد؛ فردا دوباره به گردونه سر بزنید!
          </div>
        )}
      </div>
    </div>
  );
}

function LandmarkIllustration({ motif, accent }: { motif: IranLandmarkCard['motif']; accent: string }) {
  return (
    <svg viewBox="0 0 80 56" className="w-20 h-14 shrink-0 rounded-xl bg-[#061A17] border border-white/10 p-1">
      {motif === 'columns' && (
        <g stroke={accent} strokeWidth="2.5" fill="none" strokeLinecap="round">
          <path d="M12 46 H68 M16 14 H64 M22 14 V46 M34 14 V46 M46 14 V46 M58 14 V46" />
          <path d="M18 14 L22 10 L26 14 M30 14 L34 10 L38 14 M42 14 L46 10 L50 14 M54 14 L58 10 L62 14" />
        </g>
      )}
      {motif === 'arch' && (
        <g stroke={accent} strokeWidth="2.4" fill="none">
          <path d="M14 46 H66" />
          <path d="M22 46 V26 C22 14 58 14 58 26 V46" />
          <path d="M18 18 L40 8 L62 18" fill={accent} fillOpacity="0.2" />
          <circle cx="40" cy="34" r="4" fill={accent} />
        </g>
      )}
      {motif === 'bridge' && (
        <g stroke={accent} strokeWidth="2.2" fill="none">
          <path d="M8 22 H72 M8 44 H72" />
          <path d="M14 44 V30 A6 6 0 0 1 26 30 V44 M34 44 V30 A6 6 0 0 1 46 30 V44 M54 44 V30 A6 6 0 0 1 66 30 V44" />
        </g>
      )}
      {motif === 'garden' && (
        <g stroke={accent} strokeWidth="2.2" fill="none">
          <path d="M10 46 H70" />
          <path d="M24 46 V28 M24 14 C18 22 18 32 24 34 C30 32 30 22 24 14 Z" fill={accent} fillOpacity="0.25" />
          <path d="M56 46 V28 M56 14 C50 22 50 32 56 34 C62 32 62 22 56 14 Z" fill={accent} fillOpacity="0.25" />
          <path d="M35 46 V32 H45 V46" />
        </g>
      )}
      {motif === 'mountain' && (
        <g stroke={accent} strokeWidth="2.4" fill="none" strokeLinejoin="round">
          <path d="M8 46 L34 12 L48 30 L58 20 L72 46 Z" fill={accent} fillOpacity="0.16" />
          <path d="M26 22 L34 12 L41 21 L36 24 L31 20 Z" fill="#F8FAFC" stroke="none" />
        </g>
      )}
      {motif === 'dome' && (
        <g stroke={accent} strokeWidth="2.2" fill="none">
          <path d="M12 46 H68 M22 46 V28 H58 V46" />
          <path d="M26 28 C26 11 54 11 54 28" fill={accent} fillOpacity="0.25" />
          <path d="M16 46 V18 M64 46 V18" />
        </g>
      )}
      {motif === 'fortress' && (
        <g stroke={accent} strokeWidth="2.2" fill="none">
          <path d="M10 46 H70 M16 46 V24 H24 V28 H32 V20 H48 V28 H56 V24 H64 V46" fill={accent} fillOpacity="0.18" />
          <path d="M36 46 V34 A4 4 0 0 1 44 34 V46" />
        </g>
      )}
      {motif === 'village' && (
        <g stroke={accent} strokeWidth="2" fill="none">
          <rect x="14" y="32" width="16" height="14" />
          <rect x="28" y="22" width="18" height="14" />
          <rect x="44" y="12" width="18" height="14" />
          <path d="M10 46 H68" />
        </g>
      )}
    </svg>
  );
}

interface LandmarksModalProps {
  progress: PlayerProgress;
  onClaimLandmark: (landmarkId: string, coins: number) => void;
  onClose: () => void;
}

export function LandmarksModal({ progress, onClaimLandmark, onClose }: LandmarksModalProps) {
  const states = getLandmarkStates(progress.unlockedLevel, progress.claimedLandmarks);
  const unlockedCount = states.filter((s) => s.unlocked).length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#04120F]/78 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="landmarks-modal-title"
    >
      <div className="w-full max-w-lg max-h-[86vh] flex flex-col rounded-3xl bg-[#0B2B26] border-2 border-[#1AB6AD]/60 p-5 shadow-2xl">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h2 id="landmarks-modal-title" className="text-xl font-black text-[#F5C451] flex items-center gap-2">
              <Compass className="w-5 h-5 text-[#1AB6AD]" />
              <span>سفر در ایران‌زمین</span>
            </h2>
            <p className="text-xs text-[#BDD3CC] mt-0.5 tabular-nums">
              {toPersianDigits(unlockedCount)} از {toPersianDigits(states.length)} یادگار فرهنگی گشوده شده است
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن پنجره سفر در ایران"
            className="p-1.5 rounded-xl bg-[#0F3831] text-[#BDD3CC] hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto space-y-2.5 pr-1">
          {states.map((card) => (
            <div
              key={card.id}
              data-testid={`landmark-card-${card.id}`}
              className={`rounded-2xl p-3 border flex items-center gap-3 ${
                card.unlocked
                  ? 'bg-[#09241F] border-[#F5C451]/45'
                  : 'bg-[#071A17]/80 border-white/10 opacity-75'
              }`}
            >
              <LandmarkIllustration motif={card.motif} accent={card.accent} />

              <div className="flex-1 min-w-0 text-right">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-black text-sm text-[#FBF4E4] truncate">{card.title}</span>
                  <span className="text-[11px] font-bold text-[#1AB6AD] whitespace-nowrap">
                    {card.city}
                  </span>
                </div>
                <p className="text-[11px] text-[#BDD3CC] mt-1 leading-relaxed line-clamp-2">
                  {card.summary}
                </p>

                <div className="mt-2 flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-[#9BB7AE] tabular-nums">
                    {card.unlocked
                      ? `فتح‌شده (مرحله ${toPersianDigits(card.unlockLevel)})`
                      : `قفل تا مرحله ${toPersianDigits(card.unlockLevel)}`}
                  </span>

                  {card.claimed ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-[#1AB6AD]">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>جایزه دریافت شد</span>
                    </span>
                  ) : card.canClaim ? (
                    <button
                      type="button"
                      data-testid={`claim-landmark-${card.id}`}
                      onClick={() => onClaimLandmark(card.id, card.rewardCoins)}
                      className="inline-flex items-center gap-1 rounded-xl bg-[#F5C451] hover:bg-[#FFD369] text-[#17221E] font-black text-xs px-3 py-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <CoinEmblem className="w-3.5 h-3.5" />
                      <span>دریافت +{toPersianDigits(card.rewardCoins)} سکه</span>
                    </button>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[11px] text-white/40">
                      <Lock className="w-3 h-3" />
                      <span>+{toPersianDigits(card.rewardCoins)} سکه</span>
                    </span>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

interface RatingPromptModalProps {
  onRateApp: () => void;
  onDismiss: () => void;
}

export function RatingPromptModal({ onRateApp, onDismiss }: RatingPromptModalProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#04120F]/78 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="rate-modal-title"
    >
      <div className="w-full max-w-sm rounded-3xl bg-[#0B2B26] border-2 border-[#F5C451]/70 p-6 text-center shadow-2xl">
        <div className="flex items-center justify-center gap-1.5 mb-3">
          {[1, 2, 3, 4, 5].map((s) => (
            <Star key={s} className="w-7 h-7 fill-[#F5C451] text-[#F5C451]" />
          ))}
        </div>
        <h2 id="rate-modal-title" className="text-xl font-black text-[#FBF4E4]">
          از آمُوزا لذت می‌برید؟
        </h2>
        <p className="text-xs text-[#BDD3CC] mt-2 leading-relaxed">
          شما با موفقیت به مرحله ۱۰ رسیدید! حمایت ۵ ستاره شما انگیزه‌ای بزرگ برای افزودن مراحل و ویژگی‌های تازه فارسی است.
        </p>

        <div className="flex flex-col gap-2.5 mt-5">
          <button
            type="button"
            onClick={onRateApp}
            className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-[#F5C451] hover:bg-[#FFD369] text-[#17221E] font-black text-sm py-3.5 cursor-pointer"
          >
            <Heart className="w-4 h-4 fill-current" />
            <span>ثبت امتیاز ۵ ستاره (+۱۵ سکه هدیه)</span>
          </button>
          <button
            type="button"
            onClick={onDismiss}
            className="w-full rounded-2xl bg-[#0F3831] hover:bg-[#174D44] border border-white/15 text-[#BDD3CC] font-bold text-xs py-3 cursor-pointer"
          >
            بعداً یادآوری نکن
          </button>
        </div>
      </div>
    </div>
  );
}
