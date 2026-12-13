import java.util.Properties

plugins {
    alias(libs.plugins.android.application)
    alias(libs.plugins.kotlin.android)
    alias(libs.plugins.kotlin.compose)
    alias(libs.plugins.kotlin.serialization)
    alias(libs.plugins.ksp)
}

android {
    namespace = "ir.aamoza.wordgame"
    compileSdk = 35

    defaultConfig {
        applicationId = "ir.aamoza.wordgame"
        minSdk = 24
        targetSdk = 35
        // versionCode must always grow: previous delivered builds went up to versionCode 8 (v1.0.2).
        versionCode = 9
        versionName = "1.1.0"

        buildConfigField("String", "TAPSELL_APP_KEY", "\"bhcnietoggiogcmdtfbinleflqjmfmaksmjqnpntkekmrqtkgejrtjbtlmkdtgtlamqikf\"")
        buildConfigField("String", "TAPSELL_REWARDED_ZONE_ID", "\"6b1bde4eda8c833898316d03\"")

        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"
        vectorDrawables {
            useSupportLibrary = true
        }
    }

    signingConfigs {
        // Include legacy JAR/v1 signing as well as APK Signature Scheme v2.
        // This improves compatibility with OEM package installers on older Android builds.
        getByName("debug") {
            enableV1Signing = true
            enableV2Signing = true
        }

        // Release signing: one stable keystore that NEVER changes between builds, so Android
        // accepts every update as an in-place upgrade (INSTALL_FAILED_UPDATE_INCOMPATIBLE fix).
        // The keystore itself stays out of the repository (gitignored) — provide it locally as
        // android-native/release-signing.keystore together with keystore.properties:
        //   storeFile=release-signing.keystore
        //   storePassword=...
        //   keyAlias=aamoza_release
        //   keyPassword=...
        val keystoreProps = rootProject.file("keystore.properties")
        if (keystoreProps.exists()) {
            val props = Properties().apply {
                keystoreProps.inputStream().use { stream -> load(stream) }
            }
            create("release") {
                enableV1Signing = true
                enableV2Signing = true
                storeFile = rootProject.file(props.getProperty("storeFile"))
                storePassword = props.getProperty("storePassword")
                keyAlias = props.getProperty("keyAlias")
                keyPassword = props.getProperty("keyPassword")
            }
        }
    }

    buildTypes {
        debug {
            signingConfig = signingConfigs.getByName("debug")
            buildConfigField("boolean", "ALLOW_PREVIEW_PURCHASE", "true")
            buildConfigField("String", "STORE_FLAVOR", "\"debug\"")
            // Official Tapsell Plus TEST credentials so test builds actually show ads.
            // (Tapsell docs: test requires non-Iranian IP, and the ad shows on the second request
            //  after restarting the app once. Release keeps the production key below.)
            buildConfigField("String", "TAPSELL_APP_KEY", "\"alsoatsrtrotpqacegkehkaiieckldhrgsbspqtgqnbrrfccrtbdomgjtahflchkqtqosa\"")
            buildConfigField("String", "TAPSELL_REWARDED_ZONE_ID", "\"5cfaa802e8d17f0001ffb28e\"")
        }
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            if (signingConfigs.findByName("release") != null) {
                signingConfig = signingConfigs.getByName("release")
            }
            buildConfigField("boolean", "ALLOW_PREVIEW_PURCHASE", "false")
            buildConfigField("String", "STORE_FLAVOR", "\"bazaar\"")
            buildConfigField("String", "TAPSELL_APP_KEY", "\"bhcnietoggiogcmdtfbinleflqjmfmaksmjqnpntkekmrqtkgejrtjbtlmkdtgtlamqikf\"")
            buildConfigField("String", "TAPSELL_REWARDED_ZONE_ID", "\"6b1bde4eda8c833898316d03\"")
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions {
        jvmTarget = "17"
    }
    buildFeatures {
        compose = true
        buildConfig = true
    }
    packaging {
        resources {
            excludes += "/META-INF/{AL2.0,LGPL2.1}"
        }
    }
}

dependencies {
    implementation(libs.androidx.core.ktx)
    implementation(libs.androidx.lifecycle.runtime.ktx)
    implementation(libs.androidx.lifecycle.runtime.compose)
    implementation(libs.androidx.lifecycle.viewmodel.compose)
    implementation(libs.androidx.activity.compose)

    implementation(platform(libs.androidx.compose.bom))
    implementation(libs.androidx.compose.ui)
    implementation(libs.androidx.compose.ui.graphics)
    implementation(libs.androidx.compose.ui.tooling.preview)
    implementation(libs.androidx.compose.material3)
    implementation(libs.androidx.compose.material.icons)

    implementation(libs.androidx.room.runtime)
    implementation(libs.androidx.room.ktx)
    ksp(libs.androidx.room.compiler)

    implementation(libs.androidx.datastore.preferences)
    implementation(libs.kotlinx.coroutines.android)
    implementation(libs.kotlinx.serialization.json)

    implementation("ir.tapsell.plus:tapsell-plus-sdk-android:2.2.4")

    testImplementation(libs.junit)
    testImplementation(libs.kotlinx.coroutines.test)
    debugImplementation(libs.androidx.compose.ui.tooling)
    debugImplementation(libs.androidx.compose.ui.test.manifest)
}
