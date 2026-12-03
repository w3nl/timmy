// The Android app of Timmy: a small app with one WebView that shows the game (from the folder assets/game).
pluginManagement {
    repositories {
        google()
        mavenCentral()
        gradlePluginPortal()
    }
}
dependencyResolutionManagement {
    repositories {
        google()
        mavenCentral()
    }
}
rootProject.name = "Timmy"
include(":app")
