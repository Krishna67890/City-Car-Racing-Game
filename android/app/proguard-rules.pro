# Keep JavaScript interface bridge methods intact under R8/ProGuard
-keepattributes JavascriptInterface
-keepattributes *Annotation*

-keepclassmembers class com.krishnapatil.citycarracing.MainActivity$AndroidAdMobBridge {
    @android.webkit.JavascriptInterface <methods>;
}

-keep class com.krishnapatil.citycarracing.AdMobManager { *; }
-keep class com.krishnapatil.citycarracing.MainActivity { *; }

# Google Mobile Ads SDK recommended rules
-keep public class com.google.android.gms.ads.** {
    public *;
}
-keep public class com.google.ads.** {
    public *;
}
