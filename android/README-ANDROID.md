# City Car Racing: Ultimate Drive — Android Studio Build Guide

**Developer:** Krishna Patil Rajput  
**Package Name:** `com.krishnapatil.citycarracing`  
**Version:** `1.0.0` (`versionCode 1`)  
**SDK Targets:** `compileSdk 37`, `targetSdk 37`, `minSdk 25`, Gradle `8.4`, JDK `17`

## 1. AdMob Configuration (ONLY Ad Network in Android Build)
- **App ID (`AndroidManifest.xml`):** `ca-app-pub-1889923922299467~5466279089`
- **Release Banner Unit ID:** `ca-app-pub-1889923922299467/1956750238`
- **Release Interstitial Unit ID:** `ca-app-pub-1889923922299467/1551903045`
- **Debug Build IDs:** Automatically switched to Google official test IDs (`6300978111` banner / `1033173712` interstitial) so development testing never violates AdMob policies.

All web ad networks (GameMonetize, CrazyGames, GameDistribution, Y8) and rewarded ads are excluded from `Android-Web-Build/` and blocked at the Android `WebViewClient` layer.

## 2. Sync the Latest Web Bundle into Android Assets
From the project root:
```bash
npm run sync:android
```
This builds `Android-Web-Build/` using `VITE_TARGET_PLATFORM=android`, copies it into `android/app/src/main/assets/www/`, and runs an automated audit failing if any web ad SDK strings appear.

## 3. Generate a Release Keystore (One-Time)
```bash
cd android
keytool -genkey -v -keystore app/city-car-racing-release.jks -keyalg RSA -keysize 2048 -validity 10000 -alias city-car-racing-key
cp keystore.properties.example keystore.properties
```
Fill in your real keystore password and alias inside `android/keystore.properties`.

## 4. Open in Android Studio & Build Signed Release APK
1. Open the `/android` folder in **Android Studio** (with **JDK 17** selected under *Settings -> Build Tools -> Gradle*).
2. Install **Android SDK Platform 37** in SDK Manager if not already installed.
3. Let Gradle sync with Gradle `8.4` (`gradle-wrapper.properties` is pre-configured).
4. Run **Build -> Build Bundle(s) / APK(s) -> Build APK(s)** (or use CLI below):

```bash
cd android
# Generate Gradle wrapper jar once if using CLI without Android Studio
gradle wrapper --gradle-version 8.4

# Build debug APK (uses Google test AdMob IDs)
./gradlew assembleDebug

# Build signed release APK (uses production AdMob IDs)
./gradlew assembleRelease

# Copy to desired release output path
mkdir -p ../release
cp app/build/outputs/apk/release/app-release.apk ../release/City-Car-Racing-Ultimate-Drive-Final.apk
```

## 5. Verify on a Physical Android Device
```bash
adb install -r release/City-Car-Racing-Ultimate-Drive-Final.apk
adb logcat -s CCR_ADMOB:D chromium:W
```
- Confirm banner displays cleanly **below** the WebView on menus (0px overlap) and **hides** during active racing.
- Confirm interstitial preloads silently and shows only after a completed race (never on cold start or first Quick Race click).
- Confirm Android Back button pauses racing or closes modals cleanly before minimizing the app.

## 6. Note on Launcher Icon Source
`assets/City-Car-Racing.jpg` was not present in the repository, so launcher icons were generated from `src/assets/images/city_racing_banner.jpg`. Replace `assets/City-Car-Racing.jpg` and re-run ImageMagick conversion if you prefer a different icon artwork.
