# the web page calls these by name through window.StopwiseCar
-keepclassmembers class il.stopwise.car.MainActivity$Bridge { @android.webkit.JavascriptInterface <methods>; }
-keep class il.stopwise.car.MainActivity$Bridge
-keepattributes JavascriptInterface
