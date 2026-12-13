# راهنمای باز کردن و بیلد پروژه Native اندروید آمُوزا

## ساختار پوشه
پروژه Native اندروید در پوشه `android-native/` قرار دارد و تمام دارایی‌های مراحل (`assets/levels_5000.json`، `lexicon.json` و `meanings.json`) در این پوشه بازتولید شده‌اند.

## پیش‌نیازهای سیستم شما برای گرفتن خروجی APK
1. باز کردن پوشه `android-native` در **Android Studio (Ladybug / Meerkat یا جدیدتر)** همراه با **JDK 17** و **Android SDK API 35**؛ یا اجرای خودکار از طریق **GitHub Actions** (ورک‌فلو در `.github/workflows/android-build.yml` آماده است).
2. برای به‌روزرسانی فایل‌های JSON مراحل پس از ویرایش واژه‌نامه:
   ```bash
   npx tsx android-native/scripts/export_assets.ts
   ```
3. برای اجرای تست‌های واحد Kotlin:
   ```bash
   ./gradlew testDebugUnitTest
   ```
4. برای گرفتن خروجی APK آزمایشی (Debug):
   ```bash
   ./gradlew assembleDebug
   ```
   مسیر خروجی: `app/build/outputs/apk/debug/app-debug.apk`
5. برای گرفتن خروجی انتشار (Release — با فعال‌سازی R8/ShrinkResources و حذف بسته‌های پرداخت نمایشی بدون درگاه):
   ```bash
   ./gradlew assembleRelease
   ```

## امضای نسخه انتشار (خیلی مهم برای آپدیت‌پذیری)
هر نسخه‌ای که می‌سازید باید با **یک Keystore ثابت و همیشه یکسان** امضا شود؛ اگر امضا عوض شود، اندروید اجازه نصب آپدیت روی نسخه قبلی را نمی‌دهد (`INSTALL_FAILED_UPDATE_INCOMPATIBLE`) و کاربر مجبور است اول نسخه قبلی را پاک کند.

1. فایل `keystore.properties.example` را به `keystore.properties` کپی کنید و مقادیر واقعی را بنویسید:
   ```properties
   storeFile=release-signing.keystore
   storePassword=...
   keyAlias=aamoza_release
   keyPassword=...
   ```
2. فایل Keystore (`release-signing.keystore`) را کنار همین فایل بگذارید؛ هر دو در `.gitignore` هستند و هرگز به مخزن پوشش داده نمی‌شوند.
3. اگر `keystore.properties` وجود نداشته باشد، خروجی Release بدون امضا ساخته می‌شود (فقط برای تست داخلی).
4. `versionCode` همیشه باید **بزرگ‌تر از نسخه قبلی نصب‌شده** باشد؛ آخرین نسخه منتشرشده: `versionCode 9` / `versionName 1.1.0`.

## وضعیت تبلیغ ویدیویی جایزه‌دار (Tapsell Plus)
ساختار اتصال تپسل پلاس همراه با کنترل سقف روزانه (`۱۰` بار در روز)، کلید یک‌بارمصرف نشست و `۲۵` سکه پاداش تاییدشده در فایل زیر پیاده‌سازی شده است:
`app/src/main/java/ir/aamoza/wordgame/data/repository/RewardedAdRepository.kt`

## ذخیره‌سازی آفلاین
تمام سکه، پیشرفت مراحل، نشان‌های ستاره، واژه‌های پیداشده و چالش روزانه به صورت کامل روی دستگاه بازیکن در دیتابیس امضاشده **Room + AndroidKeyStore** ذخیره می‌شوند و بدون نیاز به سرور یا دامنه کار می‌کنند.
