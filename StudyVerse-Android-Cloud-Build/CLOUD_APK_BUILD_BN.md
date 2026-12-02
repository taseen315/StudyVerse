# StudyVerse APK — Cloud Build নির্দেশিকা

এই প্যাকেজে Capacitor configuration এবং GitHub Actions workflow যোগ করা হয়েছে। Android Studio স্থানীয়ভাবে লাগবে না।

## ১) GitHub-এ আপলোড
1. https://github.com/new খুলে `StudyVerse` নামে একটি **Private** repository তৈরি করুন।
2. এই ZIP extract করে সব ফাইল repository-র root-এ upload/commit করুন। `.github` folder-সহ সব ফাইল রাখতে হবে।
3. Branch-এর নাম `main` রাখুন।

## ২) Backend URL সেট করা (অত্যাবশ্যক)
StudyVerse-এর Express + SQLite + WebSocket backend আলাদাভাবে deploy করতে হবে। শুধু APK বানালেই login/database/AI/live presence কাজ করবে না। Backend অবশ্যই HTTPS এবং WebSocket Secure (WSS) সমর্থন করবে; SQLite-এর জন্য persistent disk/storage দরকার।

GitHub repository → Settings → Secrets and variables → Actions → Variables → New repository variable:
- Name: `API_BASE_URL`
- Value: `https://YOUR-BACKEND-DOMAIN` (শেষে `/` দেবেন না)

Backend deploy না করা থাকলে variable ফাঁকা রাখা যায়, কিন্তু APK-র API-ভিত্তিক ফিচার সার্ভার ছাড়া কাজ করবে না।

`GEMINI_API_KEY`, `SESSION_SECRET`, `ADMIN_PASSCODE`-এর মতো server secrets APK বা `VITE_` variable-এ দেবেন না। এগুলো backend host-এর server-side environment variables-এ রাখতে হবে।

## ৩) APK তৈরি
1. GitHub repository → Actions খুলুন।
2. `StudyVerse Android APK` নির্বাচন করুন।
3. `Run workflow` চাপুন।
4. সবুজ check mark এলে run-এর নিচে `StudyVerse-APK` artifact ডাউনলোড করুন।
5. ZIP extract করলে `app-debug.apk` পাবেন।

প্রতিবার `main` branch-এ push করলেও build স্বয়ংক্রিয়ভাবে শুরু হবে। Artifact ১৪ দিন থাকবে।

## সীমাবদ্ধতা ও যাচাই
- এটি debug APK; Play Store release-এর জন্য signed release/AAB আলাদা ধাপ।
- Kotlin DND plugin-এর মূল source রাখা হয়েছে, কিন্তু প্রথম APK-তে native plugin যুক্ত করা হয়নি; তাই DND shield এখনো সক্রিয় নয়।
- Focus timer app background/force-stop অবস্থায় নিরবচ্ছিন্ন চলে কি না তা এখনো foreground service দিয়ে নিশ্চিত করা হয়নি।
- Backend deploy না থাকলে APK ইনস্টল হলেও server-dependent feature কাজ করবে না।
\nBackend source-এ Android WebView-এর API call-এর জন্য Bearer-token ভিত্তিক CORS headers যোগ করা হয়েছে। Deploy করার পর HTTPS endpoint এবং WSS endpoint দুটোই পরীক্ষা করুন। Native DND integration পরবর্তী ধাপে আলাদাভাবে build ও device-test করতে হবে।\n