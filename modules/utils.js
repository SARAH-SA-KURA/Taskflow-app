// ══════════════════════════════════════════════════════════
// Utils Module — Shared utilities
// ══════════════════════════════════════════════════════════

window.App = window.App || {};

(function(App) {
  'use strict';

  App.todayStr = function() { return new Date().toISOString().slice(0, 10); };

  App.getYesterday = function() {
    const d = new Date(); d.setDate(d.getDate() - 1);
    return d.toISOString().slice(0, 10);
  };

  App.escHtml = function(str) {
    return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  };

  App.formatDate = function(d) {
    if (!d) return '';
    const [y, m, day] = d.split('-');
    return new Date(y, m - 1, day).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  };

  App.timeAgo = function(iso) {
    const diff = Date.now() - new Date(iso).getTime();
    const mins = Math.floor(diff / 60000);
    const hrs  = Math.floor(mins / 60);
    if (mins < 1)  return 'just now';
    if (mins < 60) return `${mins}m ago`;
    if (hrs  < 24) return `${hrs}h ago`;
    return `${Math.floor(hrs / 24)}d ago`;
  };

  App.showToast = function(msg, type) {
    type = type || '';
    const t = document.getElementById('toast');
    t.textContent = msg;
    t.className = `toast${type ? ' ' + type : ''}`;
    t.classList.remove('hidden');
    clearTimeout(t._t);
    t._t = setTimeout(() => t.classList.add('hidden'), 3000);
  };

  // ── IPC safe wrapper ──
  App.ipcRenderer = null;
  try { App.ipcRenderer = require('electron').ipcRenderer; } catch(e) {}
  App.sendIpc = function(ch) { if (App.ipcRenderer) App.ipcRenderer.send(ch); };

  // ── Constants ──
  App.HABIT_COLORS = ['#5a8a5a', '#a36a4a', '#c49a3c', '#6aaa6a', '#5a7a6a', '#6b1a1a', '#7a5a8a', '#b94a4a'];

  App.GREETINGS = {
    morning:   ['Good morning', 'Rise and shine', 'Morning, let\'s do this'],
    afternoon: ['Good afternoon', 'Keep going', 'Afternoon — stay focused'],
    evening:   ['Good evening', 'Wind down well', 'You did great today'],
  };

  App.QUOTES = [
    { text: "The secret of getting ahead is getting started.", author: "Mark Twain" },
    { text: "Done is better than perfect.", author: "Sheryl Sandberg" },
    { text: "It always seems impossible until it's done.", author: "Nelson Mandela" },
    { text: "Believe you can and you're halfway there.", author: "Theodore Roosevelt" },
    { text: "Don't watch the clock; do what it does. Keep going.", author: "Sam Levenson" },
    { text: "The harder you work, the luckier you get.", author: "Gary Player" },
    { text: "Start where you are. Use what you have.", author: "Arthur Ashe" },
    { text: "Your future self will thank you.", author: "Unknown" },
    { text: "Simplicity is the soul of efficiency.", author: "Austin Freeman" },
    { text: "Small steps every day lead to big results.", author: "Unknown" },
  ];

  App.AYAHS = [
    { arabic: "إِنَّ مَعَ الْعُسْرِ يُسْرًا", translation: "مع كل ضيق فرج، فلا تيأس أبدًا", ref: "سورة الشرح ٩٤:٦" },
    { arabic: "فَاذْكُرُونِي أَذْكُرْكُمْ", translation: "اذكر الله دائمًا وسيذكرك في كل حال", ref: "سورة البقرة ٢:١٥٢" },
    { arabic: "إِنَّ اللَّهَ مَعَ الصَّابِرِينَ", translation: "الله قريب من قلوب الصابرين المحتسبين", ref: "سورة البقرة ٢:١٥٣" },
    { arabic: "حَسْبُنَا اللَّهُ وَنِعْمَ الْوَكِيلُ", translation: "حسبنا الله ونعم الوكيل، يكفينا كل هم وغم", ref: "سورة آل عمران ٣:١٧٣" },
    { arabic: "وَهُوَ مَعَكُمْ أَيْنَ مَا كُنتُمْ", translation: "الله معك في كل مكان، فلا تشعر بالوحدة أبدًا", ref: "سورة الحديد ٥٧:٤" },
    { arabic: "وَلَا تَيْأَسُوا مِن رَّوْحِ اللَّهِ", translation: "رحمة الله واسعة، لا تغلق بابها عن نفسك أبدًا", ref: "سورة يوسف ١٢:٨٧" },
    { arabic: "اللَّهُ نُورُ السَّمَاوَاتِ وَالْأَرْضِ", translation: "نور الله يضيء كل ظلمة، استنر بذكره وقربه", ref: "سورة النور ٢٤:٣٥" },
    { arabic: "وَمَا تَوْفِيقِي إِلَّا بِاللَّهِ", translation: "توفيقك لا يأتي من نفسك، بل من الله وحده فتوكل عليه", ref: "سورة هود ١١:٨٨" },
    { arabic: "رَبَّنَا لَا تُزِغْ قُلُوبَنَا بَعْدَ إِذْ هَدَيْتَنَا", translation: "ادعُ الله أن يثبت قلبك على الهدى ولا يتركك", ref: "سورة آل عمران ٣:٨" },
    { arabic: "وَبِالْأَسْحَارِ هُمْ يَسْتَغْفِرُونَ", translation: "الأسحار وقت الاستغفار، فاغتنمها قبل أن تفوتك", ref: "سورة الذاريات ٥١:١٨" },
    { arabic: "إِنَّ اللَّهَ لَا يُضِيعُ أَجْرَ الْمُحْسِنِينَ", translation: "كل خير تفعله محفوظ عند الله لا يضيع منه شيء", ref: "سورة التوبة ٩:١٢٠" },
    { arabic: "وَاسْتَعِينُوا بِالصَّبْرِ وَالصَّلَاةِ", translation: "عند الصعاب: تمسك بالصبر والصلاة فهما نجاتك", ref: "سورة البقرة ٢:٤٥" },
    { arabic: "تَوَكَّلْ عَلَى اللَّهِ إِنَّ اللَّهَ يُحِبُّ الْمُتَوَكِّلِينَ", translation: "توكل على الله حقًا، فالله يحب المتوكلين المؤمنين", ref: "سورة آل عمران ٣:١٥٩" },
    { arabic: "مَا شَاءَ اللَّهُ لَا قُوَّةَ إِلَّا بِاللَّهِ", translation: "ما شاء الله كان، ولا قوة لأحد إلا بإذن الله", ref: "سورة الكهف ١٨:٣٩" },
    { arabic: "رَبِّ زِدْنِي عِلْمًا", translation: "سل الله دائمًا زيادة العلم والفهم والحكمة", ref: "سورة طه ٢٠:١١٤" },
  ];

  App.ALLAH_NAMES = [
    { arabic: "الرَّحْمَٰنُ",   meaning: "The Most Gracious" },
    { arabic: "الرَّحِيمُ",    meaning: "The Most Merciful" },
    { arabic: "الْمَلِكُ",     meaning: "The King" },
    { arabic: "الْقُدُّوسُ",   meaning: "The Most Holy" },
    { arabic: "السَّلَامُ",    meaning: "The Source of Peace" },
    { arabic: "الْمُؤْمِنُ",   meaning: "The Guardian of Faith" },
    { arabic: "الْعَزِيزُ",    meaning: "The Almighty" },
    { arabic: "الرَّزَّاقُ",   meaning: "The Provider" },
    { arabic: "اللَّطِيفُ",    meaning: "The Subtle One" },
    { arabic: "الْحَكِيمُ",    meaning: "The All-Wise" },
    { arabic: "الْكَرِيمُ",    meaning: "The Most Generous" },
    { arabic: "الْغَفُورُ",    meaning: "The Forgiving" },
    { arabic: "الشَّكُورُ",    meaning: "The Appreciative" },
    { arabic: "الْوَدُودُ",    meaning: "The Loving" },
    { arabic: "الْحَفِيظُ",    meaning: "The Preserver" },
    { arabic: "الْقَرِيبُ",    meaning: "The Near" },
    { arabic: "الْمُجِيبُ",    meaning: "The Responsive" },
    { arabic: "الْوَاسِعُ",    meaning: "The All-Encompassing" },
    { arabic: "النُّورُ",      meaning: "The Light" },
    { arabic: "الصَّبُورُ",    meaning: "The Patient One" },
  ];

  App.HIJRI_MONTHS = [
    'Muharram', 'Safar', 'Rabi al-Awwal', 'Rabi al-Thani',
    'Jumada al-Awwal', 'Jumada al-Thani', 'Rajab', 'Sha\'ban',
    'Ramadan', 'Shawwal', 'Dhu al-Qi\'dah', 'Dhu al-Hijjah'
  ];
  App.HIJRI_MONTHS_AR = [
    'محرم', 'صفر', 'ربيع الأول', 'ربيع الثاني',
    'جمادى الأولى', 'جمادى الثانية', 'رجب', 'شعبان',
    'رمضان', 'شوال', 'ذو القعدة', 'ذو الحجة'
  ];

  App.currentAyahIndex = 0;
  App.currentNameIndex = 0;

})(window.App);
