import { useMemo } from 'react';
import { buildCrosswordLayout, cellKey } from '../game/crosswordLayout';
import { normalizePersian, splitPersianLetters } from '../game/persian';
import { BoardDisplayMode } from '../game/types';

interface AnswerBoardProps {
  answers: string[];
  foundAnswers: string[];
  revealedLetters: Record<number, number[]>;
  shakeWrong: boolean;
  boardMode?: BoardDisplayMode;
  onInspectMeaning: (word: string) => void;
}

export function AnswerBoard({
  answers,
  foundAnswers,
  revealedLetters,
  shakeWrong,
  boardMode = 'CROSSWORD',
  onInspectMeaning,
}: AnswerBoardProps) {
  const layout = useMemo(() => buildCrosswordLayout(answers, boardMode), [answers, boardMode]);
  const foundNormSet = useMemo(
    () => new Set(foundAnswers.map((w) => normalizePersian(w))),
    [foundAnswers],
  );

  if (layout.mode === 'ROWS' || layout.cols === 0) {
    return (
      <div
        className={`flex flex-col items-center justify-center gap-2.5 w-full ${
          shakeWrong ? 'animate-board-shake' : ''
        }`}
        data-testid="rows-board"
      >
        <div className="flex flex-col items-center justify-center gap-2.5 rounded-3xl bg-[#09241F]/65 border border-[#1AB6AD]/25 px-5 py-5 shadow-2xl">
          {answers.map((word, answerIdx) => {
            const isSolved = foundNormSet.has(normalizePersian(word));
            const letters = splitPersianLetters(word);
            const revealedIndices = revealedLetters[answerIdx] ?? [];
            return (
              <div key={`${answerIdx}-${word}`} className="flex items-center gap-1.5" dir="rtl">
                {letters.map((ch, charIdx) => {
                  const visible = isSolved || revealedIndices.includes(charIdx);
                  return (
                    <button
                      key={charIdx}
                      type="button"
                      disabled={!isSolved}
                      onClick={() => isSolved && onInspectMeaning(word)}
                      aria-label={visible ? ch : 'حرف پنهان'}
                      className={`w-10 h-10 sm:w-11 sm:h-11 rounded-xl font-black text-lg flex items-center justify-center border transition ${
                        isSolved
                          ? 'bg-[#F5C451] text-[#17221E] border-[#FFF1C1] shadow-md cursor-pointer animate-cell-pop'
                          : visible
                            ? 'bg-[#FBF4E4] text-[#0D322C] border-[#1AB6AD] shadow-sm animate-cell-pop cursor-default'
                            : 'bg-[#0C332D]/85 text-transparent border-[#1AB6AD]/30 cursor-default'
                      }`}
                    >
                      {visible ? ch : ''}
                    </button>
                  );
                })}
              </div>
            );
          })}
        </div>

        {foundAnswers.length > 0 && (
          <div className="flex flex-wrap items-center justify-center gap-1.5 mt-1" dir="rtl">
            {foundAnswers.map((w) => (
              <button
                key={w}
                type="button"
                onClick={() => onInspectMeaning(w)}
                className="rounded-lg bg-[#0F3C34] hover:bg-[#175147] border border-[#F5C451]/40 px-2.5 py-0.5 text-xs font-bold text-[#FBF4E4] cursor-pointer transition"
              >
                {w}
              </button>
            ))}
          </div>
        )}
      </div>
    );
  }

  // Responsive tile size clamped so any grid up to 10x9 fits cleanly on desktop & mobile
  const maxDim = Math.max(layout.cols, layout.rows);
  const tileSizeClass =
    maxDim <= 5
      ? 'w-12 h-12 sm:w-14 sm:h-14 text-xl sm:text-2xl'
      : maxDim <= 7
        ? 'w-9 h-9 sm:w-11 sm:h-11 text-base sm:text-lg'
        : 'w-7 h-7 sm:w-9 sm:h-9 text-sm sm:text-base';

  const rowIndices = Array.from({ length: layout.rows }, (_, i) => i);
  const colIndices = Array.from({ length: layout.cols }, (_, i) => i);

  return (
    <div
      className={`flex flex-col items-center justify-center gap-2.5 w-full ${
        shakeWrong ? 'animate-board-shake' : ''
      }`}
      data-testid="crossword-board"
    >
      {/* Explicitly render in LTR grid direction while reversing column index so RTL reads right-to-left */}
      <div
        className="flex flex-col gap-1.5 sm:gap-2 rounded-3xl bg-[#09241F]/70 border border-[#F5C451]/25 px-5 py-5 sm:px-8 sm:py-6 shadow-2xl"
        dir="ltr"
      >
        {rowIndices.map((r) => (
          <div key={r} className="flex items-center gap-1.5 sm:gap-2">
            {colIndices.map((visualCol) => {
              const logicalCol = layout.cols - 1 - visualCol;
              const cell = layout.cellMap.get(cellKey(r, logicalCol));
              if (!cell) {
                return <div key={visualCol} className={`${tileSizeClass} opacity-0 pointer-events-none`} />;
              }

              const solvedMembership = cell.memberships.find((m) =>
                foundNormSet.has(normalizePersian(m.word)),
              );
              const isCellSolved = Boolean(solvedMembership);
              const isHinted = cell.memberships.some((m) =>
                (revealedLetters[m.answerIndex] ?? []).includes(m.charIndex),
              );
              const visible = isCellSolved || isHinted;

              return (
                <button
                  key={visualCol}
                  type="button"
                  disabled={!isCellSolved}
                  onClick={() => solvedMembership && onInspectMeaning(solvedMembership.word)}
                  aria-label={visible ? cell.displayLetter : 'خانه جدول'}
                  className={`${tileSizeClass} rounded-lg sm:rounded-xl font-black flex items-center justify-center border transition ${
                    isCellSolved
                      ? 'bg-[#F5C451] text-[#17221E] border-[#FFF1C1] shadow-md cursor-pointer animate-cell-pop'
                      : visible
                        ? 'bg-[#FBF4E4] text-[#0D322C] border-[#1AB6AD] shadow-sm animate-cell-pop cursor-default'
                        : 'bg-[#0C332D]/90 text-transparent border-[#1AB6AD]/35 cursor-default'
                  }`}
                >
                  {visible ? cell.displayLetter : ''}
                </button>
              );
            })}
          </div>
        ))}
      </div>

      {/* Any extra words that couldn't intersect the grid are rendered visibly below it */}
      {layout.unplacedWords.length > 0 && (
        <div
          className="flex flex-wrap items-center justify-center gap-2 mt-1"
          data-testid="unplaced-words-board"
          dir="rtl"
        >
          {layout.unplacedWords.map((unplaced) => {
            const isSolved = foundNormSet.has(normalizePersian(unplaced.word));
            const letters = splitPersianLetters(unplaced.word);
            const revealedIndices = revealedLetters[unplaced.answerIndex] ?? [];
            return (
              <div key={`${unplaced.answerIndex}-${unplaced.word}`} className="flex items-center gap-1">
                {letters.map((ch, charIdx) => {
                  const visible = isSolved || revealedIndices.includes(charIdx);
                  return (
                    <button
                      key={charIdx}
                      type="button"
                      disabled={!isSolved}
                      onClick={() => isSolved && onInspectMeaning(unplaced.word)}
                      aria-label={visible ? ch : 'خانه جدول'}
                      className={`w-8 h-8 sm:w-9 sm:h-9 rounded-lg font-black text-sm sm:text-base flex items-center justify-center border transition ${
                        isSolved
                          ? 'bg-[#F5C451] text-[#17221E] border-[#FFF1C1] shadow-md cursor-pointer animate-cell-pop'
                          : visible
                            ? 'bg-[#FBF4E4] text-[#0D322C] border-[#1AB6AD] shadow-sm animate-cell-pop cursor-default'
                            : 'bg-[#0C332D]/90 text-transparent border-[#1AB6AD]/35 cursor-default'
                      }`}
                    >
                      {visible ? ch : ''}
                    </button>
                  );
                })}
              </div>
            );
          })}
        </div>
      )}

      {/* Solved word badges for quick meaning lookup + accessible verification */}
      {foundAnswers.length > 0 && (
        <div className="flex flex-wrap items-center justify-center gap-1.5 mt-1" dir="rtl">
          {foundAnswers.map((w) => (
            <button
              key={w}
              type="button"
              onClick={() => onInspectMeaning(w)}
              className="rounded-lg bg-[#0F3C34] hover:bg-[#175147] border border-[#F5C451]/40 px-2.5 py-0.5 text-xs font-bold text-[#FBF4E4] cursor-pointer transition"
            >
              {w}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
