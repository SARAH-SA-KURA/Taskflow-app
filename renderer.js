// Renderer process for the Electron app.
window.addEventListener('DOMContentLoaded', () => {

// ── IPC safe wrapper ──
let ipcRenderer = null;
try { ipcRenderer = require('electron').ipcRenderer; } catch(e) {}
const sendIpc = (ch) => { if (ipcRenderer) ipcRenderer.send(ch); };

// ── Window Controls ──
document.getElementById('btnClose').addEventListener('click', () => sendIpc('win-close'));
document.getElementById('btnMin').addEventListener('click',   () => sendIpc('win-minimize'));
document.getElementById('btnMax').addEventListener('click',   () => sendIpc('win-maximize'));
// ── State ──
let tasks      = JSON.parse(localStorage.getItem('tasks')      || '[]');
let habits     = JSON.parse(localStorage.getItem('habits')     || '[]');
let focusData  = JSON.parse(localStorage.getItem('focusData')  || '{}');
let habitLog   = JSON.parse(localStorage.getItem('habitLog')   || '{}');
let sleepData  = JSON.parse(localStorage.getItem('sleepData')  || '{}');
let waterData  = JSON.parse(localStorage.getItem('waterData')  || '{}');
let theme      = localStorage.getItem('theme')      || 'dark';
let iftarTime  = localStorage.getItem('iftarTime')  || '';
let waterTarget = parseInt(localStorage.getItem('waterTarget') || '8');

let currentTaskFilter  = 'all';
let editingTaskId      = null;
let editingHabitId     = null;
let selectedHabitColor = '#f472b6';
let calendarDate       = new Date();
let cmdSelectedIndex   = 0;

// Focus timer
let focusStartTime    = null;
let focusAccumulated  = 0;
let focusInterval     = null;

const HABIT_COLORS = ['#f472b6','#fb923c','#facc15','#4ade80','#34d399','#60a5fa','#a78bfa','#f87171'];

const GREETINGS = {
  morning:   ['Good morning ✨', 'Rise and shine 🌅', 'Morning, superstar ☀️'],
  afternoon: ['Good afternoon ✨', 'Keep it up! 💪', 'Afternoon energy 🌿'],
  evening:   ['Good evening 🌙', 'Wind down well 💫', 'Evening, you did great ⭐'],
};

const QUOTES = [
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

const AYAHS = [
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

const ALLAH_NAMES = [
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

let currentAyahIndex = 0;
let currentNameIndex  = 0;

// ── Init ──
applyTheme();
startClock();
renderQuote();
renderIslamicContent();
checkRecurringTasks();
updateDashboard();
renderTasks();
renderHabits();
updateFocusTodayLabel();
renderFocusWeek();
renderSleepLog();
renderWaterTracker();
updateIftarCountdown();
setInterval(updateIftarCountdown, 60000);

setInterval(() => {
  currentNameIndex = (currentNameIndex + 1) % ALLAH_NAMES.length;
  renderAllahName();
}, 30000);

// ── Theme ──
function applyTheme() { document.body.className = theme === 'light' ? 'light' : ''; }

// ── Clock ──
function startClock() {
  function tick() {
    const now = new Date();
    document.getElementById('clockTime').textContent = `${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}`;
    document.getElementById('clockDate').textContent = now.toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric'});
  }
  tick(); setInterval(tick, 1000);
}

// ── Quote ──
function renderQuote() {
  const today  = new Date().toDateString();
  const stored = JSON.parse(localStorage.getItem('quoteData') || '{}');
  let q = (stored.date === today) ? stored.quote : QUOTES[Math.floor(Math.random() * QUOTES.length)];
  if (stored.date !== today) localStorage.setItem('quoteData', JSON.stringify({ date: today, quote: q }));
  document.getElementById('quoteText').textContent   = `"${q.text}"`;
  document.getElementById('quoteAuthor').textContent = `— ${q.author}`;
}

// ── Islamic Content ──

// ── Douae (أدعية) — shown in titlebar every 2 hours ──
const DUAS = [
  { arabic: "اللَّهُمَّ إِنِّي أَسْأَلُكَ الْعَافِيَةَ", meaning: "اللهم أعطني العافية في الدنيا والآخرة" },
  { arabic: "رَبِّ اشْرَحْ لِي صَدْرِي وَيَسِّرْ لِي أَمْرِي", meaning: "ادعُ الله أن يشرح صدرك ويسهل أمرك" },
  { arabic: "اللَّهُمَّ أَعِنِّي عَلَى ذِكْرِكَ وَشُكْرِكَ وَحُسْنِ عِبَادَتِكَ", meaning: "استعن بالله على ذكره وشكره وحسن عبادته" },
  { arabic: "اللَّهُمَّ اجْعَلْ أَوْسَعَ رِزْقِكَ عَلَيَّ عِنْدَ كِبَرِ سِنِّي وَانْقِطَاعِ عُمُرِي", meaning: "سل الله الرزق الواسع في كل مراحل حياتك" },
  { arabic: "رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً وَفِي الْآخِرَةِ حَسَنَةً وَقِنَا عَذَابَ النَّارِ", meaning: "الدعاء الجامع لخير الدنيا والآخرة" },
  { arabic: "اللَّهُمَّ إِنِّي أَعُوذُ بِكَ مِنَ الْهَمِّ وَالْحَزَنِ", meaning: "احتمِ بالله من الهم والحزن والعجز" },
  { arabic: "اللَّهُمَّ اغْفِرْ لِي وَارْحَمْنِي وَاهْدِنِي وَعَافِنِي وَارْزُقْنِي", meaning: "دعاء جامع: مغفرة ورحمة وهداية وعافية ورزق" },
  { arabic: "حَسْبِيَ اللَّهُ لَا إِلَهَ إِلَّا هُوَ عَلَيْهِ تَوَكَّلْتُ", meaning: "يكفيني الله وحده، توكلت عليه في كل أمر" },
  { arabic: "اللَّهُمَّ أَصْلِحْ لِي دِينِي وَدُنْيَايَ وَآخِرَتِي", meaning: "سل الله إصلاح دينك ودنياك وآخرتك" },
  { arabic: "اللَّهُمَّ إِنَّكَ عَفُوٌّ تُحِبُّ الْعَفْوَ فَاعْفُ عَنِّي", meaning: "ادعُ بهذا الدعاء خصوصًا في ليلة القدر" },
  { arabic: "رَبِّ إِنِّي لِمَا أَنزَلْتَ إِلَيَّ مِنْ خَيْرٍ فَقِيرٌ", meaning: "أقر بالحاجة لله وحده في كل وقت وحين" },
  { arabic: "اللَّهُمَّ بَارِكْ لَنَا فِيمَا رَزَقْتَنَا وَقِنَا عَذَابَ النَّارِ", meaning: "سل الله البركة فيما أعطاك من رزق ونعمة" },
];

let currentDuaIndex = 0;

function renderTitlebarDua() {
  const el = document.getElementById('titlebarDua');
  if (!el) return;
  const dua = DUAS[currentDuaIndex];
  el.innerHTML = `<span class="tdua-arabic">${dua.arabic}</span><span class="tdua-meaning">${dua.meaning}</span>`;
  // Fade in
  el.style.opacity = '0';
  setTimeout(() => { el.style.opacity = '1'; }, 50);
}

function rotateDua() {
  currentDuaIndex = (currentDuaIndex + 1) % DUAS.length;
  renderTitlebarDua();
}

// Rotate every 2 hours = 7,200,000ms; but also pick based on current hour slot
function initDua() {
  const hour = new Date().getHours();
  currentDuaIndex = Math.floor(hour / 2) % DUAS.length;
  renderTitlebarDua();
  // Calculate ms until next even hour
  const now = new Date();
  const msUntilNext2h = (2 * 3600 - (now.getHours() % 2) * 3600 - now.getMinutes() * 60 - now.getSeconds()) * 1000;
  setTimeout(() => {
    rotateDua();
    setInterval(rotateDua, 2 * 60 * 60 * 1000);
  }, msUntilNext2h);
}

initDua();

function renderIslamicContent() { renderAllahName(); renderAyah(); }
function renderAllahName() {
  const n = ALLAH_NAMES[currentNameIndex];
  document.getElementById('allahNameArabic').textContent  = n.arabic;
  document.getElementById('allahNameMeaning').textContent = n.meaning;
}
function renderAyah() {
  const a = AYAHS[currentAyahIndex];
  document.getElementById('ayahArabic').textContent      = a.arabic;
  document.getElementById('ayahTranslation').textContent = a.translation;
  document.getElementById('ayahRef').textContent         = a.ref;
}
document.getElementById('ayahNext').addEventListener('click', () => {
  currentAyahIndex = (currentAyahIndex + 1) % AYAHS.length;
  renderAyah();
});

// ── Toast ──
function showToast(msg, type = '') {
  const t = document.getElementById('toast');
  t.textContent = msg; t.className = `toast${type ? ' '+type : ''}`;
  t.classList.remove('hidden');
  clearTimeout(t._t);
  t._t = setTimeout(() => t.classList.add('hidden'), 3000);
}

// ── Save ──
function saveTasks()    { localStorage.setItem('tasks',    JSON.stringify(tasks)); }
function saveHabits()   { localStorage.setItem('habits',   JSON.stringify(habits)); }
function saveFocusData(){ localStorage.setItem('focusData',JSON.stringify(focusData)); }
function saveHabitLog() { localStorage.setItem('habitLog', JSON.stringify(habitLog)); }
function saveSleepData(){ localStorage.setItem('sleepData',JSON.stringify(sleepData)); }
function saveWaterData(){ localStorage.setItem('waterData',JSON.stringify(waterData)); }
function todayStr()     { return new Date().toISOString().slice(0,10); }

// ── Water ──
function renderWaterTracker() {
  const today   = todayStr();
  if (!waterData[today]) waterData[today] = { glasses: 0 };
  const glasses = waterData[today].glasses;
  const target  = waterTarget;
  const wrap = document.getElementById('waterGlasses');
  wrap.innerHTML = '';
  for (let i = 0; i < target; i++) {
    const g = document.createElement('div');
    g.className = 'water-glass' + (i < glasses ? ' filled' : '');
    wrap.appendChild(g);
  }
  const countEl = document.getElementById('waterCount');
  const targetEl = document.getElementById('waterTarget');
  if (countEl) countEl.textContent  = glasses;
  if (targetEl) targetEl.textContent = target;
}

document.getElementById('waterAdd').addEventListener('click', () => {
  const today = todayStr();
  if (!waterData[today]) waterData[today] = { glasses: 0 };
  if (waterData[today].glasses < waterTarget) {
    waterData[today].glasses++;
    saveWaterData(); renderWaterTracker();
    if (waterData[today].glasses === waterTarget) showToast('💧 Daily water goal reached!', 'success');
  }
});
document.getElementById('waterRemove').addEventListener('click', () => {
  const today = todayStr();
  if (!waterData[today]) waterData[today] = { glasses: 0 };
  if (waterData[today].glasses > 0) {
    waterData[today].glasses--;
    saveWaterData(); renderWaterTracker();
  }
});

// ── Iftar Countdown ──
function updateIftarCountdown() {
  const el = document.getElementById('iftarCountdown');
  if (!el) return;
  if (!iftarTime) { el.textContent = ''; return; }
  const now   = new Date();
  const [ih, im] = iftarTime.split(':').map(Number);
  const iftar = new Date(now); iftar.setHours(ih, im, 0, 0);
  let diff = iftar - now;
  if (diff < 0) { el.textContent = '🌙 Iftar passed'; return; }
  const hours = Math.floor(diff / 3600000);
  const mins  = Math.floor((diff % 3600000) / 60000);
  el.textContent = `🌙 Iftar in ${hours}h ${mins}m`;
}

// ── Recurring Tasks ──
function checkRecurringTasks() {
  const today     = todayStr();
  const lastCheck = localStorage.getItem('lastRecurringCheck');
  if (lastCheck === today) return;
  localStorage.setItem('lastRecurringCheck', today);
  const toAdd = [];
  tasks.forEach(task => {
    if (!task.recurring || task.recurring === 'none' || !task.done) return;
    const lastDone = task.completedAt ? task.completedAt.slice(0,10) : null;
    if (!lastDone) return;
    let should = false;
    const last = new Date(lastDone), now = new Date(today);
    if (task.recurring === 'daily')   should = true;
    if (task.recurring === 'weekly')  should = (now - last) >= 7*86400000;
    if (task.recurring === 'monthly') should = now.getMonth() !== last.getMonth();
    if (should && !tasks.find(t => t.recurringParent === task.id && t.created.slice(0,10) === today)) {
      toAdd.push({ id: Date.now().toString()+Math.random(), title: task.title, notes: task.notes, priority: task.priority, tags: task.tags, due: today, recurring: task.recurring, recurringParent: task.id, done: false, created: new Date().toISOString(), completedAt: null });
    }
  });
  if (toAdd.length > 0) { tasks.unshift(...toAdd); saveTasks(); showToast(`↻ ${toAdd.length} recurring task(s) refreshed`, 'success'); }
}

// ── Navigation ──
document.querySelectorAll('.nav-item[data-page]').forEach(btn => {
  btn.addEventListener('click', () => { navigateTo(btn.dataset.page); });
});

function navigateTo(page) {
  // Fade out current page
  const currentPage = document.querySelector('.page.active');
  if (currentPage) {
    currentPage.style.opacity = '0';
    currentPage.style.transform = 'translateY(-6px)';
    currentPage.style.transition = 'opacity 0.15s ease, transform 0.15s ease';
  }

  setTimeout(() => {
    document.querySelectorAll('.nav-item').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.page').forEach(p => {
      p.classList.remove('active');
      p.style.opacity = '';
      p.style.transform = '';
      p.style.transition = '';
    });

    // Reset Us page elements when leaving
    if (page !== 'us') {
      const s = document.getElementById('usSetup');
      const m = document.getElementById('usMain');
      const l = document.getElementById('usLoading');
      if (s) s.style.display = 'none';
      if (m) m.style.display = 'none';
      if (l) l.style.display = 'none';
    }

    const btn = document.querySelector(`.nav-item[data-page="${page}"]`);
    const pg  = document.getElementById(`page-${page}`);
    if (btn) btn.classList.add('active');
    if (pg)  pg.classList.add('active');

    if (page === 'dashboard') { updateDashboard(); setTimeout(() => { drawFocusChart(); drawSleepChartDash(); drawHabitChart(); renderCalendar(); }, 60); }
    if (page === 'sleep') { renderSleepLog(); updateSleepStats(); setTimeout(() => drawSleepChartFull(), 60); }
    if (page === 'us') { renderUsPage(); }
    if (page === 'quran') { renderQuranPage(); }
    if (page === 'ramadan') { renderRamadanPage(); }
  if (page === 'dev') { renderDevPage(); }
  }, currentPage ? 150 : 0);
}

// ── Dashboard ──
function updateDashboard() {
  const today = todayStr();
  const h = new Date().getHours();
  const pool = h < 12 ? GREETINGS.morning : h < 18 ? GREETINGS.afternoon : GREETINGS.evening;
  const stored = JSON.parse(localStorage.getItem('greetingData') || '{}');
  let greeting = stored.greeting;
  if (stored.date !== new Date().toDateString()) {
    greeting = pool[Math.floor(Math.random() * pool.length)];
    localStorage.setItem('greetingData', JSON.stringify({ date: new Date().toDateString(), greeting }));
  }
  document.getElementById('dashGreeting').textContent = greeting || pool[0];
  document.getElementById('dashDate').textContent = new Date().toLocaleDateString('en-US',{weekday:'long',year:'numeric',month:'long',day:'numeric'});

  document.getElementById('statTasksDone').textContent    = tasks.filter(t => t.done).length;
  document.getElementById('statTasksPending').textContent = `${tasks.filter(t => !t.done).length} pending`;

  const todayDone = (habitLog[today]||[]).length, total = habits.length;
  const pct = total > 0 ? Math.round((todayDone/total)*100) : 0;
  document.getElementById('statHabitsToday').textContent = `${todayDone}/${total}`;
  document.getElementById('statHabitsPct').textContent   = `${pct}% complete`;

  const todaySecs = focusData[today]||0;
  document.getElementById('statFocusToday').textContent = `${Math.floor(todaySecs/3600)}h ${Math.floor((todaySecs%3600)/60)}m`;
  let weekSecs = 0;
  for(let i=0;i<7;i++){const d=new Date();d.setDate(d.getDate()-i);weekSecs+=focusData[d.toISOString().slice(0,10)]||0;}
  document.getElementById('statFocusWeek').textContent = `this week: ${Math.floor(weekSecs/3600)}h`;

  let streak=0; const ds=new Date();
  while(true){const k=ds.toISOString().slice(0,10);if(focusData[k]&&focusData[k]>0){streak++;ds.setDate(ds.getDate()-1);}else break;}
  document.getElementById('statStreak').textContent = streak;

  renderWaterTracker();
  updateIftarCountdown();
}

// ── Charts ──
function drawSmoothLineChart(canvas, dataPoints, opts = {}) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const W   = canvas.width  = canvas.parentElement.clientWidth - 28;
  const H   = canvas.height = opts.height || 110;
  ctx.clearRect(0,0,W,H);

  if (dataPoints.every(d => d.value === 0)) {
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.font = '11px Sora, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('No data yet', W/2, H/2);
    return;
  }

  const maxVal  = Math.max(...dataPoints.map(d => d.value), opts.minMax || 1);
  const padL=32, padR=10, padT=12, padB=22;
  const chartW = W - padL - padR;
  const chartH = H - padT - padB;

  // Gridlines
  ctx.strokeStyle = 'rgba(255,255,255,0.04)'; ctx.lineWidth = 1;
  for (let i=0;i<=4;i++) {
    const y = padT + chartH - (i/4)*chartH;
    ctx.beginPath(); ctx.moveTo(padL,y); ctx.lineTo(W-padR,y); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.2)'; ctx.font = '8px Sora, sans-serif'; ctx.textAlign = 'right';
    const label = opts.formatY ? opts.formatY((maxVal*i)/4) : ((maxVal*i)/4).toFixed(1);
    ctx.fillText(label, padL-3, y+3);
  }

  const pts = dataPoints.map((d, i) => ({
    x: padL + (i / (dataPoints.length-1)) * chartW,
    y: padT + chartH - (d.value / maxVal) * chartH,
    label: d.label,
    value: d.value,
    isToday: d.isToday,
  }));

  // Area fill
  const grad = ctx.createLinearGradient(0, padT, 0, padT+chartH);
  grad.addColorStop(0, opts.areaColor || 'rgba(244,114,182,0.22)');
  grad.addColorStop(1, 'rgba(244,114,182,0.01)');
  ctx.beginPath();
  ctx.moveTo(pts[0].x, padT+chartH);
  ctx.lineTo(pts[0].x, pts[0].y);
  for (let i=1;i<pts.length;i++) {
    const prev = pts[i-1], curr = pts[i];
    const cpx = (prev.x + curr.x) / 2;
    ctx.bezierCurveTo(cpx, prev.y, cpx, curr.y, curr.x, curr.y);
  }
  ctx.lineTo(pts[pts.length-1].x, padT+chartH);
  ctx.closePath();
  ctx.fillStyle = grad; ctx.fill();

  // Line
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i=1;i<pts.length;i++) {
    const prev = pts[i-1], curr = pts[i];
    const cpx = (prev.x + curr.x) / 2;
    ctx.bezierCurveTo(cpx, prev.y, cpx, curr.y, curr.x, curr.y);
  }
  ctx.strokeStyle = opts.lineColor || '#f472b6';
  ctx.lineWidth   = 2;
  ctx.stroke();

  // Dots
  pts.forEach(p => {
    if (p.value > 0) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.isToday ? 4 : 3, 0, Math.PI*2);
      ctx.fillStyle = p.isToday ? '#fff' : (opts.lineColor || '#f472b6');
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.font = '8px Sora, sans-serif'; ctx.textAlign = 'center';
      const vLabel = opts.formatVal ? opts.formatVal(p.value) : p.value.toFixed(1);
      ctx.fillText(vLabel, p.x, p.y - 6);
    }
    ctx.fillStyle = p.isToday ? '#f472b6' : 'rgba(255,255,255,0.3)';
    ctx.font = `${p.isToday ? '700 ' : ''}9px Sora, sans-serif`; ctx.textAlign = 'center';
    ctx.fillText(p.label, p.x, H - 4);
  });
}

function getLast7Days(dataFn) {
  const today = todayStr();
  const pts   = [];
  for (let i=6;i>=0;i--) {
    const d = new Date(); d.setDate(d.getDate()-i);
    const key = d.toISOString().slice(0,10);
    pts.push({ label: d.toLocaleDateString('en-US',{weekday:'short'}), value: dataFn(key), isToday: key===today });
  }
  return pts;
}

function drawFocusChart() {
  const pts = getLast7Days(key => (focusData[key]||0)/3600);
  drawSmoothLineChart(document.getElementById('focusChart'), pts, { lineColor:'#f472b6', areaColor:'rgba(244,114,182,0.18)', formatVal: v => v.toFixed(1)+'h', formatY: v => v.toFixed(0)+'h' });
}
function drawSleepChartDash() {
  const pts = getLast7Days(key => sleepData[key]?.hours || 0);
  drawSmoothLineChart(document.getElementById('sleepChart'), pts, { lineColor:'#93c5fd', areaColor:'rgba(147,197,253,0.15)', formatVal: v => v.toFixed(1)+'h', formatY: v => v.toFixed(0)+'h', minMax: 10 });
}
function drawHabitChart() {
  const pts = getLast7Days(key => habits.length > 0 ? ((habitLog[key]||[]).length / habits.length)*100 : 0);
  drawSmoothLineChart(document.getElementById('habitChart'), pts, { lineColor:'#c4b5fd', areaColor:'rgba(196,181,253,0.15)', formatVal: v => Math.round(v)+'%', formatY: v => Math.round(v)+'%', minMax: 100 });
}
function drawSleepChartFull() {
  const today = todayStr();
  const pts   = [];
  for (let i=13;i>=0;i--) {
    const d   = new Date(); d.setDate(d.getDate()-i);
    const key = d.toISOString().slice(0,10);
    pts.push({ label: d.toLocaleDateString('en-US',{weekday:'short'}), value: sleepData[key]?.hours||0, isToday: key===today });
  }
  drawSmoothLineChart(document.getElementById('sleepChartFull'), pts, { height:160, lineColor:'#93c5fd', areaColor:'rgba(147,197,253,0.15)', formatVal: v => v.toFixed(1)+'h', formatY: v => v.toFixed(0)+'h', minMax: 10 });
}

// ── Calendar ──
function renderCalendar() {
  const label = document.getElementById('calMonthLabel');
  const grid  = document.getElementById('calendarGrid');
  if (!label||!grid) return;
  const year=calendarDate.getFullYear(), month=calendarDate.getMonth();
  const today=new Date();
  label.textContent = calendarDate.toLocaleDateString('en-US',{month:'short',year:'numeric'}).toUpperCase();
  grid.innerHTML='';
  ['SU','MO','TU','WE','TH','FR','SA'].forEach(d=>{
    const el=document.createElement('div');el.className='cal-day-name';el.textContent=d;grid.appendChild(el);
  });
  const firstDay=new Date(year,month,1).getDay();
  const daysInMonth=new Date(year,month+1,0).getDate();
  for(let i=0;i<firstDay;i++){const el=document.createElement('div');el.className='cal-day empty';grid.appendChild(el);}
  for(let d=1;d<=daysInMonth;d++){
    const date=new Date(year,month,d);
    const key=date.toISOString().slice(0,10);
    const el=document.createElement('div'); el.className='cal-day'; el.textContent=d;
    if(date.toDateString()===today.toDateString()) el.classList.add('today');
    const dayTasks=tasks.filter(t=>t.due===key&&!t.done);
    if(dayTasks.length>0) el.classList.add('has-tasks');
    if(focusData[key]&&focusData[key]>0) el.classList.add('has-focus');
    el.addEventListener('click', () => showCalPopup(key, dayTasks, el));
    grid.appendChild(el);
  }
}

function showCalPopup(dateKey, dayTasks, anchorEl) {
  const popup   = document.getElementById('calPopup');
  const dateEl  = document.getElementById('calPopupDate');
  const content = document.getElementById('calPopupContent');
  const rect    = anchorEl.getBoundingClientRect();
  dateEl.textContent = new Date(dateKey+'T12:00:00').toLocaleDateString('en-US',{weekday:'long',month:'long',day:'numeric'});
  content.innerHTML  = '';
  if (dayTasks.length === 0) {
    const em = document.createElement('div'); em.className='cal-popup-empty';
    em.textContent = 'No tasks due this day.'; content.appendChild(em);
  } else {
    dayTasks.forEach(t => {
      const el = document.createElement('div'); el.className='cal-popup-task';
      el.textContent = t.title; content.appendChild(el);
    });
  }
  if (focusData[dateKey]) {
    const fh = Math.floor(focusData[dateKey]/3600);
    const fm = Math.floor((focusData[dateKey]%3600)/60);
    const el = document.createElement('div'); el.className='cal-popup-task';
    el.style.borderLeftColor = '#93c5fd';
    el.textContent = `⏱ Focus: ${fh}h ${fm}m`; content.appendChild(el);
  }
  popup.style.top  = `${rect.bottom + window.scrollY + 4}px`;
  popup.style.left = `${Math.max(8, rect.left - 80)}px`;
  popup.classList.remove('hidden');
}

document.getElementById('calPopupClose').addEventListener('click', () => document.getElementById('calPopup').classList.add('hidden'));
document.getElementById('calPrev').addEventListener('click',()=>{calendarDate.setMonth(calendarDate.getMonth()-1);renderCalendar();});
document.getElementById('calNext').addEventListener('click',()=>{calendarDate.setMonth(calendarDate.getMonth()+1);renderCalendar();});
document.addEventListener('click', e => {
  const popup = document.getElementById('calPopup');
  if (!popup.classList.contains('hidden') && !popup.contains(e.target) && !e.target.classList.contains('cal-day')) {
    popup.classList.add('hidden');
  }
});


// ── Confetti ──
function launchConfetti() {
  const canvas=document.getElementById('confettiCanvas');if(!canvas)return;
  const ctx=canvas.getContext('2d');canvas.width=window.innerWidth;canvas.height=window.innerHeight;
  const colors=['#f472b6','#c4b5fd','#ffffff','#fbbf24','#34d399'];
  const pieces=Array.from({length:80},()=>({x:Math.random()*canvas.width,y:-20,r:Math.random()*5+2,color:colors[Math.floor(Math.random()*colors.length)],tiltAngle:0,tiltSpeed:Math.random()*0.1+0.05,vy:Math.random()*3+2,vx:Math.random()*2-1}));
  let frame=0;const maxF=120;
  function animate(){
    ctx.clearRect(0,0,canvas.width,canvas.height);
    pieces.forEach(p=>{p.tiltAngle+=p.tiltSpeed;p.y+=p.vy;p.x+=p.vx;const tilt=Math.sin(p.tiltAngle)*10;ctx.beginPath();ctx.lineWidth=p.r;ctx.strokeStyle=p.color;ctx.globalAlpha=Math.max(0,1-frame/maxF);ctx.moveTo(p.x+tilt+p.r/2,p.y);ctx.lineTo(p.x+tilt,p.y+tilt+p.r/2);ctx.stroke();});
    ctx.globalAlpha=1;frame++;
    if(frame<maxF)requestAnimationFrame(animate);else ctx.clearRect(0,0,canvas.width,canvas.height);
  }
  animate();
}

// ── Tasks ──
document.querySelectorAll('.task-tab').forEach(btn=>{
  btn.addEventListener('click',()=>{
    document.querySelectorAll('.task-tab').forEach(b=>b.classList.remove('active'));
    btn.classList.add('active');currentTaskFilter=btn.dataset.filter;renderTasks();
  });
});

function renderTasks(){
  const list=document.getElementById('taskList');
  const empty=document.getElementById('emptyState');
  const search=document.getElementById('searchInput').value.toLowerCase();
  const sort=document.getElementById('sortSelect').value;
  const pf=document.getElementById('filterPriority').value;
  const today=todayStr();
  let filtered=[...tasks];
  if(currentTaskFilter==='today')     filtered=filtered.filter(t=>!t.done&&t.due===today);
  else if(currentTaskFilter==='done') filtered=filtered.filter(t=>t.done);
  else if(currentTaskFilter==='recurring') filtered=filtered.filter(t=>t.recurring&&t.recurring!=='none');
  else filtered=filtered.filter(t=>!t.done);
  if(pf!=='all') filtered=filtered.filter(t=>t.priority===pf);
  if(search) filtered=filtered.filter(t=>t.title.toLowerCase().includes(search)||(t.notes||'').toLowerCase().includes(search));
  const PRIO={high:3,medium:2,low:1};
  filtered.sort((a,b)=>{
    if(sort==='priority')return(PRIO[b.priority]||0)-(PRIO[a.priority]||0);
    if(sort==='due'){if(!a.due)return 1;if(!b.due)return -1;return a.due.localeCompare(b.due);}
    if(sort==='alpha')return a.title.localeCompare(b.title);
    return new Date(b.created)-new Date(a.created);
  });
  list.innerHTML='';
  if(filtered.length===0){empty.classList.remove('hidden');return;}
  empty.classList.add('hidden');
  filtered.forEach(task=>{
    const card=document.createElement('div');
    card.className=`task-card p-${task.priority}${task.done?' done':''}`;
    let dueHtml='';
    if(task.due){
      let cls='task-due',label=formatDate(task.due);
      if(!task.done){if(task.due<today){cls+=' overdue';label='⚠ Overdue';}else if(task.due===today){cls+=' due-today';label='Today';}}
      dueHtml=`<span class="${cls}">${label}</span>`;
    }
    const tagHtml=(task.tags||[]).filter(Boolean).map(t=>`<span class="task-tag">${t.trim()}</span>`).join('');
    const recurBadge=task.recurring&&task.recurring!=='none'?`<span class="recurring-badge">↻ ${task.recurring}</span>`:'';
    card.innerHTML=`
      <div class="task-check"></div>
      <div class="task-body">
        <div class="task-title">${escHtml(task.title)}</div>
        ${task.notes?`<div class="task-notes">${escHtml(task.notes)}</div>`:''}
        <div class="task-meta"><span class="priority-badge p-${task.priority}">${task.priority}</span>${dueHtml}${recurBadge}${tagHtml}</div>
      </div>
      <div class="task-actions">
        <button class="task-btn edit">✏</button>
        <button class="task-btn delete">✕</button>
      </div>
    `;
    card.querySelector('.task-check').addEventListener('click',()=>toggleTask(task.id));
    card.querySelector('.task-btn.edit').addEventListener('click',()=>openEditTask(task.id));
    card.querySelector('.task-btn.delete').addEventListener('click',()=>deleteTask(task.id));
    list.appendChild(card);
  });
  document.getElementById('tasksSubtitle').textContent=`${tasks.filter(t=>!t.done).length} pending · ${tasks.filter(t=>t.done).length} done`;
}

function toggleTask(id){
  const t=tasks.find(t=>t.id===id);if(!t)return;
  t.done=!t.done;t.completedAt=t.done?new Date().toISOString():null;
  if(t.done)launchConfetti();
  saveTasks();renderTasks();updateDashboard();
}
function deleteTask(id){tasks=tasks.filter(t=>t.id!==id);saveTasks();renderTasks();updateDashboard();}
function openEditTask(id){
  const t=tasks.find(t=>t.id===id);if(!t)return;
  editingTaskId=id;
  document.getElementById('modalTitle').textContent='Edit Task';
  document.getElementById('taskTitle').value=t.title;
  document.getElementById('taskNotes').value=t.notes||'';
  document.getElementById('taskPriority').value=t.priority||'medium';
  document.getElementById('taskDueDate').value=t.due||'';
  document.getElementById('taskRecurring').value=t.recurring||'none';
  document.getElementById('taskTags').value=(t.tags||[]).join(', ');
  document.getElementById('aiSubtasksWrap').classList.add('hidden');
  document.getElementById('modal').classList.remove('hidden');
  document.getElementById('taskTitle').focus();
}
function openAddTask(){
  editingTaskId=null;
  document.getElementById('modalTitle').textContent='New Task';
  ['taskTitle','taskNotes','taskTags','taskDueDate'].forEach(id=>document.getElementById(id).value='');
  document.getElementById('taskPriority').value='medium';
  document.getElementById('taskRecurring').value='none';
  document.getElementById('modal').classList.remove('hidden');
  navigateTo('tasks');
  setTimeout(()=>document.getElementById('taskTitle').focus(),100);
}
document.getElementById('openAddModal').addEventListener('click',openAddTask);
function hideModal(){document.getElementById('modal').classList.add('hidden');editingTaskId=null;}
document.getElementById('closeModal').addEventListener('click',hideModal);
document.getElementById('cancelModal').addEventListener('click',hideModal);
document.getElementById('modal').addEventListener('click',e=>{if(e.target===document.getElementById('modal'))hideModal();});
document.getElementById('saveTask').addEventListener('click',()=>{
  const title=document.getElementById('taskTitle').value.trim();
  if(!title){document.getElementById('taskTitle').focus();return;}
  const data={title,notes:document.getElementById('taskNotes').value.trim(),priority:document.getElementById('taskPriority').value,due:document.getElementById('taskDueDate').value,recurring:document.getElementById('taskRecurring').value,tags:document.getElementById('taskTags').value.split(',').map(t=>t.trim()).filter(Boolean)};
  if(editingTaskId){const idx=tasks.findIndex(t=>t.id===editingTaskId);if(idx!==-1)tasks[idx]={...tasks[idx],...data};}
  else tasks.unshift({id:Date.now().toString(),...data,done:false,created:new Date().toISOString(),completedAt:null});
  saveTasks();hideModal();renderTasks();updateDashboard();showToast('✓ Task saved','success');
});
document.getElementById('taskTitle').addEventListener('keydown',e=>{if(e.key==='Enter')document.getElementById('saveTask').click();});
document.getElementById('searchInput').addEventListener('input',renderTasks);
document.getElementById('sortSelect').addEventListener('change',renderTasks);
document.getElementById('filterPriority').addEventListener('change',renderTasks);

// ── Habits ──
function renderHabits(){
  const list=document.getElementById('habitList');
  const empty=document.getElementById('habitEmpty');
  const allList=document.getElementById('habitAllList');
  const today=todayStr();
  list.innerHTML='';allList.innerHTML='';
  if(habits.length===0){empty.classList.remove('hidden');return;}
  empty.classList.add('hidden');
  habits.forEach(habit=>{
    const completed=(habitLog[today]||[]).includes(habit.id);
    const streak=getHabitStreak(habit.id);
    const card=document.createElement('div');
    card.className=`habit-card${completed?' completed':''}`;
    card.innerHTML=`
      <div class="habit-emoji" style="background:${habit.color}18">${habit.icon||'◈'}</div>
      <div class="habit-info"><div class="habit-name">${escHtml(habit.name)}</div><div class="habit-streak">🔥 <span>${streak}</span> day streak</div></div>
      <div class="habit-actions">
        <button class="habit-action-btn edit" title="Edit">✏</button>
        <button class="habit-action-btn delete" title="Delete">✕</button>
      </div>
      <div class="habit-check"></div>
    `;
    card.querySelector('.habit-check').addEventListener('click',()=>toggleHabit(habit.id));
    card.querySelector('.habit-action-btn.edit').addEventListener('click',()=>openEditHabit(habit.id));
    card.querySelector('.habit-action-btn.delete').addEventListener('click',()=>deleteHabit(habit.id));
    list.appendChild(card);

    const last7=getLast7Pct(habit.id);
    const allCard=document.createElement('div');allCard.className='habit-all-card';
    allCard.innerHTML=`
      <div style="font-size:16px;width:34px;height:34px;background:${habit.color}18;border-radius:8px;display:flex;align-items:center;justify-content:center;flex-shrink:0">${habit.icon||'◈'}</div>
      <div class="habit-bars">
        <div class="habit-bar-label"><span>${escHtml(habit.name)}</span><span class="habit-pct">${Math.round(last7*100)}%</span></div>
        <div class="habit-bar-track"><div class="habit-bar-fill" style="width:${last7*100}%;background:${habit.color}"></div></div>
      </div>
    `;
    allList.appendChild(allCard);
  });
}

function toggleHabit(id){
  const today=todayStr();
  if(!habitLog[today])habitLog[today]=[];
  const idx=habitLog[today].indexOf(id);
  if(idx===-1){habitLog[today].push(id);launchConfetti();}
  else habitLog[today].splice(idx,1);
  saveHabitLog();renderHabits();updateDashboard();
}
function deleteHabit(id){habits=habits.filter(h=>h.id!==id);saveHabits();renderHabits();updateDashboard();}
function openEditHabit(id){
  const h=habits.find(h=>h.id===id);if(!h)return;
  editingHabitId=id;
  document.getElementById('habitModalTitle').textContent='Edit Habit';
  document.getElementById('habitName').value=h.name;
  document.getElementById('habitIcon').value=h.icon||'';
  selectedHabitColor=h.color||HABIT_COLORS[0];
  renderHabitSwatches();
  document.getElementById('habitModal').classList.remove('hidden');
  document.getElementById('habitName').focus();
}
function getHabitStreak(id){
  let streak=0;const d=new Date();
  while(true){const k=d.toISOString().slice(0,10);if((habitLog[k]||[]).includes(id)){streak++;d.setDate(d.getDate()-1);}else break;}
  return streak;
}
function getLast7Pct(id){
  let done=0;
  for(let i=0;i<7;i++){const d=new Date();d.setDate(d.getDate()-i);if((habitLog[d.toISOString().slice(0,10)]||[]).includes(id))done++;}
  return done/7;
}
function renderHabitSwatches(){
  const wrap=document.getElementById('habitColorSwatches');wrap.innerHTML='';
  HABIT_COLORS.forEach(c=>{
    const s=document.createElement('div');s.className='swatch'+(c===selectedHabitColor?' selected':'');s.style.background=c;
    s.addEventListener('click',()=>{selectedHabitColor=c;document.querySelectorAll('#habitColorSwatches .swatch').forEach(sw=>sw.classList.remove('selected'));s.classList.add('selected');});
    wrap.appendChild(s);
  });
}
document.getElementById('openHabitModal').addEventListener('click',()=>{
  editingHabitId=null;
  document.getElementById('habitModalTitle').textContent='New Habit';
  selectedHabitColor=HABIT_COLORS[0];
  document.getElementById('habitName').value='';
  document.getElementById('habitIcon').value='';
  renderHabitSwatches();
  document.getElementById('habitModal').classList.remove('hidden');
  document.getElementById('habitName').focus();
});
function hideHabitModal(){document.getElementById('habitModal').classList.add('hidden');editingHabitId=null;}
document.getElementById('closeHabitModal').addEventListener('click',hideHabitModal);
document.getElementById('cancelHabitModal').addEventListener('click',hideHabitModal);
document.getElementById('habitModal').addEventListener('click',e=>{if(e.target===document.getElementById('habitModal'))hideHabitModal();});
document.getElementById('saveHabit').addEventListener('click',()=>{
  const name=document.getElementById('habitName').value.trim();
  if(!name){document.getElementById('habitName').focus();return;}
  if(editingHabitId){
    const idx=habits.findIndex(h=>h.id===editingHabitId);
    if(idx!==-1)habits[idx]={...habits[idx],name,icon:document.getElementById('habitIcon').value.trim()||habits[idx].icon||'◈',color:selectedHabitColor};
  } else {
    habits.push({id:Date.now().toString(),name,icon:document.getElementById('habitIcon').value.trim()||'◈',color:selectedHabitColor,created:new Date().toISOString()});
  }
  saveHabits();hideHabitModal();renderHabits();updateDashboard();showToast('✓ Habit saved','success');
});
document.getElementById('habitName').addEventListener('keydown',e=>{if(e.key==='Enter')document.getElementById('saveHabit').click();});

// ── Focus Timer ──
function getFocusElapsed() {
  if (focusStartTime === null) return focusAccumulated;
  return focusAccumulated + Math.floor((Date.now() - focusStartTime) / 1000);
}

function updateFocusDisplay() {
  const total = getFocusElapsed();
  const h=Math.floor(total/3600), m=Math.floor((total%3600)/60), s=total%60;
  document.getElementById('focusDisplay').textContent=`${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;
  const ring=document.getElementById('focusRingFill');
  if(ring){const pct=Math.min(total/7200,1);ring.style.strokeDashoffset=534-(pct*534);}
}

function updateFocusTodayLabel(){
  const total=focusData[todayStr()]||0;
  const el=document.getElementById('focusTodayTotal');
  if(el)el.textContent=`${Math.floor(total/3600)}h ${Math.floor((total%3600)/60)}m`;
}
function renderFocusWeek(){
  const list=document.getElementById('focusWeekList');if(!list)return;
  list.innerHTML='';
  const days=[];
  for(let i=6;i>=0;i--){const d=new Date();d.setDate(d.getDate()-i);const key=d.toISOString().slice(0,10);days.push({label:d.toLocaleDateString('en-US',{weekday:'short'}),secs:focusData[key]||0});}
  const maxSecs=Math.max(...days.map(d=>d.secs),1);
  days.forEach(d=>{
    const h=Math.floor(d.secs/3600),m=Math.floor((d.secs%3600)/60);
    const el=document.createElement('div');el.className='focus-week-item';
    el.innerHTML=`<div class="focus-week-day">${d.label}</div><div class="focus-week-bar-wrap"><div class="focus-week-bar" style="width:${(d.secs/maxSecs)*100}%"></div></div><div class="focus-week-val">${h}h ${m}m</div>`;
    list.appendChild(el);
  });
}

let focusPaused = false;

document.getElementById('focusStart').addEventListener('click',()=>{
  if(focusStartTime!==null)return;
  focusPaused=false;
  focusStartTime=Date.now();
  document.getElementById('focusStart').classList.add('hidden');
  document.getElementById('focusBtnsRow').classList.remove('hidden');
  document.getElementById('focusPause').textContent='⏸ Pause';
  document.getElementById('focusStatus').textContent='In the zone… 🔥';
  document.getElementById('focusRingWrap').classList.add('running');
  focusInterval=setInterval(updateFocusDisplay,500);
});

document.getElementById('focusPause').addEventListener('click',()=>{
  if(focusStartTime===null && !focusPaused) return;
  if(!focusPaused){
    // Pause
    focusAccumulated=getFocusElapsed();
    focusStartTime=null;
    clearInterval(focusInterval);focusInterval=null;
    focusPaused=true;
    document.getElementById('focusPause').textContent='▶ Resume';
    document.getElementById('focusStatus').textContent='Paused ⏸';
    document.getElementById('focusRingWrap').classList.remove('running');
  } else {
    // Resume
    focusStartTime=Date.now();
    focusPaused=false;
    document.getElementById('focusPause').textContent='⏸ Pause';
    document.getElementById('focusStatus').textContent='Back in the zone… 🔥';
    document.getElementById('focusRingWrap').classList.add('running');
    focusInterval=setInterval(updateFocusDisplay,500);
  }
});

document.getElementById('focusStop').addEventListener('click',()=>{
  const elapsed=getFocusElapsed();
  clearInterval(focusInterval);focusInterval=null;
  focusStartTime=null;focusAccumulated=0;focusPaused=false;
  document.getElementById('focusBtnsRow').classList.add('hidden');
  document.getElementById('focusStart').classList.remove('hidden');
  document.getElementById('focusStatus').textContent='Session saved ✓';
  document.getElementById('focusRingWrap').classList.remove('running');
  setTimeout(()=>document.getElementById('focusStatus').textContent='Ready to focus',2500);
  if(elapsed>0){
    const today=todayStr();
    focusData[today]=(focusData[today]||0)+elapsed;
    updateFocusDisplay();
    updateFocusTodayLabel();
    saveFocusData();renderFocusWeek();updateDashboard();
    showToast('✓ Focus session saved','success');
  }
});

// ── Sleep ──
function updateSleepStats(){
  const vals=Object.values(sleepData).map(d=>d.hours).filter(h=>h>0);
  const last=sleepData[todayStr()]?.hours || sleepData[getYesterday()]?.hours;
  document.getElementById('sleepLastNight').textContent = last ? last.toFixed(1) : '—';
  const avg = vals.length>0 ? (vals.reduce((s,h)=>s+h,0)/vals.length) : 0;
  document.getElementById('sleepAvg').textContent = avg>0 ? avg.toFixed(1) : '—';
  let quality='—', qualityColor='';
  if(avg>0){
    if(avg>=7.5){quality='Great 😊';qualityColor='#34d399';}
    else if(avg>=6){quality='OK 😐';qualityColor='#fbbf24';}
    else{quality='Poor 😴';qualityColor='#f87171';}
  }
  const qEl=document.getElementById('sleepQuality');
  qEl.textContent=quality;qEl.style.color=qualityColor||'';
}
function getYesterday(){const d=new Date();d.setDate(d.getDate()-1);return d.toISOString().slice(0,10);}

function renderSleepLog(){
  const list=document.getElementById('sleepLogList');
  if(!list)return;
  list.innerHTML='';
  const entries=Object.entries(sleepData).sort((a,b)=>b[0].localeCompare(a[0])).slice(0,30);
  if(entries.length===0){
    const em=document.createElement('div');em.className='empty-state';
    em.innerHTML='<div class="empty-icon">🌙</div><p>No sleep logged yet.</p><span>Click "+ Log Sleep" to start.</span>';
    list.appendChild(em);return;
  }
  entries.forEach(([date,d])=>{
    const item=document.createElement('div');item.className='sleep-log-item';
    const hoursClass=d.hours>=7.5?'good':d.hours>=6?'ok':'poor';
    item.innerHTML=`
      <div class="sleep-log-date">${new Date(date+'T12:00:00').toLocaleDateString('en-US',{month:'short',day:'numeric'})}</div>
      <div class="sleep-log-hours ${hoursClass}">${d.hours}h</div>
      <div class="sleep-log-times">${d.bedtime} → ${d.wakeTime}</div>
      ${d.notes?`<div class="sleep-log-note">${escHtml(d.notes)}</div>`:'<div class="sleep-log-note"></div>'}
      <button class="sleep-log-delete" data-date="${date}">✕</button>
    `;
    item.querySelector('.sleep-log-delete').addEventListener('click',()=>{delete sleepData[date];saveSleepData();renderSleepLog();updateSleepStats();setTimeout(()=>drawSleepChartFull(),60);});
    list.appendChild(item);
  });
}

document.getElementById('openSleepModal').addEventListener('click',()=>{
  const now=new Date();
  document.getElementById('sleepDate').value=todayStr();
  document.getElementById('sleepBedtime').value='23:00';
  document.getElementById('sleepWakeTime').value=`${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}`;
  document.getElementById('sleepNotes').value='';
  document.getElementById('sleepModal').classList.remove('hidden');
});
function hideSleepModal(){document.getElementById('sleepModal').classList.add('hidden');}
document.getElementById('closeSleepModal').addEventListener('click',hideSleepModal);
document.getElementById('cancelSleepModal').addEventListener('click',hideSleepModal);
document.getElementById('sleepModal').addEventListener('click',e=>{if(e.target===document.getElementById('sleepModal'))hideSleepModal();});
document.getElementById('saveSleep').addEventListener('click',()=>{
  const date=document.getElementById('sleepDate').value;
  const bed=document.getElementById('sleepBedtime').value;
  const wake=document.getElementById('sleepWakeTime').value;
  if(!date||!bed||!wake){showToast('Fill in all fields','error');return;}
  const [bh,bm]=bed.split(':').map(Number);
  const [wh,wm]=wake.split(':').map(Number);
  let hours=(wh+wm/60)-(bh+bm/60);
  if(hours<0)hours+=24;
  sleepData[date]={bedtime:bed,wakeTime:wake,hours:parseFloat(hours.toFixed(1)),notes:document.getElementById('sleepNotes').value.trim()};
  saveSleepData();hideSleepModal();renderSleepLog();updateSleepStats();
  setTimeout(()=>drawSleepChartFull(),60);
  showToast('✓ Sleep logged','success');
});

// ── Settings ──
document.getElementById('openSettings').addEventListener('click',()=>{
  document.getElementById('iftarTimeInput').value=iftarTime;
  document.getElementById('waterTargetInput').value=waterTarget;
  document.getElementById('themeSelect').value=theme;
  document.getElementById('settingsModal').classList.remove('hidden');
});
function hideSettings(){document.getElementById('settingsModal').classList.add('hidden');}
document.getElementById('closeSettings').addEventListener('click',hideSettings);
document.getElementById('cancelSettings').addEventListener('click',hideSettings);
document.getElementById('settingsModal').addEventListener('click',e=>{if(e.target===document.getElementById('settingsModal'))hideSettings();});
document.getElementById('saveSettings').addEventListener('click',()=>{
  iftarTime=document.getElementById('iftarTimeInput').value;
  localStorage.setItem('iftarTime',iftarTime);
  waterTarget=parseInt(document.getElementById('waterTargetInput').value)||8;
  localStorage.setItem('waterTarget',String(waterTarget));
  theme=document.getElementById('themeSelect').value;
  localStorage.setItem('theme',theme);
  applyTheme();hideSettings();renderWaterTracker();updateIftarCountdown();
  showToast('✓ Settings saved','success');
});

// ── Command Palette ──
const CMD_ACTIONS=[
  {icon:'⊞',label:'Go to Dashboard',   action:()=>navigateTo('dashboard')},
  {icon:'✓',label:'Go to Tasks',        action:()=>navigateTo('tasks')},
  {icon:'◈',label:'Go to Habits',       action:()=>navigateTo('habits')},
  {icon:'◎',label:'Go to Focus',        action:()=>navigateTo('focus')},
  {icon:'🌙',label:'Go to Sleep',       action:()=>navigateTo('sleep')},
  {icon:'+',label:'New Task',   sub:'Ctrl+N', action:()=>openAddTask()},
  {icon:'+',label:'New Habit',          action:()=>{navigateTo('habits');setTimeout(()=>document.getElementById('openHabitModal').click(),100);}},
  {icon:'🌙',label:'Log Sleep',         action:()=>{navigateTo('sleep');setTimeout(()=>document.getElementById('openSleepModal').click(),100);}},
  {icon:'▶',label:'Start Focus',        action:()=>{navigateTo('focus');setTimeout(()=>document.getElementById('focusStart').click(),100);}},
  {icon:'⚙',label:'Settings',           action:()=>document.getElementById('openSettings').click()},
];

function openCmdPalette(){
  document.getElementById('cmdPalette').classList.remove('hidden');
  document.getElementById('cmdInput').value='';
  document.getElementById('cmdInput').focus();
  cmdSelectedIndex=0;renderCmdResults('');
}
function closeCmdPalette(){document.getElementById('cmdPalette').classList.add('hidden');}
function renderCmdResults(query){
  const results=document.getElementById('cmdResults');results.innerHTML='';
  const q=query.toLowerCase();
  const actions=CMD_ACTIONS.filter(a=>!q||a.label.toLowerCase().includes(q));
  const matchedTasks=q?tasks.filter(t=>!t.done&&t.title.toLowerCase().includes(q)).slice(0,4):[];
  if(actions.length===0&&matchedTasks.length===0){results.innerHTML='<div class="cmd-empty">No results found</div>';return;}
  if(actions.length>0){
    const label=document.createElement('div');label.className='cmd-section-label';label.textContent='Actions';results.appendChild(label);
    actions.forEach((a,i)=>{
      const item=document.createElement('div');item.className='cmd-item'+(i===cmdSelectedIndex?' selected':'');
      item.innerHTML=`<span class="cmd-item-icon">${a.icon}</span><span class="cmd-item-label">${a.label}</span>${a.sub?`<span class="cmd-item-sub">${a.sub}</span>`:''}`;
      item.addEventListener('click',()=>{a.action();closeCmdPalette();});
      item.addEventListener('mouseenter',()=>{cmdSelectedIndex=i;document.querySelectorAll('.cmd-item').forEach((el,j)=>el.classList.toggle('selected',j===i));});
      results.appendChild(item);
    });
  }
  if(matchedTasks.length>0){
    const label=document.createElement('div');label.className='cmd-section-label';label.textContent='Tasks';results.appendChild(label);
    matchedTasks.forEach(t=>{
      const item=document.createElement('div');item.className='cmd-item';
      item.innerHTML=`<span class="cmd-item-icon">✓</span><span class="cmd-item-label">${escHtml(t.title)}</span><span class="cmd-item-sub">${t.priority}</span>`;
      item.addEventListener('click',()=>{openEditTask(t.id);closeCmdPalette();navigateTo('tasks');});
      results.appendChild(item);
    });
  }
}
document.getElementById('cmdInput').addEventListener('input',e=>{cmdSelectedIndex=0;renderCmdResults(e.target.value);});
document.getElementById('cmdPalette').addEventListener('click',e=>{if(e.target===document.getElementById('cmdPalette'))closeCmdPalette();});
document.getElementById('cmdTrigger').addEventListener('click',openCmdPalette);

// ── Keyboard Shortcuts ──
document.addEventListener('keydown',e=>{
  if((e.ctrlKey||e.metaKey)&&e.key==='k'){e.preventDefault();openCmdPalette();return;}
  if(e.key==='Escape'){closeCmdPalette();hideModal();hideHabitModal();hideSleepModal();hideSettings();document.getElementById('calPopup').classList.add('hidden');return;}
  if((e.ctrlKey||e.metaKey)&&e.key==='n'){e.preventDefault();openAddTask();return;}
  if(!document.getElementById('cmdPalette').classList.contains('hidden')){
    const items=document.querySelectorAll('.cmd-item');
    if(e.key==='ArrowDown'){e.preventDefault();cmdSelectedIndex=Math.min(cmdSelectedIndex+1,items.length-1);items.forEach((el,i)=>el.classList.toggle('selected',i===cmdSelectedIndex));items[cmdSelectedIndex]?.scrollIntoView({block:'nearest'});}
    if(e.key==='ArrowUp'){e.preventDefault();cmdSelectedIndex=Math.max(cmdSelectedIndex-1,0);items.forEach((el,i)=>el.classList.toggle('selected',i===cmdSelectedIndex));items[cmdSelectedIndex]?.scrollIntoView({block:'nearest'});}
    if(e.key==='Enter'){e.preventDefault();items[cmdSelectedIndex]?.click();}
  }
});

// ── Helpers ──
function escHtml(str){return str.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');}
function formatDate(d){if(!d)return'';const[y,m,day]=d.split('-');return new Date(y,m-1,day).toLocaleDateString('en-US',{month:'short',day:'numeric'});}


// ══════════════════════════════════════════════
// 💕 US PAGE — Shared Mood & Sleep
// Uses jsonbin.io (free) for syncing
// ══════════════════════════════════════════════

const US_MOODS = [
  { emoji: '😊', label: 'Happy' },
  { emoji: '😍', label: 'In Love' },
  { emoji: '😌', label: 'Peaceful' },
  { emoji: '🥰', label: 'Grateful' },
  { emoji: '😴', label: 'Sleepy' },
  { emoji: '😤', label: 'Focused' },
  { emoji: '😢', label: 'Sad' },
  { emoji: '😰', label: 'Anxious' },
  { emoji: '🤩', label: 'Excited' },
  { emoji: '😮‍💨', label: 'Tired' },
  { emoji: '🥱', label: 'Bored' },
  { emoji: '💪', label: 'Motivated' },
];

function getUsBinId()    { return localStorage.getItem('usBinId') || ''; }
function getUsBinKey()   { return localStorage.getItem('usBinKey') || ''; }
function getMyRole()     { return localStorage.getItem('myRole') || ''; } // 'hers' or 'his'

// Fetch shared data from jsonbin
async function fetchUsData() {
  const binId = getUsBinId();
  const key   = getUsBinKey();
  if (!binId || !key) return null;
  try {
    const res = await fetch(`https://api.jsonbin.io/v3/b/${binId}/latest`, {
      headers: { 'X-Master-Key': key }
    });
    const json = await res.json();
    return json.record || null;
  } catch(e) { return null; }
}

// Save shared data to jsonbin
async function saveUsData(data) {
  const binId = getUsBinId();
  const key   = getUsBinKey();
  if (!binId || !key) return false;
  try {
    await fetch(`https://api.jsonbin.io/v3/b/${binId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'X-Master-Key': key },
      body: JSON.stringify(data)
    });
    return true;
  } catch(e) { return false; }
}

// Create a new bin (first time setup)
async function createUsBin(key) {
  try {
    const initial = {
      hers: { mood: null, moodLabel: null, note: '', updatedAt: null, sleep: null },
      his:  { mood: null, moodLabel: null, note: '', updatedAt: null, sleep: null },
    };
    const res = await fetch('https://api.jsonbin.io/v3/b', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Master-Key': key,
        'X-Bin-Name': 'taskflow-us',
        'X-Bin-Private': 'true',
      },
      body: JSON.stringify(initial)
    });
    const json = await res.json();
    return json.metadata?.id || null;
  } catch(e) { return null; }
}

// Render the Us page
async function renderUsPage() {
  const binId  = getUsBinId();
  const key    = getUsBinKey();
  const role   = getMyRole();

  // Setup state
  const setupEl  = document.getElementById('usSetup');
  const mainEl   = document.getElementById('usMain');
  const loadingEl = document.getElementById('usLoading');

  if (!setupEl || !mainEl || !loadingEl) {
    console.error('Us page elements not found!');
    return;
  }

  // Always show/hide correctly
  setupEl.style.display = '';
  mainEl.style.display = '';
  loadingEl.style.display = '';

  if (!binId || !key || !role) {
    setupEl.style.display = 'flex';
    mainEl.style.display = 'none';
    loadingEl.style.display = 'none';
    return;
  }

  setupEl.style.display = 'none';
  loadingEl.style.display = 'flex';
  mainEl.style.display = 'none';

  const data = await fetchUsData();
  loadingEl.style.display = 'none';

  if (!data) {
    showToast('Could not connect. Check your Bin ID & Key.', 'error');
    setupEl.style.display = 'flex';
    return;
  }

  mainEl.style.display = 'flex';
  renderUsMoods(data, role);
}

function renderUsMoods(data, role) {
  const hers = data.hers || {};
  const his  = data.his  || {};

  // Her card
  document.getElementById('herMoodEmoji').textContent  = hers.mood  || '—';
  document.getElementById('herMoodLabel').textContent  = hers.moodLabel || 'No mood set';
  document.getElementById('herNote').textContent       = hers.note  || '';
  document.getElementById('herSleep').textContent      = hers.sleep ? `${hers.sleep}h sleep` : '—';
  document.getElementById('herUpdated').textContent    = hers.updatedAt ? timeAgo(hers.updatedAt) : 'Not updated yet';
  // Her quran progress
  const herQEl = document.getElementById('herQuranPct');
  if (herQEl) herQEl.textContent = hers.quranPct != null ? `📖 ${hers.quranPct}% of Quran` : '';
  const herKEl = document.getElementById('herKhatmaCount');
  if (herKEl && hers.khatmaCount) herKEl.textContent = `🌙 ${hers.khatmaCount} khatma${hers.khatmaCount>1?'s':''}`;

  // His card
  document.getElementById('hisMoodEmoji').textContent  = his.mood  || '—';
  document.getElementById('hisMoodLabel').textContent  = his.moodLabel || 'No mood set';
  document.getElementById('hisNote').textContent       = his.note  || '';
  document.getElementById('hisSleep').textContent      = his.sleep ? `${his.sleep}h sleep` : '—';
  document.getElementById('hisUpdated').textContent    = his.updatedAt ? timeAgo(his.updatedAt) : 'Not updated yet';
  // His quran
  const hisQEl = document.getElementById('hisQuranPct');
  if (hisQEl) hisQEl.textContent = his.quranPct != null ? `📖 ${his.quranPct}% of Quran` : '';
  const hisKEl = document.getElementById('hisKhatmaCount');
  if (hisKEl && his.khatmaCount) hisKEl.textContent = `🌙 ${his.khatmaCount} khatma${his.khatmaCount>1?'s':''}`;

  // Show edit only for my role
  document.getElementById('editMyMoodBtn').textContent = role === 'hers' ? '✏ Update my mood' : '✏ Update my mood';

  // Render mood picker
  renderMoodPicker(data, role);
}

function renderMoodPicker(data, role) {
  const grid = document.getElementById('moodPickerGrid');
  grid.innerHTML = '';
  const myData = data[role] || {};
  US_MOODS.forEach(m => {
    const btn = document.createElement('button');
    btn.className = 'mood-option' + (myData.mood === m.emoji ? ' selected' : '');
    btn.innerHTML = `<span class="mood-opt-emoji">${m.emoji}</span><span class="mood-opt-label">${m.label}</span>`;
    btn.addEventListener('click', () => selectMood(m, data, role));
    grid.appendChild(btn);
  });
}

async function selectMood(m, data, role) {
  // Update selection visually
  document.querySelectorAll('.mood-option').forEach(b => b.classList.remove('selected'));
  event.currentTarget.classList.add('selected');

  // Update data
  const note = document.getElementById('myMoodNote').value || '';
  const lastSleep = sleepData[todayStr()]?.hours || sleepData[getYesterday()]?.hours || null;
  data[role] = {
    mood: m.emoji,
    moodLabel: m.label,
    note: note,
    sleep: lastSleep,
    updatedAt: new Date().toISOString(),
  };

  const ok = await saveUsData(data);
  if (ok) {
    showToast(`${m.emoji} Mood updated`, 'success');
    renderUsMoods(data, role);
  } else {
    showToast('Could not save. Check connection.', 'error');
  }
}

function timeAgo(iso) {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  const hrs  = Math.floor(mins / 60);
  if (mins < 1)  return 'just now';
  if (mins < 60) return `${mins}m ago`;
  if (hrs  < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs/24)}d ago`;
}

// Setup form
document.getElementById('usSetupSave').addEventListener('click', async () => {
  const key    = document.getElementById('usBinKeyInput').value.trim();
  const role   = document.getElementById('usRoleSelect').value;
  const existingBinId = document.getElementById('usBinIdInput').value.trim();

  if (!key || !role) { showToast('Fill in all fields', 'error'); return; }

  const btn = document.getElementById('usSetupSave');
  btn.disabled = true; btn.textContent = 'Connecting…';

  let binId = existingBinId;
  if (!binId) {
    // Create a new bin
    binId = await createUsBin(key);
    if (!binId) {
      showToast('Could not create bin. Check your API key.', 'error');
      btn.disabled = false; btn.textContent = 'Connect ✓';
      return;
    }
    showToast(`Bin created! Share ID: ${binId}`, 'success');
  }

  localStorage.setItem('usBinId', binId);
  localStorage.setItem('usBinKey', key);
  localStorage.setItem('myRole', role);

  btn.disabled = false; btn.textContent = 'Connect ✓';
  renderUsPage();
});

// Edit mood panel toggle
document.getElementById('editMyMoodBtn').addEventListener('click', () => {
  const panel = document.getElementById('moodEditPanel');
  const isHidden = panel.style.display === 'none' || panel.style.display === '';
  panel.style.display = isHidden ? 'flex' : 'none';
});

// Save note button
document.getElementById('saveMoodNote').addEventListener('click', async () => {
  const role = getMyRole();
  if (!role) return;
  const data = await fetchUsData();
  if (!data) return;
  const note = document.getElementById('myMoodNote').value || '';
  if (!data[role]) data[role] = {};
  data[role].note = note;
  data[role].updatedAt = new Date().toISOString();
  await saveUsData(data);
  showToast('Note saved ✓', 'success');
  renderUsMoods(data, role);
});

// Refresh button
document.getElementById('usRefreshBtn').addEventListener('click', renderUsPage);

// Reset connection
document.getElementById('usResetBtn').addEventListener('click', () => {
  localStorage.removeItem('usBinId');
  localStorage.removeItem('usBinKey');
  localStorage.removeItem('myRole');
  renderUsPage();
});


// ══════════════════════════════════════════════════════════
// 📖 QURAN KHATMA TRACKER
// ══════════════════════════════════════════════════════════

const SURAHS = [
  {n:1,ar:"الفاتحة",en:"Al-Fatihah",juz:1},{n:2,ar:"البقرة",en:"Al-Baqarah",juz:1},{n:3,ar:"آل عمران",en:"Ali 'Imran",juz:3},{n:4,ar:"النساء",en:"An-Nisa",juz:4},{n:5,ar:"المائدة",en:"Al-Ma'idah",juz:6},{n:6,ar:"الأنعام",en:"Al-An'am",juz:7},{n:7,ar:"الأعراف",en:"Al-A'raf",juz:8},{n:8,ar:"الأنفال",en:"Al-Anfal",juz:9},{n:9,ar:"التوبة",en:"At-Tawbah",juz:10},{n:10,ar:"يونس",en:"Yunus",juz:11},
  {n:11,ar:"هود",en:"Hud",juz:11},{n:12,ar:"يوسف",en:"Yusuf",juz:12},{n:13,ar:"الرعد",en:"Ar-Ra'd",juz:13},{n:14,ar:"إبراهيم",en:"Ibrahim",juz:13},{n:15,ar:"الحجر",en:"Al-Hijr",juz:14},{n:16,ar:"النحل",en:"An-Nahl",juz:14},{n:17,ar:"الإسراء",en:"Al-Isra",juz:15},{n:18,ar:"الكهف",en:"Al-Kahf",juz:15},{n:19,ar:"مريم",en:"Maryam",juz:16},{n:20,ar:"طه",en:"Ta-Ha",juz:16},
  {n:21,ar:"الأنبياء",en:"Al-Anbiya",juz:17},{n:22,ar:"الحج",en:"Al-Hajj",juz:17},{n:23,ar:"المؤمنون",en:"Al-Mu'minun",juz:18},{n:24,ar:"النور",en:"An-Nur",juz:18},{n:25,ar:"الفرقان",en:"Al-Furqan",juz:18},{n:26,ar:"الشعراء",en:"Ash-Shu'ara",juz:19},{n:27,ar:"النمل",en:"An-Naml",juz:19},{n:28,ar:"القصص",en:"Al-Qasas",juz:20},{n:29,ar:"العنكبوت",en:"Al-'Ankabut",juz:20},{n:30,ar:"الروم",en:"Ar-Rum",juz:21},
  {n:31,ar:"لقمان",en:"Luqman",juz:21},{n:32,ar:"السجدة",en:"As-Sajdah",juz:21},{n:33,ar:"الأحزاب",en:"Al-Ahzab",juz:21},{n:34,ar:"سبأ",en:"Saba",juz:22},{n:35,ar:"فاطر",en:"Fatir",juz:22},{n:36,ar:"يس",en:"Ya-Sin",juz:22},{n:37,ar:"الصافات",en:"As-Saffat",juz:23},{n:38,ar:"ص",en:"Sad",juz:23},{n:39,ar:"الزمر",en:"Az-Zumar",juz:23},{n:40,ar:"غافر",en:"Ghafir",juz:24},
  {n:41,ar:"فصلت",en:"Fussilat",juz:24},{n:42,ar:"الشورى",en:"Ash-Shura",juz:25},{n:43,ar:"الزخرف",en:"Az-Zukhruf",juz:25},{n:44,ar:"الدخان",en:"Ad-Dukhan",juz:25},{n:45,ar:"الجاثية",en:"Al-Jathiyah",juz:25},{n:46,ar:"الأحقاف",en:"Al-Ahqaf",juz:26},{n:47,ar:"محمد",en:"Muhammad",juz:26},{n:48,ar:"الفتح",en:"Al-Fath",juz:26},{n:49,ar:"الحجرات",en:"Al-Hujurat",juz:26},{n:50,ar:"ق",en:"Qaf",juz:26},
  {n:51,ar:"الذاريات",en:"Adh-Dhariyat",juz:26},{n:52,ar:"الطور",en:"At-Tur",juz:27},{n:53,ar:"النجم",en:"An-Najm",juz:27},{n:54,ar:"القمر",en:"Al-Qamar",juz:27},{n:55,ar:"الرحمن",en:"Ar-Rahman",juz:27},{n:56,ar:"الواقعة",en:"Al-Waqi'ah",juz:27},{n:57,ar:"الحديد",en:"Al-Hadid",juz:27},{n:58,ar:"المجادلة",en:"Al-Mujadila",juz:28},{n:59,ar:"الحشر",en:"Al-Hashr",juz:28},{n:60,ar:"الممتحنة",en:"Al-Mumtahanah",juz:28},
  {n:61,ar:"الصف",en:"As-Saf",juz:28},{n:62,ar:"الجمعة",en:"Al-Jumu'ah",juz:28},{n:63,ar:"المنافقون",en:"Al-Munafiqun",juz:28},{n:64,ar:"التغابن",en:"At-Taghabun",juz:28},{n:65,ar:"الطلاق",en:"At-Talaq",juz:28},{n:66,ar:"التحريم",en:"At-Tahrim",juz:28},{n:67,ar:"الملك",en:"Al-Mulk",juz:29},{n:68,ar:"القلم",en:"Al-Qalam",juz:29},{n:69,ar:"الحاقة",en:"Al-Haqqah",juz:29},{n:70,ar:"المعارج",en:"Al-Ma'arij",juz:29},
  {n:71,ar:"نوح",en:"Nuh",juz:29},{n:72,ar:"الجن",en:"Al-Jinn",juz:29},{n:73,ar:"المزمل",en:"Al-Muzzammil",juz:29},{n:74,ar:"المدثر",en:"Al-Muddaththir",juz:29},{n:75,ar:"القيامة",en:"Al-Qiyamah",juz:29},{n:76,ar:"الإنسان",en:"Al-Insan",juz:29},{n:77,ar:"المرسلات",en:"Al-Mursalat",juz:29},{n:78,ar:"النبأ",en:"An-Naba",juz:30},{n:79,ar:"النازعات",en:"An-Nazi'at",juz:30},{n:80,ar:"عبس",en:"'Abasa",juz:30},
  {n:81,ar:"التكوير",en:"At-Takwir",juz:30},{n:82,ar:"الانفطار",en:"Al-Infitar",juz:30},{n:83,ar:"المطففين",en:"Al-Mutaffifin",juz:30},{n:84,ar:"الانشقاق",en:"Al-Inshiqaq",juz:30},{n:85,ar:"البروج",en:"Al-Buruj",juz:30},{n:86,ar:"الطارق",en:"At-Tariq",juz:30},{n:87,ar:"الأعلى",en:"Al-A'la",juz:30},{n:88,ar:"الغاشية",en:"Al-Ghashiyah",juz:30},{n:89,ar:"الفجر",en:"Al-Fajr",juz:30},{n:90,ar:"البلد",en:"Al-Balad",juz:30},
  {n:91,ar:"الشمس",en:"Ash-Shams",juz:30},{n:92,ar:"الليل",en:"Al-Layl",juz:30},{n:93,ar:"الضحى",en:"Ad-Duha",juz:30},{n:94,ar:"الشرح",en:"Ash-Sharh",juz:30},{n:95,ar:"التين",en:"At-Tin",juz:30},{n:96,ar:"العلق",en:"Al-'Alaq",juz:30},{n:97,ar:"القدر",en:"Al-Qadr",juz:30},{n:98,ar:"البينة",en:"Al-Bayyinah",juz:30},{n:99,ar:"الزلزلة",en:"Az-Zalzalah",juz:30},{n:100,ar:"العاديات",en:"Al-'Adiyat",juz:30},
  {n:101,ar:"القارعة",en:"Al-Qari'ah",juz:30},{n:102,ar:"التكاثر",en:"At-Takathur",juz:30},{n:103,ar:"العصر",en:"Al-'Asr",juz:30},{n:104,ar:"الهمزة",en:"Al-Humazah",juz:30},{n:105,ar:"الفيل",en:"Al-Fil",juz:30},{n:106,ar:"قريش",en:"Quraysh",juz:30},{n:107,ar:"الماعون",en:"Al-Ma'un",juz:30},{n:108,ar:"الكوثر",en:"Al-Kawthar",juz:30},{n:109,ar:"الكافرون",en:"Al-Kafirun",juz:30},{n:110,ar:"النصر",en:"An-Nasr",juz:30},
  {n:111,ar:"المسد",en:"Al-Masad",juz:30},{n:112,ar:"الإخلاص",en:"Al-Ikhlas",juz:30},{n:113,ar:"الفلق",en:"Al-Falaq",juz:30},{n:114,ar:"الناس",en:"An-Nas",juz:30},
];

// ── State ──
let quranData = JSON.parse(localStorage.getItem('quranData') || '{"checked":[],"khatmas":[],"pagesGoal":0,"pagesLog":{}}');
let quranFilter = 'all';

function saveQuranData() { localStorage.setItem('quranData', JSON.stringify(quranData)); }

// ── Render full Quran page ──
function renderQuranPage() {
  renderQuranRing();
  renderQuranStats();
  renderQuranHistory();
  renderQuranSurahs();
  updateQuranGoalBar();

  // Restore goal input
  const goalEl = document.getElementById('quranGoalInput');
  if (goalEl) goalEl.value = quranData.pagesGoal || '';

  // Check completion
  if (quranData.checked.length === 114) {
    document.getElementById('quranCompletionBanner').style.display = 'flex';
    launchConfetti();
  } else {
    document.getElementById('quranCompletionBanner').style.display = 'none';
  }
}

function renderQuranRing() {
  const done = quranData.checked.length;
  const pct  = Math.round((done / 114) * 100);
  const circumference = 2 * Math.PI * 85; // 534
  const offset = circumference - (pct / 100) * circumference;

  const fill = document.getElementById('quranRingFill');
  if (fill) {
    fill.style.strokeDasharray = circumference;
    fill.style.strokeDashoffset = offset;
  }
  const pctEl = document.getElementById('quranPct');
  if (pctEl) pctEl.textContent = pct + '%';
  const doneEl = document.getElementById('quranSurahsDone');
  if (doneEl) doneEl.textContent = `${done} / 114 surahs`;
}

function renderQuranStats() {
  const today = todayStr();
  const todayPages = quranData.pagesLog[today] || 0;
  const el = document.getElementById('quranPagesToday');
  if (el) el.textContent = todayPages;
  const goalEl = document.getElementById('quranPagesGoal');
  if (goalEl) goalEl.textContent = quranData.pagesGoal || '—';
  const khatmaEl = document.getElementById('quranKhatmaCount');
  if (khatmaEl) khatmaEl.textContent = quranData.khatmas.length;
}

function updateQuranGoalBar() {
  const today = todayStr();
  const todayPages = quranData.pagesLog[today] || 0;
  const goal = quranData.pagesGoal || 0;
  const pct = goal > 0 ? Math.min(100, Math.round((todayPages / goal) * 100)) : 0;
  const bar = document.getElementById('quranGoalBar');
  if (bar) bar.style.width = pct + '%';
}

function renderQuranHistory() {
  const list = document.getElementById('quranHistoryList');
  if (!list) return;
  if (!quranData.khatmas.length) {
    list.innerHTML = '<div style="font-size:11px;color:var(--text3);text-align:center;padding:16px;">No completed khatmas yet.<br/>You can do it! 🌸</div>';
    return;
  }
  list.innerHTML = quranData.khatmas.map((k, i) => `
    <div class="quran-history-item">
      <span class="quran-history-num">#${i + 1}</span>
      <span class="quran-history-date">${new Date(k.date).toLocaleDateString('en-US', {month:'short', day:'numeric', year:'numeric'})}</span>
      <span class="quran-history-badge">ختمة كاملة 🌙</span>
    </div>
  `).reverse().join('');
}

function renderQuranSurahs() {
  const grid = document.getElementById('quranSurahGrid');
  if (!grid) return;
  const checked = quranData.checked;
  const filtered = SURAHS.filter(s => {
    if (quranFilter === 'done') return checked.includes(s.n);
    if (quranFilter === 'todo') return !checked.includes(s.n);
    return true;
  });

  grid.innerHTML = filtered.map(s => {
    const isDone = checked.includes(s.n);
    return `
      <div class="quran-surah-card ${isDone ? 'done' : ''}" data-surah="${s.n}">
        <div class="qs-number">${s.n}</div>
        <div class="qs-names">
          <div class="qs-arabic">${s.ar}</div>
          <div class="qs-english">${s.en}</div>
          <div class="qs-juz">Juz ${s.juz}</div>
        </div>
        <div class="qs-check ${isDone ? 'checked' : ''}">${isDone ? '✓' : ''}</div>
      </div>`;
  }).join('');

  // Attach click events
  grid.querySelectorAll('.quran-surah-card').forEach(card => {
    card.addEventListener('click', () => {
      const n = parseInt(card.dataset.surah);
      const idx = quranData.checked.indexOf(n);
      if (idx === -1) {
        quranData.checked.push(n);
        showToast(`✓ ${SURAHS[n-1].ar} — بارك الله فيك`, 'success');
      } else {
        quranData.checked.splice(idx, 1);
      }
      saveQuranData();

      // Check for khatma completion!
      if (quranData.checked.length === 114) {
        const khatmaRecord = { date: new Date().toISOString(), surahsOrder: [...quranData.checked] };
        quranData.khatmas.push(khatmaRecord);
        saveQuranData();
        // Share to Us if connected
        shareKhatmaToUs();
        setTimeout(() => {
          document.getElementById('quranCompletionBanner').style.display = 'flex';
          launchConfetti();
        }, 300);
      } else {
        document.getElementById('quranCompletionBanner').style.display = 'none';
      }

      renderQuranPage();
      // Sync to Us page
      syncQuranToUs();
    });
  });
}

// ── Share khatma completion to Us ──
async function shareKhatmaToUs() {
  const binId = getUsBinId(), key = getUsBinKey(), role = getMyRole();
  if (!binId || !key || !role) return;
  try {
    const data = await fetchUsData() || {};
    if (!data[role]) data[role] = {};
    data[role].khatmaCount = quranData.khatmas.length;
    data[role].khatmaDate  = new Date().toISOString();
    data[role].quranPct    = Math.round((quranData.checked.length / 114) * 100);
    await saveUsData(data);
    showToast('🌙 Khatma shared!', 'success');
  } catch(e) {}
}

async function syncQuranToUs() {
  const binId = getUsBinId(), key = getUsBinKey(), role = getMyRole();
  if (!binId || !key || !role) return;
  try {
    const data = await fetchUsData() || {};
    if (!data[role]) data[role] = {};
    data[role].quranPct = Math.round((quranData.checked.length / 114) * 100);
    await saveUsData(data);
  } catch(e) {}
}

// ── Event Listeners ──
document.getElementById('quranSaveGoal').addEventListener('click', () => {
  const val = parseInt(document.getElementById('quranGoalInput').value);
  if (val > 0) {
    quranData.pagesGoal = val;
    saveQuranData();
    renderQuranStats();
    updateQuranGoalBar();
    showToast(`Goal set: ${val} pages/day 📖`, 'success');
  }
});

document.getElementById('quranLogPages').addEventListener('click', () => {
  const val = parseInt(document.getElementById('quranPagesInput').value);
  if (val > 0) {
    const today = todayStr();
    quranData.pagesLog[today] = (quranData.pagesLog[today] || 0) + val;
    saveQuranData();
    renderQuranStats();
    updateQuranGoalBar();
    document.getElementById('quranPagesInput').value = '';
    const goal = quranData.pagesGoal;
    const done = quranData.pagesLog[today];
    if (goal > 0 && done >= goal) {
      showToast(`🎉 Daily goal reached! ${done}/${goal} pages — ماشاء الله!`, 'success');
    } else {
      showToast(`+${val} pages logged 📖`, 'success');
    }
  }
});

document.getElementById('quranResetKhatma').addEventListener('click', () => {
  if (confirm('Start a new Khatma? This will uncheck all surahs (your history is kept).')) {
    quranData.checked = [];
    saveQuranData();
    document.getElementById('quranCompletionBanner').style.display = 'none';
    renderQuranPage();
    showToast('🌙 New Khatma started! بسم الله', 'success');
  }
});

// Filter buttons
document.querySelectorAll('.quran-filter-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.quran-filter-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    quranFilter = btn.dataset.filter;
    renderQuranSurahs();
  });
});


// ══════════════════════════════════════════════════════════
// 🌙 RAMADAN PAGE
// ══════════════════════════════════════════════════════════

const MORNING_ADHKAR = [
  {
    ar: "أَصْبَحْنَا وَأَصْبَحَ الْمُلْكُ لِلَّهِ، وَالْحَمْدُ لِلَّهِ، لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ",
    meaning: "أصبحنا وأصبح الملك لله — ذكر الصباح الجامع لتوحيد الله وتمجيده",
    source: "رواه أبو داود", count: 1
  },
  {
    ar: "اللَّهُمَّ بِكَ أَصْبَحْنَا، وَبِكَ أَمْسَيْنَا، وَبِكَ نَحْيَا، وَبِكَ نَمُوتُ، وَإِلَيْكَ النُّشُورُ",
    meaning: "كل أمرنا بيد الله — نحيا ونموت بإذنه وإليه المرجع",
    source: "رواه الترمذي", count: 1
  },
  {
    ar: "اللَّهُمَّ أَنْتَ رَبِّي لَا إِلَهَ إِلَّا أَنْتَ، خَلَقْتَنِي وَأَنَا عَبْدُكَ، وَأَنَا عَلَى عَهْدِكَ وَوَعْدِكَ مَا اسْتَطَعْتُ، أَعُوذُ بِكَ مِنْ شَرِّ مَا صَنَعْتُ، أَبُوءُ لَكَ بِنِعْمَتِكَ عَلَيَّ، وَأَبُوءُ بِذَنْبِي فَاغْفِرْ لِي فَإِنَّهُ لَا يَغْفِرُ الذُّنُوبَ إِلَّا أَنْتَ",
    meaning: "سيِّد الاستغفار — أفضل الاستغفار على الإطلاق. من قاله صباحاً موقناً به فمات دخل الجنة",
    source: "رواه البخاري", count: 1
  },
  {
    ar: "اللَّهُمَّ إِنِّي أَصْبَحْتُ أُشْهِدُكَ، وَأُشْهِدُ حَمَلَةَ عَرْشِكَ، وَمَلَائِكَتَكَ، وَجَمِيعَ خَلْقِكَ، أَنَّكَ أَنْتَ اللَّهُ لَا إِلَهَ إِلَّا أَنْتَ وَحْدَكَ لَا شَرِيكَ لَكَ، وَأَنَّ مُحَمَّدًا عَبْدُكَ وَرَسُولُكَ",
    meaning: "إشهاد الله والملائكة على التوحيد — من قالها أعتقه الله من النار",
    source: "رواه أبو داود", count: 4
  },
  {
    ar: "اللَّهُمَّ مَا أَصْبَحَ بِي مِنْ نِعْمَةٍ أَوْ بِأَحَدٍ مِنْ خَلْقِكَ فَمِنْكَ وَحْدَكَ لَا شَرِيكَ لَكَ، فَلَكَ الْحَمْدُ وَلَكَ الشُّكْرُ",
    meaning: "شكر الله على نعمة الصباح — من قالها أدّى شكر يومه",
    source: "رواه أبو داود", count: 1
  },
  {
    ar: "اللَّهُمَّ عَافِنِي فِي بَدَنِي، اللَّهُمَّ عَافِنِي فِي سَمْعِي، اللَّهُمَّ عَافِنِي فِي بَصَرِي، لَا إِلَهَ إِلَّا أَنْتَ",
    meaning: "طلب العافية في البدن والسمع والبصر — نعمة لا يعرف قدرها إلا من فقدها",
    source: "رواه أبو داود", count: 3
  },
  {
    ar: "اللَّهُمَّ إِنِّي أَعُوذُ بِكَ مِنَ الْكُفْرِ وَالْفَقْرِ، وَأَعُوذُ بِكَ مِنْ عَذَابِ الْقَبْرِ، لَا إِلَهَ إِلَّا أَنْتَ",
    meaning: "الاستعاذة من الكفر والفقر وعذاب القبر — ثلاثة من أعظم البلايا",
    source: "رواه أبو داود", count: 3
  },
  {
    ar: "رَضِيتُ بِاللَّهِ رَبًّا، وَبِالْإِسْلَامِ دِينًا، وَبِمُحَمَّدٍ ﷺ نَبِيًّا وَرَسُولًا",
    meaning: "من قالها ثلاثاً كان حقاً على الله أن يُرضيه يوم القيامة",
    source: "رواه أبو داود", count: 3
  },
  {
    ar: "يَا حَيُّ يَا قَيُّومُ بِرَحْمَتِكَ أَسْتَغِيثُ، أَصْلِحْ لِي شَأْنِي كُلَّهُ، وَلَا تَكِلْنِي إِلَى نَفْسِي طَرْفَةَ عَيْنٍ",
    meaning: "التوكل على الحي القيوم — لا تكلني إلى نفسي ولا إلى أحد سواك",
    source: "رواه الحاكم", count: 1
  },
  {
    ar: "أَصْبَحْنَا عَلَى فِطْرَةِ الْإِسْلَامِ، وَعَلَى كَلِمَةِ الْإِخْلَاصِ، وَعَلَى دِينِ نَبِيِّنَا مُحَمَّدٍ ﷺ، وَعَلَى مِلَّةِ أَبِينَا إِبْرَاهِيمَ حَنِيفًا مُسْلِمًا وَمَا كَانَ مِنَ الْمُشْرِكِينَ",
    meaning: "الثبات على الفطرة والإسلام والتبرؤ من الشرك",
    source: "رواه أحمد", count: 1
  },
  {
    ar: "سُبْحَانَ اللَّهِ وَبِحَمْدِهِ",
    meaning: "من قالها مئة مرة حُطَّت خطاياه وإن كانت مثل زبد البحر",
    source: "رواه البخاري ومسلم", count: 100
  },
  {
    ar: "لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ، وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ",
    meaning: "من قالها عشر مرات صباحاً كتب الله له مئة حسنة ومُحيت عنه مئة سيئة",
    source: "رواه البخاري ومسلم", count: 10
  },
  {
    ar: "بِسْمِ اللَّهِ الَّذِي لَا يَضُرُّ مَعَ اسْمِهِ شَيْءٌ فِي الْأَرْضِ وَلَا فِي السَّمَاءِ وَهُوَ السَّمِيعُ الْعَلِيمُ",
    meaning: "من قالها ثلاثاً صباحاً وثلاثاً مساءً لم يضره شيء",
    source: "رواه أبو داود والترمذي", count: 3
  },
  {
    ar: "حَسْبِيَ اللَّهُ لَا إِلَهَ إِلَّا هُوَ عَلَيْهِ تَوَكَّلْتُ وَهُوَ رَبُّ الْعَرْشِ الْعَظِيمِ",
    meaning: "من قالها سبع مرات كفاه الله ما أهمه من أمر الدنيا والآخرة",
    source: "رواه أبو داود", count: 7
  },
  {
    ar: "اللَّهُمَّ صَلِّ وَسَلِّمْ عَلَى نَبِيِّنَا مُحَمَّدٍ",
    meaning: "من صلى عليّ صلاةً واحدة صلى الله عليه بها عشراً — فضل عظيم",
    source: "رواه مسلم", count: 10
  },
  {
    ar: "اللَّهُمَّ إِنِّي أَسْأَلُكَ الْعِلْمَ النَّافِعَ، وَالرِّزْقَ الطَّيِّبَ، وَالْعَمَلَ الْمُتَقَبَّلَ",
    meaning: "سؤال الله العلم النافع والرزق الحلال والعمل الصالح المقبول",
    source: "رواه ابن ماجه", count: 1
  },
  {
    ar: "أَعُوذُ بِكَلِمَاتِ اللَّهِ التَّامَّاتِ مِنْ شَرِّ مَا خَلَقَ",
    meaning: "الاستعاذة بكلمات الله التامات من كل شر — من قالها ثلاثاً لم يضره حُمَة تلك الليلة",
    source: "رواه مسلم", count: 3
  },
  {
    ar: "اللَّهُمَّ إِنِّي أَسْأَلُكَ خَيْرَ هَذَا الْيَوْمِ، فَتْحَهُ وَنَصْرَهُ وَنُورَهُ وَبَرَكَتَهُ وَهُدَاهُ، وَأَعُوذُ بِكَ مِنْ شَرِّ مَا فِيهِ وَشَرِّ مَا بَعْدَهُ",
    meaning: "سؤال الله خير اليوم كله — فتحه ونصره ونوره وبركته وهداه",
    source: "رواه أبو داود", count: 1
  },
  {
    ar: "آيَةُ الْكُرْسِيِّ: اللَّهُ لَا إِلَهَ إِلَّا هُوَ الْحَيُّ الْقَيُّومُ...",
    meaning: "من قرأ آية الكرسي حين يصبح أُجيرَ من الجن حتى يمسي — من أعظم الأذكار",
    source: "رواه النسائي", count: 1
  },
  {
    ar: "قُلْ هُوَ اللَّهُ أَحَدٌ — سورة الإخلاص | قُلْ أَعُوذُ بِرَبِّ الْفَلَقِ — سورة الفلق | قُلْ أَعُوذُ بِرَبِّ النَّاسِ — سورة الناس",
    meaning: "قراءة المعوذتين مع الإخلاص ثلاثاً تكفيك من كل شيء",
    source: "رواه أبو داود والترمذي", count: 3
  },
];

const EVENING_ADHKAR = [
  {
    ar: "أَمْسَيْنَا وَأَمْسَى الْمُلْكُ لِلَّهِ، وَالْحَمْدُ لِلَّهِ، لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ",
    meaning: "أمسينا وأمسى الملك لله — ذكر المساء الجامع لتوحيد الله وتمجيده",
    source: "رواه أبو داود", count: 1
  },
  {
    ar: "اللَّهُمَّ بِكَ أَمْسَيْنَا، وَبِكَ أَصْبَحْنَا، وَبِكَ نَحْيَا، وَبِكَ نَمُوتُ، وَإِلَيْكَ الْمَصِيرُ",
    meaning: "كل أمرنا بيد الله — حياتنا وموتنا وإليه المصير",
    source: "رواه الترمذي", count: 1
  },
  {
    ar: "اللَّهُمَّ أَنْتَ رَبِّي لَا إِلَهَ إِلَّا أَنْتَ، خَلَقْتَنِي وَأَنَا عَبْدُكَ، وَأَنَا عَلَى عَهْدِكَ وَوَعْدِكَ مَا اسْتَطَعْتُ، أَعُوذُ بِكَ مِنْ شَرِّ مَا صَنَعْتُ، أَبُوءُ لَكَ بِنِعْمَتِكَ عَلَيَّ، وَأَبُوءُ بِذَنْبِي فَاغْفِرْ لِي فَإِنَّهُ لَا يَغْفِرُ الذُّنُوبَ إِلَّا أَنْتَ",
    meaning: "سيِّد الاستغفار مساءً — من قاله مساءً موقناً به فمات من ليلته دخل الجنة",
    source: "رواه البخاري", count: 1
  },
  {
    ar: "اللَّهُمَّ إِنِّي أَمْسَيْتُ أُشْهِدُكَ، وَأُشْهِدُ حَمَلَةَ عَرْشِكَ، وَمَلَائِكَتَكَ، وَجَمِيعَ خَلْقِكَ، أَنَّكَ أَنْتَ اللَّهُ لَا إِلَهَ إِلَّا أَنْتَ وَحْدَكَ لَا شَرِيكَ لَكَ، وَأَنَّ مُحَمَّدًا عَبْدُكَ وَرَسُولُكَ",
    meaning: "إشهاد الله والملائكة على التوحيد مساءً — من قالها أعتقه الله من النار",
    source: "رواه أبو داود", count: 4
  },
  {
    ar: "اللَّهُمَّ مَا أَمْسَى بِي مِنْ نِعْمَةٍ أَوْ بِأَحَدٍ مِنْ خَلْقِكَ فَمِنْكَ وَحْدَكَ لَا شَرِيكَ لَكَ، فَلَكَ الْحَمْدُ وَلَكَ الشُّكْرُ",
    meaning: "شكر الله على نعمة المساء — من قالها أدّى شكر ليلته",
    source: "رواه أبو داود", count: 1
  },
  {
    ar: "اللَّهُمَّ عَافِنِي فِي بَدَنِي، اللَّهُمَّ عَافِنِي فِي سَمْعِي، اللَّهُمَّ عَافِنِي فِي بَصَرِي، لَا إِلَهَ إِلَّا أَنْتَ",
    meaning: "طلب العافية في البدن والسمع والبصر — اللهم احفظنا",
    source: "رواه أبو داود", count: 3
  },
  {
    ar: "اللَّهُمَّ إِنِّي أَعُوذُ بِكَ مِنَ الْكُفْرِ وَالْفَقْرِ، وَأَعُوذُ بِكَ مِنْ عَذَابِ الْقَبْرِ، لَا إِلَهَ إِلَّا أَنْتَ",
    meaning: "الاستعاذة من الكفر والفقر وعذاب القبر",
    source: "رواه أبو داود", count: 3
  },
  {
    ar: "سُبْحَانَ اللَّهِ وَبِحَمْدِهِ",
    meaning: "من قالها مئة مرة حُطَّت خطاياه وإن كانت مثل زبد البحر",
    source: "رواه البخاري ومسلم", count: 100
  },
  {
    ar: "أَعُوذُ بِكَلِمَاتِ اللَّهِ التَّامَّاتِ مِنْ شَرِّ مَا خَلَقَ",
    meaning: "الاستعاذة من كل شر — حماية الليل كله بإذن الله",
    source: "رواه مسلم", count: 3
  },
  {
    ar: "بِسْمِ اللَّهِ الَّذِي لَا يَضُرُّ مَعَ اسْمِهِ شَيْءٌ فِي الْأَرْضِ وَلَا فِي السَّمَاءِ وَهُوَ السَّمِيعُ الْعَلِيمُ",
    meaning: "من قالها ثلاثاً مساءً لم يضره شيء حتى يصبح — أمان تام بإذن الله",
    source: "رواه أبو داود والترمذي", count: 3
  },
  {
    ar: "اللَّهُمَّ إِنِّي أَسْأَلُكَ الْعَفْوَ وَالْعَافِيَةَ فِي الدُّنْيَا وَالْآخِرَةِ، اللَّهُمَّ إِنِّي أَسْأَلُكَ الْعَفْوَ وَالْعَافِيَةَ فِي دِينِي وَدُنْيَايَ وَأَهْلِي وَمَالِي",
    meaning: "سؤال العفو والعافية — ما سُئل الله شيئاً أفضل من العافية",
    source: "رواه أبو داود وابن ماجه", count: 1
  },
  {
    ar: "اللَّهُمَّ فَاطِرَ السَّمَاوَاتِ وَالْأَرْضِ، عَالِمَ الْغَيْبِ وَالشَّهَادَةِ، رَبَّ كُلِّ شَيْءٍ وَمَلِيكَهُ، أَشْهَدُ أَنْ لَا إِلَهَ إِلَّا أَنْتَ، أَعُوذُ بِكَ مِنْ شَرِّ نَفْسِي وَشَرِّ الشَّيْطَانِ وَشِرْكِهِ",
    meaning: "الاستعاذة من شر النفس والشيطان — اللهم احفظنا من كل شر",
    source: "رواه أبو داود والترمذي", count: 1
  },
  {
    ar: "اللَّهُمَّ صَلِّ وَسَلِّمْ عَلَى نَبِيِّنَا مُحَمَّدٍ",
    meaning: "من صلى عليّ صلاةً واحدة صلى الله عليه بها عشراً",
    source: "رواه مسلم", count: 10
  },
  {
    ar: "اللَّهُمَّ إِنَّكَ عَفُوٌّ تُحِبُّ الْعَفْوَ فَاعْفُ عَنِّي",
    meaning: "أفضل دعاء في رمضان — خصوصاً في العشر الأواخر وليلة القدر",
    source: "رواه الترمذي وابن ماجه", count: 3
  },
  {
    ar: "آيَةُ الْكُرْسِيِّ: اللَّهُ لَا إِلَهَ إِلَّا هُوَ الْحَيُّ الْقَيُّومُ...",
    meaning: "من قرأ آية الكرسي حين يمسي أُجيرَ من الجن حتى يصبح",
    source: "رواه النسائي", count: 1
  },
  {
    ar: "قُلْ هُوَ اللَّهُ أَحَدٌ — سورة الإخلاص | قُلْ أَعُوذُ بِرَبِّ الْفَلَقِ — سورة الفلق | قُلْ أَعُوذُ بِرَبِّ النَّاسِ — سورة الناس",
    meaning: "قراءة المعوذتين مع الإخلاص ثلاثاً — تكفيك من كل شيء",
    source: "رواه أبو داود والترمذي", count: 3
  },
];

// Last 10 nights (odd nights of Ramadan: 21,23,25,27,29)
const QADR_NIGHTS = [21, 22, 23, 24, 25, 26, 27, 28, 29, 30];

let ramadanData = JSON.parse(localStorage.getItem('ramadanData') || JSON.stringify({
  city: '',
  prayerTimes: {},
  adhkarDone: {},   // { "2026-03-01": { morning: [0,1,2], evening: [0] } }
  qadrNights: {},   // { 21: { ibadah: '', salah: false, quran: false, dua: false, tahajjud: false } }
  hifz: [],         // surah numbers memorized
  deeds: {},        // { "2026-03-01": ["helped mom", "sadaqah"] }
}));

function saveRamadanData() { localStorage.setItem('ramadanData', JSON.stringify(ramadanData)); }

// ── RENDER RAMADAN PAGE ──
function renderRamadanPage() {
  const city = localStorage.getItem('ramadanCity') || '';
  const cityEl = document.getElementById('ramadanCity');
  if (cityEl && city) cityEl.value = city;

  // Restore saved prayer times if any
  if (ramadanData.prayerTimes && ramadanData.prayerTimes.Fajr) {
    displayPrayerTimes(ramadanData.prayerTimes);
  }

  renderAdhkar('morning');
  renderAdhkar('evening');
  renderQadrNights();
  renderHifzGrid();
  renderDeedsList();
  startPrayerCountdown();
}

// ── PRAYER TIMES ──
document.getElementById('fetchPrayerTimes').addEventListener('click', async () => {
  const city = document.getElementById('ramadanCity').value.trim();
  if (!city) { showToast('Enter your city name', 'error'); return; }
  localStorage.setItem('ramadanCity', city);
  const btn = document.getElementById('fetchPrayerTimes');
  btn.textContent = '⏳ Loading…'; btn.disabled = true;
  try {
    const today = new Date();
    const d = today.getDate(), m = today.getMonth()+1, y = today.getFullYear();
    const res = await fetch(`https://api.aladhan.com/v1/timingsByCity/${d}-${m}-${y}?city=${encodeURIComponent(city)}&country=&method=2`);
    const json = await res.json();
    if (json.code === 200) {
      ramadanData.prayerTimes = json.data.timings;
      saveRamadanData();
      displayPrayerTimes(json.data.timings);
      showToast('🕌 Prayer times loaded!', 'success');
    } else {
      showToast('City not found. Try another name.', 'error');
    }
  } catch(e) { showToast('Could not fetch. Check network.', 'error'); }
  btn.textContent = '🕌 Get Prayer Times'; btn.disabled = false;
});

function displayPrayerTimes(t) {
  const map = { fajr: t.Fajr, sunrise: t.Sunrise, dhuhr: t.Dhuhr, asr: t.Asr, maghrib: t.Maghrib, isha: t.Isha };
  Object.entries(map).forEach(([key, val]) => {
    const el = document.getElementById('pt-' + key);
    if (el) el.textContent = formatTime12(val);
  });
  highlightNextPrayer(map);
}

function formatTime12(t24) {
  if (!t24) return '--:--';
  const [h, m] = t24.split(':').map(Number);
  const ampm = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 || 12;
  return `${h12}:${String(m).padStart(2,'0')} ${ampm}`;
}

function highlightNextPrayer(map) {
  const now = new Date();
  const nowMins = now.getHours()*60 + now.getMinutes();
  const prayers = ['fajr','dhuhr','asr','maghrib','isha'];
  let next = null;
  document.querySelectorAll('.prayer-card').forEach(c => c.classList.remove('active-prayer'));
  for (const p of prayers) {
    if (!map[p]) continue;
    const [h,m] = map[p].split(':').map(Number);
    const pMins = h*60+m;
    if (pMins > nowMins) { next = {name: p, mins: pMins}; break; }
  }
  if (next) {
    const card = document.getElementById('pc-' + next.name);
    if (card) card.classList.add('active-prayer');
    const diff = next.mins - nowMins;
    const hLeft = Math.floor(diff/60), mLeft = diff%60;
    const nextEl = document.getElementById('pt-next');
    if (nextEl) nextEl.textContent = formatTime12(map[next.name]);
    const cntEl = document.getElementById('pt-countdown');
    if (cntEl) cntEl.textContent = `in ${hLeft}h ${mLeft}m`;
  }
}

function startPrayerCountdown() {
  if (ramadanData.prayerTimes && ramadanData.prayerTimes.Fajr) {
    const map = { fajr: ramadanData.prayerTimes.Fajr, dhuhr: ramadanData.prayerTimes.Dhuhr, asr: ramadanData.prayerTimes.Asr, maghrib: ramadanData.prayerTimes.Maghrib, isha: ramadanData.prayerTimes.Isha };
    setInterval(() => highlightNextPrayer(map), 60000);
  }
}

// ── ADHKAR ──
function renderAdhkar(period) {
  const list = document.getElementById(period === 'morning' ? 'morningAdhkarList' : 'eveningAdhkarList');
  const badge = document.getElementById(period === 'morning' ? 'morningBadge' : 'eveningBadge');
  if (!list) return;
  const today = todayStr();
  if (!ramadanData.adhkarDone[today]) ramadanData.adhkarDone[today] = { morning: [], evening: [] };
  const done = ramadanData.adhkarDone[today][period] || [];
  const source = period === 'morning' ? MORNING_ADHKAR : EVENING_ADHKAR;
  if (badge) badge.textContent = `${done.length}/${source.length}`;

  list.innerHTML = source.map((a, i) => `
    <div class="adhkar-item ${done.includes(i) ? 'done' : ''}" data-period="${period}" data-idx="${i}">
      <div class="adhkar-check ${done.includes(i) ? 'checked' : ''}">${done.includes(i) ? '✓' : ''}</div>
      <div class="adhkar-content">
        <div class="adhkar-arabic">${a.ar}</div>
        <div class="adhkar-meaning">${a.meaning}</div>
        ${a.count > 1 ? `<div class="adhkar-count">× ${a.count}</div>` : ''}
        ${a.source ? `<div class="adhkar-source">${a.source}</div>` : ''}
      </div>
    </div>
  `).join('');

  list.querySelectorAll('.adhkar-item').forEach(item => {
    item.addEventListener('click', () => {
      const p = item.dataset.period;
      const i = parseInt(item.dataset.idx);
      const today = todayStr();
      if (!ramadanData.adhkarDone[today]) ramadanData.adhkarDone[today] = { morning: [], evening: [] };
      const arr = ramadanData.adhkarDone[today][p];
      const idx = arr.indexOf(i);
      if (idx === -1) { arr.push(i); }
      else { arr.splice(idx, 1); }
      saveRamadanData();
      renderAdhkar(p);
      // Celebrate completing all
      const src = p === 'morning' ? MORNING_ADHKAR : EVENING_ADHKAR;
      if (arr.length === src.length) {
        showToast(p === 'morning' ? '🌅 أذكار الصباح مكتملة — بارك الله فيك' : '🌆 أذكار المساء مكتملة — ما شاء الله', 'success');
        launchConfetti();
      }
    });
  });
}

// ── QADR NIGHTS ──
function renderQadrNights() {
  const grid = document.getElementById('qadrNightsGrid');
  if (!grid) return;
  if (!ramadanData.qadrNights) ramadanData.qadrNights = {};

  grid.innerHTML = QADR_NIGHTS.map(n => {
    const night = ramadanData.qadrNights[n] || {};
    const isOdd = n % 2 !== 0;
    return `
    <div class="qadr-night ${isOdd ? 'odd-night' : 'even-night'}" data-night="${n}">
      <div class="qadr-night-num">${n}${isOdd ? ' ✦' : ''}</div>
      <div class="qadr-night-label">${isOdd ? 'Night' : 'Night'} ${n}</div>
      <div class="qadr-checks">
        <div class="qadr-check-item ${night.salah ? 'done' : ''}" data-night="${n}" data-type="salah">🙏 Qiyam</div>
        <div class="qadr-check-item ${night.quran ? 'done' : ''}" data-night="${n}" data-type="quran">📖 Quran</div>
        <div class="qadr-check-item ${night.dua ? 'done' : ''}" data-night="${n}" data-type="dua">🤲 Du'a</div>
        <div class="qadr-check-item ${night.tahajjud ? 'done' : ''}" data-night="${n}" data-type="tahajjud">🌙 Tahajjud</div>
      </div>
      <textarea class="qadr-note" data-night="${n}" placeholder="Your note for this night…" rows="2">${night.note || ''}</textarea>
    </div>`;
  }).join('');

  grid.querySelectorAll('.qadr-check-item').forEach(el => {
    el.addEventListener('click', () => {
      const n = el.dataset.night;
      const t = el.dataset.type;
      if (!ramadanData.qadrNights[n]) ramadanData.qadrNights[n] = {};
      ramadanData.qadrNights[n][t] = !ramadanData.qadrNights[n][t];
      saveRamadanData();
      el.classList.toggle('done');
    });
  });

  grid.querySelectorAll('.qadr-note').forEach(ta => {
    ta.addEventListener('input', () => {
      const n = ta.dataset.night;
      if (!ramadanData.qadrNights[n]) ramadanData.qadrNights[n] = {};
      ramadanData.qadrNights[n].note = ta.value;
      saveRamadanData();
    });
    ta.addEventListener('click', e => e.stopPropagation());
  });
}

// ── HIFZ TRACKER ──
const HIFZ_SURAHS = [
  {n:1,ar:"الفاتحة"},{n:67,ar:"الملك"},{n:78,ar:"النبأ"},{n:79,ar:"النازعات"},
  {n:80,ar:"عبس"},{n:81,ar:"التكوير"},{n:87,ar:"الأعلى"},{n:88,ar:"الغاشية"},
  {n:89,ar:"الفجر"},{n:91,ar:"الشمس"},{n:93,ar:"الضحى"},{n:94,ar:"الشرح"},
  {n:96,ar:"العلق"},{n:97,ar:"القدر"},{n:99,ar:"الزلزلة"},{n:100,ar:"العاديات"},
  {n:102,ar:"التكاثر"},{n:103,ar:"العصر"},{n:108,ar:"الكوثر"},
  {n:109,ar:"الكافرون"},{n:110,ar:"النصر"},{n:112,ar:"الإخلاص"},
  {n:113,ar:"الفلق"},{n:114,ar:"الناس"},
];

function renderHifzGrid() {
  const grid = document.getElementById('hifzGrid');
  const badge = document.getElementById('hifzBadge');
  if (!grid) return;
  const memorized = ramadanData.hifz || [];
  if (badge) badge.textContent = `${memorized.length} surahs`;

  grid.innerHTML = HIFZ_SURAHS.map(s => `
    <div class="hifz-item ${memorized.includes(s.n) ? 'memorized' : ''}" data-n="${s.n}">
      <div class="hifz-check">${memorized.includes(s.n) ? '✓' : ''}</div>
      <div class="hifz-ar">${s.ar}</div>
      <div class="hifz-num">${s.n}</div>
    </div>
  `).join('');

  grid.querySelectorAll('.hifz-item').forEach(el => {
    el.addEventListener('click', () => {
      const n = parseInt(el.dataset.n);
      const idx = ramadanData.hifz.indexOf(n);
      if (idx === -1) {
        ramadanData.hifz.push(n);
        const surah = HIFZ_SURAHS.find(s => s.n === n);
        showToast(`🧠 حفظتِ ${surah.ar} — ما شاء الله!`, 'success');
      } else {
        ramadanData.hifz.splice(idx, 1);
      }
      saveRamadanData();
      renderHifzGrid();
    });
  });
}

// ── GOOD DEEDS ──
document.getElementById('addDeed').addEventListener('click', addGoodDeed);
document.getElementById('deedInput').addEventListener('keydown', e => { if (e.key === 'Enter') addGoodDeed(); });

function addGoodDeed() {
  const input = document.getElementById('deedInput');
  const val = input.value.trim();
  if (!val) return;
  const today = todayStr();
  if (!ramadanData.deeds[today]) ramadanData.deeds[today] = [];
  ramadanData.deeds[today].unshift({ text: val, time: new Date().toLocaleTimeString('en', {hour:'2-digit',minute:'2-digit'}) });
  saveRamadanData();
  input.value = '';
  renderDeedsList();
  showToast('تقبل الله منك 🤲', 'success');
}

function renderDeedsList() {
  const list = document.getElementById('deedsList');
  const badge = document.getElementById('deedsBadge');
  if (!list) return;
  const today = todayStr();
  const deeds = ramadanData.deeds[today] || [];
  if (badge) badge.textContent = deeds.length;

  if (!deeds.length) {
    list.innerHTML = '<div style="font-size:11px;color:var(--text3);text-align:center;padding:12px;">No deeds logged yet today.<br/>Every small good deed counts 💚</div>';
    return;
  }

  list.innerHTML = deeds.map((d, i) => `
    <div class="deed-item">
      <div class="deed-icon">💚</div>
      <div class="deed-text">${escHtml(d.text)}</div>
      <div class="deed-time">${d.time}</div>
      <button class="deed-del" data-i="${i}">✕</button>
    </div>
  `).join('');

  list.querySelectorAll('.deed-del').forEach(btn => {
    btn.addEventListener('click', () => {
      ramadanData.deeds[today].splice(parseInt(btn.dataset.i), 1);
      saveRamadanData();
      renderDeedsList();
    });
  });
}



// ══════════════════════════════════════════════
// 🔔 PRAYER TIME NOTIFICATIONS
// ══════════════════════════════════════════════

let notifPermission = false;
let scheduledNotifs = [];

async function requestNotifPermission() {
  if (!('Notification' in window)) return false;
  if (Notification.permission === 'granted') { notifPermission = true; return true; }
  if (Notification.permission !== 'denied') {
    const p = await Notification.requestPermission();
    notifPermission = p === 'granted';
    return notifPermission;
  }
  return false;
}

function scheduleAllPrayerNotifs(timings) {
  // Clear old scheduled notifs
  scheduledNotifs.forEach(t => clearTimeout(t));
  scheduledNotifs = [];

  const prayers = [
    { key: 'Fajr',    ar: 'الفجر',   emoji: '🌅' },
    { key: 'Dhuhr',   ar: 'الظهر',   emoji: '☀️' },
    { key: 'Asr',     ar: 'العصر',   emoji: '🌤' },
    { key: 'Maghrib', ar: 'المغرب',  emoji: '🌇' },
    { key: 'Isha',    ar: 'العشاء',  emoji: '🌙' },
  ];

  const now = new Date();
  prayers.forEach(p => {
    if (!timings[p.key]) return;
    const [h, m] = timings[p.key].split(':').map(Number);
    const prayerTime = new Date();
    prayerTime.setHours(h, m, 0, 0);

    // Schedule 10 min before
    const tenBefore = new Date(prayerTime.getTime() - 10 * 60 * 1000);
    const msUntil10 = tenBefore - now;
    if (msUntil10 > 0) {
      const t = setTimeout(() => {
        new Notification(`${p.emoji} ${p.ar} في ١٠ دقائق`, {
          body: `حان وقت التهيؤ لصلاة ${p.ar} — استعدي للصلاة 🤲`,
          icon: '',
          silent: false,
        });
      }, msUntil10);
      scheduledNotifs.push(t);
    }

    // At prayer time
    const msUntil = prayerTime - now;
    if (msUntil > 0) {
      const t = setTimeout(() => {
        new Notification(`${p.emoji} حان وقت ${p.ar}`, {
          body: `الصلاة خير من النوم — حان وقت الصلاة 🤲`,
          icon: '',
          silent: false,
        });
      }, msUntil);
      scheduledNotifs.push(t);
    }
  });

  // Suhoor warning (30 min before Fajr)
  if (timings.Fajr) {
    const [h, m] = timings.Fajr.split(':').map(Number);
    const fajrTime = new Date();
    fajrTime.setHours(h, m, 0, 0);
    const suhoorWarn = new Date(fajrTime.getTime() - 30 * 60 * 1000);
    const msSuhoor = suhoorWarn - now;
    if (msSuhoor > 0) {
      const t = setTimeout(() => {
        new Notification('🌙 السحور — ٣٠ دقيقة', {
          body: 'تسحّري قبل الفجر — السحور بركة وسنة النبي ﷺ',
          silent: false,
        });
      }, msSuhoor);
      scheduledNotifs.push(t);
    }
  }
}

// Enable notifications button in ramadan page
document.getElementById('enableNotifBtn').addEventListener('click', async () => {
  const granted = await requestNotifPermission();
  if (granted) {
    const btn = document.getElementById('enableNotifBtn');
    btn.textContent = '🔔 Notifications ON ✓';
    btn.style.background = 'rgba(52,211,153,0.15)';
    btn.style.borderColor = 'rgba(52,211,153,0.4)';
    btn.style.color = '#34d399';
    showToast('🔔 Prayer notifications enabled!', 'success');
    if (ramadanData.prayerTimes && ramadanData.prayerTimes.Fajr) {
      scheduleAllPrayerNotifs(ramadanData.prayerTimes);
    }
  } else {
    showToast('Notifications blocked. Allow in system settings.', 'error');
  }
});

// ══════════════════════════════════════════════
// 📊 WEEKLY RAMADAN REPORT
// ══════════════════════════════════════════════

document.getElementById('weeklyReportBtn').addEventListener('click', showWeeklyReport);

function showWeeklyReport() {
  const report = document.getElementById('weeklyReportPanel');
  report.style.display = report.style.display === 'flex' ? 'none' : 'flex';
  if (report.style.display === 'flex') buildWeeklyReport();
}

function buildWeeklyReport() {
  const days = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(); d.setDate(d.getDate() - i);
    days.push(d.toISOString().slice(0,10));
  }

  // Adhkar stats
  let morningDone = 0, eveningDone = 0;
  days.forEach(day => {
    const ad = ramadanData.adhkarDone[day];
    if (ad) {
      morningDone += (ad.morning || []).length;
      eveningDone += (ad.evening || []).length;
    }
  });

  // Good deeds
  let totalDeeds = 0;
  days.forEach(day => { totalDeeds += (ramadanData.deeds[day] || []).length; });

  // Quran pages
  let totalPages = 0;
  days.forEach(day => {
    totalPages += (JSON.parse(localStorage.getItem('quranData') || '{}').pagesLog || {})[day] || 0;
  });

  // Quran surahs
  const quranChecked = JSON.parse(localStorage.getItem('quranData') || '{"checked":[]}').checked || [];

  // Hifz
  const hifzCount = (ramadanData.hifz || []).length;

  // Qadr nights done
  let qadrFilled = 0;
  QADR_NIGHTS.forEach(n => {
    const night = ramadanData.qadrNights[n] || {};
    if (night.salah || night.quran || night.dua || night.tahajjud) qadrFilled++;
  });

  const morningTotal = MORNING_ADHKAR.length * 7;
  const eveningTotal = EVENING_ADHKAR.length * 7;

  document.getElementById('reportContent').innerHTML = `
    <div class="report-section">
      <div class="report-title">📅 Week of ${new Date(days[0]).toLocaleDateString('en-US',{month:'short',day:'numeric'})} – ${new Date(days[6]).toLocaleDateString('en-US',{month:'short',day:'numeric'})}</div>
    </div>

    <div class="report-grid">
      <div class="report-stat">
        <div class="report-stat-icon">🌅</div>
        <div class="report-stat-val">${morningDone}</div>
        <div class="report-stat-lbl">Morning adhkar<br/><span style="font-size:9px;color:var(--text3);">of ${morningTotal} possible</span></div>
        <div class="report-bar-wrap"><div class="report-bar" style="width:${Math.min(100,Math.round(morningDone/morningTotal*100))}%;background:linear-gradient(90deg,#f472b6,#c084fc)"></div></div>
      </div>
      <div class="report-stat">
        <div class="report-stat-icon">🌆</div>
        <div class="report-stat-val">${eveningDone}</div>
        <div class="report-stat-lbl">Evening adhkar<br/><span style="font-size:9px;color:var(--text3);">of ${eveningTotal} possible</span></div>
        <div class="report-bar-wrap"><div class="report-bar" style="width:${Math.min(100,Math.round(eveningDone/eveningTotal*100))}%;background:linear-gradient(90deg,#a78bfa,#818cf8)"></div></div>
      </div>
      <div class="report-stat">
        <div class="report-stat-icon">💚</div>
        <div class="report-stat-val">${totalDeeds}</div>
        <div class="report-stat-lbl">Good deeds<br/><span style="font-size:9px;color:var(--text3);">logged this week</span></div>
        <div class="report-bar-wrap"><div class="report-bar" style="width:${Math.min(100,totalDeeds*10)}%;background:linear-gradient(90deg,#34d399,#10b981)"></div></div>
      </div>
      <div class="report-stat">
        <div class="report-stat-icon">📖</div>
        <div class="report-stat-val">${totalPages}</div>
        <div class="report-stat-lbl">Quran pages<br/><span style="font-size:9px;color:var(--text3);">read this week</span></div>
        <div class="report-bar-wrap"><div class="report-bar" style="width:${Math.min(100,Math.round(totalPages/20*100))}%;background:linear-gradient(90deg,#38bdf8,#818cf8)"></div></div>
      </div>
      <div class="report-stat">
        <div class="report-stat-icon">✅</div>
        <div class="report-stat-val">${quranChecked.length}</div>
        <div class="report-stat-lbl">Surahs read<br/><span style="font-size:9px;color:var(--text3);">in khatma</span></div>
        <div class="report-bar-wrap"><div class="report-bar" style="width:${Math.round(quranChecked.length/114*100)}%;background:linear-gradient(90deg,#f472b6,#34d399)"></div></div>
      </div>
      <div class="report-stat">
        <div class="report-stat-icon">🧠</div>
        <div class="report-stat-val">${hifzCount}</div>
        <div class="report-stat-lbl">Surahs memorized<br/><span style="font-size:9px;color:var(--text3);">total حفظ</span></div>
        <div class="report-bar-wrap"><div class="report-bar" style="width:${Math.round(hifzCount/24*100)}%;background:linear-gradient(90deg,#fb923c,#f59e0b)"></div></div>
      </div>
      <div class="report-stat">
        <div class="report-stat-icon">✨</div>
        <div class="report-stat-val">${qadrFilled}/10</div>
        <div class="report-stat-lbl">Last 10 nights<br/><span style="font-size:9px;color:var(--text3);">with ibadah logged</span></div>
        <div class="report-bar-wrap"><div class="report-bar" style="width:${qadrFilled*10}%;background:linear-gradient(90deg,#fbbf24,#f472b6)"></div></div>
      </div>
    </div>

    <div class="report-message">
      ${getReportMessage(morningDone, morningTotal, eveningDone, eveningTotal, totalDeeds, totalPages)}
    </div>
  `;
}

function getReportMessage(md, mt, ed, et, deeds, pages) {
  const pct = Math.round(((md+ed)/(mt+et))*100);
  if (pct >= 80) return `<div style="font-family:var(--font-arabic);direction:rtl;font-size:16px;color:var(--accent);">ما شاء الله تبارك الله 🌸</div><div style="font-size:12px;color:var(--text2);margin-top:6px;">أسبوع مبارك جداً — بارك الله فيكِ وتقبل منكِ 🤲</div>`;
  if (pct >= 50) return `<div style="font-family:var(--font-arabic);direction:rtl;font-size:16px;color:var(--accent);">أحسنتِ 💕</div><div style="font-size:12px;color:var(--text2);margin-top:6px;">أسبوع جميل — تذكري أن الله يحب العمل الدائم وإن قلّ 🌱</div>`;
  return `<div style="font-family:var(--font-arabic);direction:rtl;font-size:16px;color:var(--accent);">لا تيأسي 🌙</div><div style="font-size:12px;color:var(--text2);margin-top:6px;">كل يوم فرصة جديدة — ابدئي الأسبوع القادم بنية جديدة 💪</div>`;
}



// ══════════════════════════════════════════════════════════
// ⌨ DEV SPACE PAGE
// ══════════════════════════════════════════════════════════

let devData = JSON.parse(localStorage.getItem('devData') || JSON.stringify({
  intention: {},    // { "2026-03-01": "finish the auth module" }
  scratchpad: '',
  flow: {},         // { "2026-03-01": 3 }
  ducks: [],        // [{ text, date, solved }]
  links: [],        // [{ url, note, date }]
}));

function saveDevData() { localStorage.setItem('devData', JSON.stringify(devData)); }

// ── Simple markdown renderer ──
function renderMarkdown(text) {
  return text
    .replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
    .replace(/^### (.+)$/gm, '<h3>$1</h3>')
    .replace(/^## (.+)$/gm,  '<h2>$1</h2>')
    .replace(/^# (.+)$/gm,   '<h1>$1</h1>')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g,    '<em>$1</em>')
    .replace(/`([^`]+)`/g,    '<code>$1</code>')
    .replace(/^- (.+)$/gm,    '<li>$1</li>')
    .replace(/(<li>.*<\/li>)/gs, '<ul>$1</ul>')
    .replace(/\n/g, '<br/>');
}

function renderDevPage() {
  const today = todayStr();

  // ── Intention ──
  const intentEl = document.getElementById('intentionInput');
  const savedEl  = document.getElementById('intentionSaved');
  if (intentEl) {
    intentEl.value = devData.intention[today] || '';
    if (devData.intention[today]) {
      savedEl.classList.remove('hidden');
      savedEl.textContent = '✓ ' + devData.intention[today];
    }
    intentEl.oninput = () => {
      devData.intention[today] = intentEl.value;
      saveDevData();
      if (intentEl.value) {
        savedEl.classList.remove('hidden');
        savedEl.textContent = '✓ ' + intentEl.value;
      } else {
        savedEl.classList.add('hidden');
      }
    };
  }

  // ── Scratchpad ──
  const scratch = document.getElementById('scratchpad');
  const preview = document.getElementById('scratchPreview');
  const savedHint = document.getElementById('scratchSavedHint');
  const writeBtn = document.getElementById('scratchWrite');
  const viewBtn  = document.getElementById('scratchView');

  if (scratch) {
    scratch.value = devData.scratchpad || '';
    let saveTimer;
    scratch.oninput = () => {
      if (savedHint) savedHint.textContent = 'saving…';
      clearTimeout(saveTimer);
      saveTimer = setTimeout(() => {
        devData.scratchpad = scratch.value;
        saveDevData();
        if (savedHint) savedHint.textContent = 'saved ✓';
      }, 600);
    };
  }

  if (writeBtn) {
    writeBtn.onclick = () => {
      writeBtn.classList.add('active');
      viewBtn.classList.remove('active');
      scratch.style.display = 'block';
      preview.style.display = 'none';
    };
  }
  if (viewBtn) {
    viewBtn.onclick = () => {
      viewBtn.classList.add('active');
      writeBtn.classList.remove('active');
      scratch.style.display = 'none';
      preview.style.display = 'block';
      preview.innerHTML = renderMarkdown(scratch.value || '*Nothing written yet…*');
    };
  }

  // ── Save note button ──
  document.getElementById('saveNote').onclick = () => {
    devData.scratchpad = scratch.value;
    saveDevData();
    showToast('Note saved ✓', 'success');
  };

  // ── Clear duck button ──
  document.getElementById('clearDuck').onclick = () => {
    const duck = document.getElementById('duckInput');
    if (duck && duck.value.trim()) {
      devData.ducks.unshift({
        text: duck.value.trim(),
        date: new Date().toLocaleString('en-US', {month:'short', day:'numeric', hour:'2-digit', minute:'2-digit'}),
        solved: false,
      });
      saveDevData();
      duck.value = '';
      renderDuckHistory();
      showToast('🦆 Logged! Sometimes writing it IS the solution.', 'success');
    } else {
      duck.value = '';
    }
  };

  // ── Flow tracker ──
  renderFlowBtns();
  renderFlowWeek();

  // ── Duck history ──
  renderDuckHistory();

  // ── Links ──
  renderLinks();

  // ── Add link ──
  document.getElementById('addLink').onclick = addLink;
  document.getElementById('linkUrl').onkeydown = e => { if (e.key === 'Enter') addLink(); };
}

// ── Flow ──
function renderFlowBtns() {
  const today = todayStr();
  const current = devData.flow[today];
  document.querySelectorAll('.flow-btn').forEach(btn => {
    const val = parseInt(btn.dataset.flow);
    btn.classList.toggle('active', val === current);
    btn.onclick = () => {
      devData.flow[today] = val;
      saveDevData();
      renderFlowBtns();
      renderFlowWeek();
      const labels = ['😴 Rest up tonight', '😐 Tomorrow will be better', '🙂 Solid day!', '💪 Great work!', '🔥 You were on fire!'];
      showToast(labels[val], 'success');
    };
  });
}

function renderFlowWeek() {
  const weekEl = document.getElementById('flowWeek');
  if (!weekEl) return;
  const days = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(); d.setDate(d.getDate() - i);
    days.push(d.toISOString().slice(0,10));
  }
  const icons = ['😴','😐','🙂','💪','🔥'];
  const labels = ['S','M','T','W','T','F','S'];
  weekEl.innerHTML = days.map((day, i) => {
    const val = devData.flow[day];
    const dow = new Date(day).getDay();
    return `<div class="flow-day">
      <div class="flow-day-icon">${val !== undefined ? icons[val] : '·'}</div>
      <div class="flow-day-label">${labels[dow]}</div>
    </div>`;
  }).join('');
}

// ── Duck History ──
function renderDuckHistory() {
  const el = document.getElementById('duckHistory');
  if (!el || !devData.ducks.length) {
    if (el) el.innerHTML = '';
    return;
  }
  el.innerHTML = devData.ducks.slice(0, 5).map((d, i) => `
    <div class="duck-item ${d.solved ? 'solved' : ''}">
      <div class="duck-item-text">${escHtml(d.text.slice(0, 120))}${d.text.length > 120 ? '…' : ''}</div>
      <div class="duck-item-meta">
        <span class="duck-date">${d.date}</span>
        <button class="duck-solve ${d.solved ? 'solved' : ''}" data-i="${i}">${d.solved ? '✓ Solved' : 'Mark solved'}</button>
        <button class="duck-del" data-i="${i}">✕</button>
      </div>
    </div>
  `).join('');

  el.querySelectorAll('.duck-solve').forEach(btn => {
    btn.onclick = () => {
      devData.ducks[parseInt(btn.dataset.i)].solved = !devData.ducks[parseInt(btn.dataset.i)].solved;
      saveDevData(); renderDuckHistory();
    };
  });
  el.querySelectorAll('.duck-del').forEach(btn => {
    btn.onclick = () => {
      devData.ducks.splice(parseInt(btn.dataset.i), 1);
      saveDevData(); renderDuckHistory();
    };
  });
}

// ── Links ──
function addLink() {
  const urlEl  = document.getElementById('linkUrl');
  const noteEl = document.getElementById('linkNote');
  const url = urlEl.value.trim();
  if (!url) return;
  const display = url.replace(/^https?:\/\/(www\.)?/, '').split('/')[0];
  devData.links.unshift({
    url, note: noteEl.value.trim(),
    display,
    date: new Date().toLocaleDateString('en-US', {month:'short', day:'numeric'}),
  });
  saveDevData();
  urlEl.value = ''; noteEl.value = '';
  renderLinks();
  showToast('🔗 Link saved', 'success');
}

function renderLinks() {
  const el = document.getElementById('linksList');
  if (!el) return;
  if (!devData.links.length) {
    el.innerHTML = '<div class="links-empty">No saved links yet. Paste a URL above ↑</div>';
    return;
  }
  el.innerHTML = devData.links.map((l, i) => `
    <div class="link-item">
      <a href="${escHtml(l.url)}" class="link-url" target="_blank">🔗 ${escHtml(l.display)}</a>
      ${l.note ? `<span class="link-note">${escHtml(l.note)}</span>` : ''}
      <span class="link-date">${l.date}</span>
      <button class="link-del" data-i="${i}">✕</button>
    </div>
  `).join('');

  el.querySelectorAll('.link-del').forEach(btn => {
    btn.onclick = () => {
      devData.links.splice(parseInt(btn.dataset.i), 1);
      saveDevData(); renderLinks();
    };
  });

  el.querySelectorAll('.link-url').forEach(a => {
    a.onclick = e => {
      e.preventDefault();
      require('electron').shell.openExternal(a.href);
    };
  });
}


}); // end DOMContentLoaded