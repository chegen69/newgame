import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChapterMapScreen } from './components/ChapterMapScreen';
import { GamePlayScreen } from './components/GamePlayScreen';
import { LandmarksModal, RatingPromptModal, SpinWheelModal } from './components/GrowthModals';
import {
  DailyChallengeModal,
  MeaningsModal,
  PauseModal,
  ProfileModal,
  SettingsModal,
  ShopModal,
  VictoryModal,
} from './components/Modals';
import { ParticleBurst } from './components/ParticleBurst';
import { SpeedChallengeModal } from './components/SpeedChallengeModal';
import { TitleScreen } from './components/TitleScreen';
import { GameContent, getProverbForDate, getStarterContent, loadGameContent } from './game/contentLoader';
import {
  calculateStars,
  computeDailyLevelIndex,
  computeLevelCompletionCoins,
  createEmptyPuzzleState,
  evaluateSwipedWord,
  formatUtcDateKey,
  pickSmartLetterHint,
  shuffleDistinct,
} from './game/evaluator';
import { normalizePersian, toPersianDigits } from './game/persian';
import {
  advancePiggyBank,
  claimPiggyBank,
  getLandmarkStates,
  getSpinAvailability,
} from './game/progression';
import { sharePuzzleCard } from './game/shareCard';
import { soundEngine } from './game/sound';
import {
  DEFAULT_PROGRESS,
  loadActivePuzzle,
  loadAudioSettings,
  loadProgress,
  saveActivePuzzle,
  saveAudioSettings,
  saveProgress,
} from './game/storage';
import {
  ActivePuzzleState,
  AudioSettings,
  ECONOMY,
  GameScreen,
  HINT_COSTS,
  ModalKind,
  PlayerProgress,
  VictorySnapshot,
} from './game/types';

export default function App() {
  const [content, setContent] = useState<GameContent>(() => getStarterContent());

  const [progress, setProgress] = useState<PlayerProgress>(() => loadProgress());
  const [audioSettings, setAudioSettings] = useState<AudioSettings>(() => loadAudioSettings());
  const [activePuzzle, setActivePuzzle] = useState<ActivePuzzleState | null>(() => loadActivePuzzle());

  const [screen, setScreen] = useState<GameScreen>('title');
  const [modal, setModal] = useState<ModalKind>('none');
  const [focusedMeaningWord, setFocusedMeaningWord] = useState<string | null>(null);
  const [victorySnapshot, setVictorySnapshot] = useState<VictorySnapshot | null>(null);
  const [pendingPostRateTarget, setPendingPostRateTarget] = useState<{
    action: 'next' | 'home';
    nextLevelId?: number;
    isDaily?: boolean;
  } | null>(null);

  const [wheelLetters, setWheelLetters] = useState<string[]>([]);
  const [wordDraft, setWordDraft] = useState('');
  const [feedbackBanner, setFeedbackBanner] = useState<{
    text: string;
    tone: 'good' | 'bonus' | 'warn' | 'info';
  } | null>(null);
  const [shakeWrong, setShakeWrong] = useState(false);
  const [showParticles, setShowParticles] = useState(false);
  const [showSpeedChallenge, setShowSpeedChallenge] = useState(false);

  const autostartDoneRef = useRef(false);
  const todayKey = useMemo(() => formatUtcDateKey(), []);

  useEffect(() => {
    soundEngine.updateSettings(audioSettings);
    saveAudioSettings(audioSettings);
  }, [audioSettings]);

  useEffect(() => {
    saveProgress(progress);
  }, [progress]);

  useEffect(() => {
    saveActivePuzzle(activePuzzle);
  }, [activePuzzle]);

  // Mirror Game State Machine onto <body data-state="...">
  useEffect(() => {
    let bodyState = 'title';
    if (modal === 'victory') {
      bodyState = 'gameover';
    } else if (modal === 'pause') {
      bodyState = 'paused';
    } else if (screen === 'playing') {
      bodyState = 'playing';
    }
    document.body.dataset.state = bodyState;
  }, [screen, modal]);

  useEffect(() => {
    loadGameContent()
      .then((loaded) => {
        setContent(loaded);
      })
      .catch(() => {
        // Starter content keeps game playable even if offline/slow network
      });
  }, []);

  const showFeedback = useCallback(
    (text: string, tone: 'good' | 'bonus' | 'warn' | 'info') => {
      setFeedbackBanner({ text, tone });
    },
    [],
  );

  const startLevel = useCallback(
    (levelId: number, isDaily = false) => {
      const launchWith = (source: GameContent) => {
        const clampedId = Math.max(1, Math.min(source.levels.length, levelId));
        const level = source.levelsById.get(clampedId);
        if (!level) return;

        soundEngine.unlockAndStartMusic();

        let nextPuzzle: ActivePuzzleState;
        if (
          activePuzzle &&
          activePuzzle.levelId === clampedId &&
          activePuzzle.isDaily === isDaily &&
          (!isDaily || activePuzzle.dailyDateKey === todayKey) &&
          activePuzzle.foundAnswers.length < level.answers.length
        ) {
          nextPuzzle = activePuzzle;
        } else {
          nextPuzzle = createEmptyPuzzleState(clampedId, isDaily, isDaily ? todayKey : '');
        }

        setActivePuzzle(nextPuzzle);
        setWheelLetters(level.letters);
        setWordDraft('');
        setFeedbackBanner(null);
        setVictorySnapshot(null);
        setModal('none');
        setScreen('playing');

        if (document.activeElement instanceof HTMLElement) {
          document.activeElement.blur();
        }
      };

      if (content.levelsById.has(levelId) || content.isFullBundleLoaded) {
        launchWith(content);
      } else {
        void loadGameContent().then((loaded) => {
          setContent(loaded);
          launchWith(loaded);
        });
      }
    },
    [content, activePuzzle, todayKey],
  );

  // ?autostart=1 support
  useEffect(() => {
    if (autostartDoneRef.current) return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') !== '1') {
      autostartDoneRef.current = true;
      return;
    }
    if (content.levelsById.has(progress.unlockedLevel) || content.isFullBundleLoaded) {
      autostartDoneRef.current = true;
      startLevel(progress.unlockedLevel, false);
    }
  }, [content, progress.unlockedLevel, startLevel]);

  const completePuzzle = useCallback(
    (finalPuzzle: ActivePuzzleState) => {
      if (!content) return;
      const level = content.levelsById.get(finalPuzzle.levelId);
      if (!level) return;

      const stars = calculateStars(finalPuzzle.hintsUsed);
      const alreadyCleared = (progress.levelStars[level.id] ?? 0) > 0;
      const earnedCoins = computeLevelCompletionCoins(level, finalPuzzle.isDaily, alreadyCleared);
      const isFirstClear = !alreadyCleared && !finalPuzzle.isDaily;

      const updatedStars = {
        ...progress.levelStars,
        [level.id]: Math.max(progress.levelStars[level.id] ?? 0, stars),
      };

      const nextUnlocked = finalPuzzle.isDaily
        ? progress.unlockedLevel
        : Math.max(progress.unlockedLevel, Math.min(content.levels.length, level.id + 1));

      const nextDailyCompleted =
        finalPuzzle.isDaily && !progress.dailyChallengesCompleted.includes(todayKey)
          ? [...progress.dailyChallengesCompleted, todayKey]
          : progress.dailyChallengesCompleted;

      setProgress((prev) => ({
        ...prev,
        coins: prev.coins + earnedCoins,
        unlockedLevel: nextUnlocked,
        levelStars: updatedStars,
        totalWordsFound: prev.totalWordsFound + (isFirstClear || finalPuzzle.isDaily ? level.answers.length : 0),
        dailyChallengesCompleted: nextDailyCompleted,
      }));

      setActivePuzzle(null);
      soundEngine.playLevelComplete();
      setShowParticles(true);

      setVictorySnapshot({
        levelId: level.id,
        isDaily: finalPuzzle.isDaily,
        stars,
        earnedCoins,
        doubleAdClaimed: false,
        isFirstClear,
        bonusWordsCount: finalPuzzle.foundBonusWords.length,
        bestCombo: Math.max(finalPuzzle.bestCombo, 1),
        proverb: getProverbForDate(content.proverbs, `${todayKey}-${level.id}`),
      });
      setModal('victory');
    },
    [content, progress.levelStars, progress.unlockedLevel, progress.dailyChallengesCompleted, todayKey],
  );

  // Keyboard shortcuts: Enter/Space on Title starts game, Esc/P toggles Pause, M toggles Mute
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;

      if (screen === 'title' && modal === 'none' && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        startLevel(progress.unlockedLevel, false);
        return;
      }

      if (e.key === 'Escape' || e.key.toLowerCase() === 'p') {
        if (modal !== 'none' && modal !== 'victory') {
          setModal('none');
        } else if (screen === 'playing' && modal === 'none') {
          setModal('pause');
        }
        return;
      }

      if (e.key.toLowerCase() === 'm') {
        setAudioSettings((prev) => ({
          ...prev,
          sfxEnabled: !prev.sfxEnabled,
          musicEnabled: !prev.sfxEnabled,
        }));
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [screen, modal, progress.unlockedLevel, startLevel]);

  const currentLevel = useMemo(() => {
    if (!content || !activePuzzle) return null;
    return content.levelsById.get(activePuzzle.levelId) ?? null;
  }, [content, activePuzzle]);

  const currentChapter = useMemo(() => {
    if (!content || !currentLevel) return undefined;
    return content.chapters.find((c) => c.id === currentLevel.chapterId);
  }, [content, currentLevel]);

  const handleWordSubmit = useCallback(
    (rawWord: string) => {
      if (!content || !activePuzzle || !currentLevel) return;

      const outcome = evaluateSwipedWord(
        currentLevel,
        rawWord,
        activePuzzle.foundAnswers,
        activePuzzle.foundBonusWords,
        content.lexiconByNormalized,
      );

      if (outcome.type === 'answer') {
        const nextFound = [...activePuzzle.foundAnswers, outcome.word];
        const nextCombo = activePuzzle.comboStreak + 1;
        const nextBest = Math.max(activePuzzle.bestCombo, nextCombo);
        const updatedPuzzle: ActivePuzzleState = {
          ...activePuzzle,
          foundAnswers: nextFound,
          comboStreak: nextCombo,
          bestCombo: nextBest,
        };
        setActivePuzzle(updatedPuzzle);
        soundEngine.playWordFound();
        setShowParticles(true);

        if (nextFound.length >= currentLevel.answers.length) {
          completePuzzle(updatedPuzzle);
        } else {
          showFeedback(`آفرین! واژه «${outcome.word}» پیدا شد`, 'good');
        }
        return;
      }

      if (outcome.type === 'alreadyFound') {
        showFeedback(`واژه «${outcome.word}» قبلاً پیدا شده است`, 'info');
        return;
      }

      if (outcome.type === 'bonus') {
        if (activePuzzle.foundBonusWords.length >= ECONOMY.MAX_BONUS_WORDS_PER_LEVEL) {
          showFeedback('سقف واژه‌های اضافی این مرحله پر شده است', 'info');
          return;
        }
        const updatedPuzzle: ActivePuzzleState = {
          ...activePuzzle,
          foundBonusWords: [...activePuzzle.foundBonusWords, outcome.word],
          comboStreak: activePuzzle.comboStreak + 1,
          bestCombo: Math.max(activePuzzle.bestCombo, activePuzzle.comboStreak + 1),
        };
        const piggyUpdate = advancePiggyBank(progress.piggyProgress);
        setActivePuzzle(updatedPuzzle);
        setProgress((prev) => ({
          ...prev,
          coins: prev.coins + ECONOMY.BONUS_WORD_COINS,
          totalBonusFound: prev.totalBonusFound + 1,
          piggyProgress: advancePiggyBank(prev.piggyProgress).nextProgress,
        }));
        soundEngine.playBonusWord();
        if (piggyUpdate.isFull) {
          showFeedback(
            `قلک پر شد! برای دریافت +${toPersianDigits(ECONOMY.BONUS_PIGGY_REWARD)} سکه روی قلک بزنید`,
            'bonus',
          );
        } else {
          showFeedback(
            `واژه اضافی «${outcome.word}» (+${toPersianDigits(ECONOMY.BONUS_WORD_COINS)} سکه)`,
            'bonus',
          );
        }
        return;
      }

      if (outcome.type === 'alreadyBonus') {
        showFeedback(`واژه اضافی «${outcome.word}» قبلاً ثبت شده است`, 'info');
        return;
      }

      // Invalid word
      setActivePuzzle((prev) => (prev ? { ...prev, comboStreak: 0 } : prev));
      soundEngine.playInvalid();
      setShakeWrong(true);
      window.setTimeout(() => setShakeWrong(false), 300);
      showFeedback('این ترکیب در واژه‌نامه این مرحله نیست', 'warn');
    },
    [content, activePuzzle, currentLevel, completePuzzle, showFeedback],
  );

  const handleUseHintLetter = useCallback(() => {
    if (!activePuzzle || !currentLevel) return;
    if (progress.coins < HINT_COSTS.letter) {
      showFeedback('سکه کافی نیست! برای سکه رایگان فروشگاه را باز کنید', 'warn');
      return;
    }

    const selection = pickSmartLetterHint(
      currentLevel,
      activePuzzle.foundAnswers,
      activePuzzle.revealedLetters,
      Math.random,
      audioSettings.boardMode,
    );
    if (!selection) {
      showFeedback('همه حروف این جدول آشکار شده‌اند', 'info');
      return;
    }

    const nextFound =
      selection.completedWord &&
      !activePuzzle.foundAnswers.some(
        (w) => normalizePersian(w) === normalizePersian(selection.completedWord!),
      )
        ? [...activePuzzle.foundAnswers, selection.completedWord]
        : activePuzzle.foundAnswers;

    const updatedPuzzle: ActivePuzzleState = {
      ...activePuzzle,
      foundAnswers: nextFound,
      revealedLetters: selection.updatedRevealed,
      hintsUsed: activePuzzle.hintsUsed + 1,
    };

    setProgress((prev) => ({ ...prev, coins: prev.coins - HINT_COSTS.letter }));
    setActivePuzzle(updatedPuzzle);
    soundEngine.playHint();

    if (nextFound.length >= currentLevel.answers.length) {
      completePuzzle(updatedPuzzle);
    } else if (selection.completedWord) {
      showFeedback(`واژه «${selection.completedWord}» کامل شد!`, 'good');
    } else {
      showFeedback(`حرف «${selection.letter}» آشکار شد`, 'info');
    }
  }, [activePuzzle, currentLevel, progress.coins, audioSettings.boardMode, completePuzzle, showFeedback]);

  const handleUseHintWord = useCallback(() => {
    if (!activePuzzle || !currentLevel) return;
    if (progress.coins < HINT_COSTS.word) {
      showFeedback('سکه کافی برای راهنمای کلمه نیست', 'warn');
      return;
    }

    const foundSet = new Set(activePuzzle.foundAnswers.map((w) => normalizePersian(w)));
    const targetWord = currentLevel.answers.find((w) => !foundSet.has(normalizePersian(w)));
    if (!targetWord) return;

    const updatedPuzzle: ActivePuzzleState = {
      ...activePuzzle,
      foundAnswers: [...activePuzzle.foundAnswers, targetWord],
      hintsUsed: activePuzzle.hintsUsed + 1,
    };

    setProgress((prev) => ({ ...prev, coins: prev.coins - HINT_COSTS.word }));
    setActivePuzzle(updatedPuzzle);
    soundEngine.playHint();

    if (updatedPuzzle.foundAnswers.length >= currentLevel.answers.length) {
      completePuzzle(updatedPuzzle);
    } else {
      showFeedback(`واژه «${targetWord}» آشکار شد`, 'good');
    }
  }, [activePuzzle, currentLevel, progress.coins, completePuzzle, showFeedback]);

  const handleShuffleLetters = useCallback(() => {
    setWheelLetters((prev) => shuffleDistinct(prev));
    soundEngine.playShuffle();
    showFeedback('حروف چرخ بر زده شدند (رایگان)', 'info');
  }, [showFeedback]);

  const handleClaimWeekly = () => {
    if (progress.lastWeeklyClaimDate === todayKey) return;
    const reward = ECONOMY.WEEKLY_REWARDS[progress.weeklyDay % ECONOMY.WEEKLY_REWARDS.length];
    setProgress((prev) => ({
      ...prev,
      coins: prev.coins + reward,
      weeklyDay: (prev.weeklyDay + 1) % ECONOMY.WEEKLY_REWARDS.length,
      lastWeeklyClaimDate: todayKey,
    }));
    soundEngine.playWordFound();
  };

  const handleWatchRewardedAd = () => {
    const usedToday = progress.adsWatchedDate === todayKey ? progress.adsWatchedCount : 0;
    if (usedToday >= ECONOMY.DAILY_AD_LIMIT) return;
    setProgress((prev) => ({
      ...prev,
      coins: prev.coins + ECONOMY.REWARDED_AD_COINS,
      adsWatchedDate: todayKey,
      adsWatchedCount: usedToday + 1,
    }));
    soundEngine.playBonusWord();
  };

  const handleWatchVictoryDoubleAd = () => {
    if (!victorySnapshot || victorySnapshot.doubleAdClaimed) return;
    const bonusCoins = victorySnapshot.earnedCoins > 0 ? victorySnapshot.earnedCoins : 10;
    setProgress((prev) => ({
      ...prev,
      coins: prev.coins + bonusCoins,
    }));
    setVictorySnapshot((prev) =>
      prev
        ? {
            ...prev,
            earnedCoins: prev.earnedCoins + bonusCoins,
            doubleAdClaimed: true,
          }
        : null,
    );
    soundEngine.playBonusWord();
  };

  const handleClaimPiggyBank = useCallback(() => {
    const res = claimPiggyBank(progress.piggyProgress);
    if (!res.claimed) return;
    setProgress((prev) => ({
      ...prev,
      coins: prev.coins + res.rewardCoins,
      piggyProgress: res.nextProgress,
    }));
    soundEngine.playBonusWord();
    showFeedback(
      `قلک واژه‌های اضافی باز شد! +${toPersianDigits(res.rewardCoins)} سکه هدیه`,
      'bonus',
    );
  }, [progress.piggyProgress, showFeedback]);

  const handleSpinReward = (coinsWon: number, isAdSpin: boolean) => {
    setProgress((prev) => {
      const usedToday = prev.lastSpinDate === todayKey ? prev.spinsUsedToday : 0;
      const expectedNext = isAdSpin ? 2 : 1;
      if (isAdSpin && usedToday !== 1) return prev;
      if (!isAdSpin && usedToday !== 0) return prev;
      return {
        ...prev,
        coins: prev.coins + coinsWon,
        lastSpinDate: todayKey,
        spinsUsedToday: expectedNext,
      };
    });
    soundEngine.playBonusWord();
  };

  const handleClaimLandmark = (landmarkId: string, coinsReward: number) => {
    setProgress((prev) => {
      if (prev.claimedLandmarks.includes(landmarkId)) return prev;
      return {
        ...prev,
        coins: prev.coins + coinsReward,
        claimedLandmarks: [...prev.claimedLandmarks, landmarkId],
      };
    });
    soundEngine.playBonusWord();
  };

  const handleSharePuzzle = useCallback(async () => {
    if (!currentLevel || !activePuzzle) return;
    const outcome = await sharePuzzleCard(
      currentLevel,
      currentChapter?.title ?? 'سرزمین واژه‌ها',
      activePuzzle.foundAnswers,
    );
    if (outcome === 'shared') {
      showFeedback('تصویر معما آماده اشتراک‌گذاری شد!', 'good');
    } else if (outcome === 'downloaded') {
      showFeedback('تصویر کارت معما ذخیره شد؛ برای دوستان بفرستید!', 'info');
    } else {
      showFeedback('ساخت تصویر معما روی این مرورگر انجام نشد', 'warn');
    }
  }, [currentLevel, currentChapter?.title, activePuzzle, showFeedback]);

  const completePostRateNavigation = (target: typeof pendingPostRateTarget) => {
    setPendingPostRateTarget(null);
    if (!target) {
      setModal('none');
      return;
    }
    if (target.action === 'next') {
      if (target.isDaily) {
        setModal('none');
        setScreen('chapters');
      } else {
        startLevel(target.nextLevelId ?? progress.unlockedLevel, false);
      }
    } else {
      setModal('none');
      setScreen('title');
    }
  };

  const handleRateApp = () => {
    setProgress((prev) => ({
      ...prev,
      coins: prev.ratedPromptDismissed ? prev.coins : prev.coins + 15,
      ratedPromptDismissed: true,
    }));
    soundEngine.playBonusWord();
    completePostRateNavigation(pendingPostRateTarget);
  };

  const handleDismissRate = () => {
    setProgress((prev) => ({
      ...prev,
      ratedPromptDismissed: true,
    }));
    completePostRateNavigation(pendingPostRateTarget);
  };

  const dailyLevelId = computeDailyLevelIndex(todayKey, ECONOMY.TOTAL_LEVELS);
  const dailyDoneToday = progress.dailyChallengesCompleted.includes(todayKey);
  const spinAvailability = getSpinAvailability(progress, todayKey);
  const hasClaimableLandmark = getLandmarkStates(
    progress.unlockedLevel,
    progress.claimedLandmarks,
  ).some((item) => item.canClaim);

  return (
    <div className="h-full w-full bg-[#071B18]">
      {screen === 'title' && (
        <TitleScreen
          progress={progress}
          totalLevels={ECONOMY.TOTAL_LEVELS}
          wordCount={content.lexiconByNormalized.size}
          meaningCount={content.meaningsByNormalized.size}
          dailyCompletedToday={dailyDoneToday}
          hasFreeSpin={spinAvailability.canFreeSpin}
          hasClaimableLandmark={hasClaimableLandmark}
          onStartContinue={() => startLevel(progress.unlockedLevel, false)}
          onOpenChapters={() => setScreen('chapters')}
          onOpenDaily={() => setModal('daily')}
          onOpenSpin={() => setModal('spin')}
          onOpenLandmarks={() => setModal('landmarks')}
          onOpenShop={() => setModal('shop')}
          onOpenProfile={() => setModal('profile')}
          onOpenSettings={() => setModal('settings')}
          onOpenSpeedChallenge={() => setShowSpeedChallenge(true)}
        />
      )}

      {screen === 'chapters' && (
        <ChapterMapScreen
          chapters={content.chapters}
          progress={progress}
          onSelectLevel={(id) => startLevel(id, false)}
          onBack={() => setScreen('title')}
        />
      )}

      {screen === 'playing' && currentLevel && activePuzzle && (
        <GamePlayScreen
          level={currentLevel}
          chapter={currentChapter}
          puzzle={activePuzzle}
          wheelLetters={wheelLetters}
          coins={progress.coins}
          piggyProgress={progress.piggyProgress}
          wordDraft={wordDraft}
          feedbackBanner={feedbackBanner}
          shakeWrong={shakeWrong}
          audioSettings={audioSettings}
          onWordSubmit={handleWordSubmit}
          onWordDraftChange={setWordDraft}
          onUseHintLetter={handleUseHintLetter}
          onUseHintWord={handleUseHintWord}
          onShuffleLetters={handleShuffleLetters}
          onOpenMeanings={() => {
            setFocusedMeaningWord(null);
            setModal('meanings');
          }}
          onOpenShop={() => setModal('shop')}
          onClaimPiggyBank={handleClaimPiggyBank}
          onSharePuzzle={handleSharePuzzle}
          onToggleMute={() =>
            setAudioSettings((prev) => ({
              ...prev,
              sfxEnabled: !prev.sfxEnabled,
              musicEnabled: !prev.sfxEnabled,
            }))
          }
          onPause={() => setModal('pause')}
          onInspectMeaning={(word) => {
            setFocusedMeaningWord(word);
            setModal('meanings');
          }}
        />
      )}

      {modal === 'victory' && victorySnapshot && (
        <VictoryModal
          snapshot={victorySnapshot}
          onWatchDoubleAd={handleWatchVictoryDoubleAd}
          onNextLevel={() => {
            const nextLevelId = Math.min(content.levels.length, victorySnapshot.levelId + 1);
            if (!progress.ratedPromptDismissed && victorySnapshot.levelId >= 10) {
              setPendingPostRateTarget({
                action: 'next',
                nextLevelId,
                isDaily: victorySnapshot.isDaily,
              });
              setModal('rate');
              return;
            }
            if (victorySnapshot.isDaily) {
              setModal('none');
              setScreen('chapters');
            } else {
              startLevel(nextLevelId, false);
            }
          }}
          onGoHome={() => {
            if (!progress.ratedPromptDismissed && victorySnapshot.levelId >= 10) {
              setPendingPostRateTarget({ action: 'home' });
              setModal('rate');
              return;
            }
            setModal('none');
            setScreen('title');
          }}
        />
      )}

      {modal === 'pause' && (
        <PauseModal
          onResume={() => setModal('none')}
          onRestartLevel={() => {
            if (!activePuzzle) return;
            const fresh = createEmptyPuzzleState(
              activePuzzle.levelId,
              activePuzzle.isDaily,
              activePuzzle.dailyDateKey,
            );
            setActivePuzzle(fresh);
            setWheelLetters(currentLevel?.letters ?? []);
            setFeedbackBanner(null);
            setModal('none');
          }}
          onChapters={() => {
            setModal('none');
            setScreen('chapters');
          }}
          onHome={() => {
            setModal('none');
            setScreen('title');
          }}
        />
      )}

      {modal === 'daily' && (
        <DailyChallengeModal
          progress={progress}
          todayKey={todayKey}
          dailyLevelId={dailyLevelId}
          onClaimWeekly={handleClaimWeekly}
          onPlayDaily={() => startLevel(dailyLevelId, true)}
          onClose={() => setModal('none')}
        />
      )}

      {modal === 'shop' && (
        <ShopModal
          progress={progress}
          todayKey={todayKey}
          onWatchRewardedAd={handleWatchRewardedAd}
          onClose={() => setModal('none')}
        />
      )}

      {modal === 'spin' && (
        <SpinWheelModal
          progress={progress}
          todayKey={todayKey}
          onSpinReward={handleSpinReward}
          onClose={() => setModal('none')}
        />
      )}

      {modal === 'landmarks' && (
        <LandmarksModal
          progress={progress}
          onClaimLandmark={handleClaimLandmark}
          onClose={() => setModal('none')}
        />
      )}

      {modal === 'rate' && (
        <RatingPromptModal onRateApp={handleRateApp} onDismiss={handleDismissRate} />
      )}

      {modal === 'profile' && (
        <ProfileModal
          progress={progress}
          onRename={(playerName) => setProgress((prev) => ({ ...prev, playerName }))}
          onClose={() => setModal('none')}
        />
      )}

      {modal === 'settings' && (
        <SettingsModal
          settings={audioSettings}
          onChange={setAudioSettings}
          onResetProgress={() => {
            setActivePuzzle(null);
            setProgress({ ...DEFAULT_PROGRESS });
            setModal('none');
            setScreen('title');
          }}
          onClose={() => setModal('none')}
        />
      )}

      {modal === 'meanings' && activePuzzle && (
        <MeaningsModal
          puzzle={activePuzzle}
          focusedWord={focusedMeaningWord}
          meaningsByNormalized={content.meaningsByNormalized}
          onClose={() => setModal('none')}
        />
      )}
      {showSpeedChallenge && (
        <SpeedChallengeModal
          lexiconWords={[]}
          onFinishScore={(wordsCount, coinsEarned) => {
            if (coinsEarned > 0) {
              setProgress((prev) => ({
                ...prev,
                coins: prev.coins + coinsEarned,
                totalWordsFound: prev.totalWordsFound + wordsCount,
              }));
              setShowParticles(true);
              soundEngine.playBonusWord();
              showFeedback(`چالش سرعت تمام شد! +${toPersianDigits(coinsEarned)} سکه برنده شدید`, 'bonus');
            }
            setShowSpeedChallenge(false);
          }}
          onClose={() => setShowSpeedChallenge(false)}
        />
      )}
      <ParticleBurst active={showParticles} onComplete={() => setShowParticles(false)} />
    </div>
  );
}
