# مسابقاتي - نسخة بيع آمنة

## وش تغير؟
- حذف إدخال البطاقة من الواجهة.
- الدفع صار عبر Moyasar Invoice URL.
- الصلاحيات لا تُكتب من الواجهة.
- Backend يتحقق من Firebase Auth Token.
- Webhook يتحقق من الفاتورة من Moyasar قبل فتح الفئات.
- Firebase Rules تمنع المستخدم من تعديل مشترياته.

## التشغيل المحلي
```bash
cd server
npm install
cp .env.example .env
npm run dev
```

عدّل في `public/js/firebase-config.js`:
```js
export const API_BASE_URL = "https://api.yourdomain.com";
```

## النشر
1. ارفع مجلد `public` على Firebase Hosting.
2. ارفع مجلد `server` على Render / Railway / VPS / Cloud Run.
3. ضع متغيرات البيئة من `.env.example`.
4. اربط رابط `BACKEND_URL` بالدومين الحقيقي.
5. انشر `firebase/database.rules.json` في Firebase Realtime Database Rules.

## ملاحظة مهمة
لا تضع `MOYASAR_SECRET_KEY` داخل HTML أو JavaScript نهائيًا.
