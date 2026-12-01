# Keep JavaScript interface methods intact
-keepattributes JavascriptInterface
-keepclassmembers class com.sakuraos.app.SakuraBridge {
    @android.webkit.JavascriptInterface <methods>;
}
