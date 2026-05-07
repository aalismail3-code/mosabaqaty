# دليل النشر السريع - مسابقاتي

## 1) توزيع المجلدات
- الواجهة: مجلد public يرفع على Firebase Hosting.
- السيرفر: مجلد server يرفع على Render أو Cloud Run (لا تضعه داخل Hosting).

## 2) إعداد الواجهة (Firebase Hosting)
1. تأكد أن ملفات موقعك كلها داخل public.
2. تأكد من رابط API في الواجهة داخل:
   - public/js/firebase-config.js
3. القيمة الحالية الجاهزة:
   - API_BASE_URL=https://mosabaqaty-api.onrender.com

## 3) إعداد السيرفر (Render)
1. افتح مجلد server.
2. ثبّت الحزم:
   npm install
3. تشغيل محلي للتجربة:
   npm start
4. في Render أنشئ Web Service من نفس مجلد server.

### متغيرات البيئة المطلوبة في Render
انسخ القيم من server/.env.example واضبطها في Render Environment Variables:
- PORT=3000
- MOYASAR_SECRET_KEY=sk_live_xxxxx
- MOYASAR_WEBHOOK_SECRET=xxxxx
- FRONTEND_URL=https://www.mosabaqaty.com
- PUBLIC_SITE_URL=https://www.mosabaqaty.com
- BACKEND_URL=https://mosabaqaty-api.onrender.com
- ALLOWED_ORIGINS=https://mosabaqaty.com,https://www.mosabaqaty.com
- FIREBASE_DATABASE_URL=https://xxxxx.firebaseio.com
- FIREBASE_SERVICE_ACCOUNT_JSON={...json...}
- BUY_ALL_PRICE=50

ملاحظة أمنية: لا تضع أي مفتاح سري في ملفات public.

## 4) Firebase Realtime Database Rules
1. افتح Firebase Console.
2. Realtime Database -> Rules.
3. انسخ القواعد من:
   - firebase/database.rules.json
4. اضغط Publish.

## 5) نشر الواجهة على Firebase
من جذر المشروع:
- firebase deploy --only hosting

## 6) فحص ما بعد النشر
1. سجل دخول في الموقع.
2. أضف فئة مدفوعة للسلة.
3. ابدأ الدفع.
4. تأكد التحويل إلى Moyasar.
5. بعد الدفع ارجع للموقع.
6. تأكد أن الفئة انفتحت تلقائيا للمستخدم.

## 7) تشخيص سريع عند المشاكل
- إذا فشل إنشاء الفاتورة:
  - راجع MOYASAR_SECRET_KEY و BACKEND_URL في Render.
- إذا الواجهة لا تصل للسيرفر:
  - راجع API_BASE_URL في public/js/firebase-config.js
  - راجع ALLOWED_ORIGINS في السيرفر.
- إذا لم تفتح الفئة بعد الدفع:
  - راجع Webhook callback إلى:
    /api/moyasar/invoice-callback
  - راجع entitlements داخل Realtime Database.
