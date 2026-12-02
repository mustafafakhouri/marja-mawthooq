# مرجع موثوق — تطبيق أندرويد (WebView)

تطبيق أندرويد يعرض الواجهة المحلّية `app.html` (بحث في المصادر الموثوقة على منهج أهل
السنة + حاسبة الزكاة + حاسبة المواريث + صفحة المصادر المعتمدة). يعمل دون خادم: البحث
يعرض نصوص المصادر وروابطها المباشرة، مع أزرار لأدوات الذكاء الاصطناعي العامة
(Claude · ChatGPT · Gemini · DeepSeek) تنسخ السؤال وتفتح الأداة.

## أسهل طريقة للحصول على ملف APK — بناء تلقائي عبر GitHub (بلا تثبيت أي شيء)

1. أنشئ مستودعاً جديداً على GitHub (باسم مثلاً `marja-mawthooq`).
2. ارفع محتويات هذا المجلد (`android`) إلى جذر المستودع — بحيث يكون ملف
   `gradlew` ومجلد `.github` في جذر المستودع مباشرةً.
3. يبدأ الإجراء `Build APK` تلقائياً. افتح تبويب **Actions** في المستودع، وانتظر
   انتهاء البناء (علامة ✓ خضراء).
4. من صفحة التشغيل، نزّل ملف **MarjaMawthooq-debug-apk** من قسم *Artifacts*. بداخله
   ملف `app-debug.apk` — انقله إلى هاتفك وثبّته (فعّل «تثبيت من مصادر غير معروفة»).

> يمكن أيضاً تشغيل البناء يدوياً من تبويب Actions عبر زر **Run workflow**.

## الطريقة الثانية — Android Studio على جهازك

1. ثبّت [Android Studio](https://developer.android.com/studio).
2. File → Open → اختر هذا المجلد (`android`).
3. انتظر مزامنة Gradle (ينزّل الأدوات تلقائياً أول مرة).
4. Build → Build Bundle(s) / APK(s) → Build APK(s). ستجد الملف في
   `app/build/outputs/apk/debug/app-debug.apk`.

## سطر الأوامر (لمن لديه Android SDK)

```
./gradlew assembleDebug
```

## الهيكل

- `app/src/main/assets/app.html` — الواجهة الكاملة (قابلة للتحديث بنسخ ملف جديد مكانه).
- `app/src/main/java/com/marjamawthooq/app/MainActivity.java` — نشاط WebView + جسر
  فتح الروابط ونسخ النص.
- `.github/workflows/build-apk.yml` — خطّ البناء التلقائي.

## ملاحظة للنسخة الموقّعة (للنشر على Google Play)

النسخة الحالية `debug` للتجربة والتثبيت المباشر. للنشر على المتجر يلزم بناء
`assembleRelease` وتوقيعه بمفتاح (keystore). يمكن إضافة ذلك لاحقاً عند الحاجة.
