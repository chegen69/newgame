package ir.aamoza.wordgame.ui.screens

import android.app.Activity
import android.content.Context
import android.content.ContextWrapper
import android.content.Intent
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.CardGiftcard
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Explore
import androidx.compose.material.icons.filled.Favorite
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.Star
import androidx.compose.material.icons.filled.Videocam
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import ir.aamoza.wordgame.domain.engine.PersianText
import ir.aamoza.wordgame.domain.model.GameProgressionCatalog
import ir.aamoza.wordgame.domain.model.IranLandmark
import ir.aamoza.wordgame.domain.model.LandmarkMotif
import ir.aamoza.wordgame.domain.model.LevelDefinition
import ir.aamoza.wordgame.domain.model.MetaProgressionState
import ir.aamoza.wordgame.domain.model.PlayerSnapshot
import ir.aamoza.wordgame.ui.components.CoinIcon
import ir.aamoza.wordgame.ui.theme.DeepNavy
import ir.aamoza.wordgame.ui.theme.DeepTeal
import ir.aamoza.wordgame.ui.theme.EmeraldBright
import ir.aamoza.wordgame.ui.theme.EmeraldDeep
import ir.aamoza.wordgame.ui.theme.GoldAmber
import ir.aamoza.wordgame.ui.theme.GoldBright
import ir.aamoza.wordgame.ui.theme.GoldCream
import ir.aamoza.wordgame.ui.theme.IvoryText
import ir.aamoza.wordgame.ui.theme.MintCyan
import ir.aamoza.wordgame.ui.theme.MutedSlate
import ir.aamoza.wordgame.ui.theme.NavyCard
import ir.aamoza.wordgame.ui.theme.SlateText
import ir.aamoza.wordgame.ui.theme.SoftAqua
import ir.aamoza.wordgame.ui.theme.Turquoise
import kotlinx.coroutines.launch
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.sin

fun sharePuzzleWithFriends(
    context: Context,
    level: LevelDefinition,
    chapterTitle: String,
    foundAnswers: List<String>,
) {
    val foundNorm = foundAnswers.map { PersianText.normalizePersian(it) }.toSet()
    val rowsPreview = level.answers.take(6).joinToString("\n") { ans ->
        val solved = foundNorm.contains(PersianText.normalizePersian(ans))
        if (solved) {
            "✅ $ans"
        } else {
            val count = PersianText.splitPersianLetters(ans).size
            "❓ " + List(count) { "ـ" }.joinToString(" ") + " (${PersianText.toPersianDigits(count)} حرف)"
        }
    }
    val lettersFormatted = level.letters.joinToString(" · ")
    val body = buildString {
        appendLine("من در بازی واژه‌سازی «آمُوزا» به مرحله ${PersianText.toPersianDigits(level.id)} ($chapterTitle) رسیدم!")
        appendLine("حروف دایره: $lettersFormatted")
        appendLine()
        appendLine(rowsPreview)
        appendLine()
        append("می‌تونی بقیه واژه‌ها رو حدس بزنی؟")
    }
    val sendIntent = Intent(Intent.ACTION_SEND).apply {
        type = "text/plain"
        putExtra(Intent.EXTRA_SUBJECT, "معمای مرحله ${PersianText.toPersianDigits(level.id)} آمُوزا")
        putExtra(Intent.EXTRA_TEXT, body)
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    }
    val chooser = Intent.createChooser(sendIntent, "کمک از دوستان").apply {
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    }
    context.startActivity(chooser)
}

@Composable
fun SpinWheelModal(
    meta: MetaProgressionState,
    dailyDateKey: String,
    statusMessage: String?,
    onSpinComplete: (coinsWon: Int, isAdSpin: Boolean) -> Unit,
    onClose: () -> Unit,
) {
    val spinsToday = if (meta.lastSpinDate == dailyDateKey) meta.spinsUsedToday else 0
    val canFreeSpin = spinsToday == 0
    val canAdSpin = spinsToday == 1

    val scope = rememberCoroutineScope()
    val rotationAnim = remember { Animatable(0f) }
    var isSpinning by remember { mutableStateOf(false) }

    val slices = GameProgressionCatalog.SPIN_WHEEL_SLICES
    val sliceAngle = 360f / slices.size.toFloat()

    fun triggerSpin(isAd: Boolean) {
        if (isSpinning) return
        if (!isAd && !canFreeSpin) return
        if (isAd && !canAdSpin) return

        val chosen = GameProgressionCatalog.pickSpinWheelSlice()
        isSpinning = true

        val targetSliceCenter = chosen.index * sliceAngle + sliceAngle / 2f
        val currentMod = rotationAnim.value % 360f
        val deltaToTop = (360f - targetSliceCenter - currentMod + 360f) % 360f
        val nextTarget = rotationAnim.value + 360f * 5f + deltaToTop

        scope.launch {
            rotationAnim.animateTo(
                targetValue = nextTarget,
                animationSpec = tween(durationMillis = 2500, easing = FastOutSlowInEasing),
            )
            isSpinning = false
            onSpinComplete(chosen.coins, isAd)
        }
    }

    Dialog(onDismissRequest = { if (!isSpinning) onClose() }) {
        Column(
            horizontalAlignment = Alignment.CenterHorizontally,
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(26.dp))
                .background(Brush.verticalGradient(listOf(Color(0xFF0E4D64), NavyCard)))
                .border(2.dp, GoldAmber, RoundedCornerShape(26.dp))
                .padding(20.dp),
        ) {
            Row(
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
                modifier = Modifier.fillMaxWidth(),
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    Icon(Icons.Default.CardGiftcard, contentDescription = null, tint = GoldBright)
                    Text("گردونه شانس روزانه", fontSize = 18.sp, fontWeight = FontWeight.Black, color = GoldCream)
                }
                Box(
                    contentAlignment = Alignment.Center,
                    modifier = Modifier
                        .size(34.dp)
                        .clip(RoundedCornerShape(10.dp))
                        .background(DeepNavy)
                        .clickable(enabled = !isSpinning, onClick = onClose),
                ) {
                    Icon(Icons.Default.Close, contentDescription = "بستن", tint = IvoryText, modifier = Modifier.size(18.dp))
                }
            }

            Spacer(modifier = Modifier.height(6.dp))
            Text(
                text = "هر روز یک چرخش رایگان و یک چرخش جایزه‌دار تا ۱۰۰ سکه!",
                fontSize = 12.sp,
                color = SlateText,
                textAlign = TextAlign.Center,
            )
            Spacer(modifier = Modifier.height(14.dp))

            // Pointer Triangle + Rotating Disc
            Box(
                contentAlignment = Alignment.TopCenter,
                modifier = Modifier.size(220.dp),
            ) {
                Canvas(
                    modifier = Modifier
                        .fillMaxSize()
                        .padding(top = 12.dp)
                        .rotate(rotationAnim.value),
                ) {
                    val radius = size.minDimension / 2f
                    val topLeft = Offset((size.width - radius * 2f) / 2f, (size.height - radius * 2f) / 2f)
                    val arcSize = Size(radius * 2f, radius * 2f)

                    slices.forEachIndexed { idx, slice ->
                        val startDeg = idx * sliceAngle - 90f
                        drawArc(
                            color = Color(slice.colorHex),
                            startAngle = startDeg,
                            sweepAngle = sliceAngle,
                            useCenter = true,
                            topLeft = topLeft,
                            size = arcSize,
                        )
                        drawArc(
                            color = GoldAmber,
                            startAngle = startDeg,
                            sweepAngle = sliceAngle,
                            useCenter = true,
                            topLeft = topLeft,
                            size = arcSize,
                            style = Stroke(width = 1.5.dp.toPx()),
                        )
                    }

                    drawCircle(
                        color = GoldAmber,
                        radius = radius,
                        style = Stroke(width = 4.dp.toPx()),
                    )
                    drawCircle(
                        color = GoldAmber,
                        radius = 20.dp.toPx(),
                    )
                    drawCircle(
                        color = GoldCream,
                        radius = 20.dp.toPx(),
                        style = Stroke(width = 2.5.dp.toPx()),
                    )
                }

                // Coin Dots / Value Indicators around wheel
                Box(
                    contentAlignment = Alignment.Center,
                    modifier = Modifier
                        .fillMaxSize()
                        .padding(top = 12.dp)
                        .rotate(rotationAnim.value),
                ) {
                    slices.forEachIndexed { idx, slice ->
                        val angleRad = ((idx * sliceAngle + sliceAngle / 2f - 90f) * PI / 180.0)
                        val offsetX = (cos(angleRad) * 66.0).dp
                        val offsetY = (sin(angleRad) * 66.0).dp
                        Box(
                            modifier = Modifier.padding(
                                start = if (offsetX > 0.dp) offsetX else 0.dp,
                                end = if (offsetX < 0.dp) -offsetX else 0.dp,
                                top = if (offsetY > 0.dp) offsetY else 0.dp,
                                bottom = if (offsetY < 0.dp) -offsetY else 0.dp,
                            ),
                        ) {
                            Text(
                                text = slice.label,
                                fontSize = 13.sp,
                                fontWeight = FontWeight.Black,
                                color = Color.White,
                            )
                        }
                    }
                }

                // Top Indicator Triangle
                Canvas(modifier = Modifier.size(22.dp)) {
                    val p = Path().apply {
                        moveTo(size.width / 2f, size.height)
                        lineTo(0f, 0f)
                        lineTo(size.width, 0f)
                        close()
                    }
                    drawPath(path = p, color = GoldBright)
                }
            }

            if (statusMessage != null) {
                Spacer(modifier = Modifier.height(10.dp))
                Text(
                    text = statusMessage,
                    fontSize = 13.sp,
                    fontWeight = FontWeight.ExtraBold,
                    color = MintCyan,
                    textAlign = TextAlign.Center,
                )
            }

            Spacer(modifier = Modifier.height(14.dp))
            when {
                canFreeSpin -> {
                    Box(
                        contentAlignment = Alignment.Center,
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(48.dp)
                            .clip(RoundedCornerShape(14.dp))
                            .background(Brush.verticalGradient(listOf(GoldBright, GoldAmber)))
                            .clickable(enabled = !isSpinning) { triggerSpin(false) },
                    ) {
                        Text(
                            text = if (isSpinning) "در حال چرخش…" else "چرخش رایگان امروز",
                            fontSize = 15.sp,
                            fontWeight = FontWeight.Black,
                            color = DeepNavy,
                        )
                    }
                }
                canAdSpin -> {
                    Row(
                        horizontalArrangement = Arrangement.Center,
                        verticalAlignment = Alignment.CenterVertically,
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(48.dp)
                            .clip(RoundedCornerShape(14.dp))
                            .background(Color(0xFF16A34A))
                            .clickable(enabled = !isSpinning) { triggerSpin(true) },
                    ) {
                        Icon(Icons.Default.Videocam, contentDescription = null, tint = Color.White, modifier = Modifier.size(18.dp))
                        Spacer(modifier = Modifier.size(6.dp))
                        Text(
                            text = if (isSpinning) "در حال چرخش…" else "چرخش دوباره با تماشای تبلیغ",
                            fontSize = 14.sp,
                            fontWeight = FontWeight.Black,
                            color = Color.White,
                        )
                    }
                }
                else -> {
                    Text(
                        text = "هر ۲ چرخش امروز انجام شد؛ فردا دوباره به گردونه سر بزنید!",
                        fontSize = 12.sp,
                        fontWeight = FontWeight.Bold,
                        color = SoftAqua,
                        textAlign = TextAlign.Center,
                    )
                }
            }
        }
    }
}

@Composable
fun LandmarksModal(
    snapshot: PlayerSnapshot,
    meta: MetaProgressionState,
    statusMessage: String?,
    onClaimLandmark: (IranLandmark) -> Unit,
    onClose: () -> Unit,
) {
    val landmarks = GameProgressionCatalog.IRAN_LANDMARKS
    val unlockedCount = landmarks.count { snapshot.unlockedLevel >= it.unlockLevel }

    Dialog(onDismissRequest = onClose) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .heightIn(max = 600.dp)
                .clip(RoundedCornerShape(26.dp))
                .background(Brush.verticalGradient(listOf(Color(0xFF0E4D64), NavyCard)))
                .border(2.dp, Turquoise, RoundedCornerShape(26.dp))
                .padding(18.dp),
        ) {
            Row(
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
                modifier = Modifier.fillMaxWidth(),
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    Icon(Icons.Default.Explore, contentDescription = null, tint = MintCyan)
                    Column {
                        Text("سفر در ایران‌زمین", fontSize = 18.sp, fontWeight = FontWeight.Black, color = GoldCream)
                        Text(
                            text = "${PersianText.toPersianDigits(unlockedCount)} از ${PersianText.toPersianDigits(landmarks.size)} یادگار گشوده شده",
                            fontSize = 11.sp,
                            color = SoftAqua,
                        )
                    }
                }
                Box(
                    contentAlignment = Alignment.Center,
                    modifier = Modifier
                        .size(34.dp)
                        .clip(RoundedCornerShape(10.dp))
                        .background(DeepNavy)
                        .clickable(onClick = onClose),
                ) {
                    Icon(Icons.Default.Close, contentDescription = "بستن", tint = IvoryText, modifier = Modifier.size(18.dp))
                }
            }

            Spacer(modifier = Modifier.height(12.dp))

            Column(
                verticalArrangement = Arrangement.spacedBy(10.dp),
                modifier = Modifier
                    .weight(1f, fill = false)
                    .verticalScroll(rememberScrollState()),
            ) {
                landmarks.forEach { card ->
                    val unlocked = snapshot.unlockedLevel >= card.unlockLevel
                    val claimed = meta.claimedLandmarks.contains(card.id)
                    val accentColor = Color(card.accentHex)

                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(16.dp))
                            .background(DeepNavy.copy(alpha = if (unlocked) 0.9f else 0.55f))
                            .border(
                                1.dp,
                                if (unlocked) accentColor.copy(alpha = 0.6f) else Color.White.copy(alpha = 0.1f),
                                RoundedCornerShape(16.dp),
                            )
                            .alpha(if (unlocked) 1f else 0.72f)
                            .padding(10.dp),
                    ) {
                        LandmarkVectorArt(motif = card.motif, accent = accentColor)

                        Column(modifier = Modifier.weight(1f)) {
                            Row(
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically,
                                modifier = Modifier.fillMaxWidth(),
                            ) {
                                Text(
                                    text = card.title,
                                    fontSize = 13.sp,
                                    fontWeight = FontWeight.Black,
                                    color = IvoryText,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis,
                                )
                                Text(
                                    text = card.city,
                                    fontSize = 10.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = MintCyan,
                                )
                            }
                            Spacer(modifier = Modifier.height(2.dp))
                            Text(
                                text = card.summary,
                                fontSize = 10.sp,
                                color = SlateText,
                                maxLines = 2,
                                overflow = TextOverflow.Ellipsis,
                            )
                            Spacer(modifier = Modifier.height(6.dp))
                            Row(
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically,
                                modifier = Modifier.fillMaxWidth(),
                            ) {
                                Text(
                                    text = if (unlocked) {
                                        "فتح‌شده (مرحله ${PersianText.toPersianDigits(card.unlockLevel)})"
                                    } else {
                                        "قفل تا مرحله ${PersianText.toPersianDigits(card.unlockLevel)}"
                                    },
                                    fontSize = 10.sp,
                                    color = MutedSlate,
                                )

                                when {
                                    claimed -> {
                                        Row(
                                            verticalAlignment = Alignment.CenterVertically,
                                            horizontalArrangement = Arrangement.spacedBy(4.dp),
                                        ) {
                                            Icon(Icons.Default.CheckCircle, contentDescription = null, tint = MintCyan, modifier = Modifier.size(14.dp))
                                            Text("دریافت شد", fontSize = 11.sp, fontWeight = FontWeight.Bold, color = MintCyan)
                                        }
                                    }
                                    unlocked -> {
                                        Row(
                                            verticalAlignment = Alignment.CenterVertically,
                                            horizontalArrangement = Arrangement.spacedBy(4.dp),
                                            modifier = Modifier
                                                .clip(RoundedCornerShape(10.dp))
                                                .background(GoldAmber)
                                                .clickable { onClaimLandmark(card) }
                                                .padding(horizontal = 10.dp, vertical = 4.dp),
                                        ) {
                                            CoinIcon(size = 14.dp)
                                            Text(
                                                text = "+${PersianText.toPersianDigits(card.rewardCoins)}",
                                                fontSize = 11.sp,
                                                fontWeight = FontWeight.Black,
                                                color = DeepNavy,
                                            )
                                        }
                                    }
                                    else -> {
                                        Row(
                                            verticalAlignment = Alignment.CenterVertically,
                                            horizontalArrangement = Arrangement.spacedBy(4.dp),
                                        ) {
                                            Icon(Icons.Default.Lock, contentDescription = null, tint = MutedSlate, modifier = Modifier.size(12.dp))
                                            Text(
                                                text = "+${PersianText.toPersianDigits(card.rewardCoins)}",
                                                fontSize = 10.sp,
                                                color = MutedSlate,
                                            )
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }

            if (statusMessage != null) {
                Spacer(modifier = Modifier.height(8.dp))
                Text(
                    text = statusMessage,
                    fontSize = 12.sp,
                    fontWeight = FontWeight.Bold,
                    color = MintCyan,
                    textAlign = TextAlign.Center,
                    modifier = Modifier.fillMaxWidth(),
                )
            }
        }
    }
}

@Composable
private fun LandmarkVectorArt(motif: LandmarkMotif, accent: Color) {
    Box(
        modifier = Modifier
            .size(width = 68.dp, height = 52.dp)
            .clip(RoundedCornerShape(12.dp))
            .background(Color(0xFF061A17))
            .border(1.dp, accent.copy(alpha = 0.35f), RoundedCornerShape(12.dp)),
    ) {
        Canvas(modifier = Modifier.fillMaxSize().padding(6.dp)) {
            val w = size.width
            val h = size.height
            val stroke = Stroke(width = 2.2.dp.toPx())
            when (motif) {
                LandmarkMotif.COLUMNS -> {
                    drawLine(accent, Offset(0f, h * 0.85f), Offset(w, h * 0.85f), strokeWidth = 2.5f)
                    drawLine(accent, Offset(w * 0.1f, h * 0.2f), Offset(w * 0.9f, h * 0.2f), strokeWidth = 2.5f)
                    listOf(0.22f, 0.41f, 0.59f, 0.78f).forEach { rx ->
                        drawLine(accent, Offset(w * rx, h * 0.2f), Offset(w * rx, h * 0.85f), strokeWidth = 2.5f)
                    }
                }
                LandmarkMotif.ARCH -> {
                    drawLine(accent, Offset(w * 0.1f, h * 0.85f), Offset(w * 0.9f, h * 0.85f), strokeWidth = 2.5f)
                    val path = Path().apply {
                        moveTo(w * 0.22f, h * 0.85f)
                        lineTo(w * 0.22f, h * 0.42f)
                        cubicTo(w * 0.22f, h * 0.12f, w * 0.78f, h * 0.12f, w * 0.78f, h * 0.42f)
                        lineTo(w * 0.78f, h * 0.85f)
                    }
                    drawPath(path, accent, style = stroke)
                }
                LandmarkMotif.BRIDGE -> {
                    drawLine(accent, Offset(0f, h * 0.35f), Offset(w, h * 0.35f), strokeWidth = 2.2f)
                    drawLine(accent, Offset(0f, h * 0.85f), Offset(w, h * 0.85f), strokeWidth = 2.2f)
                    listOf(0.18f, 0.5f, 0.82f).forEach { cx ->
                        drawCircle(accent, radius = w * 0.12f, center = Offset(w * cx, h * 0.65f), style = stroke)
                    }
                }
                LandmarkMotif.GARDEN -> {
                    drawLine(accent, Offset(w * 0.08f, h * 0.85f), Offset(w * 0.92f, h * 0.85f), strokeWidth = 2.2f)
                    drawOval(accent.copy(alpha = 0.35f), topLeft = Offset(w * 0.12f, h * 0.15f), size = Size(w * 0.2f, h * 0.55f))
                    drawOval(accent.copy(alpha = 0.35f), topLeft = Offset(w * 0.68f, h * 0.15f), size = Size(w * 0.2f, h * 0.55f))
                    drawRect(accent, topLeft = Offset(w * 0.42f, h * 0.45f), size = Size(w * 0.16f, h * 0.4f), style = stroke)
                }
                LandmarkMotif.MOUNTAIN -> {
                    val m = Path().apply {
                        moveTo(0f, h * 0.85f)
                        lineTo(w * 0.42f, h * 0.12f)
                        lineTo(w * 0.64f, h * 0.48f)
                        lineTo(w * 0.78f, h * 0.30f)
                        lineTo(w, h * 0.85f)
                        close()
                    }
                    drawPath(m, accent.copy(alpha = 0.28f))
                    drawPath(m, accent, style = stroke)
                }
                LandmarkMotif.DOME -> {
                    drawLine(accent, Offset(w * 0.1f, h * 0.85f), Offset(w * 0.9f, h * 0.85f), strokeWidth = 2.2f)
                    drawArc(accent.copy(alpha = 0.35f), 180f, 180f, true, Offset(w * 0.24f, h * 0.15f), Size(w * 0.52f, h * 0.55f))
                    drawRect(accent, Offset(w * 0.24f, h * 0.42f), Size(w * 0.52f, h * 0.43f), style = stroke)
                }
                LandmarkMotif.FORTRESS -> {
                    val f = Path().apply {
                        moveTo(w * 0.08f, h * 0.85f)
                        lineTo(w * 0.08f, h * 0.38f)
                        lineTo(w * 0.3f, h * 0.38f)
                        lineTo(w * 0.3f, h * 0.22f)
                        lineTo(w * 0.7f, h * 0.22f)
                        lineTo(w * 0.7f, h * 0.38f)
                        lineTo(w * 0.92f, h * 0.38f)
                        lineTo(w * 0.92f, h * 0.85f)
                        close()
                    }
                    drawPath(f, accent.copy(alpha = 0.24f))
                    drawPath(f, accent, style = stroke)
                }
                LandmarkMotif.VILLAGE -> {
                    drawRect(accent, Offset(w * 0.12f, h * 0.52f), Size(w * 0.26f, h * 0.33f), style = stroke)
                    drawRect(accent, Offset(w * 0.36f, h * 0.34f), Size(w * 0.28f, h * 0.34f), style = stroke)
                    drawRect(accent, Offset(w * 0.6f, h * 0.14f), Size(w * 0.28f, h * 0.32f), style = stroke)
                }
            }
        }
    }
}

@Composable
fun RatingPromptModal(
    onClaimRatingGift: () -> Unit,
    onDismiss: () -> Unit,
) {
    Dialog(onDismissRequest = onDismiss) {
        Column(
            horizontalAlignment = Alignment.CenterHorizontally,
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(26.dp))
                .background(Brush.verticalGradient(listOf(Color(0xFF0E4D64), NavyCard)))
                .border(2.dp, GoldAmber, RoundedCornerShape(26.dp))
                .padding(22.dp),
        ) {
            Row(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                repeat(5) {
                    Icon(Icons.Default.Star, contentDescription = null, tint = GoldBright, modifier = Modifier.size(28.dp))
                }
            }
            Spacer(modifier = Modifier.height(10.dp))
            Text("از آمُوزا لذت می‌برید؟", fontSize = 19.sp, fontWeight = FontWeight.Black, color = GoldCream)
            Spacer(modifier = Modifier.height(6.dp))
            Text(
                text = "شما با موفقیت به مرحله ۱۰ رسیدید! امتیاز ۵ ستاره شما بزرگ‌ترین انگیزه برای ساخت مراحل و واژه‌های بیشتر است.",
                fontSize = 12.sp,
                color = SlateText,
                textAlign = TextAlign.Center,
            )
            Spacer(modifier = Modifier.height(16.dp))
            Row(
                horizontalArrangement = Arrangement.Center,
                verticalAlignment = Alignment.CenterVertically,
                modifier = Modifier
                    .fillMaxWidth()
                    .height(48.dp)
                    .clip(RoundedCornerShape(14.dp))
                    .background(Brush.verticalGradient(listOf(GoldBright, GoldAmber)))
                    .clickable(onClick = onClaimRatingGift),
            ) {
                Icon(Icons.Default.Favorite, contentDescription = null, tint = DeepNavy, modifier = Modifier.size(18.dp))
                Spacer(modifier = Modifier.size(6.dp))
                Text("ثبت ۵ ستاره (+۱۵ سکه هدیه)", fontSize = 14.sp, fontWeight = FontWeight.Black, color = DeepNavy)
            }
            Spacer(modifier = Modifier.height(8.dp))
            Box(
                contentAlignment = Alignment.Center,
                modifier = Modifier
                    .fillMaxWidth()
                    .height(40.dp)
                    .clip(RoundedCornerShape(12.dp))
                    .background(DeepNavy)
                    .clickable(onClick = onDismiss),
            ) {
                Text("بعداً یادآوری نکن", fontSize = 12.sp, fontWeight = FontWeight.Bold, color = SlateText)
            }
        }
    }
}
