package ir.aamoza.wordgame.ui.viewmodel

import android.app.Activity
import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.viewModelScope
import ir.aamoza.wordgame.AppContainer
import ir.aamoza.wordgame.data.repository.HintExecutionResult
import ir.aamoza.wordgame.data.repository.RewardedAdClaimOutcome
import ir.aamoza.wordgame.domain.engine.CrosswordMode
import ir.aamoza.wordgame.domain.engine.PersianText
import ir.aamoza.wordgame.domain.engine.WordEvaluator
import ir.aamoza.wordgame.domain.model.ActivePuzzleProgress
import ir.aamoza.wordgame.domain.model.AudioSettings
import ir.aamoza.wordgame.domain.model.BoardDisplayMode
import ir.aamoza.wordgame.domain.model.ChapterDefinition
import ir.aamoza.wordgame.domain.model.DailyProverb
import ir.aamoza.wordgame.domain.model.GameEconomyConstants
import ir.aamoza.wordgame.domain.model.HintType
import ir.aamoza.wordgame.domain.model.IranLandmark
import ir.aamoza.wordgame.domain.model.LevelDefinition
import ir.aamoza.wordgame.domain.model.MetaProgressionState
import ir.aamoza.wordgame.domain.model.PlayerSnapshot
import ir.aamoza.wordgame.domain.model.StoreMarket
import ir.aamoza.wordgame.domain.model.StorePackId
import ir.aamoza.wordgame.domain.model.WordCheckOutcome
import ir.aamoza.wordgame.domain.model.WordMeaningInfo
import ir.aamoza.wordgame.security.TamperDetectedError
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import java.util.UUID

enum class ScreenRoute { TITLE, CHAPTERS, PLAYING }

enum class ActiveModal { NONE, PAUSE, VICTORY, DAILY, SHOP, PROFILE, SETTINGS, SPIN, LANDMARKS, RATE }

enum class FeedbackTone { SUCCESS, BONUS, ERROR, INFO }

data class FeedbackBanner(
    val text: String,
    val tone: FeedbackTone,
)

data class VictorySummary(
    val levelId: Int,
    val earnedCoins: Int,
    val doubleAdClaimed: Boolean = false,
    val stars: Int,
    val bonusCount: Int,
    val bestCombo: Int,
    val isDaily: Boolean,
    val proverb: DailyProverb,
)

data class AamozaUiState(
    val isLoading: Boolean = true,
    val snapshot: PlayerSnapshot = PlayerSnapshot(),
    val audioSettings: AudioSettings = AudioSettings(),
    val metaProgression: MetaProgressionState = MetaProgressionState(),
    val chapters: List<ChapterDefinition> = emptyList(),
    val route: ScreenRoute = ScreenRoute.TITLE,
    val activeModal: ActiveModal = ActiveModal.NONE,
    val currentLevel: LevelDefinition? = null,
    val currentChapter: ChapterDefinition? = null,
    val isDailyChallenge: Boolean = false,
    val dailyDateKey: String = "",
    val dailyProverb: DailyProverb = DailyProverb("", "", ""),
    val wheelLetters: List<String> = emptyList(),
    val foundAnswers: List<String> = emptyList(),
    val foundBonusWords: List<String> = emptyList(),
    val revealedLetters: Map<Int, Set<Int>> = emptyMap(),
    val hintsUsed: Int = 0,
    val comboStreak: Int = 0,
    val bestCombo: Int = 0,
    val activePreviewWord: String = "",
    val recentlyFoundWord: String? = null,
    val feedback: FeedbackBanner? = null,
    val shakeErrorTick: Int = 0,
    val victorySummary: VictorySummary? = null,
    val modalMessage: String? = null,
    val isSubmittingComplete: Boolean = false,
    val isBusyHint: Boolean = false,
    val purchaseProviderInfo: Pair<StoreMarket, String> = StoreMarket.BAZAAR to "",
    val adGatewayInfo: Pair<Boolean, String> = false to "",
    val isAdLoading: Boolean = false,
    val tamperMessage: String? = null,
)

class GameViewModel(private val container: AppContainer) : ViewModel() {

    private val _uiState = MutableStateFlow(AamozaUiState())
    val uiState: StateFlow<AamozaUiState> = _uiState.asStateFlow()

    private var completionNonce: String = UUID.randomUUID().toString()

    init {
        viewModelScope.launch {
            container.prefsStore.audioSettingsFlow.collect { audio ->
                container.soundEngine.applySettings(audio)
                _uiState.update { it.copy(audioSettings = audio) }
            }
        }
        viewModelScope.launch {
            container.prefsStore.metaProgressionFlow.collect { meta ->
                _uiState.update { it.copy(metaProgression = meta) }
            }
        }
        bootstrapGame()
    }

    private fun bootstrapGame() {
        viewModelScope.launch {
            try {
                container.levelRepository.ensureLoaded()
                val snapshot = container.playerRepository.initializeOrLoadSnapshot()
                val dateKey = container.playerRepository.getTrustedDateKey()
                val level = container.levelRepository.getLevel(snapshot.unlockedLevel)
                val chapter = container.levelRepository.getChapterForLevel(level.id)
                val proverb = container.levelRepository.getDailyProverb(dateKey)

                _uiState.update {
                    it.copy(
                        isLoading = false,
                        snapshot = snapshot,
                        chapters = container.levelRepository.getChapters(),
                        currentLevel = level,
                        currentChapter = chapter,
                        dailyDateKey = dateKey,
                        dailyProverb = proverb,
                        purchaseProviderInfo = container.purchaseRepository.getProviderInfo(),
                        adGatewayInfo = container.rewardedAdRepository.getGatewayInfo(),
                    )
                }
                container.soundEngine.startBackgroundMusic()
                container.rewardedAdRepository.preloadAd()
            } catch (err: TamperDetectedError) {
                _uiState.update {
                    it.copy(
                        isLoading = false,
                        tamperMessage = err.message ?: "خطای یکپارچگی داده‌ها شناسایی شد.",
                    )
                }
            }
        }
    }

    fun startOrContinueLevel(levelId: Int, isDaily: Boolean = false, postModal: ActiveModal = ActiveModal.NONE) {
        viewModelScope.launch {
            container.soundEngine.playButtonClick()
            container.soundEngine.startBackgroundMusic()
            val today = container.playerRepository.getTrustedDateKey()
            val level = if (isDaily) {
                container.levelRepository.getDailyChallengeLevel(today)
            } else {
                container.levelRepository.getLevel(levelId)
            }
            val chapter = container.levelRepository.getChapterForLevel(level.id)
            val saved = container.playerRepository.loadSavedPuzzleState(level.id, isDaily, today)

            completionNonce = UUID.randomUUID().toString()

            _uiState.update {
                it.copy(
                    route = ScreenRoute.PLAYING,
                    activeModal = postModal,
                    modalMessage = null,
                    currentLevel = level,
                    currentChapter = chapter,
                    isDailyChallenge = isDaily,
                    dailyDateKey = today,
                    dailyProverb = container.levelRepository.getDailyProverb(today),
                    wheelLetters = level.letters,
                    foundAnswers = saved?.foundAnswers ?: emptyList(),
                    foundBonusWords = saved?.foundBonusWords ?: emptyList(),
                    revealedLetters = saved?.revealedLetters ?: emptyMap(),
                    hintsUsed = saved?.hintsUsed ?: 0,
                    comboStreak = saved?.comboStreak ?: 0,
                    bestCombo = saved?.bestCombo ?: 0,
                    activePreviewWord = "",
                    recentlyFoundWord = null,
                    feedback = null,
                    victorySummary = null,
                    isSubmittingComplete = false,
                )
            }
        }
    }

    fun advanceAfterVictory(goNext: Boolean) {
        val state = _uiState.value
        val summary = state.victorySummary
        val shouldAskRate = summary != null && !state.metaProgression.ratedPromptDismissed && summary.levelId >= 10
        val nextModal = if (shouldAskRate) ActiveModal.RATE else ActiveModal.NONE
        if (!goNext || summary?.isDaily == true) {
            container.soundEngine.playButtonClick()
            _uiState.update {
                it.copy(
                    route = ScreenRoute.TITLE,
                    activeModal = nextModal,
                    modalMessage = null,
                )
            }
        } else {
            startOrContinueLevel(getNextLevelId(), isDaily = false, postModal = nextModal)
        }
    }

    fun restartCurrentLevel() {
        val state = _uiState.value
        val level = state.currentLevel ?: return
        viewModelScope.launch {
            container.soundEngine.playButtonClick()
            container.playerRepository.clearActivePuzzleState(level.id, state.isDailyChallenge, state.dailyDateKey)
            completionNonce = UUID.randomUUID().toString()
            _uiState.update {
                it.copy(
                    activeModal = ActiveModal.NONE,
                    wheelLetters = level.letters,
                    foundAnswers = emptyList(),
                    foundBonusWords = emptyList(),
                    revealedLetters = emptyMap(),
                    hintsUsed = 0,
                    comboStreak = 0,
                    bestCombo = 0,
                    activePreviewWord = "",
                    recentlyFoundWord = null,
                    feedback = null,
                    isSubmittingComplete = false,
                )
            }
        }
    }

    fun openChapters() {
        container.soundEngine.playButtonClick()
        _uiState.update { it.copy(route = ScreenRoute.CHAPTERS, activeModal = ActiveModal.NONE) }
    }

    fun goHome() {
        container.soundEngine.playButtonClick()
        _uiState.update { it.copy(route = ScreenRoute.TITLE, activeModal = ActiveModal.NONE) }
    }

    fun openModal(modal: ActiveModal) {
        container.soundEngine.playButtonClick()
        _uiState.update { it.copy(activeModal = modal, modalMessage = null) }
    }

    fun closeModal() {
        container.soundEngine.playButtonClick()
        _uiState.update { it.copy(activeModal = ActiveModal.NONE, modalMessage = null) }
    }

    fun toggleMusic() {
        val current = _uiState.value.audioSettings
        updateAudioSettings(current.copy(musicEnabled = !current.musicEnabled))
    }

    fun updateAudioSettings(next: AudioSettings) {
        viewModelScope.launch {
            container.prefsStore.updateAudioSettings(next)
        }
    }

    fun onPreviewWordChanged(word: String) {
        _uiState.update { it.copy(activePreviewWord = word) }
    }

    fun onLetterSelected(stepIdx: Int) {
        container.soundEngine.playLetterSelect(stepIdx)
    }

    fun onSubmitSwipedWord(rawWord: String) {
        val state = _uiState.value
        val level = state.currentLevel ?: return
        if (state.isSubmittingComplete) return

        container.soundEngine.playWordConnect()
        val outcome = WordEvaluator.evaluateSwipedWord(
            level = level,
            rawWord = rawWord,
            foundAnswers = state.foundAnswers,
            foundBonusWords = state.foundBonusWords,
            lexiconByNormalized = container.levelRepository.getLexiconMap(),
        )

        when (outcome) {
            is WordCheckOutcome.Answer -> {
                val nextAnswers = state.foundAnswers + outcome.matchedWord
                val nextCombo = state.comboStreak + 1
                val nextBest = maxOf(state.bestCombo, nextCombo)
                container.soundEngine.playCorrectWord()

                val msg = if (nextCombo >= 2) {
                    "آفرین! «${outcome.matchedWord}» · کمبو ${PersianText.toPersianDigits(nextCombo)}×"
                } else {
                    "آفرین! «${outcome.matchedWord}» پیدا شد"
                }

                _uiState.update {
                    it.copy(
                        foundAnswers = nextAnswers,
                        comboStreak = nextCombo,
                        bestCombo = nextBest,
                        recentlyFoundWord = outcome.matchedWord,
                        activePreviewWord = "",
                    )
                }
                showTempFeedback(msg, FeedbackTone.SUCCESS)

                val progress = ActivePuzzleProgress(
                    levelId = level.id,
                    isDaily = state.isDailyChallenge,
                    dailyDateKey = state.dailyDateKey,
                    foundAnswers = nextAnswers,
                    foundBonusWords = state.foundBonusWords,
                    revealedLetters = state.revealedLetters,
                    hintsUsed = state.hintsUsed,
                    comboStreak = nextCombo,
                    bestCombo = nextBest,
                )
                viewModelScope.launch {
                    container.playerRepository.saveActivePuzzleState(progress)
                    if (nextAnswers.size == level.answers.size) {
                        completeCurrentLevel(nextAnswers, state.foundBonusWords.size, state.hintsUsed, nextBest)
                    }
                }
            }

            is WordCheckOutcome.AlreadyFound -> {
                _uiState.update { it.copy(recentlyFoundWord = outcome.matchedWord, activePreviewWord = "") }
                showTempFeedback("واژه «${outcome.matchedWord}» قبلاً پیدا شده است", FeedbackTone.INFO)
            }

            is WordCheckOutcome.Bonus -> {
                val nextBonus = state.foundBonusWords + outcome.matchedWord
                val nextCombo = state.comboStreak + 1
                val nextBest = maxOf(state.bestCombo, nextCombo)
                container.soundEngine.playBonusWord()

                _uiState.update {
                    it.copy(
                        foundBonusWords = nextBonus,
                        comboStreak = nextCombo,
                        bestCombo = nextBest,
                        activePreviewWord = "",
                    )
                }

                viewModelScope.launch {
                    val progress = ActivePuzzleProgress(
                        levelId = level.id,
                        isDaily = state.isDailyChallenge,
                        dailyDateKey = state.dailyDateKey,
                        foundAnswers = state.foundAnswers,
                        foundBonusWords = nextBonus,
                        revealedLetters = state.revealedLetters,
                        hintsUsed = state.hintsUsed,
                        comboStreak = nextCombo,
                        bestCombo = nextBest,
                    )
                    container.playerRepository.saveActivePuzzleState(progress)
                    runCatching {
                        container.playerRepository.grantBonusWord(
                            levelId = level.id,
                            word = outcome.matchedWord,
                            isDaily = state.isDailyChallenge,
                            dailyDateKey = state.dailyDateKey,
                            currentBonusCountInLevel = state.foundBonusWords.size,
                        )
                    }.onSuccess { (awarded, snap) ->
                        _uiState.update { it.copy(snapshot = snap) }
                        if (awarded > 0) {
                            val nextPiggy = container.prefsStore.advancePiggyBank()
                            val msg = if (nextPiggy >= GameEconomyConstants.BONUS_PIGGY_TARGET) {
                                "قلک پر شد! روی قلک بزنید و +${PersianText.toPersianDigits(GameEconomyConstants.BONUS_PIGGY_REWARD)} سکه بگیرید"
                            } else {
                                "واژه اضافی «${outcome.matchedWord}» (+${PersianText.toPersianDigits(awarded)} سکه)"
                            }
                            showTempFeedback(msg, FeedbackTone.BONUS)
                        } else {
                            showTempFeedback("واژه اضافی «${outcome.matchedWord}» ثبت شد", FeedbackTone.BONUS)
                        }
                    }
                }
            }

            is WordCheckOutcome.AlreadyBonus -> {
                _uiState.update { it.copy(activePreviewWord = "") }
                showTempFeedback("این واژه اضافی قبلاً ثبت شده است", FeedbackTone.INFO)
            }

            WordCheckOutcome.Invalid -> {
                container.soundEngine.playInvalidWord()
                _uiState.update {
                    it.copy(
                        comboStreak = 0,
                        activePreviewWord = "",
                        shakeErrorTick = it.shakeErrorTick + 1,
                    )
                }
                showTempFeedback("این واژه در جدول مرحله نیست", FeedbackTone.ERROR)
            }
        }
    }

    private fun shuffleDistinct(letters: List<String>): List<String> {
        if (letters.distinct().size < 2) return letters
        repeat(6) {
            val candidate = letters.shuffled()
            if (candidate != letters) return candidate
        }
        return letters.drop(1) + letters.first()
    }

    fun useHint(hintType: HintType) {
        val state = _uiState.value
        val level = state.currentLevel ?: return
        if (state.isBusyHint || state.isSubmittingComplete) return

        container.soundEngine.playButtonClick()
        if (hintType.cost > 0 && state.snapshot.coins < hintType.cost) {
            showTempFeedback("سکه کافی ندارید! از فروشگاه یا ویدیو سکه بگیرید", FeedbackTone.ERROR)
            _uiState.update { it.copy(activeModal = ActiveModal.SHOP) }
            return
        }

        viewModelScope.launch {
            _uiState.update { it.copy(isBusyHint = true) }
            try {
                when (
                    val res = container.playerRepository.useHint(
                        hintType = hintType,
                        levelId = level.id,
                        foundAnswers = state.foundAnswers,
                        revealedIndices = state.revealedLetters,
                        isDaily = state.isDailyChallenge,
                        dailyDateKey = state.dailyDateKey,
                        boardMode = if (state.audioSettings.boardMode == BoardDisplayMode.ROWS) {
                            CrosswordMode.ROWS
                        } else {
                            CrosswordMode.CROSSWORD
                        },
                    )
                ) {
                    is HintExecutionResult.Shuffled -> {
                        _uiState.update {
                            it.copy(
                                snapshot = res.snapshot,
                                wheelLetters = shuffleDistinct(it.wheelLetters),
                            )
                        }
                        showTempFeedback("چیدمان حروف مخلوط شد", FeedbackTone.INFO)
                    }

                    is HintExecutionResult.LetterRevealed -> {
                        val updatedMap = state.revealedLetters.toMutableMap()
                        val existing = updatedMap[res.answerIndex].orEmpty()
                        updatedMap[res.answerIndex] = existing + res.letterIndex
                        val nextHints = state.hintsUsed + 1
                        val completedWord = res.completedWord
                        val nextAnswers = if (completedWord != null && !state.foundAnswers.contains(completedWord)) {
                            container.soundEngine.playCorrectWord()
                            state.foundAnswers + completedWord
                        } else {
                            container.soundEngine.playCoinReward()
                            state.foundAnswers
                        }

                        _uiState.update {
                            it.copy(
                                snapshot = res.snapshot,
                                foundAnswers = nextAnswers,
                                revealedLetters = updatedMap,
                                hintsUsed = nextHints,
                                recentlyFoundWord = completedWord ?: it.recentlyFoundWord,
                            )
                        }
                        container.playerRepository.saveActivePuzzleState(
                            ActivePuzzleProgress(
                                levelId = level.id,
                                isDaily = state.isDailyChallenge,
                                dailyDateKey = state.dailyDateKey,
                                foundAnswers = nextAnswers,
                                foundBonusWords = state.foundBonusWords,
                                revealedLetters = updatedMap,
                                hintsUsed = nextHints,
                                comboStreak = state.comboStreak,
                                bestCombo = state.bestCombo,
                            )
                        )
                        if (completedWord != null) {
                            showTempFeedback("واژه «$completedWord» کامل و آشکار شد!", FeedbackTone.SUCCESS)
                            if (nextAnswers.size == level.answers.size) {
                                completeCurrentLevel(nextAnswers, state.foundBonusWords.size, nextHints, state.bestCombo)
                            }
                        } else {
                            showTempFeedback("یک حرف «${res.letter}» آشکار شد", FeedbackTone.SUCCESS)
                        }
                    }

                    is HintExecutionResult.WordRevealed -> {
                        container.soundEngine.playCorrectWord()
                        val nextAnswers = if (state.foundAnswers.contains(res.word)) {
                            state.foundAnswers
                        } else {
                            state.foundAnswers + res.word
                        }
                        val nextHints = state.hintsUsed + 1
                        _uiState.update {
                            it.copy(
                                snapshot = res.snapshot,
                                foundAnswers = nextAnswers,
                                hintsUsed = nextHints,
                                recentlyFoundWord = res.word,
                            )
                        }
                        container.playerRepository.saveActivePuzzleState(
                            ActivePuzzleProgress(
                                levelId = level.id,
                                isDaily = state.isDailyChallenge,
                                dailyDateKey = state.dailyDateKey,
                                foundAnswers = nextAnswers,
                                foundBonusWords = state.foundBonusWords,
                                revealedLetters = state.revealedLetters,
                                hintsUsed = nextHints,
                                comboStreak = state.comboStreak,
                                bestCombo = state.bestCombo,
                            )
                        )
                        showTempFeedback("واژه «${res.word}» آشکار شد", FeedbackTone.SUCCESS)
                        if (nextAnswers.size == level.answers.size) {
                            completeCurrentLevel(nextAnswers, state.foundBonusWords.size, nextHints, state.bestCombo)
                        }
                    }
                }
            } catch (err: Throwable) {
                showTempFeedback(err.message ?: "خطا در استفاده از راهنما", FeedbackTone.ERROR)
            } finally {
                _uiState.update { it.copy(isBusyHint = false) }
            }
        }
    }

    private suspend fun completeCurrentLevel(
        finalAnswers: List<String>,
        bonusCount: Int,
        hintsUsed: Int,
        bestCombo: Int,
    ) {
        val state = _uiState.value
        val level = state.currentLevel ?: return
        if (state.isSubmittingComplete) return

        _uiState.update { it.copy(isSubmittingComplete = true) }
        container.soundEngine.playLevelComplete()

        try {
            val res = container.playerRepository.completeLevel(
                levelId = level.id,
                foundAnswers = finalAnswers,
                hintsUsed = hintsUsed,
                isDaily = state.isDailyChallenge,
                dailyDateKey = state.dailyDateKey,
                completionNonce = completionNonce,
            )
            delay(400L)
            _uiState.update {
                it.copy(
                    isSubmittingComplete = false,
                    snapshot = res.snapshot,
                    activeModal = ActiveModal.VICTORY,
                    victorySummary = VictorySummary(
                        levelId = level.id,
                        earnedCoins = res.earnedCoins,
                        stars = res.stars,
                        bonusCount = bonusCount,
                        bestCombo = bestCombo,
                        isDaily = state.isDailyChallenge,
                        proverb = state.dailyProverb,
                    ),
                )
            }
        } catch (err: Throwable) {
            _uiState.update { it.copy(isSubmittingComplete = false) }
            showTempFeedback(err.message ?: "خطا در ثبت مرحله", FeedbackTone.ERROR)
        }
    }

    fun claimWeeklyReward() {
        viewModelScope.launch {
            runCatching {
                container.playerRepository.claimWeeklyReward()
            }.onSuccess { res ->
                container.soundEngine.playCoinReward()
                _uiState.update {
                    it.copy(
                        snapshot = res.snapshot,
                        modalMessage = "پاداش روز ${PersianText.toPersianDigits(res.dayNumber)} دریافت شد (+${PersianText.toPersianDigits(res.awardedCoins)} سکه)",
                    )
                }
            }.onFailure { err ->
                _uiState.update { it.copy(modalMessage = err.message ?: "خطا در دریافت پاداش") }
            }
        }
    }

    fun savePlayerName(name: String) {
        viewModelScope.launch {
            runCatching {
                container.playerRepository.updatePlayerName(name)
            }.onSuccess { snap ->
                _uiState.update { it.copy(snapshot = snap, modalMessage = "نام ذخیره شد") }
            }.onFailure { err ->
                _uiState.update { it.copy(modalMessage = err.message ?: "خطا در ذخیره نام") }
            }
        }
    }

    fun purchasePack(activity: Activity?, pack: StorePackId) {
        viewModelScope.launch {
            _uiState.update { it.copy(modalMessage = null) }
            runCatching {
                container.purchaseRepository.purchasePack(activity, pack)
            }.onSuccess { res ->
                container.soundEngine.playCoinReward()
                _uiState.update { it.copy(snapshot = res.snapshot, modalMessage = res.message) }
            }.onFailure { err ->
                _uiState.update { it.copy(modalMessage = err.message ?: "خرید ناموفق بود") }
            }
        }
    }

    fun watchRewardedAd(activity: Activity?) {
        if (activity == null) {
            _uiState.update { it.copy(modalMessage = "امکان باز کردن تبلیغ در این پنجره وجود ندارد.") }
            return
        }
        viewModelScope.launch {
            _uiState.update { it.copy(modalMessage = null, isAdLoading = true) }
            when (val outcome = container.rewardedAdRepository.requestAndShowRewardedAd(activity)) {
                is RewardedAdClaimOutcome.Granted -> {
                    container.soundEngine.playCoinReward()
                    _uiState.update {
                        it.copy(
                            snapshot = outcome.snapshot,
                            modalMessage = "+${PersianText.toPersianDigits(outcome.awardedCoins)} سکه جایزه به حساب شما اضافه شد!",
                        )
                    }
                }
                is RewardedAdClaimOutcome.Rejected -> {
                    _uiState.update { it.copy(modalMessage = outcome.message) }
                }
            }
            _uiState.update { it.copy(isAdLoading = false) }
        }
    }

    fun watchLevelDoubleAd(activity: Activity?) {
        val summary = _uiState.value.victorySummary ?: return
        if (summary.doubleAdClaimed) return
        if (activity == null) {
            _uiState.update { it.copy(modalMessage = "امکان باز کردن تبلیغ در این پنجره وجود ندارد.") }
            return
        }
        val bonusCoins = if (summary.earnedCoins > 0) summary.earnedCoins else 10
        viewModelScope.launch {
            _uiState.update { it.copy(modalMessage = null, isAdLoading = true) }
            when (
                val outcome = container.rewardedAdRepository.requestAndShowLevelDoubleAd(
                    activity = activity,
                    bonusCoins = bonusCoins,
                    completionNonce = completionNonce,
                    levelId = summary.levelId,
                )
            ) {
                is RewardedAdClaimOutcome.Granted -> {
                    container.soundEngine.playCoinReward()
                    _uiState.update { cur ->
                        cur.copy(
                            snapshot = outcome.snapshot,
                            victorySummary = cur.victorySummary?.copy(
                                earnedCoins = cur.victorySummary.earnedCoins + outcome.awardedCoins,
                                doubleAdClaimed = true,
                            ),
                            modalMessage = "جایزه ۲ برابری (+${PersianText.toPersianDigits(outcome.awardedCoins)} سکه) اضافه شد!",
                        )
                    }
                }
                is RewardedAdClaimOutcome.Rejected -> {
                    _uiState.update { it.copy(modalMessage = outcome.message) }
                }
            }
            _uiState.update { it.copy(isAdLoading = false) }
        }
    }

    fun claimPiggyBank() {
        val currentMeta = _uiState.value.metaProgression
        if (currentMeta.piggyProgress < GameEconomyConstants.BONUS_PIGGY_TARGET) return
        viewModelScope.launch {
            runCatching {
                val snap = container.playerRepository.creditVerifiedCoins(
                    amount = GameEconomyConstants.BONUS_PIGGY_REWARD,
                    reason = "piggy_bank",
                    uniqueNonce = "piggy:${System.currentTimeMillis()}",
                    scope = "piggy",
                )
                container.prefsStore.resetPiggyBank()
                snap
            }.onSuccess { snap ->
                container.soundEngine.playCoinReward()
                _uiState.update { it.copy(snapshot = snap) }
                showTempFeedback(
                    "قلک باز شد! +${PersianText.toPersianDigits(GameEconomyConstants.BONUS_PIGGY_REWARD)} سکه جایزه",
                    FeedbackTone.BONUS,
                )
            }
        }
    }

    fun grantSpinWheelReward(coinsWon: Int, isAdSpin: Boolean) {
        viewModelScope.launch {
            runCatching {
                val today = container.playerRepository.getTrustedDateKey()
                val slot = if (isAdSpin) 2 else 1
                val snap = container.playerRepository.creditVerifiedCoins(
                    amount = coinsWon,
                    reason = if (isAdSpin) "spin_ad" else "spin_free",
                    uniqueNonce = "spin:$today:$slot",
                    scope = "spin",
                )
                container.prefsStore.recordSpinUsage(today, slot)
                snap
            }.onSuccess { snap ->
                container.soundEngine.playCoinReward()
                _uiState.update {
                    it.copy(
                        snapshot = snap,
                        modalMessage = "تبریک! +${PersianText.toPersianDigits(coinsWon)} سکه برنده شدید!",
                    )
                }
            }.onFailure { err ->
                _uiState.update { it.copy(modalMessage = err.message ?: "خطا در ثبت جایزه گردونه") }
            }
        }
    }

    fun claimLandmark(landmark: IranLandmark) {
        val state = _uiState.value
        if (state.snapshot.unlockedLevel < landmark.unlockLevel) return
        if (state.metaProgression.claimedLandmarks.contains(landmark.id)) return
        viewModelScope.launch {
            runCatching {
                val snap = container.playerRepository.creditVerifiedCoins(
                    amount = landmark.rewardCoins,
                    reason = "landmark_${landmark.id}",
                    uniqueNonce = "landmark:${landmark.id}",
                    scope = "landmark",
                )
                container.prefsStore.markLandmarkClaimed(landmark.id)
                snap
            }.onSuccess { snap ->
                container.soundEngine.playCoinReward()
                _uiState.update {
                    it.copy(
                        snapshot = snap,
                        modalMessage = "جایزه یادگار «${landmark.title}» (+${PersianText.toPersianDigits(landmark.rewardCoins)} سکه) دریافت شد!",
                    )
                }
            }.onFailure { err ->
                _uiState.update { it.copy(modalMessage = err.message ?: "قبلاً دریافت شده است") }
            }
        }
    }

    fun claimRatingGift() {
        viewModelScope.launch {
            runCatching {
                val snap = container.playerRepository.creditVerifiedCoins(
                    amount = 15,
                    reason = "rating_gift",
                    uniqueNonce = "rating_gift_v1",
                    scope = "rating",
                )
                container.prefsStore.markRatedDismissed()
                snap
            }.onSuccess { snap ->
                container.soundEngine.playCoinReward()
                _uiState.update { it.copy(snapshot = snap, activeModal = ActiveModal.NONE) }
            }.onFailure {
                container.prefsStore.markRatedDismissed()
                _uiState.update { it.copy(activeModal = ActiveModal.NONE) }
            }
        }
    }

    fun dismissRatingPrompt() {
        viewModelScope.launch {
            container.prefsStore.markRatedDismissed()
            _uiState.update { it.copy(activeModal = ActiveModal.NONE) }
        }
    }

    fun setBoardMode(mode: BoardDisplayMode) {
        updateAudioSettings(_uiState.value.audioSettings.copy(boardMode = mode))
    }

    fun getWordMeaning(word: String): WordMeaningInfo {
        return container.levelRepository.getWordMeaning(word, _uiState.value.currentLevel?.category)
    }

    fun getNextLevelId(): Int {
        val cur = _uiState.value.currentLevel?.id ?: 1
        return (cur + 1).coerceAtMost(GameEconomyConstants.TOTAL_LEVELS)
    }

    fun onHostPause() = container.soundEngine.onHostPause()
    fun onHostResume() = container.soundEngine.onHostResume()
    fun playClickSound() = container.soundEngine.playButtonClick()

    private fun showTempFeedback(text: String, tone: FeedbackTone) {
        _uiState.update { it.copy(feedback = FeedbackBanner(text, tone)) }
        viewModelScope.launch {
            delay(1800L)
            _uiState.update { cur ->
                if (cur.feedback?.text == text) cur.copy(feedback = null) else cur
            }
        }
    }

    class Factory(private val container: AppContainer) : ViewModelProvider.Factory {
        @Suppress("UNCHECKED_CAST")
        override fun <T : ViewModel> create(modelClass: Class<T>): T {
            return GameViewModel(container) as T
        }
    }
}
