plugins {
    id("com.android.application")
}

// Optional: a fixed key (the repository secrets ANDROID_KEYSTORE_BASE64 and ANDROID_KEYSTORE_PASSWORD), so a new version
// installs over the old one. Without it GitHub signs with a debug key that changes every time: then remove the old app first.
val keystoreFile = rootProject.file("keystore.jks")
val keystorePassword: String? = System.getenv("ANDROID_KEYSTORE_PASSWORD")
// The key alias: "timmy" for a new key, or set ANDROID_KEY_ALIAS to use a key with another alias.
val keyAliasName: String = System.getenv("ANDROID_KEY_ALIAS")?.takeIf { it.isNotBlank() } ?: "timmy"

android {
    namespace = "nl.w3nl.timmy"
    compileSdk = 36

    defaultConfig {
        applicationId = "nl.w3nl.timmy"
        minSdk = 24
        targetSdk = 36
        versionCode = (System.getenv("GITHUB_RUN_NUMBER") ?: "1").toInt()
        versionName = "1." + (System.getenv("GITHUB_RUN_NUMBER") ?: "0")
    }

    signingConfigs {
        if (keystoreFile.exists() && keystorePassword != null) {
            create("upload") {
                storeFile = keystoreFile
                storePassword = keystorePassword
                keyAlias = keyAliasName
                keyPassword = keystorePassword
            }
        }
    }

    buildTypes {
        getByName("debug") {
            signingConfigs.findByName("upload")?.let { signingConfig = it }
        }
        // The release bundle (.aab) for Google Play, signed with the same fixed key (the upload key).
        getByName("release") {
            signingConfigs.findByName("upload")?.let { signingConfig = it }
            // R8 (recommended by Google Play): the app is one WebView without a JavaScript bridge, so nothing is lost.
            // Full mode is the default in AGP 8 and newer.
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

// No libraries: the app serves the game's files itself (MainActivity.asset()), so R8 can shrink, optimise and rename
// all of its code. androidx.webkit kept a large part of the DEX untouched through its own keep rules.
