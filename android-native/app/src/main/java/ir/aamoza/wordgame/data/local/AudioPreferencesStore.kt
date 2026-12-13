package ir.aamoza.wordgame.data.local

import android.content.Context
import androidx.datastore.core.DataStore
import androidx.datastore.preferences.core.Preferences
import androidx.datastore.preferences.core.booleanPreferencesKey
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.floatPreferencesKey
import androidx.datastore.preferences.core.intPreferencesKey
import androidx.datastore.preferences.core.longPreferencesKey
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import ir.aamoza.wordgame.domain.model.AudioSettings
import ir.aamoza.wordgame.domain.model.BoardDisplayMode
import ir.aamoza.wordgame.domain.model.GameEconomyConstants
import ir.aamoza.wordgame.domain.model.MetaProgressionState
import ir.aamoza.wordgame.security.ClockAnchor
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.flow.map

private val Context.aamozaDataStore: DataStore<Preferences> by preferencesDataStore(name = "aamoza_prefs")

class AudioPreferencesStore(private val context: Context) {

    private object Keys {
        val MUSIC_ENABLED = booleanPreferencesKey("music_enabled")
        val MUSIC_VOLUME = floatPreferencesKey("music_volume")
        val SFX_ENABLED = booleanPreferencesKey("sfx_enabled")
        val SFX_VOLUME = floatPreferencesKey("sfx_volume")
        val HAPTICS_ENABLED = booleanPreferencesKey("haptics_enabled")
        val BOARD_MODE = stringPreferencesKey("board_mode")

        val PIGGY_PROGRESS = intPreferencesKey("piggy_progress")
        val LAST_SPIN_DATE = stringPreferencesKey("last_spin_date")
        val SPINS_USED_TODAY = intPreferencesKey("spins_used_today")
        val CLAIMED_LANDMARKS = stringPreferencesKey("claimed_landmarks")
        val RATED_DISMISSED = booleanPreferencesKey("rated_dismissed")

        val CLK_ANCHOR_WALL = longPreferencesKey("clk_anchor_wall")
        val CLK_ANCHOR_ELAPSED = longPreferencesKey("clk_anchor_elapsed")
        val CLK_HIGHEST_WALL = longPreferencesKey("clk_highest_wall")
        val CLK_BOOT_COUNT = intPreferencesKey("clk_boot_count")
        val CLK_SIGNATURE = stringPreferencesKey("clk_signature")
    }

    val audioSettingsFlow: Flow<AudioSettings> = context.aamozaDataStore.data.map { prefs ->
        val rawMode = prefs[Keys.BOARD_MODE]
        // Default is the separated-ROWS board; an explicitly stored CROSSWORD choice is honored.
        val boardMode = if (rawMode == BoardDisplayMode.CROSSWORD.name) {
            BoardDisplayMode.CROSSWORD
        } else {
            BoardDisplayMode.ROWS
        }
        AudioSettings(
            musicEnabled = prefs[Keys.MUSIC_ENABLED] ?: true,
            musicVolume = (prefs[Keys.MUSIC_VOLUME] ?: 0.38f).coerceIn(0f, 1f),
            sfxEnabled = prefs[Keys.SFX_ENABLED] ?: true,
            sfxVolume = (prefs[Keys.SFX_VOLUME] ?: 0.70f).coerceIn(0f, 1f),
            hapticsEnabled = prefs[Keys.HAPTICS_ENABLED] ?: true,
            boardMode = boardMode,
        )
    }

    val metaProgressionFlow: Flow<MetaProgressionState> = context.aamozaDataStore.data.map { prefs ->
        val rawClaimed = prefs[Keys.CLAIMED_LANDMARKS].orEmpty()
        val claimedSet = rawClaimed
            .split(',')
            .map { it.trim() }
            .filter { it.isNotEmpty() }
            .toSet()

        MetaProgressionState(
            piggyProgress = (prefs[Keys.PIGGY_PROGRESS] ?: 0).coerceIn(0, GameEconomyConstants.BONUS_PIGGY_TARGET),
            lastSpinDate = prefs[Keys.LAST_SPIN_DATE] ?: "",
            spinsUsedToday = (prefs[Keys.SPINS_USED_TODAY] ?: 0).coerceIn(0, 2),
            claimedLandmarks = claimedSet,
            ratedPromptDismissed = prefs[Keys.RATED_DISMISSED] ?: false,
        )
    }

    suspend fun getAudioSettingsOnce(): AudioSettings = audioSettingsFlow.first()

    suspend fun getMetaProgressionOnce(): MetaProgressionState = metaProgressionFlow.first()

    suspend fun updateAudioSettings(settings: AudioSettings) {
        context.aamozaDataStore.edit { prefs ->
            prefs[Keys.MUSIC_ENABLED] = settings.musicEnabled
            prefs[Keys.MUSIC_VOLUME] = settings.musicVolume.coerceIn(0f, 1f)
            prefs[Keys.SFX_ENABLED] = settings.sfxEnabled
            prefs[Keys.SFX_VOLUME] = settings.sfxVolume.coerceIn(0f, 1f)
            prefs[Keys.HAPTICS_ENABLED] = settings.hapticsEnabled
            prefs[Keys.BOARD_MODE] = settings.boardMode.name
        }
    }

    suspend fun advancePiggyBank(): Int {
        var result = 0
        context.aamozaDataStore.edit { prefs ->
            val current = (prefs[Keys.PIGGY_PROGRESS] ?: 0).coerceIn(0, GameEconomyConstants.BONUS_PIGGY_TARGET)
            result = (current + 1).coerceAtMost(GameEconomyConstants.BONUS_PIGGY_TARGET)
            prefs[Keys.PIGGY_PROGRESS] = result
        }
        return result
    }

    suspend fun resetPiggyBank() {
        context.aamozaDataStore.edit { prefs ->
            prefs[Keys.PIGGY_PROGRESS] = 0
        }
    }

    suspend fun recordSpinUsage(dateKey: String, spinsUsedToday: Int) {
        context.aamozaDataStore.edit { prefs ->
            prefs[Keys.LAST_SPIN_DATE] = dateKey
            prefs[Keys.SPINS_USED_TODAY] = spinsUsedToday.coerceIn(0, 2)
        }
    }

    suspend fun markLandmarkClaimed(landmarkId: String) {
        context.aamozaDataStore.edit { prefs ->
            val existing = prefs[Keys.CLAIMED_LANDMARKS].orEmpty()
                .split(',')
                .map { it.trim() }
                .filter { it.isNotEmpty() }
                .toMutableSet()
            existing.add(landmarkId)
            prefs[Keys.CLAIMED_LANDMARKS] = existing.joinToString(",")
        }
    }

    suspend fun markRatedDismissed() {
        context.aamozaDataStore.edit { prefs ->
            prefs[Keys.RATED_DISMISSED] = true
        }
    }

    suspend fun getClockAnchor(): ClockAnchor? {
        val prefs = context.aamozaDataStore.data.first()
        val w = prefs[Keys.CLK_ANCHOR_WALL] ?: return null
        val e = prefs[Keys.CLK_ANCHOR_ELAPSED] ?: return null
        val h = prefs[Keys.CLK_HIGHEST_WALL] ?: return null
        val boot = prefs[Keys.CLK_BOOT_COUNT] ?: -1
        val sig = prefs[Keys.CLK_SIGNATURE] ?: return null
        return ClockAnchor(w, e, h, boot, sig)
    }

    suspend fun saveClockAnchor(anchor: ClockAnchor) {
        context.aamozaDataStore.edit { prefs ->
            prefs[Keys.CLK_ANCHOR_WALL] = anchor.anchorWallMs
            prefs[Keys.CLK_ANCHOR_ELAPSED] = anchor.anchorElapsedMs
            prefs[Keys.CLK_HIGHEST_WALL] = anchor.highestTrustedWallMs
            prefs[Keys.CLK_BOOT_COUNT] = anchor.bootCount
            prefs[Keys.CLK_SIGNATURE] = anchor.signature
        }
    }
}
