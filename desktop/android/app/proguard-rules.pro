# Trusted Web Activity support library: LauncherActivity enables/disables its own components by class name
# (setComponentEnabledSetting) and reads manifest metadata by class; with R8 renaming them the app crashed at start
# ("Component class o0.e does not exist in gg.aao285.play", seen in the Android emulator on 7 Nov 2026).
-keep class com.google.androidbrowserhelper.** { *; }
-keep class androidx.browser.** { *; }
