import { buildCrosswordLayout } from './crosswordLayout';
import { canFormWord, normalizePersian, splitPersianLetters } from './persian';
import { BoardDisplayMode, ActivePuzzleState, ECONOMY, LevelDefinition, LexiconEntry } from './types';

export type WordCheckOutcome =
  | { type: 'answer'; word: string; answerIndex: number }
  | { type: 'alreadyFound'; word: string }
  | { type: 'bonus'; word: string }
  | { type: 'alreadyBonus'; word: string }
  | { type: 'invalid' };

export function evaluateSwipedWord(
  level: LevelDefinition,
  rawWord: string,
  foundAnswers: string[],
  foundBonusWords: string[],
  lexiconByNormalized: Map<string, LexiconEntry>,
): WordCheckOutcome {
  const norm = normalizePersian(rawWord);
  if (norm.length < 2) return { type: 'invalid' };
  if (!canFormWord(norm, level.letters)) return { type: 'invalid' };

  const answerIndex = level.answers.findIndex((ans) => normalizePersian(ans) === norm);
  if (answerIndex !== -1) {
    const matchedWord = level.answers[answerIndex];
    const already = foundAnswers.some((f) => normalizePersian(f) === norm);
    return already
      ? { type: 'alreadyFound', word: matchedWord }
      : { type: 'answer', word: matchedWord, answerIndex };
  }

  const lexEntry = lexiconByNormalized.get(norm);
  if (lexEntry) {
    const alreadyBonus = foundBonusWords.some((b) => normalizePersian(b) === norm);
    return alreadyBonus
      ? { type: 'alreadyBonus', word: lexEntry.word }
      : { type: 'bonus', word: lexEntry.word };
  }

  return { type: 'invalid' };
}

export interface LetterHintSelection {
  answerIndex: number;
  charIndex: number;
  letter: string;
  updatedRevealed: Record<number, number[]>;
  completedWord: string | null;
}

/**
 * Selects an unrevealed cell for the letter hint without ever charging coins for
 * intersection cells that are already visible from another solved or revealed word.
 * Also reports [completedWord] if revealing that cell leaves 0 hidden letters in the word.
 */
export function pickSmartLetterHint(
  level: LevelDefinition,
  foundAnswers: string[],
  revealedLetters: Record<number, number[]>,
  rng: () => number = Math.random,
  boardMode: BoardDisplayMode = 'CROSSWORD',
): LetterHintSelection | null {
  const foundNorms = new Set(foundAnswers.map((w) => normalizePersian(w)));
  const layout = buildCrosswordLayout(level.answers, boardMode);

  const isCellVisiblyRevealed = (answerIdx: number, charIdx: number): boolean => {
    if (foundNorms.has(normalizePersian(level.answers[answerIdx] ?? ''))) return true;
    if ((revealedLetters[answerIdx] ?? []).includes(charIdx)) return true;
    if (layout.mode !== 'CROSSWORD') return false;

    const matchingCell = layout.cells.find((cell) =>
      cell.memberships.some((m) => m.answerIndex === answerIdx && m.charIndex === charIdx),
    );
    if (!matchingCell) return false;

    return matchingCell.memberships.some(
      (m) =>
        foundNorms.has(normalizePersian(m.word)) ||
        (revealedLetters[m.answerIndex] ?? []).includes(m.charIndex),
    );
  };

  const candidates: Array<{ answerIndex: number; charIndex: number; letter: string }> = [];

  for (let answerIdx = 0; answerIdx < level.answers.length; answerIdx += 1) {
    const answerWord = level.answers[answerIdx];
    if (foundNorms.has(normalizePersian(answerWord))) continue;
    const letters = splitPersianLetters(answerWord);
    for (let charIdx = 0; charIdx < letters.length; charIdx += 1) {
      if (!isCellVisiblyRevealed(answerIdx, charIdx)) {
        candidates.push({
          answerIndex: answerIdx,
          charIndex: charIdx,
          letter: letters[charIdx],
        });
      }
    }
  }

  if (candidates.length === 0) return null;

  const chosen = candidates[Math.floor(rng() * candidates.length) % candidates.length];
  const nextRevealed: Record<number, number[]> = { ...revealedLetters };
  const currentSet = new Set(nextRevealed[chosen.answerIndex] ?? []);
  currentSet.add(chosen.charIndex);
  nextRevealed[chosen.answerIndex] = Array.from(currentSet).sort((a, b) => a - b);

  // Sync shared intersections in CROSSWORD mode so every cell visibility check matches
  if (layout.mode === 'CROSSWORD') {
    const chosenCell = layout.cells.find((cell) =>
      cell.memberships.some(
        (m) => m.answerIndex === chosen.answerIndex && m.charIndex === chosen.charIndex,
      ),
    );
    if (chosenCell) {
      for (const m of chosenCell.memberships) {
        const mSet = new Set(nextRevealed[m.answerIndex] ?? []);
        mSet.add(m.charIndex);
        nextRevealed[m.answerIndex] = Array.from(mSet).sort((a, b) => a - b);
      }
    }
  }

  // Check if the chosen word now has all letters visible
  const wordLetters = splitPersianLetters(level.answers[chosen.answerIndex]);
  const isNowComplete = wordLetters.every((_, idx) => {
    if ((nextRevealed[chosen.answerIndex] ?? []).includes(idx)) return true;
    if (layout.mode !== 'CROSSWORD') return false;
    const cell = layout.cells.find((c) =>
      c.memberships.some((m) => m.answerIndex === chosen.answerIndex && m.charIndex === idx),
    );
    return cell
      ? cell.memberships.some(
          (m) =>
            foundNorms.has(normalizePersian(m.word)) ||
            (nextRevealed[m.answerIndex] ?? []).includes(m.charIndex),
        )
      : false;
  });

  return {
    answerIndex: chosen.answerIndex,
    charIndex: chosen.charIndex,
    letter: chosen.letter,
    updatedRevealed: nextRevealed,
    completedWord: isNowComplete ? level.answers[chosen.answerIndex] : null,
  };
}

export function shuffleDistinct(
  letters: string[],
  rng: () => number = Math.random,
): string[] {
  if (letters.length <= 1) return [...letters];
  const hasDistinctLetters = new Set(letters).size > 1;
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const candidate = [...letters];
    for (let i = candidate.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rng() * (i + 1));
      [candidate[i], candidate[j]] = [candidate[j], candidate[i]];
    }
    if (!hasDistinctLetters || candidate.some((ch, idx) => ch !== letters[idx])) {
      return candidate;
    }
  }
  return [...letters.slice(1), letters[0]];
}

export function calculateStars(hintsUsed: number): number {
  if (hintsUsed <= 0) return 3;
  if (hintsUsed <= 2) return 2;
  return 1;
}

export function computeLevelCompletionCoins(
  level: LevelDefinition,
  isDaily: boolean,
  alreadyCleared: boolean,
): number {
  if (isDaily) return ECONOMY.DAILY_CHALLENGE_COINS;
  if (alreadyCleared) return ECONOMY.REPLAY_LEVEL_COINS;
  return level.rewardCoins > 0 ? level.rewardCoins : 10;
}

export function computeDailyLevelIndex(dateKey: string, totalLevels: number): number {
  let hash = 2166136261;
  for (let i = 0; i < dateKey.length; i += 1) {
    hash ^= dateKey.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const positive = hash >>> 0;
  // Use levels 10..Math.min(totalLevels, 800) so daily challenge feels fair & engaging
  const span = Math.max(1, Math.min(totalLevels, 800) - 9);
  return 10 + (positive % span);
}

export function formatUtcDateKey(date: Date = new Date()): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function createEmptyPuzzleState(
  levelId: number,
  isDaily: boolean,
  dailyDateKey: string,
): ActivePuzzleState {
  return {
    levelId,
    isDaily,
    dailyDateKey,
    foundAnswers: [],
    foundBonusWords: [],
    revealedLetters: {},
    hintsUsed: 0,
    comboStreak: 0,
    bestCombo: 0,
  };
}
