/* AIWorkers — 4 yapay zekâ elemanı, günlük/haftalık kiralama sayacı (ücretsiz sürüm), sohbet.
   Kimlik: FININT ile aynı üyelik (../auth.js). Yanıtlar: Supabase fonksiyonu "aiworkers-chat" üzerinden Groq.
   Kiralama bilgisi bu cihazda tutulur (ücretsiz sürüm); sohbet geçmişi yalnızca bu cihazda durur. */
(function () {
  "use strict";
  const A = window.FININT_AUTH || { enabled: false, whenReady: (f) => f() };
  const CFG = window.FININT_AUTH_CONFIG || {};
  const FN_URL = (CFG.supabaseUrl || "").replace(/\/+$/, "") + "/functions/v1/aiworkers-chat";
  const DAY = 86400000, MAX_RENT = 30 * DAY, MAX_HIST = 40, SEND_WINDOW = 12;
  const $ = (s) => document.querySelector(s);
  const el = (t, c, txt) => { const e = document.createElement(t); if (c) e.className = c; if (txt != null) e.textContent = txt; return e; };
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* depolama yoksa bellekte devam */ } },
  };

  // ------------------------------------------------------------------ metinler
  const AV = window.AW_AVATAR, AF = window.AW_FILES;
  const ORDER = ["quote", "appoint", "meal", "seller", "language", "planner", "translator", "writer", "social", "notes", "sheet", "career", "tutor"];
  const T = {
    tr: {
      dir: "ltr", hTitle: "Günlük işlerin için yapay zekâ elemanları", hSub: "Bir gün ya da bir hafta kirala, işi ona bırak. Şu an tamamen ücretsiz.",
      hFine: "Elemanlar yapay zekâdır, insan değildir ve hata yapabilir. Önemli metinleri ve kararları göndermeden önce kendin kontrol et.",
      free: "Ücretsiz", rentable: "Kiralık", working: "Çalışıyor", d1: "1 gün kirala", d7: "1 hafta kirala", open: "Sohbete başla", plus1: "+1 gün", plus7: "+1 hafta", extend: "Süreyi uzat",
      left: (ms) => { const m = Math.max(1, Math.ceil(ms / 60000)), d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60), mm = m % 60; return (d ? `${d} gün ${h} sa` : h ? `${h} sa ${mm} dk` : `${mm} dk`) + " kaldı"; },
      back: "‹ Elemanlar", clear: "Temizle", confirmClear: "Bu sohbetin geçmişi bu cihazdan silinsin mi?", ph: "Bir şey yaz…", foot: "Yapay zekâ hata yapabilir. Önemli şeyleri kontrol et.",
      expired: "Kiralama süresi doldu", lockedHint: "Bu elemanla devam etmek için yeniden kirala.", intro: (n) => `Merhaba, ben ${n}. Yapay zekâyım. Aşağıdan bir örnek seç ya da ne istediğini yaz.`,
      menuOut: "Çıkış yap", who: (e) => "Giriş yapıldı: " + e, retry: "Tekrar dene", copy: "Kopyala", copied: "Kopyalandı", mine: "Kiralamalar bu cihazda tutulur.",
      nTitle: "Başlamadan önce", nOk: "Anladım, başla",
      nList: ["Elemanlar yapay zekâdır; insan değildir ve hata yapabilir.", "Yazdıkların yanıt üretmek için bir yapay zekâ sağlayıcısına (Groq, ABD) gönderilir. Şifre, kimlik ve kart bilgisi yazma.", "Mikrofonu kullanırsan ses kaydın yazıya çevrilmek için Groq'a gönderilir; biz kaydı saklamayız.", "Sohbet geçmişin yalnızca bu cihazda durur. Çıkış yapınca silinir.", "Kiralama şimdilik ücretsizdir ve bu cihazda tutulur. Elemanlar internete, takvimine ya da hesaplarına bağlanamaz."],
      err: { auth: "Oturumun süresi dolmuş olabilir. Çıkış yapıp yeniden giriş yap.", nofn: "AIWorkers sunucusu henüz kurulmamış. Kurulum adımlarını tamamla.", hourly: (n) => `Saatlik mesaj sınırına ulaştın. Yaklaşık ${n} dakika sonra tekrar dene.`, daily: "Günlük mesaj sınırına ulaştın. Yarın tekrar dene.", quota: "Bugünlük toplam kullanım doldu. Yarın tekrar dene.", busy: "Yapay zekâ servisi şu an yoğun. Biraz sonra tekrar dene.", setup: "Sunucu kurulumu eksik görünüyor. Kurulum adımlarını kontrol et.", noauth: "Giriş doğrulanamadı. Sayfayı yenile.", generic: "Bir sorun oluştu. Tekrar dene.", net: "Bağlantı kurulamadı. İnternetini kontrol edip tekrar dene." },
      opt: { auto: "Otomatik" },
    },
    en: {
      dir: "ltr", hTitle: "AI workers for your everyday tasks", hSub: "Rent one for a day or a week and hand the task over. Completely free for now.",
      hFine: "Workers are AI, not people, and can make mistakes. Check important texts and decisions yourself before using them.",
      free: "Free", rentable: "Available", working: "Working", d1: "Rent for 1 day", d7: "Rent for 1 week", open: "Start chatting", plus1: "+1 day", plus7: "+1 week", extend: "Extend",
      left: (ms) => { const m = Math.max(1, Math.ceil(ms / 60000)), d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60), mm = m % 60; return (d ? `${d}d ${h}h` : h ? `${h}h ${mm}m` : `${mm}m`) + " left"; },
      back: "‹ Workers", clear: "Clear", confirmClear: "Delete this chat's history from this device?", ph: "Type something…", foot: "AI can make mistakes. Check what matters.",
      expired: "Rental has ended", lockedHint: "Rent this worker again to continue.", intro: (n) => `Hi, I'm ${n}, an AI. Pick an example below or tell me what you need.`,
      menuOut: "Sign out", who: (e) => "Signed in: " + e, retry: "Try again", copy: "Copy", copied: "Copied", mine: "Rentals are kept on this device.",
      nTitle: "Before you start", nOk: "Got it, let's go",
      nList: ["Workers are AI, not people, and can make mistakes.", "What you type is sent to an AI provider (Groq, USA) to produce the reply. Don't type passwords, IDs or card numbers.", "If you use the microphone, your recording is sent to Groq to be turned into text; we don't keep it.", "Your chat history stays on this device only. It's deleted when you sign out.", "Renting is free for now and kept on this device. Workers can't reach the internet, your calendar or your accounts."],
      err: { auth: "Your session may have expired. Sign out and sign in again.", nofn: "The AIWorkers server isn't set up yet. Finish the setup steps.", hourly: (n) => `You've hit the hourly message limit. Try again in about ${n} minutes.`, daily: "You've hit the daily message limit. Try again tomorrow.", quota: "Today's total usage is used up. Try again tomorrow.", busy: "The AI service is busy right now. Try again shortly.", setup: "The server setup looks incomplete. Check the setup steps.", noauth: "Couldn't verify your sign-in. Refresh the page.", generic: "Something went wrong. Try again.", net: "Couldn't connect. Check your internet and try again." },
      opt: { auto: "Auto" },
    },
    ar: {
      dir: "rtl", hTitle: "موظفو ذكاء اصطناعي لمهامك اليومية", hSub: "استأجر موظفًا ليوم أو أسبوع واترك المهمة له. مجاني تمامًا حاليًا.",
      hFine: "الموظفون ذكاء اصطناعي وليسوا بشرًا وقد يخطئون. راجع النصوص والقرارات المهمة بنفسك قبل استخدامها.",
      free: "مجاني", rentable: "متاح", working: "يعمل", d1: "استئجار ليوم", d7: "استئجار لأسبوع", open: "ابدأ المحادثة", plus1: "+ يوم", plus7: "+ أسبوع", extend: "تمديد",
      left: (ms) => { const m = Math.max(1, Math.ceil(ms / 60000)), d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60), mm = m % 60; return "متبقٍ " + (d ? `${d} يوم ${h} س` : h ? `${h} س ${mm} د` : `${mm} د`); },
      back: "‹ الموظفون", clear: "مسح", confirmClear: "هل تريد حذف سجل هذه المحادثة من هذا الجهاز؟", ph: "اكتب شيئًا…", foot: "قد يخطئ الذكاء الاصطناعي. راجع الأمور المهمة.",
      expired: "انتهت مدة الاستئجار", lockedHint: "استأجر هذا الموظف مجددًا للمتابعة.", intro: (n) => `مرحبًا، أنا ${n}، ذكاء اصطناعي. اختر مثالًا أدناه أو اكتب ما تحتاجه.`,
      menuOut: "تسجيل الخروج", who: (e) => "تم تسجيل الدخول: " + e, retry: "حاول مرة أخرى", copy: "نسخ", copied: "تم النسخ", mine: "يتم حفظ الاستئجار على هذا الجهاز.",
      nTitle: "قبل أن تبدأ", nOk: "فهمت، لنبدأ",
      nList: ["الموظفون ذكاء اصطناعي وليسوا بشرًا وقد يخطئون.", "ما تكتبه يُرسل إلى مزوّد ذكاء اصطناعي (Groq، الولايات المتحدة) لإنتاج الرد. لا تكتب كلمات المرور أو الهويات أو أرقام البطاقات.", "إذا استخدمت الميكروفون يُرسل تسجيلك إلى Groq لتحويله إلى نص، ونحن لا نحتفظ بالتسجيل.", "يبقى سجل محادثتك على هذا الجهاز فقط ويُحذف عند تسجيل الخروج.", "الاستئجار مجاني حاليًا ويُحفظ على هذا الجهاز. لا يستطيع الموظفون الوصول إلى الإنترنت أو تقويمك أو حساباتك."],
      err: { auth: "ربما انتهت جلستك. سجّل الخروج ثم الدخول مجددًا.", nofn: "خادم AIWorkers لم يُعدّ بعد. أكمل خطوات الإعداد.", hourly: (n) => `بلغت حد الرسائل في الساعة. حاول بعد حوالي ${n} دقيقة.`, daily: "بلغت حد الرسائل اليومي. حاول غدًا.", quota: "استُهلك الاستخدام الكلي لليوم. حاول غدًا.", busy: "خدمة الذكاء الاصطناعي مشغولة الآن. حاول بعد قليل.", setup: "يبدو أن إعداد الخادم غير مكتمل. راجع خطوات الإعداد.", noauth: "تعذّر التحقق من تسجيل الدخول. حدّث الصفحة.", generic: "حدث خطأ. حاول مرة أخرى.", net: "تعذّر الاتصال. تحقق من الإنترنت وحاول مجددًا." },
      opt: { auto: "تلقائي" },
    },
  };
  const W = {
    quote: {
      tr: { name: "Teklif Hazırlayıcı", job: "Anlattığın işi kalem kalem fiyat teklifine çevirir; Word ya da Excel verir.", ex: ["3 oda boya için teklif hazırla", "Gönderdiğim teklifi nazikçe hatırlat"],
        starters: ["3 oda 1 salon boya, malzeme dahil. Teklif hazırla. Fiyatlarım: ", "Aylık sosyal medya yönetimi için teklif taslağı çıkar.", "Bir hafta önce teklif gönderdim, cevap gelmedi. Nazik bir takip mesajı yaz."], opts: { quote: "Teklif", followup: "Takip mesajı" } },
      en: { name: "Quote Builder", job: "Turns your job description into an itemised quote in Word or Excel.", ex: ["Quote for painting 3 rooms", "Follow up on a quote politely"],
        starters: ["Painting 3 rooms and a living room, materials included. Make a quote. My prices: ", "Draft a quote for monthly social media management.", "I sent a quote a week ago with no reply. Write a polite follow-up."], opts: { quote: "Quote", followup: "Follow-up" } },
      ar: { name: "مُعدّ عروض الأسعار", job: "يحوّل وصف العمل إلى عرض سعر مفصّل بصيغة Word أو Excel.", ex: ["عرض سعر لدهان ٣ غرف", "تابع عرضًا بلطف"],
        starters: ["دهان ٣ غرف وصالة مع المواد. جهّز عرض سعر. أسعاري: ", "أعدّ مسودة عرض لإدارة وسائل التواصل شهريًا.", "أرسلت عرضًا قبل أسبوع بلا رد. اكتب رسالة متابعة مهذبة."], opts: { quote: "عرض سعر", followup: "متابعة" } },
    },
    appoint: {
      tr: { name: "Randevu ve Mesaj Asistanı", job: "Randevu onayı, hatırlatma, iptal ve fiyat sorularına hazır mesaj yazar.", ex: ["Yarınki randevuyu hatırlat", "İptal isteyen müşteriye cevap ver"],
        starters: ["Yarın saat 14:00 randevusu için hatırlatma mesajı yaz.", "Randevumu iptal etmem gerekiyor diyen müşteriye nazik bir cevap yaz.", "Müşteri fiyat soruyor. Fiyatlarım: "], opts: { confirm: "Onay", remind: "Hatırlatma", change: "İptal / değişiklik", answer: "Soruya cevap" } },
      en: { name: "Appointment Assistant", job: "Writes confirmations, reminders, cancellations and price replies.", ex: ["Remind about tomorrow's visit", "Answer a cancellation"],
        starters: ["Write a reminder for tomorrow's 2 PM appointment.", "A customer needs to cancel. Write a kind reply.", "A customer asks about prices. My prices: "], opts: { confirm: "Confirm", remind: "Reminder", change: "Cancel / move", answer: "Answer" } },
      ar: { name: "مساعد المواعيد والرسائل", job: "يكتب رسائل التأكيد والتذكير والإلغاء والرد على الأسعار.", ex: ["ذكّر بموعد الغد", "ردّ على طلب إلغاء"],
        starters: ["اكتب تذكيرًا بموعد الغد الساعة ٢ ظهرًا.", "عميل يريد إلغاء موعده. اكتب ردًا لطيفًا.", "عميل يسأل عن الأسعار. أسعاري: "], opts: { confirm: "تأكيد", remind: "تذكير", change: "إلغاء / تغيير", answer: "رد على سؤال" } },
    },
    meal: {
      tr: { name: "Yemek ve Alışveriş Planlayıcı", job: "Evdeki malzemelerle yemek önerir, eksikleri alışveriş listesine yazar.", ex: ["Yumurta, domates, biber var; ne pişireyim?", "Haftalık akşam yemeği listesi"],
        starters: ["Evde şunlar var, akşama ne pişireyim: ", "4 kişilik, bütçe dostu bir haftalık akşam yemeği ve alışveriş listesi çıkar.", "30 dakikada hazır olacak 3 yemek öner."], opts: { quick: "Hızlı", budget: "Ekonomik", week: "Haftalık" } },
      en: { name: "Meal Planner", job: "Suggests dishes from what you have and writes the shopping list.", ex: ["I have eggs, tomatoes, peppers", "A week of dinners"],
        starters: ["Here is what I have, what can I cook tonight: ", "A budget week of dinners for 4 with a shopping list.", "Suggest 3 dishes ready in 30 minutes."], opts: { quick: "Quick", budget: "Budget", week: "Week" } },
      ar: { name: "مخطِّط الوجبات والمشتريات", job: "يقترح أطباقًا مما لديك ويكتب قائمة المشتريات.", ex: ["لدي بيض وطماطم وفلفل", "عشاء لأسبوع"],
        starters: ["لدي هذه المكونات، ماذا أطبخ الليلة: ", "عشاء اقتصادي لأسبوع لأربعة مع قائمة مشتريات.", "اقترح ٣ أطباق جاهزة خلال ٣٠ دقيقة."], opts: { quick: "سريع", budget: "اقتصادي", week: "أسبوعي" } },
    },
    seller: {
      tr: { name: "Satıcı Asistanı", job: "Ürün başlığı, açıklaması, müşteri cevabı ve ürün listesi hazırlar.", ex: ["Ürünüm için başlık ve açıklama yaz", "Kızgın müşteriye nazik cevap hazırla"],
        starters: ["Şu ürün için ilan hazırla (özellikleri yazıyorum): ", "Müşterim \"kargom nerede\" diye yazdı. Nazik bir cevap hazırla.", "Maliyet, komisyon ve kargoyla kâr hesaplayan bir tablo yap."], opts: { listing: "Ürün ilanı", reply: "Müşteri cevabı", catalog: "Excel listesi" } },
      en: { name: "Seller Assistant", job: "Writes product titles, descriptions, customer replies and product lists.", ex: ["Write a title and description for my product", "Reply politely to an upset customer"],
        starters: ["Make a listing for this product (features follow): ", "A customer asks \"where is my parcel\". Write a polite reply.", "Make a profit table with cost, commission and shipping."], opts: { listing: "Listing", reply: "Customer reply", catalog: "Excel list" } },
      ar: { name: "مساعد البائع", job: "يكتب عناوين المنتجات ووصفها وردود العملاء وقوائم المنتجات.", ex: ["اكتب عنوانًا ووصفًا لمنتجي", "ردّ بلطف على عميل منزعج"],
        starters: ["أعدّ إعلانًا لهذا المنتج (المواصفات): ", "يسأل عميلي \"أين طردي؟\" اكتب ردًا مهذبًا.", "أعدّ جدول ربح يشمل التكلفة والعمولة والشحن."], opts: { listing: "إعلان منتج", reply: "رد على عميل", catalog: "قائمة Excel" } },
    },
    language: {
      tr: { name: "Dil Eğitimcisi", job: "Konuşma pratiği yaptırır, hatalarını düzeltir, kısa dersler verir.", ex: ["Otelde İngilizce konuşma provası", "Cümlelerimdeki hataları düzelt"],
        starters: ["Kafede sipariş veriyormuşum gibi benimle pratik yap.", "Seviyemi 5 kısa soruyla belirle.", "Bugün bana 10 dakikalık bir mini ders ver."], opts: { en: "İngilizce", de: "Almanca", es: "İspanyolca", ar: "Arapça", tr: "Türkçe" } },
      en: { name: "Language Tutor", job: "Practises conversation with you, corrects mistakes, gives mini lessons.", ex: ["Rehearse a hotel check-in", "Correct my sentences"],
        starters: ["Practise with me as if I'm ordering at a café.", "Find my level with 5 short questions.", "Give me a 10-minute mini lesson."], opts: { en: "English", de: "German", es: "Spanish", ar: "Arabic", tr: "Turkish" } },
      ar: { name: "معلّم اللغات", job: "يتدرّب معك على المحادثة ويصحّح أخطاءك ويعطيك دروسًا قصيرة.", ex: ["تدريب على تسجيل الدخول في فندق", "صحّح جملي"],
        starters: ["تدرّب معي كأنني أطلب في مقهى.", "حدّد مستواي بخمسة أسئلة قصيرة.", "أعطني درسًا مصغرًا لعشر دقائق."], opts: { en: "الإنجليزية", de: "الألمانية", es: "الإسبانية", ar: "العربية", tr: "التركية" } },
    },
    planner: {
      tr: { name: "Günlük Planlayıcı", job: "Dağınık işlerini saat saat, gerçekçi bir plana çevirir.", ex: ["Bugün 5 işim var, plan yap", "Haftalık yemek ve alışveriş listesi hazırla"],
        starters: ["Bugün şunları yapmam lazım: rapor, market, spor, 3 telefon. Plan yap.", "Bu hafta için dengeli bir çalışma ve dinlenme programı hazırla.", "4 kişilik haftalık yemek listesi ve alışveriş listesi çıkar."], opts: { day: "Bugün", week: "Bu hafta" } },
      en: { name: "Daily Planner", job: "Turns a messy to-do list into a realistic plan.", ex: ["I have 5 tasks today, plan it", "Weekly meal and shopping list"],
        starters: ["Today I need to do: a report, groceries, the gym, 3 phone calls. Plan my day.", "Make a balanced work and rest schedule for this week.", "Plan a week of dinners for 4 people with a shopping list."], opts: { day: "Today", week: "This week" } },
      ar: { name: "المخطِّط اليومي", job: "يحوّل قائمة مهامك المبعثرة إلى خطة واقعية.", ex: ["لدي ٥ مهام اليوم، رتّبها", "قائمة وجبات ومشتريات أسبوعية"],
        starters: ["أحتاج اليوم إلى: تقرير، تسوّق، رياضة، ٣ مكالمات. ضع لي خطة.", "ضع لي جدولًا متوازنًا للعمل والراحة لهذا الأسبوع.", "اقترح وجبات عشاء لأسبوع لأربعة أشخاص مع قائمة مشتريات."], opts: { day: "اليوم", week: "هذا الأسبوع" } },
    },
    translator: {
      tr: { name: "Çevirmen", job: "Türkçe, İngilizce ve Arapça arasında anlamı ve tonu koruyarak çevirir.", ex: ["Bu e-postayı İngilizceye çevir", "Mesajımı daha resmî bir dille Arapçaya çevir"],
        starters: ["Merhaba, yarınki toplantıyı saat 15:00'e alabilir miyiz?", "Thank you for your quick reply. I'll send the documents by Friday.", "شكرًا لك على مساعدتك، أقدّر وقتك كثيرًا."], opts: { tr: "Türkçe", en: "İngilizce", ar: "Arapça" } },
      en: { name: "Translator", job: "Translates between Turkish, English and Arabic, keeping meaning and tone.", ex: ["Translate this email into Turkish", "Make my message more formal in Arabic"],
        starters: ["Hello, could we move tomorrow's meeting to 3 PM?", "Merhaba, belgeleri cuma gününe kadar göndereceğim.", "شكرًا لك على مساعدتك، أقدّر وقتك كثيرًا."], opts: { tr: "Turkish", en: "English", ar: "Arabic" } },
      ar: { name: "المترجم", job: "يترجم بين التركية والإنجليزية والعربية مع الحفاظ على المعنى والنبرة.", ex: ["ترجم هذا البريد إلى التركية", "ترجم رسالتي إلى الإنجليزية بأسلوب رسمي"],
        starters: ["Merhaba, yarınki toplantıyı saat 15:00'e alabilir miyiz?", "Thank you for your quick reply. I'll send the documents by Friday.", "هل يمكننا تأجيل الاجتماع إلى الساعة الثالثة؟"], opts: { tr: "التركية", en: "الإنجليزية", ar: "العربية" } },
    },
    writer: {
      tr: { name: "Yazı Asistanı", job: "E-posta, dilekçe ve mesajlarını yazar, taslaklarını düzeltir.", ex: ["Kiracıya nazik bir hatırlatma e-postası yaz", "Bu metnin yazım hatalarını düzelt"],
        starters: ["İş başvurusu için kısa ve samimi bir ön yazı yaz.", "Toplantıyı ertelemek için nazik bir e-posta yaz.", "Şu metni düzelt ve akıcı hâle getir: "], opts: { formal: "Resmî", friendly: "Samimi", short: "Kısa" } },
      en: { name: "Writing Assistant", job: "Writes emails, letters and messages, and polishes your drafts.", ex: ["Write a polite rent reminder email", "Fix the spelling in this text"],
        starters: ["Write a short, warm cover letter for a job application.", "Write a polite email asking to postpone a meeting.", "Fix and smooth out this text: "], opts: { formal: "Formal", friendly: "Friendly", short: "Short" } },
      ar: { name: "مساعد الكتابة", job: "يكتب رسائلك وبريدك الإلكتروني ويحسّن مسوداتك.", ex: ["اكتب بريدًا مهذبًا لتذكير المستأجر", "صحّح الأخطاء الإملائية في هذا النص"],
        starters: ["اكتب رسالة تقديم قصيرة ودافئة لطلب وظيفة.", "اكتب بريدًا مهذبًا لتأجيل اجتماع.", "صحّح هذا النص وحسّن صياغته: "], opts: { formal: "رسمي", friendly: "ودّي", short: "مختصر" } },
    },
    social: {
      tr: { name: "Sosyal Medya Asistanı", job: "Paylaşım fikri, açıklama ve etiket önerir.", ex: ["Kafem için 3 Instagram paylaşımı öner", "Bu ürüne kısa bir tanıtım yazısı yaz"],
        starters: ["Küçük bir kahve dükkânı için bu hafta 3 Instagram paylaşımı öner.", "LinkedIn için yeni projemi duyuran kısa bir yazı yaz.", "30 saniyelik bir Reels videosu için fikir ve senaryo ver."], opts: { instagram: "Instagram", x: "X", linkedin: "LinkedIn", tiktok: "TikTok" } },
      en: { name: "Social Media Assistant", job: "Suggests post ideas, captions and hashtags.", ex: ["3 Instagram posts for my café", "Short promo text for this product"],
        starters: ["Suggest 3 Instagram posts this week for a small coffee shop.", "Write a short LinkedIn post announcing my new project.", "Give me an idea and outline for a 30-second Reels video."], opts: { instagram: "Instagram", x: "X", linkedin: "LinkedIn", tiktok: "TikTok" } },
      ar: { name: "مساعد التواصل الاجتماعي", job: "يقترح أفكار المنشورات والتعليقات والوسوم.", ex: ["٣ منشورات إنستغرام لمقهاي", "نص ترويجي قصير لهذا المنتج"],
        starters: ["اقترح ٣ منشورات إنستغرام لهذا الأسبوع لمقهى صغير.", "اكتب منشورًا قصيرًا على لينكدإن للإعلان عن مشروعي الجديد.", "أعطني فكرة ومخططًا لفيديو ريلز مدته ٣٠ ثانية."], opts: { instagram: "Instagram", x: "X", linkedin: "LinkedIn", tiktok: "TikTok" } },
    },
    notes: {
      tr: { name: "Toplantı ve Not Asistanı", job: "Dağınık notlarını özet, yapılacaklar listesi ve tutanağa çevirir.", ex: ["Toplantı notlarımı özetle", "Kimin ne yapacağını tablo yap"],
        starters: ["Şu notlardan bir özet ve yapılacaklar listesi çıkar: ", "Haftalık ekip toplantısı için boş bir tutanak şablonu hazırla.", "Şu uzun metni 5 maddede özetle: "], opts: {"summary": "Özet", "actions": "Yapılacaklar", "minutes": "Tutanak"} },
      en: { name: "Meeting & Notes Assistant", job: "Turns messy notes into summaries, action lists and minutes.", ex: ["Summarize my meeting notes", "Make a who-does-what table"],
        starters: ["Make a summary and action list from these notes: ", "Prepare a blank minutes template for a weekly team meeting.", "Summarize this long text in 5 points: "], opts: {"summary": "Summary", "actions": "Actions", "minutes": "Minutes"} },
      ar: { name: "مساعد الاجتماعات والملاحظات", job: "يحوّل ملاحظاتك المبعثرة إلى ملخص وقائمة مهام ومحضر.", ex: ["لخّص ملاحظات اجتماعي", "اعمل جدولًا بمن يفعل ماذا"],
        starters: ["استخرج ملخصًا وقائمة مهام من هذه الملاحظات: ", "أعدّ قالب محضر فارغًا لاجتماع الفريق الأسبوعي.", "لخّص هذا النص الطويل في ٥ نقاط: "], opts: {"summary": "ملخص", "actions": "مهام", "minutes": "محضر"} },
    },
    sheet: {
      tr: { name: "Tablo Uzmanı", job: "Bütçe, liste ve takip tabloları kurar; Excel formüllerini açıklar.", ex: ["Aylık bütçe tablosu yap", "İndirmeye hazır Excel dosyası al"],
        starters: ["Toplam formüllü bir aylık ev bütçesi tablosu hazırla.", "Küçük bir dükkân için stok takip tablosu yap.", "Excel'de bir sütunun ortalamasını nasıl alırım?"], opts: {"table": "Tablo", "formula": "Formül"} },
      en: { name: "Spreadsheet Expert", job: "Builds budgets, lists and trackers, and explains Excel formulas.", ex: ["Make a monthly budget table", "Download it as an Excel file"],
        starters: ["Make a monthly household budget table with total formulas.", "Create a stock tracking table for a small shop.", "How do I average a column in Excel?"], opts: {"table": "Table", "formula": "Formula"} },
      ar: { name: "خبير الجداول", job: "ينشئ جداول الميزانية والقوائم والمتابعة ويشرح صيغ Excel.", ex: ["أعدّ جدول ميزانية شهرية", "نزّله كملف Excel"],
        starters: ["أعدّ جدول ميزانية منزلية شهرية مع صيغ المجموع.", "أنشئ جدول متابعة مخزون لمتجر صغير.", "كيف أحسب متوسط عمود في Excel؟"], opts: {"table": "جدول", "formula": "صيغة"} },
    },
    career: {
      tr: { name: "Kariyer Koçu", job: "CV ve ön yazı hazırlar, mülakata seni çalıştırır.", ex: ["CV'mi Word dosyası yap", "Benimle mülakat provası yap"],
        starters: ["Bana sorular sorarak bir CV hazırlamama yardım et.", "Satış danışmanlığı başvurusu için ön yazı yaz.", "Benimle iş görüşmesi provası yap, soruları tek tek sor."], opts: {"cv": "CV", "cover": "Ön yazı", "interview": "Mülakat"} },
      en: { name: "Career Coach", job: "Prepares your CV and cover letter and rehearses interviews.", ex: ["Turn my CV into a Word file", "Run a mock interview"],
        starters: ["Help me build a CV by asking me questions.", "Write a cover letter for a sales assistant job.", "Run a mock job interview with me, one question at a time."], opts: {"cv": "CV", "cover": "Cover letter", "interview": "Interview"} },
      ar: { name: "مدرب المسيرة المهنية", job: "يعدّ سيرتك الذاتية ورسالة التقديم ويدرّبك على المقابلات.", ex: ["حوّل سيرتي الذاتية إلى ملف Word", "أجرِ معي مقابلة تجريبية"],
        starters: ["ساعدني في إعداد سيرة ذاتية بطرح أسئلة عليّ.", "اكتب رسالة تقديم لوظيفة مساعد مبيعات.", "أجرِ معي مقابلة عمل تجريبية، سؤالًا سؤالًا."], opts: {"cv": "سيرة ذاتية", "cover": "رسالة تقديم", "interview": "مقابلة"} },
    },
    tutor: {
      tr: { name: "Ders Koçu", job: "Konuları sade anlatır, soru sorar ve çalışma planı yapar.", ex: ["Bana yüzde hesabını anlat", "İngilizce kelime testi yap"],
        starters: ["Yüzde hesabını günlük örneklerle anlat.", "İngilizce A2 seviyesinde 5 soruluk bir test yap.", "Bir sınav için 2 haftalık çalışma planı tablosu hazırla."], opts: {"simple": "Sade anlat", "detail": "Ayrıntılı", "quiz": "Test et"} },
      en: { name: "Study Coach", job: "Explains topics simply, quizzes you and plans your study.", ex: ["Explain percentages to me", "Give me a vocabulary quiz"],
        starters: ["Explain percentages with everyday examples.", "Give me a 5-question A2 English quiz.", "Make a 2-week study plan table for an exam."], opts: {"simple": "Simple", "detail": "Detailed", "quiz": "Quiz me"} },
      ar: { name: "مدرب الدراسة", job: "يشرح المواضيع ببساطة ويختبرك ويخطط لدراستك.", ex: ["اشرح لي النسبة المئوية", "اختبرني في المفردات"],
        starters: ["اشرح النسبة المئوية بأمثلة يومية.", "أعطني اختبار إنجليزية من ٥ أسئلة بمستوى A2.", "أعدّ جدول خطة دراسة لأسبوعين قبل الامتحان."], opts: {"simple": "ببساطة", "detail": "بالتفصيل", "quiz": "اختبرني"} },
    },
  };
  const OPT_KEYS = { quote: ["quote", "followup"], appoint: ["confirm", "remind", "change", "answer"], meal: ["quick", "budget", "week"], seller: ["listing", "reply", "catalog"], language: ["en", "de", "es", "ar", "tr"], planner: ["day", "week"], translator: ["tr", "en", "ar"], writer: ["formal", "friendly", "short"], social: ["instagram", "x", "linkedin", "tiktok"], notes: ["summary", "actions", "minutes"], sheet: ["table", "formula"], career: ["cv", "cover", "interview"], tutor: ["simple", "detail", "quiz"] };

  // ------------------------------------------------------------------ sürümler (mod): şimdilik hepsi ücretsiz
  const MODES = ["light", "medium", "hard"];
  const M = {
    tr: { group: "Sürüm ve mod", light: ["Hafif", "Standart sürüm: kısa ve hızlı."], medium: ["Orta", "Plus sürüm: dengeli ve ayrıntılı."], hard: ["Hardcore", "Pro sürüm: önce taslak, sonra kontrol. Daha yavaş, 2 mesaj hakkı."], free: "Şimdilik ücretsiz.", deep: "Derin düşünüyor, biraz sürebilir…", drop: "Su baloncuğu" },
    en: { group: "Edition and mode", light: ["Light", "Standard edition: short and fast."], medium: ["Medium", "Plus edition: balanced and detailed."], hard: ["Hardcore", "Pro edition: drafts, then reviews. Slower, uses 2 messages."], free: "Free for now.", deep: "Thinking deeply, this may take a while…", drop: "Water bubble" },
    ar: { group: "الإصدار والوضع", light: ["خفيف", "الإصدار القياسي: قصير وسريع."], medium: ["متوسط", "إصدار بلس: متوازن ومفصّل."], hard: ["هاردكور", "إصدار برو: مسودة ثم مراجعة. أبطأ ويستهلك رسالتين."], free: "مجاني حاليًا.", deep: "يفكّر بعمق، قد يستغرق قليلًا…", drop: "فقاعة الماء" },
  };
  const state = (d) => window.dispatchEvent(new CustomEvent("aw:state", { detail: d }));
  function renderModes() {
    const m = M[S.lang], box = $("#modes"); box.textContent = ""; box.setAttribute("aria-label", m.group);
    MODES.forEach((k) => { const b = el("button", k, m[k][0]); b.type = "button"; b.dataset.m = k; b.setAttribute("aria-pressed", String(S.mode === k)); b.addEventListener("click", () => { S.mode = k; store.set("aw_mode", k); renderModes(); }); box.appendChild(b); });
    $("#modeInfo").textContent = m[S.mode][1] + " " + m.free;
  }

  // ------------------------------------------------------------------ durum
  const S = { lang: "tr", uid: "anon", route: "", rent: {}, hist: [], opt: {}, busy: false, mode: "medium", accepted: false, voice: "", voiceRun: 0 };
  const tx = () => T[S.lang];
  const wx = (id) => W[id][S.lang];
  const rentKey = () => "aw_rent_" + S.uid;
  const histKey = (id) => "aw_h_" + S.uid + "_" + id;
  const tidy = (s) => String(s || "").replace(/```[a-z]*\n?/gi, "").replace(/^\s{0,3}#{1,6}\s+/gm, "").replace(/\*\*([^*\n]+)\*\*/g, "$1").replace(/__([^_\n]+)__/g, "$1").replace(/^\s*[*•]\s+/gm, "- ").replace(/\n{3,}/g, "\n\n").trim();
  const clean = (s) => String(s == null ? "" : s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u200B-\u200F\u202A-\u202E\u2066-\u2069]/g, "");
  const left = (id) => Math.max(0, (S.rent[id] || 0) - Date.now());
  const active = (id) => left(id) > 0;

  function saveRent() { store.set(rentKey(), S.rent); }
  function rent(id, days) {
    const base = Math.max(Date.now(), S.rent[id] || 0);
    S.rent[id] = Math.min(base + days * DAY, Date.now() + MAX_RENT); saveRent(); renderAll();
  }

  // ------------------------------------------------------------------ simgeler (tek çizgi kalınlığı, emoji/karakter yok)
  const PATHS = {
    copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    down: '<path d="M12 4v11m-5-4.5 5 5 5-5M5 20h14"/>',
  };
  const icon = (n) => { const s = el("span", "ico"); s.setAttribute("aria-hidden", "true"); s.innerHTML = '<svg viewBox="0 0 24 24">' + PATHS[n] + "</svg>"; return s; };

  // ------------------------------------------------------------------ ana sayfa: iş alanına göre gruplanmış eleman listesi
  const GROUPS = [["sell", ["quote", "appoint", "seller", "social"]], ["write", ["writer", "translator", "notes"]], ["plan", ["planner", "meal", "sheet"]], ["grow", ["career", "language", "tutor"]]];
  const QUICK = [["writer", 1], ["seller", 1], ["planner", 0], ["quote", 0]]; // [eleman, hazır örnek sırası]
  const H = {
    tr: { h1: "Bugün hangi işi devretmek istiyorsun?", sub: "Bir işe dokun, ilgili eleman açılsın. Şu an hepsi ücretsiz.", all: "Tüm elemanlar", rent: "Kirala", one: "1 gün", week: "1 hafta", side: "Elemanlar",
      groups: { sell: "İşini yürüt", write: "Yazı ve çeviri", plan: "Plan ve hesap", grow: "Kariyer ve öğrenme" },
      quick: ["Nazik bir e-posta yazdır", "Müşterine cevap hazırlat", "Haftanı planlat", "Fiyat teklifi hazırlat"] },
    en: { h1: "What would you like to hand off today?", sub: "Pick a task and the right worker opens. Everything is free for now.", all: "All workers", rent: "Rent", one: "1 day", week: "1 week", side: "Workers",
      groups: { sell: "Run your business", write: "Writing and translation", plan: "Planning and numbers", grow: "Career and learning" },
      quick: ["Write a polite email", "Answer a customer", "Plan my week", "Build a price quote"] },
    ar: { h1: "ما المهمة التي تريد تسليمها اليوم؟", sub: "اختر مهمة فيفتح الموظف المناسب. كل شيء مجاني حاليًا.", all: "كل الموظفين", rent: "استأجر", one: "يوم", week: "أسبوع", side: "الموظفون",
      groups: { sell: "إدارة عملك", write: "الكتابة والترجمة", plan: "التخطيط والحساب", grow: "المهنة والتعلّم" },
      quick: ["اكتب بريدًا مهذبًا", "جهّز ردًا لعميل", "خطّط لأسبوعي", "جهّز عرض سعر"] },
  };
  function quickTask(id, i) {
    if (!active(id)) { S.rent[id] = Date.now() + DAY; saveRent(); }
    S.prefill = wx(id).starters[i]; location.hash = "#/" + id;
  }
  function renderCard(id) {
    const t = tx(), h = H[S.lang], w = wx(id), on = active(id);
    const c = el("article", "card"); c.dataset.w = id;
    const main = el("div", "cbody"), title = el("h3", "", w.name); title.appendChild(el("span", "nick", AV.name(id))); main.append(title, el("p", "job", w.job));
    const acts = el("div", "acts");
    if (on) {
      const tag = el("span", "tag on"); tag.append(el("i"), document.createTextNode(t.working));
      const open = el("a", "primary", t.open); open.href = "#/" + id;
      const ex = el("div", "extend"), b1 = el("button", "", t.plus1), b7 = el("button", "", t.plus7); b1.type = b7.type = "button";
      b1.addEventListener("click", () => rent(id, 1)); b7.addEventListener("click", () => rent(id, 7)); ex.append(b1, b7);
      const meta = el("div", "meta"); meta.append(tag, el("span", "time", t.left(left(id))), ex);
      main.appendChild(meta); acts.appendChild(open);
    } else {
      const b1 = el("button", "primary", h.one), b7 = el("button", "sec", h.week); b1.type = b7.type = "button";
      b1.setAttribute("aria-label", t.d1 + ": " + w.name); b7.setAttribute("aria-label", t.d7 + ": " + w.name);
      b1.addEventListener("click", () => rent(id, 1)); b7.addEventListener("click", () => rent(id, 7));
      const pair = el("div", "pair"); pair.append(b1, b7); acts.append(el("span", "verb", h.rent), pair);
    }
    c.append(AV.el(id, "lg"), main, acts); return c;
  }
  function renderHome() {
    const t = tx(), h = H[S.lang], g = $("#grid"); g.textContent = "";
    $("#hTitle").textContent = h.h1; $("#hSub").textContent = h.sub; $("#hFine").textContent = t.hFine + " " + t.mine; $("#allT").textContent = h.all;
    const q = $("#quick"); q.textContent = "";
    QUICK.forEach(([id, i], n) => { const b = el("button", ""); b.type = "button"; b.append(AV.el(id), el("span", "", h.quick[n])); b.addEventListener("click", () => quickTask(id, i)); q.appendChild(b); });
    GROUPS.forEach(([key, ids]) => {
      const sec = el("section", "group"); sec.appendChild(el("h2", "", h.groups[key]));
      const list = el("div", "list"); ids.forEach((id) => list.appendChild(renderCard(id))); sec.appendChild(list); g.appendChild(sec);
    });
  }
  // geniş ekranda sohbetin yanında eleman listesi
  function renderSide() {
    const n = $("#side"); n.textContent = ""; n.setAttribute("aria-label", H[S.lang].side);
    GROUPS.forEach(([, ids]) => ids.forEach((id) => {
      const a = el("a", ""); a.href = "#/" + id; if (id === S.route) a.setAttribute("aria-current", "page");
      a.append(AV.el(id), el("span", "", wx(id).name)); if (active(id)) a.appendChild(el("i")); n.appendChild(a);
    }));
  }

  // ------------------------------------------------------------------ sohbet odası
  function bubble(role, text, cls) { const b = el("div", "b " + (role === "user" ? "u" : "a") + (cls ? " " + cls : "")); b.setAttribute("dir", "auto");
    if (role === "user" || cls || !AF.tables(text).length) { b.textContent = clean(text); return b; }
    b.classList.add("has-table");
    AF.parse(clean(text)).forEach((p) => {
      if (p.type === "text") { const t = p.lines.join("\n").trim(); if (t) b.appendChild(el("div", "", t)); return; }
      const wrap = el("div", "tw"), tb = el("table");
      p.rows.forEach((r, i) => { const tr = el("tr"); r.forEach((c) => tr.appendChild(el(i ? "td" : "th", "", c))); tb.appendChild(tr); });
      wrap.appendChild(tb); b.appendChild(wrap);
    });
    return b;
  }
  const cpLabel = (b, n, label) => b.replaceChildren(icon(n), el("span", "", label));
  function actions(id, text, mode) {
    const bar = el("div", "bar"); bar.appendChild(copyBtn(text));
    const name = () => "aiworkers-" + id + "-" + new Date().toISOString().slice(0, 10);
    const btn = (label, ext, make) => { const b = el("button", "cp dl " + ext); b.type = "button"; cpLabel(b, "down", label); b.addEventListener("click", () => { const blob = make(clean(text)); if (blob) AF.save(blob, name() + "." + ext); }); bar.appendChild(b); };
    btn("Word", "docx", AF.docx);
    if (AF.tables(text).length) btn("Excel", "xlsx", AF.xlsx);
    if (MODES.includes(mode)) bar.appendChild(el("span", "mtag", M[S.lang][mode][0]));
    return bar;
  }
  function copyBtn(text) {
    const b = el("button", "cp"); b.type = "button"; cpLabel(b, "copy", tx().copy);
    b.addEventListener("click", async () => {
      let ok = false;
      try { await navigator.clipboard.writeText(clean(text)); ok = true; } catch (e) {
        try { const t = document.createElement("textarea"); t.value = clean(text); t.style.cssText = "position:fixed;opacity:0"; document.body.appendChild(t); t.select(); ok = document.execCommand("copy"); t.remove(); } catch (e2) { /* yoksay */ }
      }
      if (ok) { cpLabel(b, "check", tx().copied); setTimeout(() => cpLabel(b, "copy", tx().copy), 1500); }
    });
    return b;
  }
  const scrollEnd = () => { const m = $("#msgs"); m.scrollTop = m.scrollHeight; };
  // elemanın mesajı: solda avatarı, sağda balon (ve varsa kopyala düğmesi)
  function row(id, ...nodes) { const r = el("div", "row"), c = el("div", "col"); c.append(...nodes); r.append(AV.el(id), c); return r; }
  function renderMsgs() {
    const box = $("#msgs"); box.textContent = ""; const id = S.route, t = tx();
    if (!S.hist.length) box.appendChild(row(id, bubble("assistant", t.intro(wx(id).name), "intro")));
    S.hist.forEach((m) => { const txt = m.role === "assistant" ? tidy(m.content) : m.content; box.appendChild(m.role === "assistant" ? row(id, bubble(m.role, txt), actions(id, txt, m.mode)) : bubble(m.role, txt)); });
    scrollEnd(); renderStarters();
  }
  function renderStarters() {
    const s = $("#starters"); s.textContent = ""; const id = S.route;
    if (S.hist.length || !active(id)) return;
    wx(id).starters.forEach((x) => { const b = el("button", "", x); b.type = "button"; b.addEventListener("click", () => { if (/[:：]\s*$/.test(x)) { const i = $("#inp"); i.value = x; i.focus(); autoGrow(); } else send(x); }); s.appendChild(b); });
  }
  function renderOpts() {
    const id = S.route, o = $("#opts"); o.textContent = "";
    const w = wx(id), keys = OPT_KEYS[id];
    const mk = (key, label) => { const b = el("button", "", label); b.type = "button"; b.setAttribute("aria-pressed", String((S.opt[id] || "") === key)); b.addEventListener("click", () => { S.opt[id] = key; store.set("aw_opt_" + id, key); renderOpts(); }); return b; };
    if (id !== "planner" && id !== "social") o.appendChild(mk("", tx().opt.auto));
    keys.forEach((k) => o.appendChild(mk(k, w.opts[k])));
  }
  function renderRoomHead() {
    const id = S.route, t = tx();
    $("#rName").textContent = wx(id).name; $("#back").textContent = t.back; $("#clearBtn").textContent = t.clear;
    $("#rBadge").replaceChildren(AV.el(id, "md")); $("#room").style.setProperty("--wc", "var(--w-" + id + ")");
    renderSide(); updRoomState();
  }
  function updRoomState() {
    const id = S.route; if (!id) return; const t = tx(), on = active(id);
    $("#rTime").textContent = on ? t.left(left(id)) : t.expired;
    $("#locked").hidden = on; $("#composer").hidden = !on; $("#opts").hidden = !on; $("#modeBox").hidden = !on;
    if (!on) {
      $("#lockedT").textContent = t.expired + ". " + t.lockedHint; const b = $("#lockedB"); b.textContent = "";
      const b1 = el("button", "primary", t.d1), b7 = el("button", "sec", t.d7); b1.type = b7.type = "button";
      b1.addEventListener("click", () => rent(id, 1)); b7.addEventListener("click", () => rent(id, 7)); b.append(b1, b7);
    }
    $("#send").disabled = S.busy || !!S.voice || !S.accepted || !on; $("#inp").disabled = !S.accepted || !on;
    $("#mic").hidden = !canRecord(); $("#mic").disabled = S.busy || !S.accepted || !on || (!!S.voice && S.voice !== "rec"); $("#mic").setAttribute("aria-label", V[S.lang][S.voice === "rec" ? "stop" : "start"]);
  }
  function openRoom(id) {
    cancelRec();
    S.route = id; S.hist = store.get(histKey(id), []); if (!Array.isArray(S.hist)) S.hist = [];
    S.opt[id] = store.get("aw_opt_" + id, ""); if (!OPT_KEYS[id].includes(S.opt[id])) S.opt[id] = "";
    $("#home").hidden = true; $("#room").hidden = false;
    $("#inp").placeholder = tx().ph; $("#rFoot").textContent = tx().foot;
    renderRoomHead(); renderOpts(); renderMsgs(); window.scrollTo(0, 0); if (window.AW_DROP) window.AW_DROP.home();
    if (S.prefill) { const i = $("#inp"); i.value = S.prefill; S.prefill = ""; autoGrow(); }
    if (active(id) && S.accepted) $("#inp").focus();
  }
  function openHome() { cancelRec(); S.route = ""; $("#room").hidden = true; $("#home").hidden = false; renderHome(); if (window.AW_DROP) window.AW_DROP.home(); }

  // ------------------------------------------------------------------ sunucu çağrısı
  async function accessToken(force) {
    if (!A.client) return "";
    if (force) { const r = await A.client.auth.refreshSession(); return r && r.data && r.data.session ? r.data.session.access_token : ""; }
    const r = await A.client.auth.getSession(); return r && r.data && r.data.session ? r.data.session.access_token : "";
  }
  async function callFn(payload, token) {
    const ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), 75000);
    try { const form = typeof FormData !== "undefined" && payload instanceof FormData, headers = { apikey: CFG.supabaseAnonKey, authorization: "Bearer " + token };
      if (!form) headers["content-type"] = "application/json";
      return await fetch(FN_URL, { method: "POST", signal: ctl.signal, headers, body: form ? payload : JSON.stringify(payload) }); }
    finally { clearTimeout(tm); }
  }
  const OLD = { tr: "Sunucu fonksiyonu eski sürümde. Supabase'de aiworkers-chat'i güncelle.", en: "The server function is out of date. Update aiworkers-chat in Supabase.", ar: "دالة الخادم قديمة. حدّث aiworkers-chat في Supabase." };
  function errText(status, code, ra) {
    const e = tx().err;
    if (code === "eleman_yok") return OLD[S.lang];
    if (status === 401) return e.auth; if (status === 404) return e.nofn;
    if (status === 429) return code === "gunluk_limit" ? e.daily : e.hourly(Math.max(1, Math.ceil((Number(ra) || 600) / 60)));
    if (status === 503) return code === "gunluk_kota" ? e.quota : e.busy;
    if (status === 500 && /kurulum_eksik|groq_anahtar/.test(code || "")) return e.setup;
    if (status === 502) return e.busy; return e.generic;
  }
  function setBusy(b) { S.busy = b; updRoomState(); }
  function showTyping() { const d = el("div", "typing"); d.id = "typing"; d.setAttribute("role", "status"); d.append(el("i"), el("i"), el("i")); const r = row(S.route, d); if (S.mode === "hard") r.querySelector(".col").appendChild(el("span", "deep", M[S.lang].deep)); r.id = "typingRow"; r.classList.add("busy"); $("#msgs").appendChild(r); scrollEnd(); }
  const hideTyping = () => { const d = $("#typingRow"); if (d) d.remove(); };
  function showErr(text, code, canRetry) {
    hideTyping(); state("error"); const b = el("div", "b err"); b.setAttribute("role", "alert"); b.appendChild(document.createTextNode(text));
    if (code) b.appendChild(el("small", "", code));
    if (canRetry) { const r = el("button", "", tx().retry); r.type = "button"; r.addEventListener("click", () => { b.closest(".row").remove(); ask(); }); b.appendChild(r); }
    $("#msgs").appendChild(row(S.route, b)); scrollEnd();
  }
  function autoGrow() { const i = $("#inp"); i.style.height = "auto"; i.style.height = Math.min(140, i.scrollHeight) + "px"; }
  async function send(text) {
    text = String(text || "").trim(); const id = S.route;
    if (!text || S.busy || S.voice || !S.accepted || !id || !active(id)) return;
    vstat("");
    S.hist.push({ role: "user", content: text.slice(0, 1500) }); store.set(histKey(id), S.hist.slice(-MAX_HIST));
    $("#inp").value = ""; autoGrow(); renderMsgs(); await ask();
  }
  async function ask() {
    if (S.busy) return; const id = S.route; setBusy(true); showTyping(); state("busy");
    try {
      if (!A.enabled || !A.client) { showErr(tx().err.noauth, "", false); return; }
      let win = S.hist.slice(-SEND_WINDOW).map((m) => ({ role: m.role, content: String(m.content).slice(0, 6000) }));
      while (win.length > 1 && win.reduce((n, m) => n + m.content.length, 0) > 18000) win.shift();
      const payload = { worker: id, messages: win, lang: S.lang, option: S.opt[id] || "", mode: S.mode };
      let token = await accessToken(false), r = await callFn(payload, token);
      if (r.status === 401) { token = await accessToken(true); if (token) r = await callFn(payload, token); }
      let j = null; try { j = await r.json(); } catch (e) { /* gövde yok */ }
      if (!r.ok) { showErr(errText(r.status, j && j.error, r.headers.get("retry-after")), (j && j.error) ? "HTTP " + r.status + " · " + j.error : "HTTP " + r.status, r.status !== 401 && r.status !== 404); return; }
      if (!j || typeof j.reply !== "string" || !j.reply.trim()) { showErr(tx().err.generic, "", true); return; }
      if (S.route === id) { S.hist.push({ role: "assistant", content: j.reply.slice(0, 8000), mode: j.mode }); state("done"); store.set(histKey(id), S.hist.slice(-MAX_HIST)); hideTyping(); renderMsgs(); }
      else { const h = store.get(histKey(id), []); h.push({ role: "assistant", content: j.reply.slice(0, 8000), mode: j.mode }); state("done"); store.set(histKey(id), h.slice(-MAX_HIST)); }
    } catch (e) { showErr(e && e.name === "AbortError" ? tx().err.busy : tx().err.net, "", true); }
    finally { hideTyping(); setBusy(false); }
  }

  // ------------------------------------------------------------------ sesle yazdırma (kayıt → Groq Whisper → yazı kutusu)
  const V = {
    tr: { start: "Sesle yazdır", stop: "Kaydı bitir", rec: (s) => `Dinliyorum… ${s} sn. Bitirmek için mikrofona tekrar dokun.`, work: "Yazıya çevriliyor…", done: "Yazıya döktüm. Kontrol edip gönder.", denied: "Mikrofon izni verilmedi. Tarayıcı ayarlarından izin ver.", nomic: "Mikrofon açılamadı.", empty: "Ses duyulmadı. Tekrar dene." },
    en: { start: "Dictate", stop: "Stop recording", rec: (s) => `Listening… ${s}s. Tap the microphone again to finish.`, work: "Turning speech into text…", done: "Done. Check the text, then send.", denied: "Microphone permission was denied. Allow it in your browser settings.", nomic: "Couldn't open the microphone.", empty: "I didn't hear anything. Try again." },
    ar: { start: "إملاء صوتي", stop: "إنهاء التسجيل", rec: (s) => `أستمع… ${s} ث. المس الميكروفون مرة أخرى للإنهاء.`, work: "يتم تحويل الكلام إلى نص…", done: "تم. راجع النص ثم أرسله.", denied: "لم يُسمح باستخدام الميكروفون. اسمح به من إعدادات المتصفح.", nomic: "تعذّر تشغيل الميكروفون.", empty: "لم أسمع شيئًا. حاول مجددًا." },
  };
  const MAX_REC = 60;
  const canRecord = () => !!(window.MediaRecorder && navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
  let rec = null; // { recorder, stream, chunks, timer, started, id, cancelled }
  function vstat(t) { $("#vstat").textContent = t || ""; }
  function voiceState(v) { S.voice = v; const m = $("#mic"); m.setAttribute("aria-pressed", String(v === "rec")); m.setAttribute("aria-label", V[S.lang][v === "rec" ? "stop" : "start"]); m.title = m.getAttribute("aria-label"); updRoomState(); }
  function release(r) { clearInterval(r.timer); r.stream.getTracks().forEach((t) => t.stop()); }
  function cancelRec() {
    if (rec) { const r = rec; rec = null; r.cancelled = true; try { r.recorder.stop(); } catch (e) { /* yoksay */ } release(r); }
    S.voiceRun++; vstat(""); if (S.voice) voiceState("");
  }
  function stopRec() { if (rec) { try { rec.recorder.stop(); } catch (e) { cancelRec(); } } }
  async function startRec() {
    const id = S.route; if (S.voice || S.busy || !S.accepted || !id || !active(id)) return;
    const run = ++S.voiceRun; voiceState("ask"); vstat("");
    let stream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); }
    catch (e) { if (run === S.voiceRun) { voiceState(""); vstat(e && e.name === "NotAllowedError" ? V[S.lang].denied : V[S.lang].nomic); } return; }
    if (run !== S.voiceRun) { stream.getTracks().forEach((t) => t.stop()); return; }
    let recorder;
    try {
      const type = ["audio/webm", "audio/mp4", "audio/ogg"].find((t) => MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(t));
      recorder = new MediaRecorder(stream, type ? { mimeType: type } : {});
    } catch (e) { stream.getTracks().forEach((t) => t.stop()); voiceState(""); vstat(V[S.lang].nomic); return; }
    const r = (rec = { recorder, stream, chunks: [], started: Date.now(), id, run });
    recorder.ondataavailable = (e) => { if (e.data && e.data.size) r.chunks.push(e.data); };
    recorder.onstop = () => { if (!r.cancelled) finishRec(r); };
    recorder.start();
    voiceState("rec"); vstat(V[S.lang].rec(0));
    r.timer = setInterval(() => { const s = Math.floor((Date.now() - r.started) / 1000); if (!active(r.id)) return cancelRec(); vstat(V[S.lang].rec(s)); if (s >= MAX_REC) stopRec(); }, 500);
  }
  async function finishRec(r) {
    rec = null; release(r);
    const type = (r.recorder.mimeType || (r.chunks[0] && r.chunks[0].type) || "audio/webm").split(";")[0];
    const blob = new Blob(r.chunks, { type });
    if (Date.now() - r.started < 700 || blob.size < 1000) { voiceState(""); vstat(V[S.lang].empty); return; }
    voiceState("work"); vstat(V[S.lang].work);
    const mine = () => r.run === S.voiceRun && S.route === r.id;
    try {
      const body = () => { const f = new FormData(); f.append("audio", blob, "kayit." + (type.split("/")[1] || "webm")); return f; };
      let token = await accessToken(false), res = await callFn(body(), token);
      if (res.status === 401) { token = await accessToken(true); if (token) res = await callFn(body(), token); }
      let j = null; try { j = await res.json(); } catch (e) { /* gövde yok */ }
      if (!mine()) return;
      if (!res.ok) { vstat(j && j.error === "ses_yok" ? V[S.lang].empty : errText(res.status, j && j.error, res.headers.get("retry-after"))); return; }
      const text = String((j && j.text) || "").trim();
      if (!text) { vstat(V[S.lang].empty); return; }
      const i = $("#inp"); i.value = (i.value.trim() ? i.value.trim() + " " : "") + text; i.value = i.value.slice(0, 1500); autoGrow(); vstat(V[S.lang].done);
    } catch (e) { if (mine()) vstat(e && e.name === "AbortError" ? tx().err.busy : tx().err.net); }
    finally { if (r.run === S.voiceRun) voiceState(""); }
  }

  // ------------------------------------------------------------------ dil, yönlendirme, başlangıç
  function applyLang() {
    const t = tx(), d = document.documentElement; d.lang = S.lang; d.dir = t.dir;
    document.querySelectorAll("#langs button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.l === S.lang)));
    $("#outBtn").textContent = t.menuOut; $("#who").textContent = A.user && A.user.email ? t.who(A.user.email) : "";
    $("#nTitle").textContent = t.nTitle; $("#nOk").textContent = t.nOk; const ul = $("#nList"); ul.textContent = ""; t.nList.forEach((x) => ul.appendChild(el("li", "", x)));
    $("#inp").placeholder = t.ph; $("#rFoot").textContent = t.foot; $("#mDrop").textContent = (S.drop ? "✓ " : "") + M[S.lang].drop; renderModes(); if (window.AW_DROPCHAT) window.AW_DROPCHAT.refresh();
  }
  function renderAll() { if (S.route) { renderRoomHead(); renderOpts(); renderMsgs(); } else renderHome(); }
  function route() {
    const m = /^#\/([a-z]+)$/.exec(location.hash || ""); const id = m && ORDER.includes(m[1]) ? m[1] : "";
    if (id) openRoom(id); else openHome();
  }
  function tick() { if (S.route) updRoomState(); else renderHome(); }
  function toggleMenu(open) { const m = $("#menu"), b = $("#menuBtn"); m.hidden = !open; b.setAttribute("aria-expanded", String(open)); }

  // Damlacık sohbeti: aynı sunucu fonksiyonu, "drop" elemanı
  async function askDrop(messages) {
    if (!A.enabled || !A.client) return { error: tx().err.noauth };
    const payload = { worker: "drop", messages, lang: S.lang };
    try {
      let token = await accessToken(false), r = await callFn(payload, token);
      if (r.status === 401) { token = await accessToken(true); if (token) r = await callFn(payload, token); }
      let j = null; try { j = await r.json(); } catch (e) { /* gövde yok */ }
      if (!r.ok) return { error: errText(r.status, j && j.error, r.headers.get("retry-after")) };
      return j && typeof j.reply === "string" && j.reply.trim() ? { reply: tidy(j.reply) } : { error: tx().err.generic };
    } catch (e) { return { error: tx().err.net }; }
  }

  function start() {
    if (window.AW_DROPCHAT) window.AW_DROPCHAT.init({ ask: askDrop, lang: () => S.lang, ready: () => S.accepted, clean });
    try { S.uid = (A.user && A.user.id ? String(A.user.id) : "anon").replace(/[^a-z0-9]/gi, "").slice(0, 8) || "anon"; } catch (e) { S.uid = "anon"; }
    const saved = store.get("aw_lang", ""); S.lang = T[saved] ? saved : (/^ar/i.test(navigator.language || "") ? "ar" : /^tr/i.test(navigator.language || "") ? "tr" : "en");
    S.rent = store.get(rentKey(), {}); if (!S.rent || typeof S.rent !== "object") S.rent = {};
    S.accepted = store.get("aw_notice_v2", false) === true;
    S.mode = store.get("aw_mode", "medium"); if (!MODES.includes(S.mode)) S.mode = "medium";
    S.drop = store.get("aw_drop", true) !== false; if (window.AW_DROP) window.AW_DROP.set(S.drop);
    $("#mDrop").addEventListener("click", () => { S.drop = !S.drop; store.set("aw_drop", S.drop); if (window.AW_DROP) window.AW_DROP.set(S.drop); applyLang(); });
    document.querySelectorAll("#langs button").forEach((b) => b.addEventListener("click", () => { S.lang = b.dataset.l; store.set("aw_lang", S.lang); applyLang(); renderAll(); }));
    $("#menuBtn").addEventListener("click", (e) => { e.stopPropagation(); toggleMenu($("#menu").hidden); });
    document.addEventListener("click", (e) => { if (!$("#menu").hidden && !$("#menu").contains(e.target)) toggleMenu(false); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") toggleMenu(false); });
    $("#outBtn").addEventListener("click", () => { toggleMenu(false); if (A.signOut) A.signOut(); });
    $("#mic").addEventListener("click", () => { if (S.voice === "rec") stopRec(); else startRec(); });
    document.addEventListener("visibilitychange", () => { if (document.hidden && S.voice === "rec") stopRec(); });
    $("#clearBtn").addEventListener("click", () => { if (!S.route || !confirm(tx().confirmClear)) return; S.hist = []; store.set(histKey(S.route), []); renderMsgs(); });
    $("#composer").addEventListener("submit", (e) => { e.preventDefault(); send($("#inp").value); });
    $("#inp").addEventListener("input", autoGrow);
    $("#inp").addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing && matchMedia("(hover:hover)").matches) { e.preventDefault(); send($("#inp").value); } });
    $("#nOk").addEventListener("click", () => { S.accepted = true; store.set("aw_notice_v2", true); $("#notice").hidden = true; updRoomState(); if (S.route && active(S.route)) $("#inp").focus(); });
    window.addEventListener("hashchange", route);
    document.querySelectorAll("#langs button").forEach((b) => b.addEventListener("click", () => window.AW_DROP && window.AW_DROP.home()));
    applyLang(); $("#notice").hidden = S.accepted; route();
    setInterval(tick, 30000);
  }
  A.whenReady(start);
})();
