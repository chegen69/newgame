package ir.aamoza.wordgame.domain.model

import kotlin.random.Random

data class SpinWheelSlice(
    val index: Int,
    val coins: Int,
    val label: String,
    val colorHex: Long,
    val weight: Int,
)

enum class LandmarkMotif {
    COLUMNS,
    ARCH,
    BRIDGE,
    GARDEN,
    MOUNTAIN,
    DOME,
    FORTRESS,
    VILLAGE,
}

data class IranLandmark(
    val id: String,
    val title: String,
    val city: String,
    val unlockLevel: Int,
    val rewardCoins: Int,
    val summary: String,
    val motif: LandmarkMotif,
    val accentHex: Long,
)

object GameProgressionCatalog {

    val SPIN_WHEEL_SLICES: List<SpinWheelSlice> = listOf(
        SpinWheelSlice(0, 15, "۱۵", 0xFF0F4C45L, 22),
        SpinWheelSlice(1, 25, "۲۵", 0xFF14695EL, 18),
        SpinWheelSlice(2, 40, "۴۰", 0xFFB45309L, 12),
        SpinWheelSlice(3, 20, "۲۰", 0xFF0F4C45L, 20),
        SpinWheelSlice(4, 60, "۶۰", 0xFF0369A1L, 8),
        SpinWheelSlice(5, 30, "۳۰", 0xFF14695EL, 14),
        SpinWheelSlice(6, 100, "۱۰۰", 0xFFD97706L, 2),
        SpinWheelSlice(7, 50, "۵۰", 0xFF047857L, 4),
    )

    fun pickSpinWheelSlice(): SpinWheelSlice {
        val total = SPIN_WHEEL_SLICES.sumOf { it.weight }
        var roll = Random.nextInt(total)
        for (slice in SPIN_WHEEL_SLICES) {
            roll -= slice.weight
            if (roll < 0) return slice
        }
        return SPIN_WHEEL_SLICES.first()
    }

    fun isTreasureMilestoneStage(levelId: Int, isDaily: Boolean = false): Boolean =
        !isDaily && levelId > 0 && levelId % 10 == 0

    val IRAN_LANDMARKS: List<IranLandmark> = listOf(
        IranLandmark(
            id = "persepolis",
            title = "تخت جمشید",
            city = "مرودشت، فارس",
            unlockLevel = 1,
            rewardCoins = 20,
            summary = "پایتخت باشکوه هخامنشیان با ستون‌های سنگی و کتیبه‌های ماندگار در دل تاریخ ایران.",
            motif = LandmarkMotif.COLUMNS,
            accentHex = 0xFFF5C451L,
        ),
        IranLandmark(
            id = "hafezieh",
            title = "حافظیه",
            city = "شیراز، فارس",
            unlockLevel = 15,
            rewardCoins = 35,
            summary = "آرامگاه شاعر غزل‌سرای ایران، لسان‌الغیب حافظ شیرازی میان باغ‌های بهارنارنج.",
            motif = LandmarkMotif.ARCH,
            accentHex = 0xFF1AB6ADL,
        ),
        IranLandmark(
            id = "siosepol",
            title = "سی‌وسه‌پل",
            city = "اصفهان",
            unlockLevel = 50,
            rewardCoins = 50,
            summary = "شاهکار معماری دوره صفویه با سی‌وسه دهانه باشکوه بر روی زاینده‌رود.",
            motif = LandmarkMotif.BRIDGE,
            accentHex = 0xFF38BDF8L,
        ),
        IranLandmark(
            id = "fin_garden",
            title = "باغ فین",
            city = "کاشان، اصفهان",
            unlockLevel = 150,
            rewardCoins = 65,
            summary = "نگین باغ‌های ایرانی با چشمه‌های زلال، سروهای کهن و کاشی‌کاری‌های فیروزه‌ای.",
            motif = LandmarkMotif.GARDEN,
            accentHex = 0xFF4ADE80L,
        ),
        IranLandmark(
            id = "damavand",
            title = "قله دماوند",
            city = "البرز، مازندران",
            unlockLevel = 300,
            rewardCoins = 85,
            summary = "بلندترین قله ایران و نماد استواری، شکوه و افسانه‌های کهن آرش کمانگیر.",
            motif = LandmarkMotif.MOUNTAIN,
            accentHex = 0xFF93C5FDL,
        ),
        IranLandmark(
            id = "naqsh_jahan",
            title = "میدان نقش جهان",
            city = "اصفهان",
            unlockLevel = 700,
            rewardCoins = 100,
            summary = "یکی از بزرگ‌ترین و زیباترین میدان‌های تاریخی جهان با گنبدهای لاجوردی و بازارهای اصیل.",
            motif = LandmarkMotif.DOME,
            accentHex = 0xFFFBBF24L,
        ),
        IranLandmark(
            id = "arg_bam",
            title = "ارگ بم",
            city = "بم، کرمان",
            unlockLevel = 1500,
            rewardCoins = 125,
            summary = "بزرگ‌ترین سازه خشتی جهان در حاشیه کویر، یادگاری پرغرور از معماری کویری ایران.",
            motif = LandmarkMotif.FORTRESS,
            accentHex = 0xFFFB923CL,
        ),
        IranLandmark(
            id = "masouleh",
            title = "روستای ماسوله",
            city = "فومن، گیلان",
            unlockLevel = 3000,
            rewardCoins = 150,
            summary = "شهر پلکانی مه‌آلود در کوهستان‌های سرسبز شمال که حیاط هر خانه بام خانه پایین است.",
            motif = LandmarkMotif.VILLAGE,
            accentHex = 0xFF34D399L,
        ),
    )

    fun chapterBackdropTint(chapterId: Int): Pair<Long, Long> = when (chapterId) {
        2 -> 0xD0071E13L to 0xE605160EL
        3 -> 0xD008192AL to 0xE605111EL
        4 -> 0xD01F150AL to 0xE6160E07L
        5 -> 0xD0240D15L to 0xE618080EL
        else -> 0xD0061815L to 0xE6051311L
    }
}
