// Renderer process for the Electron app.
// Architecture: modules/storage.js, modules/utils.js, modules/theme.js,
// modules/sidebar.js are loaded before this file. They define App.state,
// App.todayStr, App.escHtml, App.showToast, etc.
// This file bridges internal functions to App namespace.

window.addEventListener('DOMContentLoaded', () => {

const App = window.App;
const S   = App.state;

// ── IPC (from utils.js) ──
const ipcRenderer = App.ipcRenderer;
const sendIpc     = App.sendIpc;

// ── Local aliases for state (backward-compat) ──
let tasks      = S.tasks;
let habits     = S.habits;
let focusData  = S.focusData;
let habitLog   = S.habitLog;
let sleepData  = S.sleepData;
let waterData  = S.waterData;
let theme      = S.theme;
let iftarTime  = S.iftarTime;
let waterTarget = S.waterTarget;

let calEvents  = S.calEvents;
let currentTaskFilter  = S.currentTaskFilter;
let editingTaskId      = S.editingTaskId;
let editingHabitId     = S.editingHabitId;
let selectedHabitColor = S.selectedHabitColor;
let calendarDate       = S.calendarDate;
let cmdSelectedIndex   = S.cmdSelectedIndex;

// Focus timer
let focusStartTime    = S.focusStartTime;
let focusAccumulated  = S.focusAccumulated;
let focusInterval     = S.focusInterval;

const HABIT_COLORS = App.HABIT_COLORS;

const GREETINGS = App.GREETINGS;

const QUOTES = App.QUOTES;

const AYAHS        = App.AYAHS;
const ALLAH_NAMES  = App.ALLAH_NAMES;
let currentAyahIndex = App.currentAyahIndex;
let currentNameIndex = App.currentNameIndex;
const HIJRI_MONTHS    = App.HIJRI_MONTHS;
const HIJRI_MONTHS_AR = App.HIJRI_MONTHS_AR;

// ── Early declarations (needed by init functions, avoids TDZ) ──
let habitFolders = JSON.parse(localStorage.getItem('habitFolders') || '[]');
let selectedFolderColor = App.currentAccent || (App.currentAccent || '#6b1a1a');
let editingFolderId = null;
let habitCollapsed = JSON.parse(localStorage.getItem('habitCollapsed') || '{}');
let focusSessions = JSON.parse(localStorage.getItem('focusSessions') || '[]');
let telegramSettings = JSON.parse(localStorage.getItem('telegramSettings') || '{"botToken":"","chatId":"","enabled":false,"reminderTime":"21:00"}');

// ── Init (sidebar & theme from modules) ──
App.initTheme();
App.initSidebar();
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
updateIftarCountdown();
setInterval(updateIftarCountdown, 60000);

setInterval(() => {
  currentNameIndex = (currentNameIndex + 1) % ALLAH_NAMES.length;
  renderAllahName();
}, 30000);

// ── Theme & Sidebar handled by modules/theme.js and modules/sidebar.js ──
// (initTheme + initSidebar called above)

// ── Hijri Date ──
function toHijri(date) {
  // Approximate Hijri conversion (accurate to within 1 day for modern dates)
  const JD = Math.floor((date.getTime() / 86400000) + 2440587.5);
  let l = JD - 1948440 + 10632;
  const n = Math.floor((l - 1) / 10631);
  l = l - 10631 * n + 354;
  const j = Math.floor((10985 - l) / 5316) * Math.floor((50 * l) / 17719)
           + Math.floor(l / 5670) * Math.floor((43 * l) / 15238);
  l = l - Math.floor((30 - j) / 15) * Math.floor((17719 * j) / 50)
        - Math.floor(j / 16) * Math.floor((15238 * j) / 43) + 29;
  const month = Math.floor((24 * l) / 709);
  const day   = l - Math.floor((709 * month) / 24);
  const year  = 30 * n + j - 30;
  return { year, month, day };
}

function getHijriString(date, arabic = false) {
  const h = toHijri(date);
  if (arabic) return `${h.day} ${HIJRI_MONTHS_AR[h.month - 1]} ${h.year}`;
  return `${h.day} ${HIJRI_MONTHS[h.month - 1]} ${h.year} AH`;
}

// ── Clock ──
function startClock() {
  function tick() {
    const now = new Date();
    document.getElementById('clockTime').textContent = `${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}`;
    document.getElementById('clockDate').textContent = now.toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric'}).toUpperCase();
    const hijriEl = document.getElementById('clockHijri');
    if (hijriEl) hijriEl.textContent = getHijriString(now, true);

    // Update topbar strip
    const topDay = document.getElementById('topbarDay');
    if (topDay) topDay.textContent = now.toLocaleDateString('en-US',{weekday:'short',day:'numeric',month:'short',year:'numeric'}).toUpperCase();
    const topWeek = document.getElementById('topbarWeek');
    if (topWeek) {
      const oneJan = new Date(now.getFullYear(),0,1);
      const weekNum = Math.ceil(((now - oneJan)/86400000 + oneJan.getDay()+1)/7);
      topWeek.textContent = `WEEK ${weekNum} / 52`;
    }
    const topQ = document.getElementById('topbarQuarter');
    if (topQ) {
      const q = Math.floor(now.getMonth()/3)+1;
      const mName = now.toLocaleDateString('en-US',{month:'short'}).toUpperCase();
      topQ.textContent = `Q${q} · ${mName}`;
    }
    // Update Ramadan pill
    const hijri = toHijri(now);
    const topR = document.getElementById('topbarRamadan');
    if (topR) {
      if (hijri.month === 9) {
        topR.textContent = 'رمضان كريم';
        topR.classList.remove('hidden');
      } else {
        topR.classList.add('hidden');
      }
    }
  }
  tick(); setInterval(tick, 1000);
}

// ── Quote ──
function renderQuote() {
  const today  = new Date().toDateString();
  const stored = JSON.parse(localStorage.getItem('quoteData') || '{}');
  let q = (stored.date === today) ? stored.quote : QUOTES[Math.floor(Math.random() * QUOTES.length)];
  if (stored.date !== today) localStorage.setItem('quoteData', JSON.stringify({ date: today, quote: q }));
  const qtEl = document.getElementById('quoteText');
  const qaEl = document.getElementById('quoteAuthor');
  if (qtEl) qtEl.textContent = `"${q.text}"`;
  if (qaEl) qaEl.textContent = `— ${q.author}`;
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

function renderIslamicContent() { renderAyah(); }
function renderAllahName() {} // elements removed
function renderAyah() {
  const a = AYAHS[currentAyahIndex];
  const elAr  = document.getElementById('ayahArabic');
  const elRef = document.getElementById('ayahRef');
  if (elAr)  elAr.textContent  = a.arabic;
  if (elRef) elRef.textContent = a.ref;
}
document.getElementById('ayahNext')?.addEventListener('click', () => {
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
  if (!wrap) return;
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

const waterAddBtn = document.getElementById('waterAdd');
const waterRemoveBtn = document.getElementById('waterRemove');
if (waterAddBtn) waterAddBtn.addEventListener('click', () => {
  const today = todayStr();
  if (!waterData[today]) waterData[today] = { glasses: 0 };
  if (waterData[today].glasses < waterTarget) {
    waterData[today].glasses++;
    saveWaterData(); renderWaterTracker();
    if (waterData[today].glasses === waterTarget) showToast('Daily water goal reached!', 'success');
  }
});
if (waterRemoveBtn) waterRemoveBtn.addEventListener('click', () => {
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
  if (diff < 0) { el.innerHTML = '<svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" style="vertical-align:-1px;margin-right:4px"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>Iftar passed'; return; }
  const hours = Math.floor(diff / 3600000);
  const mins  = Math.floor((diff % 3600000) / 60000);
  el.innerHTML = `<svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" style="vertical-align:-1px;margin-right:4px"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>Iftar in ${hours}h ${mins}m`;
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

// ── Navigation (click handlers registered in modules/sidebar.js via initSidebar) ──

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

    const btn = document.querySelector(`.nav-item[data-page="${page}"]`);
    const pg  = document.getElementById(`page-${page}`);
    if (btn) btn.classList.add('active');
    if (pg)  pg.classList.add('active');

    if (page === 'dashboard') { updateDashboard(); setTimeout(() => { drawFocusChart(); drawSleepChartDash(); drawHabitChart(); renderCalendar(); }, 60); }
    if (page === 'calendar') { renderCalPage(); }
    if (page === 'habits') { renderHabits(); }
    if (page === 'sleep') { renderSleepLog(); updateSleepStats(); renderSleepQuote(); }
    if (page === 'quran') { renderQuranPage(); renderKhatmaDeadline(); }
    if (page === 'dailyflow') { renderDailyFlow(); }
    if (page === 'prayers') { renderPrayersPage(); }
    if (page === 'social') { renderSocialPage(); }
    // Show/hide floating timer based on page
    const ft = document.getElementById('floatTimer');
    if (ft) {
      if (page !== 'focus' && focusInterval !== null) ft.classList.remove('hidden');
      else ft.classList.add('hidden');
    }
    // Hide external float window when on focus page
    if (page === 'focus' && ipcRenderer) {
      ipcRenderer.send('destroy-float-window');
    }
  }, currentPage ? 150 : 0);
}
// Expose navigateTo globally and override module version
window.navigateTo = navigateTo;
App.navigateTo = navigateTo;

// ── Dashboard ──
function updateDashboard() {
  const today = todayStr();
  const h = new Date().getHours();

  // Greeting
  const pool = h < 5 ? GREETINGS.evening : h < 12 ? GREETINGS.morning : h < 17 ? GREETINGS.afternoon : h < 21 ? GREETINGS.evening : GREETINGS.evening;
  const stored = JSON.parse(localStorage.getItem('greetingData') || '{}');
  let greeting = stored.greeting;
  if (stored.date !== new Date().toDateString()) {
    greeting = pool[Math.floor(Math.random() * pool.length)];
    localStorage.setItem('greetingData', JSON.stringify({ date: new Date().toDateString(), greeting }));
  }
  document.getElementById('dashGreeting').textContent = greeting || pool[0];
  document.getElementById('dashDate').textContent = new Date().toLocaleDateString('en-US',{weekday:'long',year:'numeric',month:'long',day:'numeric'});
  const dashHijri = document.getElementById('dashHijri');
  if (dashHijri) dashHijri.textContent = getHijriString(new Date(), true);

  // Ayah below greeting
  const dashAyah = document.getElementById('dashAyah');
  if (dashAyah && AYAHS.length > 0) {
    const ayahIndex = Math.floor(Date.now() / (3 * 3600000)) % AYAHS.length; // rotate every 3 hours
    const ayah = AYAHS[ayahIndex];
    dashAyah.textContent = ayah.arabic;
  }

  // Sleep stat
  const sleepEl = document.getElementById('statSleep');
  const sleepAvgEl = document.getElementById('statSleepAvg');
  if (sleepEl) {
    const lastSleep = sleepData[today]?.hours || sleepData[getYesterday()]?.hours;
    sleepEl.textContent = lastSleep ? lastSleep.toFixed(1) + 'h' : '--';
  }
  if (sleepAvgEl) {
    const vals = Object.values(sleepData).map(d => d.hours).filter(v => v > 0);
    const avg = vals.length > 0 ? (vals.reduce((s, v) => s + v, 0) / vals.length) : 0;
    sleepAvgEl.textContent = avg > 0 ? `avg: ${avg.toFixed(1)}h` : 'avg: --';
  }

  // Habits stat
  const todayDone = (habitLog[today]||[]).length, total = habits.length;
  const pct = total > 0 ? Math.round((todayDone/total)*100) : 0;
  document.getElementById('statHabitsToday').textContent = `${todayDone}/${total}`;
  document.getElementById('statHabitsPct').textContent   = `${pct}% complete`;

  // Focus stat
  const todaySecs = focusData[today]||0;
  document.getElementById('statFocusToday').textContent = `${Math.floor(todaySecs/3600)}h ${Math.floor((todaySecs%3600)/60)}m`;
  let weekSecs = 0;
  for(let i=0;i<7;i++){const d=new Date();d.setDate(d.getDate()-i);weekSecs+=focusData[d.toISOString().slice(0,10)]||0;}
  document.getElementById('statFocusWeek').textContent = `this week: ${Math.floor(weekSecs/3600)}h`;

  // Daily Flow stat
  const dfEl = document.getElementById('statDailyFlow');
  const dfSubEl = document.getElementById('statDailyFlowSub');
  if (dfEl) {
    const dfData = JSON.parse(localStorage.getItem('dailyFlowFolders') || '[]');
    const todayFolder = dfData.find(f => f.date === today);
    if (todayFolder && todayFolder.tasks) {
      const done = todayFolder.tasks.filter(t => t.done).length;
      dfEl.textContent = `${done}/${todayFolder.tasks.length}`;
      if (dfSubEl) dfSubEl.textContent = done === todayFolder.tasks.length && todayFolder.tasks.length > 0 ? 'all done!' : `${todayFolder.tasks.length - done} remaining`;
    } else {
      dfEl.textContent = '--';
      if (dfSubEl) dfSubEl.textContent = 'no tasks today';
    }
  }

  // Today's events on dashboard
  const dashEventList = document.getElementById('dashEventList');
  if (dashEventList) {
    const events = JSON.parse(localStorage.getItem('calendarEvents') || '[]');
    const todayEvents = events.filter(e => e.date === today);
    if (todayEvents.length > 0) {
      dashEventList.innerHTML = todayEvents.map(e =>
        `<div class="dash-event-item"><span class="dash-event-dot"></span><span>${App.escHtml(e.title)}${e.time ? ' — ' + e.time : ''}</span></div>`
      ).join('');
    } else {
      dashEventList.innerHTML = '<div style="font-size:11px;color:var(--text3);padding:8px 0;">No events today</div>';
    }
  }

  // Update hero greeting with italic styling
  const greetEl = document.getElementById('dashGreeting');
  if (greetEl) {
    const timeOfDay = h < 5 ? 'Night' : h < 12 ? 'Morning' : h < 17 ? 'Afternoon' : 'Evening';
    greetEl.innerHTML = `Good<br><em>${timeOfDay}.</em>`;
  }

  // Update Ramadan tracker
  updateRamadanTracker();

  // Update dashboard habits today
  renderDashHabitsToday();

  // Update dashboard prayer times
  renderDashPrayerTimes();

  // Update habit heatmap
  renderDashHeatmap();
}

// ── Ramadan Tracker ──
function updateRamadanTracker() {
  const hijri = toHijri(new Date());
  const isRamadan = hijri.month === 9;
  const card = document.getElementById('heroRamadanCard');
  if (!card) return;

  if (isRamadan) {
    const dayNum = hijri.day;
    const totalDays = 30;
    const pct = Math.round((dayNum / totalDays) * 100);
    const left = totalDays - dayNum;
    document.getElementById('ramadanDaySub').textContent = `Day ${dayNum} of ${totalDays} · ${hijri.year} AH`;
    document.getElementById('ramadanProgressFill').style.width = pct + '%';
    document.getElementById('ramadanBarLeft').textContent = `Ramadan ${dayNum}`;
    document.getElementById('ramadanBarRight').textContent = `${left} days left`;
  } else {
    document.getElementById('ramadanDaySub').textContent = `${hijri.day} ${HIJRI_MONTHS[hijri.month-1]} ${hijri.year} AH`;
    document.getElementById('ramadanProgressFill').style.width = '0%';
    document.getElementById('ramadanBarLeft').textContent = HIJRI_MONTHS[hijri.month-1];
    document.getElementById('ramadanBarRight').textContent = `${hijri.year} AH`;
    const titleEl = card.querySelector('.ramadan-title');
    if (titleEl) titleEl.textContent = HIJRI_MONTHS[hijri.month-1];
  }
}

// ── Dashboard Habits Today ──
function renderDashHabitsToday() {
  const today = todayStr();
  const doneIds = habitLog[today] || [];
  const total = habits.length;
  const doneCt = doneIds.length;
  const pct = total > 0 ? Math.round((doneCt / total) * 100) : 0;

  // Update ring
  const ring = document.getElementById('dashHabitRing');
  if (ring) {
    const circumference = 113.1;
    ring.setAttribute('stroke-dashoffset', circumference * (1 - pct / 100));
  }
  const pctEl = document.getElementById('dashHabitPct');
  if (pctEl) pctEl.textContent = pct + '%';

  // Render habit list (top 5)
  const list = document.getElementById('dashHabitsList');
  if (!list) return;
  const shown = habits.slice(0, 5);
  list.innerHTML = shown.map(h => {
    const isDone = doneIds.includes(h.id);
    const streak = getHabitStreak(h.id);
    return `<div class="habits-today-item ${isDone ? 'done' : ''}" data-habit-id="${h.id}">
      <div class="habits-today-check ${isDone ? 'done' : ''}">${isDone ? '✓' : ''}</div>
      <span class="habits-today-name">${App.escHtml(h.name)}</span>
      ${streak > 0 ? `<span class="habits-today-streak">🔥${streak}</span>` : ''}
    </div>`;
  }).join('');

  // Click to toggle habit from dashboard
  list.querySelectorAll('.habits-today-item').forEach(row => {
    row.addEventListener('click', () => {
      const hid = row.dataset.habitId;
      toggleHabit(hid);
      renderDashHabitsToday();
    });
  });
}

function getHabitStreak(habitId) {
  let streak = 0;
  const d = new Date();
  for (let i = 0; i < 365; i++) {
    d.setDate(d.getDate() - (i === 0 ? 0 : 1));
    const ds = d.toISOString().slice(0, 10);
    if ((habitLog[ds] || []).includes(habitId)) streak++;
    else if (i > 0) break;
  }
  return streak;
}

// ── Dashboard Prayer Times ──
function renderDashPrayerTimes() {
  const prayerList = document.getElementById('dashPrayerList');
  if (!prayerList) return;

  const prayerTimes = JSON.parse(localStorage.getItem('prayerTimes') || 'null');
  const prayers = ['Fajr', 'Sunrise', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];
  const now = new Date();
  const nowMins = now.getHours() * 60 + now.getMinutes();

  if (!prayerTimes) {
    prayerList.innerHTML = '<div style="font-size:11px;color:rgba(255,255,255,0.4);padding:8px 0;">Set location in Prayers page</div>';
    return;
  }

  let nextPrayer = null;
  const rows = prayers.map(name => {
    const time = prayerTimes[name] || '--:--';
    const [hh, mm] = (time || '00:00').split(':').map(Number);
    const pMins = hh * 60 + mm;
    const isPast = nowMins > pMins;
    const isCurrent = !isPast && !nextPrayer;
    if (isCurrent) nextPrayer = { name, time, mins: pMins };
    return `<div class="prayer-dash-row ${isPast ? 'past' : ''} ${isCurrent ? 'active' : ''}">
      <span class="prayer-dash-dot" style="background:${isCurrent ? 'var(--accent3)' : isPast ? 'rgba(255,255,255,0.2)' : 'rgba(255,255,255,0.4)'}"></span>
      <span class="prayer-dash-name">${name}</span>
      ${isCurrent ? '<span class="prayer-now-badge">NOW</span>' : ''}
      <span class="prayer-dash-time">${time}</span>
    </div>`;
  }).join('');
  prayerList.innerHTML = rows;

  // Update next prayer countdown
  if (nextPrayer) {
    document.getElementById('dashNextPrayerName').textContent = nextPrayer.name;
    updatePrayerCountdown(nextPrayer.mins);
  }
}

function updatePrayerCountdown(targetMins) {
  const el = document.getElementById('dashNextPrayerTime');
  if (!el) return;
  const now = new Date();
  const nowMins = now.getHours() * 60 + now.getMinutes();
  const diffSecs = Math.max(0, (targetMins - nowMins) * 60 - now.getSeconds());
  const hh = String(Math.floor(diffSecs / 3600)).padStart(2, '0');
  const mm = String(Math.floor((diffSecs % 3600) / 60)).padStart(2, '0');
  const ss = String(diffSecs % 60).padStart(2, '0');
  el.textContent = `${hh}:${mm}:${ss}`;
}

// ── Dashboard Habit Heatmap ──
function renderDashHeatmap() {
  const container = document.getElementById('dashHabitHeatmap');
  if (!container) return;

  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const monthNames = ['January','February','March','April','May','June','July','August','September','October','November','December'];

  const titleEl = document.getElementById('heatmapTitle');
  if (titleEl) titleEl.textContent = `MONTHLY HABIT TRACKER — ${monthNames[month].toUpperCase()} ${year}`;

  const shownHabits = habits.slice(0, 8);
  let html = '';
  shownHabits.forEach(h => {
    html += '<div class="heatmap-row">';
    html += `<span class="heatmap-label">${App.escHtml(h.name)}</span>`;
    for (let d = 1; d <= daysInMonth; d++) {
      const ds = `${year}-${String(month+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
      const done = (habitLog[ds] || []).includes(h.id);
      html += `<div class="heatmap-cell ${done ? 'l4' : ''}" title="${ds}"></div>`;
    }
    html += '</div>';
  });
  container.innerHTML = html;
}

// ── Chart Tab Switcher ──
document.querySelectorAll('.chart-tab').forEach(tab => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.chart-tab').forEach(t => t.classList.remove('active'));
    tab.classList.add('active');
    const which = tab.dataset.chartTab;
    const fc = document.getElementById('focusChart');
    const sc = document.getElementById('sleepChart');
    const hc = document.getElementById('habitChart');
    if (fc) fc.classList.toggle('hidden', which !== 'focus');
    if (sc) sc.classList.toggle('hidden', which !== 'sleep');
    if (hc) hc.classList.toggle('hidden', which !== 'habits');
    // Redraw visible chart
    if (which === 'focus') drawFocusChart();
    else if (which === 'sleep') drawSleepChartDash();
    else if (which === 'habits') drawHabitChart();
  });
});

// ── Charts ──
function drawSmoothLineChart(canvas, dataPoints, opts = {}) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const W   = canvas.width  = canvas.parentElement.clientWidth - 28;
  const H   = canvas.height = opts.height || 110;
  ctx.clearRect(0,0,W,H);

  if (dataPoints.every(d => d.value === 0)) {
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.font = '11px Inter, sans-serif'; ctx.textAlign = 'center';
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
    ctx.fillStyle = 'rgba(255,255,255,0.2)'; ctx.font = '8px Inter, sans-serif'; ctx.textAlign = 'right';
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

  // Area fill — resolve from theme
  const accentRgb = App.accentRgb || '107,26,26';
  let areaColor = opts.areaColor || `rgba(${accentRgb},0.22)`;
  if (areaColor.startsWith('var(')) {
    const varName = areaColor.match(/var\(([^)]+)\)/)?.[1];
    if (varName) areaColor = getComputedStyle(document.documentElement).getPropertyValue(varName).trim() || `rgba(${accentRgb},0.22)`;
  }
  let lineColor = opts.lineColor || (App.currentAccent || '#6b1a1a');
  if (lineColor.startsWith('var(')) {
    const varName = lineColor.match(/var\(([^)]+)\)/)?.[1];
    if (varName) lineColor = getComputedStyle(document.documentElement).getPropertyValue(varName).trim() || (App.currentAccent || '#6b1a1a');
  }
  const grad = ctx.createLinearGradient(0, padT, 0, padT+chartH);
  grad.addColorStop(0, areaColor);
  grad.addColorStop(1, `rgba(${accentRgb},0.01)`);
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
  ctx.strokeStyle = lineColor;
  ctx.lineWidth   = 2;
  ctx.stroke();

  // Dots
  pts.forEach(p => {
    if (p.value > 0) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.isToday ? 4 : 3, 0, Math.PI*2);
      ctx.fillStyle = p.isToday ? '#fff' : lineColor;
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.font = '8px Inter, sans-serif'; ctx.textAlign = 'center';
      const vLabel = opts.formatVal ? opts.formatVal(p.value) : p.value.toFixed(1);
      ctx.fillText(vLabel, p.x, p.y - 6);
    }
    const goldC = getComputedStyle(document.documentElement).getPropertyValue('--gold').trim() || '#c49a3c';
    ctx.fillStyle = p.isToday ? goldC : 'rgba(255,255,255,0.3)';
    ctx.font = `${p.isToday ? '700 ' : ''}9px "DM Sans", sans-serif`; ctx.textAlign = 'center';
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
  const ac = App.currentAccent || (App.currentAccent || '#6b1a1a');
  const ar = App.accentRgb || '107,26,26';
  drawSmoothLineChart(document.getElementById('focusChart'), pts, { lineColor:ac, areaColor:`rgba(${ar},0.18)`, formatVal: v => v.toFixed(1)+'h', formatY: v => v.toFixed(0)+'h' });
}
function drawSleepChartDash() {
  const pts = getLast7Days(key => sleepData[key]?.hours || 0);
  drawSmoothLineChart(document.getElementById('sleepChart'), pts, { lineColor:'#7a5a8a', areaColor:'rgba(122,90,138,0.15)', formatVal: v => v.toFixed(1)+'h', formatY: v => v.toFixed(0)+'h', minMax: 10 });
}
function drawHabitChart() {
  const pts = getLast7Days(key => habits.length > 0 ? ((habitLog[key]||[]).length / habits.length)*100 : 0);
  drawSmoothLineChart(document.getElementById('habitChart'), pts, { lineColor:'#c4b5fd', areaColor:'rgba(196,181,253,0.15)', formatVal: v => Math.round(v)+'%', formatY: v => Math.round(v)+'%', minMax: 100 });
}
// drawSleepChartFull removed — replaced by renderSleepReport(range)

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
    const dayEvts = calEvents.filter(e => e.date === key);
    if(dayEvts.length>0) el.classList.add('has-events');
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
  // Calendar events
  const dayEvts = calEvents.filter(e => e.date === dateKey);
  dayEvts.forEach(ev => {
    const el = document.createElement('div'); el.className='cal-popup-task';
    el.style.borderLeftColor = ev.color || (App.currentAccent || '#6b1a1a');
    el.textContent = (ev.time ? formatTime12(ev.time) + ' — ' : '') + ev.title; content.appendChild(el);
  });
  // Tasks
  dayTasks.forEach(t => {
    const el = document.createElement('div'); el.className='cal-popup-task';
    el.textContent = t.title; content.appendChild(el);
  });
  if (focusData[dateKey]) {
    const fh = Math.floor(focusData[dateKey]/3600);
    const fm = Math.floor((focusData[dateKey]%3600)/60);
    const el = document.createElement('div'); el.className='cal-popup-task';
    el.style.borderLeftColor = App.currentAccent || '#6b1a1a';
    el.textContent = `Focus: ${fh}h ${fm}m`; content.appendChild(el);
  }
  if (dayEvts.length === 0 && dayTasks.length === 0 && !focusData[dateKey]) {
    const em = document.createElement('div'); em.className='cal-popup-empty';
    em.textContent = 'Nothing for this day.'; content.appendChild(em);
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


// ── Calendar Page ──
let calPageDate = new Date();          // month being viewed on Calendar page
let calSelectedDate = todayStr();      // currently selected day on Calendar page
let editingEventId = null;
const EVENT_COLORS = ['#6b1a1a','#5a8a5a','#c49a3c','#b94a4a','#7a5a8a','#a36a4a'];

function saveCalEvents() { localStorage.setItem('calendarEvents', JSON.stringify(calEvents)); }

function renderCalPage() {
  const grid = document.getElementById('calGrid');
  const title = document.getElementById('calMonthYear');
  if (!grid || !title) return;

  const year = calPageDate.getFullYear(), month = calPageDate.getMonth();
  title.textContent = calPageDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  grid.innerHTML = '';

  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const today = new Date();

  // Previous month filler days
  const prevMonthDays = new Date(year, month, 0).getDate();
  for (let i = firstDay - 1; i >= 0; i--) {
    const el = document.createElement('div');
    el.className = 'cal-day other-month';
    el.textContent = prevMonthDays - i;
    grid.appendChild(el);
  }

  // Current month days
  for (let d = 1; d <= daysInMonth; d++) {
    const dateObj = new Date(year, month, d);
    const key = dateObj.toISOString().slice(0, 10);
    const el = document.createElement('div');
    el.className = 'cal-day';
    el.textContent = d;

    if (dateObj.toDateString() === today.toDateString()) el.classList.add('today');
    if (key === calSelectedDate) el.classList.add('selected');

    // Event dot indicator
    const dayEvents = calEvents.filter(e => e.date === key);
    if (dayEvents.length > 0) {
      const dot = document.createElement('span');
      dot.className = 'event-dot';
      dot.style.background = dayEvents[0].color || 'var(--accent)';
      el.appendChild(dot);
    }

    el.addEventListener('click', () => {
      calSelectedDate = key;
      renderCalPage();
      renderCalEventList();
    });
    grid.appendChild(el);
  }

  // Next month filler days
  const totalCells = firstDay + daysInMonth;
  const remaining = totalCells % 7 === 0 ? 0 : 7 - (totalCells % 7);
  for (let i = 1; i <= remaining; i++) {
    const el = document.createElement('div');
    el.className = 'cal-day other-month';
    el.textContent = i;
    grid.appendChild(el);
  }

  renderCalEventList();
}

function renderCalEventList() {
  const list = document.getElementById('calEventList');
  const dayTitle = document.getElementById('calSelectedDayTitle');
  if (!list) return;

  const dateObj = new Date(calSelectedDate + 'T12:00:00');
  const isToday = calSelectedDate === todayStr();
  if (dayTitle) {
    dayTitle.textContent = isToday ? "Today's Events" : dateObj.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' });
  }

  const dayEvents = calEvents.filter(e => e.date === calSelectedDate).sort((a, b) => (a.time || '').localeCompare(b.time || ''));

  if (dayEvents.length === 0) {
    list.innerHTML = `
      <div class="empty-state" style="padding:40px 20px;">
        <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="var(--text3)" stroke-width="1.5"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
        <p>No events for this day</p>
        <span>Click "Add Event" to create one</span>
      </div>`;
    return;
  }

  list.innerHTML = dayEvents.map(e => `
    <div class="cal-event-item" data-id="${e.id}">
      <div class="cal-event-color" style="background:${e.color || (App.currentAccent || '#6b1a1a')};"></div>
      <div class="cal-event-info">
        <div class="cal-event-title">${e.title}</div>
        ${e.time ? `<div class="cal-event-time">${formatTime12(e.time)}</div>` : ''}
        ${e.desc ? `<div class="cal-event-desc">${e.desc}</div>` : ''}
      </div>
      <div class="cal-event-actions">
        <button class="cal-event-edit" title="Edit" onclick="openEditEvent('${e.id}')">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
        </button>
        <button class="cal-event-delete" title="Delete" onclick="deleteCalEvent('${e.id}')">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
        </button>
      </div>
    </div>
  `).join('');
}

// Open event modal for creating a new event
function openNewEvent() {
  editingEventId = null;
  document.getElementById('eventModalTitle').textContent = 'New Event';
  document.getElementById('eventTitle').value = '';
  document.getElementById('eventDate').value = calSelectedDate;
  document.getElementById('eventTime').value = '';
  document.getElementById('eventDesc').value = '';
  // Reset color selection
  document.querySelectorAll('#eventColorPicker .event-color-swatch').forEach((s, i) => {
    s.classList.toggle('active', i === 0);
  });
  document.getElementById('eventModal').classList.remove('hidden');
  document.getElementById('eventTitle').focus();
}

// Open event modal for editing an existing event
function openEditEvent(id) {
  const ev = calEvents.find(e => e.id === id);
  if (!ev) return;
  editingEventId = id;
  document.getElementById('eventModalTitle').textContent = 'Edit Event';
  document.getElementById('eventTitle').value = ev.title;
  document.getElementById('eventDate').value = ev.date;
  document.getElementById('eventTime').value = ev.time || '';
  document.getElementById('eventDesc').value = ev.desc || '';
  document.querySelectorAll('#eventColorPicker .event-color-swatch').forEach(s => {
    s.classList.toggle('active', s.dataset.color === (ev.color || (App.currentAccent || '#6b1a1a')));
  });
  document.getElementById('eventModal').classList.remove('hidden');
  document.getElementById('eventTitle').focus();
}
window.openEditEvent = openEditEvent;

function closeEventModal() {
  document.getElementById('eventModal').classList.add('hidden');
  editingEventId = null;
}

function saveCalEvent() {
  const title = document.getElementById('eventTitle').value.trim();
  const date = document.getElementById('eventDate').value;
  const time = document.getElementById('eventTime').value;
  const desc = document.getElementById('eventDesc').value.trim();
  const colorEl = document.querySelector('#eventColorPicker .event-color-swatch.active');
  const color = colorEl ? colorEl.dataset.color : (App.currentAccent || '#6b1a1a');

  if (!title) { document.getElementById('eventTitle').focus(); return; }
  if (!date) { document.getElementById('eventDate').focus(); return; }

  if (editingEventId) {
    const idx = calEvents.findIndex(e => e.id === editingEventId);
    if (idx !== -1) {
      calEvents[idx] = { ...calEvents[idx], title, date, time, color, desc };
    }
  } else {
    calEvents.push({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), title, date, time, color, desc });
  }

  saveCalEvents();
  closeEventModal();
  renderCalPage();
  // Also update dashboard if it was rendered
  if (document.getElementById('page-dashboard').classList.contains('active')) updateDashboard();
}

function deleteCalEvent(id) {
  calEvents = calEvents.filter(e => e.id !== id);
  saveCalEvents();
  renderCalPage();
}
window.deleteCalEvent = deleteCalEvent;

// Color swatch picker
const eventColorPicker = document.getElementById('eventColorPicker');
if (eventColorPicker) {
  eventColorPicker.addEventListener('click', e => {
    const swatch = e.target.closest('.event-color-swatch');
    if (!swatch) return;
    eventColorPicker.querySelectorAll('.event-color-swatch').forEach(s => s.classList.remove('active'));
    swatch.classList.add('active');
  });
}

// Calendar page button wiring
const addEventBtn = document.getElementById('addEventBtn');
if (addEventBtn) addEventBtn.addEventListener('click', () => openNewEvent());

const calPrevMonth = document.getElementById('calPrevMonth');
if (calPrevMonth) calPrevMonth.addEventListener('click', () => { calPageDate.setMonth(calPageDate.getMonth() - 1); renderCalPage(); });

const calNextMonth = document.getElementById('calNextMonth');
if (calNextMonth) calNextMonth.addEventListener('click', () => { calPageDate.setMonth(calPageDate.getMonth() + 1); renderCalPage(); });

// Event modal buttons
const closeEventModalBtn = document.getElementById('closeEventModal');
if (closeEventModalBtn) closeEventModalBtn.addEventListener('click', closeEventModal);
const cancelEventModalBtn = document.getElementById('cancelEventModal');
if (cancelEventModalBtn) cancelEventModalBtn.addEventListener('click', closeEventModal);
const saveEventBtn = document.getElementById('saveEvent');
if (saveEventBtn) saveEventBtn.addEventListener('click', saveCalEvent);

// Close event modal on overlay click
const eventModalOverlay = document.getElementById('eventModal');
if (eventModalOverlay) eventModalOverlay.addEventListener('click', e => { if (e.target === eventModalOverlay) closeEventModal(); });

// ── Confetti ──
function launchConfetti() {
  const canvas=document.getElementById('confettiCanvas');if(!canvas)return;
  const ctx=canvas.getContext('2d');canvas.width=window.innerWidth;canvas.height=window.innerHeight;
  const colors=['#16a34a','#c4b5fd','#ffffff','#fbbf24','#34d399'];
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
// (habitFolders, selectedFolderColor, editingFolderId, habitCollapsed declared at top to avoid TDZ)

function saveHabitFolders() { localStorage.setItem('habitFolders', JSON.stringify(habitFolders)); }
function saveHabitCollapsed() { localStorage.setItem('habitCollapsed', JSON.stringify(habitCollapsed)); }

function renderHabits() {
  const folderList = document.getElementById('habitFolderList');
  const empty = document.getElementById('habitEmpty');
  const allList = document.getElementById('habitAllList');
  const today = todayStr();
  if (!folderList) return;
  folderList.innerHTML = '';
  if (allList) allList.innerHTML = '';

  if (habits.length === 0) { empty.classList.remove('hidden'); updateHabitSummary(); return; }
  empty.classList.add('hidden');

  // Group habits by folder
  const grouped = {};
  habitFolders.forEach(f => { grouped[f.id] = []; });
  grouped['ungrouped'] = [];
  habits.forEach(h => {
    const fid = h.folder || 'ungrouped';
    if (!grouped[fid]) grouped[fid] = [];
    grouped[fid].push(h);
  });

  // Render folders
  habitFolders.forEach(folder => {
    if (grouped[folder.id].length === 0) return;
    renderHabitGroup(folderList, folder.id, folder.name, folder.color, grouped[folder.id], today);
  });
  // Ungrouped
  if (grouped['ungrouped'].length > 0) {
    renderHabitGroup(folderList, 'ungrouped', 'Ungrouped', 'var(--text3)', grouped['ungrouped'], today);
  }

  // Progress tab
  if (allList) {
    habits.forEach(habit => {
      const last7 = getLast7Pct(habit.id);
      const streak = getHabitStreak(habit.id);
      const allCard = document.createElement('div');
      allCard.className = 'habit-all-card';
      allCard.innerHTML = `
        <div class="habit-emoji-sm" style="background:${habit.color}18;color:${habit.color}">${habit.icon || 'H'}</div>
        <div class="habit-bars">
          <div class="habit-bar-label">
            <span>${escHtml(habit.name)}</span>
            <span class="habit-pct">${Math.round(last7 * 100)}% <span style="color:var(--text3);font-weight:400;">(7d)</span></span>
          </div>
          <div class="habit-bar-track"><div class="habit-bar-fill" style="width:${last7 * 100}%;background:${habit.color}"></div></div>
          <div class="habit-streak-line">
            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="${habit.color}" stroke-width="2"><path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"/></svg>
            <span>${streak} day streak</span>
          </div>
        </div>
      `;
      allList.appendChild(allCard);
    });
  }

  updateHabitSummary();
}

function renderHabitGroup(container, folderId, folderName, folderColor, habitsInGroup, today) {
  const section = document.createElement('div');
  section.className = 'habit-folder-section';
  const isCollapsed = habitCollapsed[folderId] || false;

  // Folder header
  const doneInGroup = habitsInGroup.filter(h => (habitLog[today] || []).includes(h.id)).length;
  const header = document.createElement('div');
  header.className = 'habit-folder-header';
  header.innerHTML = `
    <div class="habit-folder-left">
      <svg class="habit-folder-chevron${isCollapsed ? ' collapsed' : ''}" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="6 9 12 15 18 9"/></svg>
      <div class="habit-folder-dot" style="background:${folderColor};"></div>
      <span class="habit-folder-name">${escHtml(folderName)}</span>
      <span class="habit-folder-count">${doneInGroup}/${habitsInGroup.length}</span>
    </div>
    ${folderId !== 'ungrouped' ? `<div class="habit-folder-actions">
      <button class="habit-folder-action-btn edit" title="Edit folder">
        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
      </button>
      <button class="habit-folder-action-btn delete" title="Delete folder">
        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
      </button>
    </div>` : ''}
  `;
  header.querySelector('.habit-folder-left').addEventListener('click', () => {
    habitCollapsed[folderId] = !habitCollapsed[folderId];
    saveHabitCollapsed();
    renderHabits();
  });
  if (folderId !== 'ungrouped') {
    const editBtn = header.querySelector('.habit-folder-action-btn.edit');
    if (editBtn) editBtn.addEventListener('click', e => { e.stopPropagation(); openEditFolder(folderId); });
    const delBtn = header.querySelector('.habit-folder-action-btn.delete');
    if (delBtn) delBtn.addEventListener('click', e => { e.stopPropagation(); deleteFolder(folderId); });
  }
  section.appendChild(header);

  // Habits in group
  if (!isCollapsed) {
    const list = document.createElement('div');
    list.className = 'habit-list';
    habitsInGroup.forEach(habit => {
      const completed = (habitLog[today] || []).includes(habit.id);
      const streak = getHabitStreak(habit.id);
      const card = document.createElement('div');
      card.className = `habit-card${completed ? ' completed' : ''}`;
      card.innerHTML = `
        <div class="habit-emoji" style="background:${habit.color}18;color:${habit.color}">${habit.icon || 'H'}</div>
        <div class="habit-info">
          <div class="habit-name">${escHtml(habit.name)}</div>
          <div class="habit-streak">
            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"/></svg>
            <span>${streak}</span> day streak
          </div>
        </div>
        <div class="habit-actions">
          <button class="habit-action-btn edit" title="Edit">
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
          </button>
          <button class="habit-action-btn delete" title="Delete">
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
          </button>
        </div>
        <div class="habit-check">${completed ? '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3"><polyline points="20 6 9 17 4 12"/></svg>' : ''}</div>
      `;
      card.querySelector('.habit-check').addEventListener('click', () => toggleHabit(habit.id));
      card.querySelector('.habit-action-btn.edit').addEventListener('click', () => openEditHabit(habit.id));
      card.querySelector('.habit-action-btn.delete').addEventListener('click', () => confirmDeleteHabit(habit.id, habit.name));
      list.appendChild(card);
    });
    section.appendChild(list);
  }

  container.appendChild(section);
}

function updateHabitSummary() {
  const today = todayStr();
  const done = (habitLog[today] || []).length;
  const total = habits.length;
  const pct = total > 0 ? Math.round((done / total) * 100) : 0;
  const countEl = document.getElementById('habitDoneCount');
  const pctEl = document.getElementById('habitDonePct');
  const fillEl = document.getElementById('habitProgressFill');
  if (countEl) countEl.textContent = `${done}/${total}`;
  if (pctEl) pctEl.textContent = `${pct}%`;
  if (fillEl) fillEl.style.width = `${pct}%`;
}

function toggleHabit(id) {
  const today = todayStr();
  if (!habitLog[today]) habitLog[today] = [];
  const idx = habitLog[today].indexOf(id);
  if (idx === -1) { habitLog[today].push(id); launchConfetti(); }
  else habitLog[today].splice(idx, 1);
  saveHabitLog(); renderHabits(); updateDashboard();
}

function confirmDeleteHabit(id, name) {
  const confirmed = confirm(`Delete "${name}"? This cannot be undone.`);
  if (confirmed) { habits = habits.filter(h => h.id !== id); saveHabits(); renderHabits(); updateDashboard(); showToast('Habit deleted', 'success'); }
}

function openEditHabit(id) {
  const h = habits.find(h => h.id === id); if (!h) return;
  editingHabitId = id;
  document.getElementById('habitModalTitle').textContent = 'Edit Habit';
  document.getElementById('habitName').value = h.name;
  document.getElementById('habitIcon').value = h.icon || '';
  selectedHabitColor = h.color || HABIT_COLORS[0];
  renderHabitSwatches();
  populateHabitFolderSelect(h.folder || '');
  document.getElementById('habitModal').classList.remove('hidden');
  document.getElementById('habitName').focus();
}

function getHabitStreak(id) {
  let streak = 0; const d = new Date();
  while (true) { const k = d.toISOString().slice(0, 10); if ((habitLog[k] || []).includes(id)) { streak++; d.setDate(d.getDate() - 1); } else break; }
  return streak;
}

function getLast7Pct(id) {
  let done = 0;
  for (let i = 0; i < 7; i++) { const d = new Date(); d.setDate(d.getDate() - i); if ((habitLog[d.toISOString().slice(0, 10)] || []).includes(id)) done++; }
  return done / 7;
}

function renderHabitSwatches() {
  const wrap = document.getElementById('habitColorSwatches'); wrap.innerHTML = '';
  HABIT_COLORS.forEach(c => {
    const s = document.createElement('div'); s.className = 'swatch' + (c === selectedHabitColor ? ' selected' : ''); s.style.background = c;
    s.addEventListener('click', () => { selectedHabitColor = c; document.querySelectorAll('#habitColorSwatches .swatch').forEach(sw => sw.classList.remove('selected')); s.classList.add('selected'); });
    wrap.appendChild(s);
  });
}

function populateHabitFolderSelect(selected) {
  const sel = document.getElementById('habitFolderSelect');
  if (!sel) return;
  sel.innerHTML = '<option value="">Ungrouped</option>';
  habitFolders.forEach(f => {
    sel.innerHTML += `<option value="${f.id}"${f.id === selected ? ' selected' : ''}>${escHtml(f.name)}</option>`;
  });
}

// Habit modal wiring
document.getElementById('openHabitModal').addEventListener('click', () => {
  editingHabitId = null;
  document.getElementById('habitModalTitle').textContent = 'New Habit';
  selectedHabitColor = HABIT_COLORS[0];
  document.getElementById('habitName').value = '';
  document.getElementById('habitIcon').value = '';
  renderHabitSwatches();
  populateHabitFolderSelect('');
  document.getElementById('habitModal').classList.remove('hidden');
  document.getElementById('habitName').focus();
});
function hideHabitModal() { document.getElementById('habitModal').classList.add('hidden'); editingHabitId = null; }
document.getElementById('closeHabitModal').addEventListener('click', hideHabitModal);
document.getElementById('cancelHabitModal').addEventListener('click', hideHabitModal);
document.getElementById('habitModal').addEventListener('click', e => { if (e.target === document.getElementById('habitModal')) hideHabitModal(); });
document.getElementById('saveHabit').addEventListener('click', () => {
  const name = document.getElementById('habitName').value.trim();
  if (!name) { document.getElementById('habitName').focus(); return; }
  const folder = document.getElementById('habitFolderSelect').value || '';
  if (editingHabitId) {
    const idx = habits.findIndex(h => h.id === editingHabitId);
    if (idx !== -1) habits[idx] = { ...habits[idx], name, icon: document.getElementById('habitIcon').value.trim() || habits[idx].icon || 'H', color: selectedHabitColor, folder };
  } else {
    habits.push({ id: Date.now().toString(), name, icon: document.getElementById('habitIcon').value.trim() || 'H', color: selectedHabitColor, folder, created: new Date().toISOString() });
  }
  saveHabits(); hideHabitModal(); renderHabits(); updateDashboard(); showToast('Habit saved', 'success');
});
document.getElementById('habitName').addEventListener('keydown', e => { if (e.key === 'Enter') document.getElementById('saveHabit').click(); });

// Folder modal wiring
function renderFolderSwatches() {
  const wrap = document.getElementById('habitFolderColorSwatches'); if (!wrap) return; wrap.innerHTML = '';
  HABIT_COLORS.forEach(c => {
    const s = document.createElement('div'); s.className = 'swatch' + (c === selectedFolderColor ? ' selected' : ''); s.style.background = c;
    s.addEventListener('click', () => { selectedFolderColor = c; document.querySelectorAll('#habitFolderColorSwatches .swatch').forEach(sw => sw.classList.remove('selected')); s.classList.add('selected'); });
    wrap.appendChild(s);
  });
}
document.getElementById('newHabitFolder').addEventListener('click', () => {
  editingFolderId = null;
  document.getElementById('habitFolderModalTitle').textContent = 'New Folder';
  document.getElementById('habitFolderName').value = '';
  selectedFolderColor = App.currentAccent || '#6b1a1a';
  renderFolderSwatches();
  document.getElementById('habitFolderModal').classList.remove('hidden');
  document.getElementById('habitFolderName').focus();
});
function openEditFolder(id) {
  const f = habitFolders.find(f => f.id === id); if (!f) return;
  editingFolderId = id;
  document.getElementById('habitFolderModalTitle').textContent = 'Edit Folder';
  document.getElementById('habitFolderName').value = f.name;
  selectedFolderColor = f.color || (App.currentAccent || '#6b1a1a');
  renderFolderSwatches();
  document.getElementById('habitFolderModal').classList.remove('hidden');
  document.getElementById('habitFolderName').focus();
}
function deleteFolder(id) {
  if (!confirm('Delete this folder? Habits inside will move to Ungrouped.')) return;
  habitFolders = habitFolders.filter(f => f.id !== id);
  habits.forEach(h => { if (h.folder === id) h.folder = ''; });
  saveHabitFolders(); saveHabits(); renderHabits(); showToast('Folder deleted', 'success');
}
function hideHabitFolderModal() { document.getElementById('habitFolderModal').classList.add('hidden'); editingFolderId = null; }
document.getElementById('closeHabitFolderModal').addEventListener('click', hideHabitFolderModal);
document.getElementById('cancelHabitFolderModal').addEventListener('click', hideHabitFolderModal);
document.getElementById('habitFolderModal').addEventListener('click', e => { if (e.target === document.getElementById('habitFolderModal')) hideHabitFolderModal(); });
document.getElementById('saveHabitFolder').addEventListener('click', () => {
  const name = document.getElementById('habitFolderName').value.trim();
  if (!name) { document.getElementById('habitFolderName').focus(); return; }
  if (editingFolderId) {
    const idx = habitFolders.findIndex(f => f.id === editingFolderId);
    if (idx !== -1) habitFolders[idx] = { ...habitFolders[idx], name, color: selectedFolderColor };
  } else {
    habitFolders.push({ id: Date.now().toString(), name, color: selectedFolderColor });
  }
  saveHabitFolders(); hideHabitFolderModal(); renderHabits(); showToast('Folder saved', 'success');
});
document.getElementById('habitFolderName').addEventListener('keydown', e => { if (e.key === 'Enter') document.getElementById('saveHabitFolder').click(); });

// Habit tab switching
document.querySelectorAll('.habit-tab').forEach(tab => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.habit-tab').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.habit-tab-panel').forEach(p => p.classList.remove('active'));
    tab.classList.add('active');
    const panel = document.getElementById('habitTab' + tab.dataset.tab.charAt(0).toUpperCase() + tab.dataset.tab.slice(1));
    if (panel) panel.classList.add('active');
    if (tab.dataset.tab === 'reports') renderHabitReport('week');
  });
});

// Habit report tab switching
document.querySelectorAll('.habit-report-tab').forEach(tab => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.habit-report-tab').forEach(t => t.classList.remove('active'));
    tab.classList.add('active');
    renderHabitReport(tab.dataset.range);
  });
});

// Habit Reports
function renderHabitReport(range) {
  const container = document.getElementById('habitReportContent');
  if (!container) return;
  container.innerHTML = '';

  if (habits.length === 0) { container.innerHTML = '<div class="empty-state" style="padding:40px;"><p>No habits to report on.</p></div>'; return; }

  let days = 7;
  if (range === 'month') days = 30;
  else if (range === '3month') days = 90;
  else if (range === '6month') days = 180;
  else if (range === 'year') days = 365;

  // Collect date keys
  const dateKeys = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(); d.setDate(d.getDate() - i);
    dateKeys.push(d.toISOString().slice(0, 10));
  }

  // Overall stats
  let totalChecks = 0, totalPossible = habits.length * days;
  dateKeys.forEach(k => { totalChecks += (habitLog[k] || []).filter(id => habits.some(h => h.id === id)).length; });
  const overallPct = totalPossible > 0 ? Math.round((totalChecks / totalPossible) * 100) : 0;

  // Best streak per habit
  const bestStreaks = habits.map(h => ({ name: h.name, color: h.color, streak: getHabitStreak(h.id) })).sort((a, b) => b.streak - a.streak);

  // Stats cards row
  const statsHtml = `
    <div class="habit-report-stats">
      <div class="habit-report-stat-card">
        <div class="habit-report-stat-value">${overallPct}%</div>
        <div class="habit-report-stat-label">Completion Rate</div>
      </div>
      <div class="habit-report-stat-card">
        <div class="habit-report-stat-value">${totalChecks}</div>
        <div class="habit-report-stat-label">Total Check-ins</div>
      </div>
      <div class="habit-report-stat-card">
        <div class="habit-report-stat-value">${bestStreaks.length > 0 ? bestStreaks[0].streak + 'd' : '0'}</div>
        <div class="habit-report-stat-label">Best Streak</div>
      </div>
      <div class="habit-report-stat-card">
        <div class="habit-report-stat-value">${habits.length}</div>
        <div class="habit-report-stat-label">Active Habits</div>
      </div>
    </div>
  `;

  if (range === 'week') {
    // Weekly grid: 7 days x all habits
    let gridHtml = '<div class="habit-week-grid">';
    gridHtml += '<div class="habit-week-header"><span></span>';
    dateKeys.forEach(k => {
      const d = new Date(k + 'T12:00:00');
      gridHtml += `<span>${d.toLocaleDateString('en-US', { weekday: 'short' }).slice(0, 2)}<br/>${d.getDate()}</span>`;
    });
    gridHtml += '</div>';
    habits.forEach(h => {
      gridHtml += `<div class="habit-week-row"><span class="habit-week-name" title="${escHtml(h.name)}">${escHtml(h.name)}</span>`;
      dateKeys.forEach(k => {
        const done = (habitLog[k] || []).includes(h.id);
        gridHtml += `<span class="habit-week-cell${done ? ' done' : ''}" style="${done ? 'background:' + h.color + ';' : ''}"></span>`;
      });
      gridHtml += '</div>';
    });
    gridHtml += '</div>';
    container.innerHTML = statsHtml + gridHtml;
  } else if (range === 'month') {
    // Monthly heatmap: calendar-like grid
    let html = statsHtml + '<div class="habit-heatmap">';
    html += '<div class="habit-heatmap-label">Daily completion rate</div>';
    html += '<div class="habit-heatmap-grid">';
    dateKeys.forEach(k => {
      const done = (habitLog[k] || []).filter(id => habits.some(h => h.id === id)).length;
      const pct = habits.length > 0 ? done / habits.length : 0;
      const opacity = Math.max(0.1, pct);
      const d = new Date(k + 'T12:00:00');
      html += `<div class="habit-heatmap-cell" title="${d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}: ${Math.round(pct * 100)}%" style="background:var(--accent);opacity:${opacity};"></div>`;
    });
    html += '</div></div>';
    // Per-habit bar
    html += '<div class="habit-report-per-habit">';
    habits.forEach(h => {
      let done = 0;
      dateKeys.forEach(k => { if ((habitLog[k] || []).includes(h.id)) done++; });
      const p = Math.round((done / days) * 100);
      html += `<div class="habit-all-card"><div class="habit-emoji-sm" style="background:${h.color}18;color:${h.color}">${h.icon || 'H'}</div><div class="habit-bars"><div class="habit-bar-label"><span>${escHtml(h.name)}</span><span class="habit-pct">${p}%</span></div><div class="habit-bar-track"><div class="habit-bar-fill" style="width:${p}%;background:${h.color}"></div></div></div></div>`;
    });
    html += '</div>';
    container.innerHTML = html;
  } else {
    // 3m, 6m, year: summary stats + per-habit bars
    let html = statsHtml;
    html += '<div class="habit-report-per-habit">';
    habits.forEach(h => {
      let done = 0;
      dateKeys.forEach(k => { if ((habitLog[k] || []).includes(h.id)) done++; });
      const p = Math.round((done / days) * 100);
      html += `<div class="habit-all-card"><div class="habit-emoji-sm" style="background:${h.color}18;color:${h.color}">${h.icon || 'H'}</div><div class="habit-bars"><div class="habit-bar-label"><span>${escHtml(h.name)}</span><span class="habit-pct">${p}% (${done}/${days} days)</span></div><div class="habit-bar-track"><div class="habit-bar-fill" style="width:${p}%;background:${h.color}"></div></div></div></div>`;
    });
    html += '</div>';
    container.innerHTML = html;
  }
}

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
function renderFocusReport(range) {
  const content = document.getElementById('focusReportContent');
  const statsEl = document.getElementById('focusReportStats');
  const logEl = document.getElementById('focusSessionLog');
  if (!content) return;

  let days = [];
  if (range === 'week') {
    for (let i = 6; i >= 0; i--) { const d = new Date(); d.setDate(d.getDate() - i); const key = d.toISOString().slice(0, 10); days.push({ label: d.toLocaleDateString('en-US', { weekday: 'short' }), key, secs: focusData[key] || 0 }); }
  } else if (range === 'month') {
    for (let i = 29; i >= 0; i--) { const d = new Date(); d.setDate(d.getDate() - i); const key = d.toISOString().slice(0, 10); days.push({ label: d.getDate().toString(), key, secs: focusData[key] || 0 }); }
  } else {
    // Yearly: monthly buckets
    for (let i = 11; i >= 0; i--) {
      const d = new Date(); d.setMonth(d.getMonth() - i);
      const m = d.getMonth(), y = d.getFullYear();
      const label = d.toLocaleDateString('en-US', { month: 'short' });
      let totalSecs = 0;
      Object.keys(focusData).forEach(k => { const dd = new Date(k + 'T12:00:00'); if (dd.getMonth() === m && dd.getFullYear() === y) totalSecs += focusData[k]; });
      days.push({ label, key: `${y}-${String(m + 1).padStart(2, '0')}`, secs: totalSecs });
    }
  }

  const maxSecs = Math.max(...days.map(d => d.secs), 1);
  let barsHtml = '<div class="focus-week-list">';
  days.forEach(d => {
    const h = Math.floor(d.secs / 3600), m = Math.floor((d.secs % 3600) / 60);
    barsHtml += `<div class="focus-week-item"><div class="focus-week-day">${d.label}</div><div class="focus-week-bar-wrap"><div class="focus-week-bar" style="width:${(d.secs / maxSecs) * 100}%"></div></div><div class="focus-week-val">${h}h ${m}m</div></div>`;
  });
  barsHtml += '</div>';
  content.innerHTML = barsHtml;

  // Stats
  const totalSecs = days.reduce((s, d) => s + d.secs, 0);
  const activeDays = days.filter(d => d.secs > 0).length;
  const avgSecs = activeDays > 0 ? Math.round(totalSecs / activeDays) : 0;
  const bestDay = days.reduce((best, d) => d.secs > best.secs ? d : best, { secs: 0 });
  if (statsEl) {
    statsEl.innerHTML = `
      <div class="focus-stat-mini"><span class="focus-stat-mini-val">${Math.floor(totalSecs / 3600)}h ${Math.floor((totalSecs % 3600) / 60)}m</span><span class="focus-stat-mini-label">Total</span></div>
      <div class="focus-stat-mini"><span class="focus-stat-mini-val">${Math.floor(avgSecs / 3600)}h ${Math.floor((avgSecs % 3600) / 60)}m</span><span class="focus-stat-mini-label">Avg/day</span></div>
      <div class="focus-stat-mini"><span class="focus-stat-mini-val">${activeDays}</span><span class="focus-stat-mini-label">Active days</span></div>
      <div class="focus-stat-mini"><span class="focus-stat-mini-val">${bestDay.label || '--'}</span><span class="focus-stat-mini-label">Best day</span></div>
    `;
  }

  // Session log
  if (logEl) {
    const recent = focusSessions.slice().reverse().slice(0, 15);
    if (recent.length === 0) {
      logEl.innerHTML = '<div style="font-size:11px;color:var(--text3);padding:8px 0;">No sessions logged yet</div>';
    } else {
      logEl.innerHTML = recent.map(s => {
        const h = Math.floor(s.duration / 3600), m = Math.floor((s.duration % 3600) / 60);
        const dateLabel = new Date(s.date + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
        return `<div class="focus-session-item"><div class="focus-session-label-text">${escHtml(s.label)}</div><div class="focus-session-meta"><span>${dateLabel}</span><span>${h}h ${m}m</span></div></div>`;
      }).join('');
    }
  }

  updateFocusTodayLabel();
}

// Backwards compat alias
function renderFocusWeek() { renderFocusReport('week'); }

let focusPaused = false;

document.getElementById('focusStart').addEventListener('click',()=>{
  if(focusStartTime!==null)return;
  focusPaused=false;
  focusStartTime=Date.now();
  document.getElementById('focusStart').classList.add('hidden');
  document.getElementById('focusBtnsRow').classList.remove('hidden');
  document.getElementById('focusPause').textContent='Pause';
  document.getElementById('focusStatus').textContent='In the zone';
  document.getElementById('focusRingWrap').classList.add('running');
  focusInterval=setInterval(()=>{updateFocusDisplay();updateFloatTimer();},500);
});

document.getElementById('focusPause').addEventListener('click',()=>{
  if(focusStartTime===null && !focusPaused) return;
  if(!focusPaused){
    focusAccumulated=getFocusElapsed();
    focusStartTime=null;
    clearInterval(focusInterval);focusInterval=null;
    focusPaused=true;
    document.getElementById('focusPause').textContent='Resume';
    document.getElementById('focusStatus').textContent='Paused';
    document.getElementById('focusRingWrap').classList.remove('running');
    updateFloatTimer();
  } else {
    focusStartTime=Date.now();
    focusPaused=false;
    document.getElementById('focusPause').textContent='Pause';
    document.getElementById('focusStatus').textContent='Back in the zone';
    document.getElementById('focusRingWrap').classList.add('running');
    focusInterval=setInterval(()=>{updateFocusDisplay();updateFloatTimer();},500);
  }
});

// (focusSessions declared at top to avoid TDZ)
function saveFocusSessions() { localStorage.setItem('focusSessions', JSON.stringify(focusSessions)); }

document.getElementById('focusStop').addEventListener('click',()=>{
  const elapsed=getFocusElapsed();
  clearInterval(focusInterval);focusInterval=null;
  focusStartTime=null;focusAccumulated=0;focusPaused=false;
  document.getElementById('focusBtnsRow').classList.add('hidden');
  document.getElementById('focusStart').classList.remove('hidden');
  document.getElementById('focusStatus').textContent='Session saved';
  document.getElementById('focusRingWrap').classList.remove('running');
  document.getElementById('floatTimer').classList.add('hidden');
  if (ipcRenderer) ipcRenderer.send('destroy-float-window');
  setTimeout(()=>document.getElementById('focusStatus').textContent='Ready to focus',2500);
  if(elapsed>0){
    const today=todayStr();
    focusData[today]=(focusData[today]||0)+elapsed;
    const label = document.getElementById('focusSessionLabel').value.trim() || 'Focus session';
    focusSessions.push({ date: today, duration: elapsed, label, timestamp: Date.now() });
    saveFocusSessions();
    document.getElementById('focusSessionLabel').value = '';
    updateFocusDisplay();
    updateFocusTodayLabel();
    saveFocusData();renderFocusReport('week');updateDashboard();
    showToast('Focus session saved','success');
  }
});

// Restart — reset timer without saving
document.getElementById('focusRestart').addEventListener('click',()=>{
  clearInterval(focusInterval);focusInterval=null;
  focusStartTime=null;focusAccumulated=0;focusPaused=false;
  document.getElementById('focusBtnsRow').classList.add('hidden');
  document.getElementById('focusStart').classList.remove('hidden');
  document.getElementById('focusStatus').textContent='Timer reset';
  document.getElementById('focusRingWrap').classList.remove('running');
  document.getElementById('focusDisplay').textContent='00:00:00';
  const ring=document.getElementById('focusRingFill');
  if(ring) ring.style.strokeDashoffset=534;
  document.getElementById('floatTimer').classList.add('hidden');
  if (ipcRenderer) ipcRenderer.send('destroy-float-window');
  setTimeout(()=>document.getElementById('focusStatus').textContent='Ready to focus',2000);
});

// Focus report tab switching
document.querySelectorAll('.focus-report-tab').forEach(tab => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.focus-report-tab').forEach(t => t.classList.remove('active'));
    tab.classList.add('active');
    renderFocusReport(tab.dataset.range);
  });
});

// ── Floating Mini Timer ──
function updateFloatTimer() {
  const total = getFocusElapsed();
  const h=Math.floor(total/3600), m=Math.floor((total%3600)/60), s=total%60;
  const timeStr=`${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;
  const el = document.getElementById('floatTimerDisplay');
  if (el) el.textContent = timeStr;
  if (ipcRenderer) ipcRenderer.send('update-float-timer', { time: timeStr, paused: focusPaused, totalSeconds: total });
}

// Float timer controls
const floatPauseBtn = document.getElementById('floatPauseBtn');
const floatStopBtn  = document.getElementById('floatStopBtn');
const floatExpandBtn = document.getElementById('floatExpandBtn');
const focusMiniBtn  = document.getElementById('focusMiniBtn');

if (floatPauseBtn) floatPauseBtn.addEventListener('click', () => document.getElementById('focusPause').click());
if (floatStopBtn)  floatStopBtn.addEventListener('click',  () => document.getElementById('focusStop').click());
if (floatExpandBtn) floatExpandBtn.addEventListener('click', () => { navigateTo('focus'); document.getElementById('floatTimer').classList.add('hidden'); });
if (focusMiniBtn) focusMiniBtn.addEventListener('click', () => {
  // Auto-start a focus session if none is active
  if (focusInterval === null && !focusPaused) {
    document.getElementById('focusStart').click();
  }
  if (ipcRenderer) {
    ipcRenderer.send('create-float-window');
    updateFloatTimer(); // send initial state immediately
  }
});

// Make float timer draggable
(function makeDraggable() {
  const ft = document.getElementById('floatTimer');
  if (!ft) return;
  let isDragging = false, startX, startY, origLeft, origBottom;
  ft.addEventListener('mousedown', e => {
    if (e.target.closest('.float-btn')) return;
    isDragging = true;
    startX = e.clientX; startY = e.clientY;
    const rect = ft.getBoundingClientRect();
    origLeft = rect.left;
    origBottom = window.innerHeight - rect.bottom;
    ft.style.cursor = 'grabbing';
    e.preventDefault();
  });
  document.addEventListener('mousemove', e => {
    if (!isDragging) return;
    const dx = e.clientX - startX;
    const dy = e.clientY - startY;
    ft.style.left = (origLeft + dx) + 'px';
    ft.style.right = 'auto';
    ft.style.bottom = (origBottom - dy) + 'px';
    ft.style.top = 'auto';
  });
  document.addEventListener('mouseup', () => { isDragging = false; ft.style.cursor = 'move'; });
})();

// Handle actions coming from the always-on-top float window
if (ipcRenderer) {
  ipcRenderer.on('float-action', (_, action) => {
    if (action === 'pause')  document.getElementById('focusPause').click();
    else if (action === 'stop')   document.getElementById('focusStop').click();
    else if (action === 'expand') navigateTo('focus');
  });
}

// ── Sleep ──
const sleepQuotes = [
  { text: '"And among His signs is your sleep by night and by day and your seeking of His bounty."', source: 'Quran 30:23' },
  { text: '"O Allah, in Your name I die and I live."', source: 'Hadith — Sahih Bukhari (before sleeping)' },
  { text: '"Sleep is the brother of death, and the people of Paradise do not sleep."', source: 'Hadith — Tabarani' },
  { text: '"The Prophet ﷺ used to sleep on his right side and place his right hand under his cheek."', source: 'Sahih Bukhari & Muslim' },
  { text: '"Whoever recites Ayat al-Kursi before sleeping, Allah sends a guardian until morning."', source: 'Sahih Bukhari' },
  { text: '"True silence is the rest of the mind, and is to the spirit what sleep is to the body."', source: 'William Penn' },
  { text: '"It is a common experience that a problem difficult at night is resolved in the morning after sleep."', source: 'John Steinbeck' },
  { text: '"Sleep is the golden chain that ties health and our bodies together."', source: 'Thomas Dekker' },
  { text: '"A good laugh and a long sleep are the best cures in the doctor\'s book."', source: 'Irish Proverb' },
  { text: '"The Prophet ﷺ disliked sleeping before Isha and talking after it."', source: 'Sahih Bukhari' },
];

function renderSleepQuote() {
  const el = document.getElementById('sleepQuoteText');
  const srcEl = document.getElementById('sleepQuoteSource');
  if (!el) return;
  const dayIdx = Math.floor(Date.now() / (1000 * 60 * 60 * 4)) % sleepQuotes.length;
  const q = sleepQuotes[dayIdx];
  el.textContent = q.text;
  srcEl.textContent = '— ' + q.source;
}

function getYesterday() { const d = new Date(); d.setDate(d.getDate() - 1); return d.toISOString().slice(0, 10); }

function getSleepColor(hours) {
  if (hours >= 7) return '#34d399';
  if (hours >= 5) return '#fbbf24';
  return '#f87171';
}

function getSleepQuality(avg) {
  if (avg >= 7.5) return { label: 'Great', color: '#34d399' };
  if (avg >= 7)   return { label: 'Good', color: '#4ade80' };
  if (avg >= 6)   return { label: 'Needs Improvement', color: '#fbbf24' };
  if (avg >= 5)   return { label: 'Poor', color: '#fb923c' };
  return { label: 'Critical', color: '#f87171' };
}

function updateSleepStats() {
  const vals = Object.values(sleepData).map(d => d.hours).filter(h => h > 0);
  const last = sleepData[todayStr()]?.hours || sleepData[getYesterday()]?.hours;

  // Last night
  const lastEl = document.getElementById('sleepLastNight');
  const lastBar = document.getElementById('sleepLastBar');
  if (lastEl) lastEl.textContent = last ? last.toFixed(1) : '—';
  if (lastBar && last) {
    const pct = Math.min((last / 10) * 100, 100);
    lastBar.style.width = pct + '%';
    lastBar.style.background = getSleepColor(last);
  }

  // 7-day average
  const last7 = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(); d.setDate(d.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    if (sleepData[key]?.hours) last7.push(sleepData[key].hours);
  }
  const avg = last7.length > 0 ? last7.reduce((s, h) => s + h, 0) / last7.length : 0;
  const avgEl = document.getElementById('sleepAvg');
  const avgBar = document.getElementById('sleepAvgBar');
  if (avgEl) avgEl.textContent = avg > 0 ? avg.toFixed(1) : '—';
  if (avgBar && avg > 0) {
    const pct = Math.min((avg / 10) * 100, 100);
    avgBar.style.width = pct + '%';
    avgBar.style.background = getSleepColor(avg);
  }

  // Quality
  const qEl = document.getElementById('sleepQuality');
  const qSub = document.getElementById('sleepQualitySub');
  if (avg > 0) {
    const q = getSleepQuality(avg);
    qEl.textContent = q.label;
    qEl.style.color = q.color;
    if (qSub) qSub.textContent = avg >= 7 ? 'Keep it up!' : 'Try for 7-9 hours';
  } else {
    qEl.textContent = '—';
    qEl.style.color = '';
    if (qSub) qSub.textContent = 'based on average';
  }
}

function renderSleepLog() {
  const list = document.getElementById('sleepLogList');
  if (!list) return;
  list.innerHTML = '';
  const entries = Object.entries(sleepData).sort((a, b) => b[0].localeCompare(a[0])).slice(0, 30);
  if (entries.length === 0) {
    const em = document.createElement('div'); em.className = 'empty-state';
    em.innerHTML = '<div class="empty-icon">☽</div><p>No sleep logged yet.</p><span>Click "+ Log Sleep" to start tracking.</span>';
    list.appendChild(em); return;
  }
  entries.forEach(([date, d]) => {
    const item = document.createElement('div'); item.className = 'sleep-log-item';
    const hoursClass = d.hours >= 7.5 ? 'good' : d.hours >= 6 ? 'ok' : 'poor';
    item.innerHTML = `
      <div class="sleep-log-date">${new Date(date + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</div>
      <div class="sleep-log-hours ${hoursClass}">${d.hours}h</div>
      <div class="sleep-log-times">${d.bedtime || '--'} → ${d.wakeTime || '--'}</div>
      ${d.notes ? `<div class="sleep-log-note">${escHtml(d.notes)}</div>` : '<div class="sleep-log-note"></div>'}
      <button class="sleep-log-delete" data-date="${date}">✕</button>
    `;
    item.querySelector('.sleep-log-delete').addEventListener('click', () => {
      delete sleepData[date]; saveSleepData(); renderSleepLog(); updateSleepStats();
    });
    list.appendChild(item);
  });
}

function renderSleepReport(range) {
  const chartEl = document.getElementById('sleepReportChart');
  const statsEl = document.getElementById('sleepReportStats');
  if (!chartEl) return;

  let days = [];
  if (range === 'week') {
    for (let i = 6; i >= 0; i--) {
      const d = new Date(); d.setDate(d.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      days.push({ label: d.toLocaleDateString('en-US', { weekday: 'short' }), key, hours: sleepData[key]?.hours || 0 });
    }
  } else if (range === 'month') {
    for (let i = 29; i >= 0; i--) {
      const d = new Date(); d.setDate(d.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      days.push({ label: d.getDate().toString(), key, hours: sleepData[key]?.hours || 0 });
    }
  } else {
    for (let i = 11; i >= 0; i--) {
      const d = new Date(); d.setMonth(d.getMonth() - i);
      const m = d.getMonth(), y = d.getFullYear();
      const label = d.toLocaleDateString('en-US', { month: 'short' });
      let totalHours = 0, count = 0;
      Object.entries(sleepData).forEach(([k, v]) => {
        const dd = new Date(k + 'T12:00:00');
        if (dd.getMonth() === m && dd.getFullYear() === y) { totalHours += v.hours; count++; }
      });
      days.push({ label, key: `${y}-${String(m + 1).padStart(2, '0')}`, hours: count > 0 ? totalHours / count : 0, count });
    }
  }

  const maxH = Math.max(...days.map(d => d.hours), 1);
  let barsHtml = '<div class="sleep-bar-chart">';
  days.forEach(d => {
    const pct = (d.hours / Math.max(maxH, 10)) * 100;
    const color = d.hours > 0 ? getSleepColor(d.hours) : 'var(--bg4)';
    barsHtml += `<div class="sleep-bar-col">
      <div class="sleep-bar-value">${d.hours > 0 ? d.hours.toFixed(1) : ''}</div>
      <div class="sleep-bar-track"><div class="sleep-bar-fill" style="height:${pct}%;background:${color}"></div></div>
      <div class="sleep-bar-label">${d.label}</div>
    </div>`;
  });
  barsHtml += '</div>';
  chartEl.innerHTML = barsHtml;

  // Stats
  const logged = days.filter(d => d.hours > 0);
  const totalH = logged.reduce((s, d) => s + d.hours, 0);
  const avgH = logged.length > 0 ? totalH / logged.length : 0;
  const best = logged.reduce((b, d) => d.hours > b.hours ? d : b, { hours: 0 });
  const worst = logged.length > 0 ? logged.reduce((w, d) => d.hours < w.hours ? d : w, { hours: 999 }) : { hours: 0 };

  if (statsEl) {
    statsEl.innerHTML = `
      <div class="sleep-report-stat"><span class="sleep-report-stat-val">${avgH > 0 ? avgH.toFixed(1) + 'h' : '--'}</span><span class="sleep-report-stat-label">Average</span></div>
      <div class="sleep-report-stat"><span class="sleep-report-stat-val">${best.hours > 0 ? best.hours.toFixed(1) + 'h' : '--'}</span><span class="sleep-report-stat-label">Best Night</span></div>
      <div class="sleep-report-stat"><span class="sleep-report-stat-val">${worst.hours < 999 ? worst.hours.toFixed(1) + 'h' : '--'}</span><span class="sleep-report-stat-label">Worst Night</span></div>
      <div class="sleep-report-stat"><span class="sleep-report-stat-val">${logged.length}</span><span class="sleep-report-stat-label">Nights Logged</span></div>
    `;
  }
}

// Sleep tab switching
document.querySelectorAll('.sleep-tab').forEach(tab => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.sleep-tab').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.sleep-tab-panel').forEach(p => p.classList.remove('active'));
    tab.classList.add('active');
    const panel = tab.dataset.tab === 'log' ? 'sleepTabLog' : 'sleepTabReports';
    document.getElementById(panel).classList.add('active');
    if (tab.dataset.tab === 'reports') renderSleepReport('week');
  });
});

// Sleep report range switching
document.querySelectorAll('.sleep-range-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.sleep-range-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    renderSleepReport(btn.dataset.range);
  });
});

// Modal handlers
document.getElementById('openSleepModal').addEventListener('click', () => {
  const now = new Date();
  document.getElementById('sleepDate').value = todayStr();
  document.getElementById('sleepBedtime').value = '23:00';
  document.getElementById('sleepWakeTime').value = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  document.getElementById('sleepNotes').value = '';
  document.getElementById('sleepModal').classList.remove('hidden');
});
function hideSleepModal() { document.getElementById('sleepModal').classList.add('hidden'); }
document.getElementById('closeSleepModal').addEventListener('click', hideSleepModal);
document.getElementById('cancelSleepModal').addEventListener('click', hideSleepModal);
document.getElementById('sleepModal').addEventListener('click', e => { if (e.target === document.getElementById('sleepModal')) hideSleepModal(); });
document.getElementById('saveSleep').addEventListener('click', () => {
  const date = document.getElementById('sleepDate').value;
  const bed = document.getElementById('sleepBedtime').value;
  const wake = document.getElementById('sleepWakeTime').value;
  if (!date || !bed || !wake) { showToast('Fill in all fields', 'error'); return; }
  const [bh, bm] = bed.split(':').map(Number);
  const [wh, wm] = wake.split(':').map(Number);
  let hours = (wh + wm / 60) - (bh + bm / 60);
  if (hours < 0) hours += 24;
  sleepData[date] = { bedtime: bed, wakeTime: wake, hours: parseFloat(hours.toFixed(1)), notes: document.getElementById('sleepNotes').value.trim() };
  saveSleepData(); hideSleepModal(); renderSleepLog(); updateSleepStats();
  showToast('Sleep logged', 'success');
});

// ── Settings ──
document.getElementById('openSettings').addEventListener('click',()=>{
  document.getElementById('iftarTimeInput').value=iftarTime;
  document.getElementById('waterTargetInput').value=waterTarget;
  document.getElementById('openaiKeyInput').value=localStorage.getItem('openaiKey')||'';
  // Populate Telegram fields
  const tgToken = document.getElementById('telegramBotToken');
  const tgChat  = document.getElementById('telegramChatId');
  const tgTime  = document.getElementById('telegramReminderTime');
  const tgOn    = document.getElementById('telegramEnabled');
  const tgLabel = document.getElementById('telegramStatusLabel');
  if (tgToken) tgToken.value = telegramSettings.botToken || '';
  if (tgChat)  tgChat.value  = telegramSettings.chatId || '';
  if (tgTime)  tgTime.value  = telegramSettings.reminderTime || '21:00';
  if (tgOn)    { tgOn.checked = telegramSettings.enabled || false; }
  if (tgLabel) tgLabel.textContent = telegramSettings.enabled ? 'On' : 'Off';
  document.getElementById('settingsModal').classList.remove('hidden');
});
function hideSettings(){document.getElementById('settingsModal').classList.add('hidden');}
document.getElementById('closeSettings').addEventListener('click',hideSettings);
document.getElementById('cancelSettings').addEventListener('click',hideSettings);
document.getElementById('settingsModal').addEventListener('click',e=>{if(e.target===document.getElementById('settingsModal'))hideSettings();});

// Toggle label sync
const tgEnabledCb = document.getElementById('telegramEnabled');
if (tgEnabledCb) tgEnabledCb.addEventListener('change', () => {
  const label = document.getElementById('telegramStatusLabel');
  if (label) label.textContent = tgEnabledCb.checked ? 'On' : 'Off';
});

document.getElementById('saveSettings').addEventListener('click',()=>{
  iftarTime=document.getElementById('iftarTimeInput').value;
  localStorage.setItem('iftarTime',iftarTime);
  waterTarget=parseInt(document.getElementById('waterTargetInput').value)||8;
  localStorage.setItem('waterTarget',String(waterTarget));
  const key=document.getElementById('openaiKeyInput').value.trim();
  if(key) localStorage.setItem('openaiKey',key);
  else localStorage.removeItem('openaiKey');
  // Save Telegram settings
  telegramSettings.botToken     = (document.getElementById('telegramBotToken')?.value || '').trim();
  telegramSettings.chatId       = (document.getElementById('telegramChatId')?.value || '').trim();
  telegramSettings.reminderTime = document.getElementById('telegramReminderTime')?.value || '21:00';
  telegramSettings.enabled      = document.getElementById('telegramEnabled')?.checked || false;
  saveTelegramSettings();
  // Restart or stop bot polling based on new settings
  stopTgPolling();
  if (telegramSettings.enabled) startTgPolling();
  hideSettings();updateIftarCountdown();
  showToast('Settings saved','success');
});

// ── Telegram Reminder Functions ──
function saveTelegramSettings() {
  localStorage.setItem('telegramSettings', JSON.stringify(telegramSettings));
}

async function sendTelegramMessage(text) {
  const { botToken, chatId } = telegramSettings;
  if (!botToken || !chatId) throw new Error('Bot token or chat ID missing');
  const url = `https://api.telegram.org/bot${botToken}/sendMessage`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: chatId, text, parse_mode: 'Markdown' }),
  });
  const data = await res.json();
  if (!data.ok) throw new Error(data.description || 'Telegram API error');
  return data;
}

async function checkAndSendDailyFlowReminder() {
  if (!telegramSettings.enabled || !telegramSettings.botToken || !telegramSettings.chatId) return;
  const today = todayStr();
  const dayData = dailyFlowData[today];
  if (!dayData || !dayData.tasks || dayData.tasks.length === 0) return;
  const incomplete = dayData.tasks.filter(t => !t.done);
  if (incomplete.length === 0) return;
  const total = dayData.tasks.length;
  const taskList = incomplete.map(t => `  \\- ${t.name}`).join('\n');
  const msg = `*Daily Flow Reminder*\n\nYou have *${incomplete.length}/${total}* incomplete tasks:\n\n${taskList}\n\nOpen Taskflow to complete them!`;
  try {
    await sendTelegramMessage(msg);
  } catch(e) {
    console.error('[Telegram Reminder]', e.message);
  }
}

// Check every 60s if it's reminder time
let _lastTelegramCheck = '';
function initTelegramReminder() {
  setInterval(() => {
    if (!telegramSettings.enabled) return;
    const now = new Date();
    const hhmm = `${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}`;
    const checkKey = `${todayStr()}-${hhmm}`;
    if (hhmm === telegramSettings.reminderTime && _lastTelegramCheck !== checkKey) {
      _lastTelegramCheck = checkKey;
      checkAndSendDailyFlowReminder();
    }
  }, 30000); // check every 30s
}
initTelegramReminder();

// Test button
const telegramTestBtn = document.getElementById('telegramTestBtn');
if (telegramTestBtn) telegramTestBtn.addEventListener('click', async () => {
  const token = (document.getElementById('telegramBotToken')?.value || '').trim();
  const chatId = (document.getElementById('telegramChatId')?.value || '').trim();
  if (!token || !chatId) { showToast('Enter bot token and chat ID first', 'error'); return; }
  telegramTestBtn.disabled = true;
  telegramTestBtn.textContent = 'Sending...';
  try {
    const url = `https://api.telegram.org/bot${token}/sendMessage`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, text: '*Taskflow Connected!* \u2705\n\nYou can now manage tasks from Telegram:\n/tasks \u2014 List today\'s tasks\n/add <name> \u2014 Add a task\n/done <#> \u2014 Complete a task\n/help \u2014 All commands', parse_mode: 'Markdown' }),
    });
    const data = await res.json();
    if (data.ok) {
      showToast('Test message sent! Check Telegram', 'success');
    } else {
      showToast(data.description || 'Failed to send', 'error');
    }
  } catch(e) {
    showToast('Network error: ' + e.message, 'error');
  }
  telegramTestBtn.disabled = false;
  telegramTestBtn.innerHTML = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="margin-right:4px;"><path d="M22 2L11 13"/><path d="M22 2l-7 20-4-9-9-4z"/></svg>Send Test Message';
});


// ══════════════════════════════════════════════════════════
// Telegram Bot — Full Two-Way Integration
// Voice + Text control for: Daily Flow, Habits, Calendar,
// Quran, Adhkar, Water, Sleep, Focus, Status
// ══════════════════════════════════════════════════════════

let _tgOffset = 0;
let _tgPolling = null;
let _tgPollingActive = false;

async function tgApiCall(method, body) {
  const { botToken } = telegramSettings;
  if (!botToken) return null;
  try {
    const res = await fetch(`https://api.telegram.org/bot${botToken}/${method}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    return await res.json();
  } catch(e) { console.error('[TG]', method, e.message); return null; }
}

function tgReply(text) {
  return tgApiCall('sendMessage', { chat_id: telegramSettings.chatId, text, parse_mode: 'Markdown' });
}

// ─────────────────────────────────────────
// DAILY FLOW HANDLERS
// ─────────────────────────────────────────
function tgHandleTasks() {
  const today = todayStr();
  const dayData = dailyFlowData[today];
  if (!dayData?.tasks?.length) return tgReply('No tasks for today.\nUse /add <name> to create one.');
  const lines = dayData.tasks.map((t, i) => `${t.done ? '\u2705' : '\u2B1C'} ${i+1}. ${t.name}`);
  const done = dayData.tasks.filter(t => t.done).length;
  return tgReply(`*Today's Tasks* (${done}/${dayData.tasks.length})\n\n${lines.join('\n')}`);
}

function tgHandleAdd(text) {
  const name = text.replace(/^\/add\s*/i, '').trim();
  if (!name) return tgReply('Usage: /add <task name>');
  const today = todayStr();
  if (!dailyFlowData[today]) dailyFlowData[today] = { tasks: [], rawText: '', created: new Date().toISOString() };
  const count = dailyFlowData[today].tasks.length;
  dailyFlowData[today].tasks.push({ id: Date.now().toString(), name, done: false, color: DF_TASK_COLORS[count % DF_TASK_COLORS.length], created: new Date().toISOString() });
  saveDailyFlow(); renderDailyFlow();
  return tgReply(`\u2705 Task added: *${name}*`);
}

function tgHandleDone(text) {
  const arg = text.replace(/^\/done\s*/i, '').trim();
  const dayData = dailyFlowData[todayStr()];
  if (!dayData?.tasks?.length) return tgReply('No tasks for today.');
  const task = _tgFindTask(dayData.tasks, arg);
  if (!task) return tgReply('Task not found. Use /tasks to see the list.');
  if (task.done) return tgReply(`"${task.name}" is already done!`);
  task.done = true;
  saveDailyFlow(); renderDailyFlow();
  const rem = dayData.tasks.filter(t => !t.done).length;
  return tgReply(`\u2705 Done: *${task.name}*\n${rem} remaining.${rem === 0 ? '\n\n\uD83C\uDF89 *All tasks done!*' : ''}`);
}

function tgHandleUndo(text) {
  const arg = text.replace(/^\/undo\s*/i, '').trim();
  const dayData = dailyFlowData[todayStr()];
  if (!dayData?.tasks?.length) return tgReply('No tasks for today.');
  const task = _tgFindTask(dayData.tasks, arg);
  if (!task) return tgReply('Task not found.');
  if (!task.done) return tgReply(`"${task.name}" is not completed yet.`);
  task.done = false;
  saveDailyFlow(); renderDailyFlow();
  return tgReply(`\u21A9\uFE0F Undone: *${task.name}*`);
}

function tgHandleDeleteTask(text) {
  const arg = text.replace(/^\/delete\s*/i, '').trim();
  const today = todayStr();
  const dayData = dailyFlowData[today];
  if (!dayData?.tasks?.length) return tgReply('No tasks for today.');
  const num = parseInt(arg);
  let idx = -1;
  if (!isNaN(num) && num >= 1 && num <= dayData.tasks.length) idx = num - 1;
  else if (arg) idx = dayData.tasks.findIndex(t => t.name.toLowerCase().includes(arg.toLowerCase()));
  if (idx < 0) return tgReply('Task not found.');
  const removed = dayData.tasks.splice(idx, 1)[0];
  saveDailyFlow(); renderDailyFlow();
  return tgReply(`\uD83D\uDDD1 Deleted: *${removed.name}*`);
}

function _tgFindTask(tasks, arg) {
  const num = parseInt(arg);
  if (!isNaN(num) && num >= 1 && num <= tasks.length) return tasks[num - 1];
  if (arg) return tasks.find(t => t.name.toLowerCase().includes(arg.toLowerCase()));
  return null;
}

// ─────────────────────────────────────────
// HABITS HANDLERS
// ─────────────────────────────────────────
function tgHandleHabits() {
  if (!habits.length) return tgReply('No habits set up yet. Add habits in the app first.');
  const today = todayStr();
  const todayLog = habitLog[today] || [];
  const lines = habits.map((h, i) => {
    const done = todayLog.includes(h.id);
    return `${done ? '\u2705' : '\u2B1C'} ${i+1}. ${h.icon || ''} ${h.name}`;
  });
  const done = todayLog.filter(id => habits.some(h => h.id === id)).length;
  return tgReply(`*Today's Habits* (${done}/${habits.length})\n\n${lines.join('\n')}\n\n_/habit done <#> to check off_`);
}

function tgHandleHabitDone(text) {
  const arg = text.replace(/^\/habit\s*done\s*/i, '').trim();
  if (!habits.length) return tgReply('No habits set up.');
  const h = _tgFindHabit(arg);
  if (!h) return tgReply('Habit not found. Use /habits to see the list.');
  const today = todayStr();
  if (!habitLog[today]) habitLog[today] = [];
  if (habitLog[today].includes(h.id)) return tgReply(`${h.icon || ''} "${h.name}" is already done today!`);
  habitLog[today].push(h.id);
  saveHabitLog(); renderHabits(); updateDashboard();
  const rem = habits.filter(hb => !habitLog[today].includes(hb.id)).length;
  return tgReply(`\u2705 Habit done: *${h.icon || ''} ${h.name}*\n${rem} habit${rem !== 1 ? 's' : ''} remaining today.${rem === 0 ? '\n\n\uD83C\uDF89 *All habits done!*' : ''}`);
}

function tgHandleHabitUndo(text) {
  const arg = text.replace(/^\/habit\s*undo\s*/i, '').trim();
  const h = _tgFindHabit(arg);
  if (!h) return tgReply('Habit not found.');
  const today = todayStr();
  if (!habitLog[today] || !habitLog[today].includes(h.id)) return tgReply(`"${h.name}" is not checked off today.`);
  habitLog[today] = habitLog[today].filter(id => id !== h.id);
  saveHabitLog(); renderHabits(); updateDashboard();
  return tgReply(`\u21A9\uFE0F Habit undone: *${h.name}*`);
}

function _tgFindHabit(arg) {
  const num = parseInt(arg);
  if (!isNaN(num) && num >= 1 && num <= habits.length) return habits[num - 1];
  if (arg) {
    const lower = arg.toLowerCase();
    return habits.find(h => h.name.toLowerCase().includes(lower));
  }
  return null;
}

// ─────────────────────────────────────────
// CALENDAR HANDLERS
// ─────────────────────────────────────────
function tgHandleEvents(text) {
  const arg = text.replace(/^\/events?\s*/i, '').trim();
  let dateStr = todayStr();
  if (arg) {
    if (arg.toLowerCase() === 'tomorrow') {
      const d = new Date(); d.setDate(d.getDate() + 1); dateStr = getDayKey(d);
    } else if (/^\d{4}-\d{2}-\d{2}$/.test(arg)) {
      dateStr = arg;
    }
  }
  const dayEvents = calEvents.filter(e => e.date === dateStr).sort((a, b) => (a.time || '').localeCompare(b.time || ''));
  if (!dayEvents.length) return tgReply(`No events for ${getDayLabel(dateStr)}.`);
  const lines = dayEvents.map((e, i) => `${i+1}. ${e.time ? '\u23F0 ' + e.time + ' — ' : ''}*${e.title}*${e.desc ? '\n   ' + e.desc : ''}`);
  return tgReply(`*Events — ${getDayLabel(dateStr)}*\n\n${lines.join('\n')}`);
}

function tgHandleAddEvent(text) {
  const arg = text.replace(/^add\s*/i, '').trim();
  if (!arg) return tgReply('Usage: /event add <title> on <date> at <time>\nExample: /event add Meeting on 2026-03-01 at 14:00');
  let title = arg, date = todayStr(), time = '';
  const dateMatch = arg.match(/\bon\s+(\d{4}-\d{2}-\d{2})/i);
  if (dateMatch) { date = dateMatch[1]; title = title.replace(dateMatch[0], '').trim(); }
  if (/\btomorrow\b/i.test(title)) {
    const d = new Date(); d.setDate(d.getDate() + 1); date = getDayKey(d);
    title = title.replace(/\btomorrow\b/i, '').trim();
  }
  const timeMatch = title.match(/\bat\s+(\d{1,2}:\d{2})/i);
  if (timeMatch) { time = timeMatch[1]; title = title.replace(timeMatch[0], '').trim(); }
  if (!title) return tgReply('Please provide an event title.');
  const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  calEvents.push({ id, title, date, time, color: (App.currentAccent || '#6b1a1a'), desc: '' });
  saveCalEvents(); renderCalendar(); renderCalPage();
  return tgReply(`\uD83D\uDCC5 Event added: *${title}*\n${getDayLabel(date)}${time ? ' at ' + time : ''}`);
}

// ─────────────────────────────────────────
// QURAN HANDLERS
// ─────────────────────────────────────────
function tgHandleQuran() {
  const checked = quranData.checked || [];
  const total = 114;
  const pct = Math.round((checked.length / total) * 100);
  const khatmas = quranData.khatmas?.length || 0;
  let bar = '';
  for (let i = 0; i < 10; i++) bar += i < Math.round(pct / 10) ? '\u2588' : '\u2591';
  let msg = `*Quran Progress*\n\n${checked.length}/${total} surahs (${pct}%)\n[${bar}]\nKhatmas completed: ${khatmas}`;
  const todayPages = quranData.pagesLog?.[todayStr()] || 0;
  const goal = quranData.pagesGoal || 0;
  if (goal > 0) msg += `\n\nToday: ${todayPages}/${goal} pages`;
  return tgReply(msg);
}

function tgHandleSurahDone(text) {
  const arg = text.replace(/^\/surah\s*(done)?\s*/i, '').trim();
  if (!arg) return tgReply('Usage: /surah <name or number>\nExample: /surah Al-Kahf  or  /surah 18');
  const surah = _tgFindSurah(arg);
  if (!surah) return tgReply('Surah not found. Use name (Arabic or English) or number (1-114).');
  if (quranData.checked.includes(surah.n)) return tgReply(`\u2705 Surah ${surah.ar} (${surah.en}) is already marked as read.`);
  quranData.checked.push(surah.n);
  saveQuranData(); renderQuranPage();
  const remaining = 114 - quranData.checked.length;
  let extra = '';
  if (remaining === 0) {
    quranData.khatmas.push({ date: new Date().toISOString(), surahsOrder: [...quranData.checked] });
    saveQuranData();
    extra = '\n\n\uD83C\uDF89 *Khatma complete! Allahu Akbar!*';
  }
  return tgReply(`\u2705 Surah *${surah.ar}* (${surah.en}) marked as read!\n${remaining} surah${remaining !== 1 ? 's' : ''} remaining.${extra}`);
}

function tgHandleSurahUndo(text) {
  const arg = text.replace(/^\/surah\s*undo\s*/i, '').trim();
  const surah = _tgFindSurah(arg);
  if (!surah) return tgReply('Surah not found.');
  const idx = quranData.checked.indexOf(surah.n);
  if (idx === -1) return tgReply(`Surah ${surah.ar} is not marked as read.`);
  quranData.checked.splice(idx, 1);
  saveQuranData(); renderQuranPage();
  return tgReply(`\u21A9\uFE0F Surah *${surah.ar}* unmarked.`);
}

function tgHandlePages(text) {
  const arg = text.replace(/^\/pages?\s*/i, '').trim();
  const num = parseInt(arg);
  if (isNaN(num) || num < 1) return tgReply('Usage: /pages <number>\nExample: /pages 5');
  if (!quranData.pagesLog) quranData.pagesLog = {};
  const today = todayStr();
  quranData.pagesLog[today] = (quranData.pagesLog[today] || 0) + num;
  saveQuranData(); renderQuranPage();
  const goal = quranData.pagesGoal || 0;
  const total = quranData.pagesLog[today];
  let msg = `\uD83D\uDCD6 Logged *${num}* page${num > 1 ? 's' : ''}. Today's total: *${total}*`;
  if (goal > 0) msg += ` / ${goal}${total >= goal ? ' \u2705 Goal reached!' : ''}`;
  return tgReply(msg);
}

function _tgFindSurah(arg) {
  const num = parseInt(arg);
  if (!isNaN(num) && num >= 1 && num <= 114) return SURAHS[num - 1];
  const lower = arg.toLowerCase().replace(/['-]/g, '');
  return SURAHS.find(s =>
    s.ar.includes(arg) ||
    s.en.toLowerCase().replace(/['-]/g, '').includes(lower)
  );
}

// ─────────────────────────────────────────
// ADHKAR HANDLERS
// ─────────────────────────────────────────
function tgHandleAdhkarList(period) {
  const source = period === 'morning' ? MORNING_ADHKAR : EVENING_ADHKAR;
  const today = todayStr();
  if (!ramadanData.adhkarDone[today]) ramadanData.adhkarDone[today] = { morning: [], evening: [] };
  const done = ramadanData.adhkarDone[today][period] || [];
  const label = period === 'morning' ? '\uD83C\uDF05 Morning Adhkar' : '\uD83C\uDF06 Evening Adhkar';
  let msg = `*${label}* (${done.length}/${source.length})\n\n`;
  source.forEach((a, i) => {
    msg += `${done.includes(i) ? '\u2705' : '\u2B1C'} ${i+1}. ${a.ar}\n`;
    if (a.count > 1) msg += `   _repeat ${a.count}x_\n`;
    msg += '\n';
  });
  msg += `_/adhkar done <#> to mark  |  /adhkar doneall to mark all_`;
  return tgReply(msg);
}

function tgHandleAdhkarDone(text) {
  const parts = text.replace(/^\/adhkar\s*done\s*/i, '').trim().split(/\s+/);
  let period = null, num = null;
  for (const p of parts) {
    if (/^morn/i.test(p)) period = 'morning';
    else if (/^even/i.test(p)) period = 'evening';
    else if (!isNaN(parseInt(p))) num = parseInt(p);
  }
  if (!period) { const hour = new Date().getHours(); period = hour < 15 ? 'morning' : 'evening'; }
  const source = period === 'morning' ? MORNING_ADHKAR : EVENING_ADHKAR;
  const today = todayStr();
  if (!ramadanData.adhkarDone[today]) ramadanData.adhkarDone[today] = { morning: [], evening: [] };
  const arr = ramadanData.adhkarDone[today][period];
  if (num !== null) {
    const idx = num - 1;
    if (idx < 0 || idx >= source.length) return tgReply(`Invalid number. Range: 1-${source.length}`);
    if (arr.includes(idx)) return tgReply(`Dhikr #${num} is already done.`);
    arr.push(idx);
  } else {
    return tgReply('Usage: /adhkar done <morning|evening> <#>\nExample: /adhkar done morning 3');
  }
  saveRamadanData(); renderAdhkar(period);
  if (arr.length === source.length) {
    return tgReply(`\u2705 Dhikr #${num} done!\n\n\uD83C\uDF89 *All ${period} adhkar complete! Barak Allahu fik!*`);
  }
  return tgReply(`\u2705 Dhikr #${num} done! (${arr.length}/${source.length})`);
}

function tgHandleAdhkarDoneAll(text) {
  const arg = text.replace(/^\/adhkar\s*doneall\s*/i, '').trim();
  let period;
  if (/^morn/i.test(arg)) period = 'morning';
  else if (/^even/i.test(arg)) period = 'evening';
  else { const hour = new Date().getHours(); period = hour < 15 ? 'morning' : 'evening'; }
  const source = period === 'morning' ? MORNING_ADHKAR : EVENING_ADHKAR;
  const today = todayStr();
  if (!ramadanData.adhkarDone[today]) ramadanData.adhkarDone[today] = { morning: [], evening: [] };
  ramadanData.adhkarDone[today][period] = source.map((_, i) => i);
  saveRamadanData(); renderAdhkar(period);
  const label = period === 'morning' ? '\uD83C\uDF05 Morning' : '\uD83C\uDF06 Evening';
  return tgReply(`\uD83C\uDF89 *All ${label} Adhkar marked as done!*\nBarak Allahu fik!`);
}

// ─────────────────────────────────────────
// WATER HANDLER
// ─────────────────────────────────────────
function tgHandleWater(text) {
  const arg = text.replace(/^\/water\s*/i, '').trim();
  const today = todayStr();
  if (!waterData[today]) waterData[today] = { glasses: 0 };
  if (!arg || arg === 'status') {
    const g = waterData[today].glasses;
    let bar = '';
    for (let i = 0; i < waterTarget; i++) bar += i < g ? '\uD83D\uDCA7' : '\u25CB';
    return tgReply(`*Water Tracker*\n\n${bar}\n${g}/${waterTarget} glasses\n\n_/water +1 to add  |  /water -1 to remove_`);
  }
  const num = parseInt(arg.replace('+', ''));
  if (!isNaN(num)) {
    waterData[today].glasses = Math.max(0, waterData[today].glasses + num);
    saveWaterData(); renderWaterTracker();
    const g = waterData[today].glasses;
    let extra = g >= waterTarget ? '\n\u2705 *Daily goal reached!*' : '';
    return tgReply(`\uD83D\uDCA7 Water: ${g}/${waterTarget} glasses${extra}`);
  }
  return tgReply('Usage: /water +1, /water -1, or /water');
}

// ─────────────────────────────────────────
// SLEEP HANDLER
// ─────────────────────────────────────────
function tgHandleSleep(text) {
  const arg = text.replace(/^\/sleep\s*/i, '').trim();
  if (!arg || arg === 'status') {
    const yesterday = getYesterday();
    const data = sleepData[yesterday] || sleepData[todayStr()];
    if (!data) return tgReply('No sleep logged recently.\n/sleep <bedtime> <wakeup>\nExample: /sleep 23:00 07:30');
    return tgReply(`*Last Sleep*\n\n\uD83D\uDECF Bed: ${data.bedtime}\n\u2600\uFE0F Wake: ${data.wakeTime}\n\u23F1 Duration: ${data.hours}h${data.notes ? '\n\uD83D\uDCDD ' + data.notes : ''}`);
  }
  const match = arg.match(/(\d{1,2}:\d{2})\s+(\d{1,2}:\d{2})\s*(.*)?/);
  if (!match) return tgReply('Usage: /sleep <bedtime> <wakeup> [notes]\nExample: /sleep 23:00 07:30 Slept well');
  const [, bedtime, wakeTime, notes] = match;
  const [bh, bm] = bedtime.split(':').map(Number);
  const [wh, wm] = wakeTime.split(':').map(Number);
  let hours = (wh + wm/60) - (bh + bm/60);
  if (hours < 0) hours += 24;
  hours = Math.round(hours * 10) / 10;
  const date = todayStr();
  sleepData[date] = { bedtime, wakeTime, hours, notes: (notes || '').trim() };
  saveSleepData(); renderSleepLog(); updateSleepStats();
  return tgReply(`\uD83D\uDECF Sleep logged: *${hours}h*\nBed: ${bedtime} \u2192 Wake: ${wakeTime}`);
}

// ─────────────────────────────────────────
// STATUS (FULL APP OVERVIEW)
// ─────────────────────────────────────────
function tgHandleStatus() {
  const today = todayStr();
  let msg = '*\uD83D\uDCCA Taskflow Overview*\n\n';
  // Daily Flow
  const dayData = dailyFlowData[today];
  const dfTotal = dayData?.tasks?.length || 0;
  const dfDone = dayData?.tasks?.filter(t => t.done).length || 0;
  msg += `*Daily Flow:* ${dfDone}/${dfTotal} tasks\n`;
  // Habits
  const todayLog = habitLog[today] || [];
  const hDone = todayLog.filter(id => habits.some(h => h.id === id)).length;
  msg += `*Habits:* ${hDone}/${habits.length} done\n`;
  // Adhkar
  const adhkarToday = ramadanData.adhkarDone?.[today] || {};
  const mDone = adhkarToday.morning?.length || 0;
  const eDone = adhkarToday.evening?.length || 0;
  msg += `*Adhkar:* Morning ${mDone}/${MORNING_ADHKAR.length} \u2022 Evening ${eDone}/${EVENING_ADHKAR.length}\n`;
  // Quran
  const qChecked = quranData.checked?.length || 0;
  const todayPages = quranData.pagesLog?.[today] || 0;
  msg += `*Quran:* ${qChecked}/114 surahs`;
  if (quranData.pagesGoal > 0) msg += ` \u2022 ${todayPages}/${quranData.pagesGoal} pages`;
  msg += '\n';
  // Water
  const wGlasses = waterData[today]?.glasses || 0;
  msg += `*Water:* ${wGlasses}/${waterTarget} glasses\n`;
  // Calendar events
  const todayEvents = calEvents.filter(e => e.date === today);
  msg += `*Events:* ${todayEvents.length} today\n`;
  // Focus
  const focusSec = focusData[today] || 0;
  const focusMin = Math.floor(focusSec / 60);
  msg += `*Focus:* ${focusMin} min today\n`;
  return tgReply(msg);
}

// ─────────────────────────────────────────
// HELP
// ─────────────────────────────────────────
function tgHandleHelp() {
  return tgReply(
    `*Taskflow Bot*\n\n` +
    `\uD83D\uDCCB *Daily Flow*\n` +
    `/tasks \u2014 List today's tasks\n` +
    `/add <name> \u2014 Add task\n` +
    `/done <#> \u2014 Complete task\n` +
    `/undo <#> \u2014 Undo task\n` +
    `/delete <#> \u2014 Delete task\n\n` +
    `\u2B50 *Habits*\n` +
    `/habits \u2014 List habits\n` +
    `/habit done <#> \u2014 Check off\n` +
    `/habit undo <#> \u2014 Uncheck\n\n` +
    `\uD83D\uDCC5 *Calendar*\n` +
    `/events \u2014 Today's events\n` +
    `/event add <title> on <date> at <time>\n\n` +
    `\uD83D\uDCD6 *Quran*\n` +
    `/quran \u2014 Progress\n` +
    `/surah <name or #> \u2014 Mark read\n` +
    `/surah undo <name> \u2014 Unmark\n` +
    `/pages <#> \u2014 Log pages\n\n` +
    `\uD83D\uDE4F *Adhkar*\n` +
    `/morning \u2014 Morning adhkar\n` +
    `/evening \u2014 Evening adhkar\n` +
    `/adhkar done <period> <#>\n` +
    `/adhkar doneall <period>\n\n` +
    `\uD83D\uDCA7 *Water*\n` +
    `/water \u2014 Progress\n` +
    `/water +1 / -1\n\n` +
    `\uD83D\uDECF *Sleep*\n` +
    `/sleep \u2014 Last sleep\n` +
    `/sleep 23:00 07:30\n\n` +
    `\uD83D\uDCCA /status \u2014 Full overview\n` +
    `/help \u2014 This message\n\n` +
    `\uD83C\uDFA4 *Voice:* Send a voice note!\n` +
    `_Say anything naturally and I'll understand._`
  );
}

// ─────────────────────────────────────────
// VOICE MESSAGE HANDLER
// ─────────────────────────────────────────
async function tgHandleVoice(msg) {
  const apiKey = localStorage.getItem('openaiKey') || '';
  if (!apiKey) return tgReply('\u26A0\uFE0F Voice needs an OpenAI API key in Settings.');
  const fileId = msg.voice?.file_id || msg.audio?.file_id;
  if (!fileId) return;
  await tgReply('\uD83C\uDFA4 Processing voice...');
  try {
    const fileInfo = await tgApiCall('getFile', { file_id: fileId });
    if (!fileInfo?.ok) throw new Error('Could not get voice file');
    const fileUrl = `https://api.telegram.org/file/bot${telegramSettings.botToken}/${fileInfo.result.file_path}`;
    const audioRes = await fetch(fileUrl);
    if (!audioRes.ok) throw new Error('Could not download voice');
    const audioBlob = await audioRes.blob();
    const transcript = await whisperTranscribe(new Blob([audioBlob], { type: 'audio/ogg' }), apiKey);
    if (!transcript?.trim()) return tgReply('\u274C Could not understand. Try again.');
    await tgReply(`\uD83D\uDCDD _"${transcript}"_`);
    const intent = await _tgParseFullIntent(transcript, apiKey);
    await _tgExecuteFullIntent(intent);
  } catch(e) {
    console.error('[TG Voice]', e);
    return tgReply('\u274C Error: ' + e.message);
  }
}

async function _tgParseFullIntent(transcript, apiKey) {
  const today = todayStr();
  const dfTasks = dailyFlowData[today]?.tasks?.map((t, i) => `${i+1}. [${t.done ? 'done' : 'todo'}] ${t.name}`) || [];
  const habitsList = habits.map((h, i) => `${i+1}. [${(habitLog[today] || []).includes(h.id) ? 'done' : 'todo'}] ${h.icon || ''} ${h.name}`);
  const todayEvents = calEvents.filter(e => e.date === today).map(e => `${e.time || ''} ${e.title}`);
  const qChecked = quranData.checked?.length || 0;
  const tomorrow = getDayKey(new Date(Date.now() + 86400000));

  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: 'gpt-4o', temperature: 0.1, max_tokens: 600,
      messages: [{
        role: 'system',
        content: `You are the Taskflow assistant. Parse voice commands into JSON actions.

CURRENT STATE (today ${today}):
Daily Flow tasks: ${dfTasks.length ? dfTasks.join(', ') : 'none'}
Habits: ${habitsList.length ? habitsList.join(', ') : 'none'}
Events today: ${todayEvents.length ? todayEvents.join(', ') : 'none'}
Quran: ${qChecked}/114 surahs read

Return ONLY valid JSON: { "action": "<action>", "data": <data> }

ACTIONS:
- "add_tasks": Daily Flow tasks. data = ["task1", "task2"]
- "done_tasks": Complete Daily Flow tasks. data = [1, 2] (numbers)
- "undo_tasks": Undo tasks. data = [1]
- "delete_tasks": Delete tasks. data = [1]
- "habit_done": Check habit. data = { "search": "<name or number>" }
- "habit_undo": Uncheck habit. data = { "search": "<name>" }
- "add_event": Calendar event. data = { "title": "...", "date": "YYYY-MM-DD", "time": "HH:MM" }
- "list_events": Show events. data = { "date": "YYYY-MM-DD" }
- "surah_done": Mark surah read. data = { "search": "<name or number>" }
- "surah_undo": Unmark surah. data = { "search": "<name>" }
- "log_pages": Log Quran pages. data = { "pages": 5 }
- "adhkar_done": Mark specific adhkar. data = { "period": "morning|evening", "numbers": [1,2] }
- "adhkar_doneall": Mark all adhkar. data = { "period": "morning|evening" }
- "show_adhkar": Show adhkar list. data = { "period": "morning|evening" }
- "water_add": Add water. data = { "glasses": 1 }
- "log_sleep": Log sleep. data = { "bedtime": "HH:MM", "wakeup": "HH:MM", "notes": "" }
- "show_tasks": List Daily Flow. data = null
- "show_habits": List habits. data = null
- "show_quran": Quran progress. data = null
- "show_status": Full overview. data = null

RULES:
- "I read morning adhkar" / "I finished adhkar" / "adhkar done" -> adhkar_doneall
- "I read surah X" / "read surah X" -> surah_done
- "I have a meeting tomorrow at 3" -> add_event with date="${tomorrow}", time="15:00"
- "I drank water" / "2 glasses" -> water_add
- "Mark exercise as done" -> match to habit_done
- "I slept at 11 and woke up at 7" -> log_sleep bedtime="23:00" wakeup="07:00"
- "show me morning adhkar" -> show_adhkar
- Today = ${today}, tomorrow = ${tomorrow}
- Be flexible with Arabic and English`
      }, { role: 'user', content: transcript }],
    }),
  });
  if (!res.ok) { const e = await res.json().catch(() => ({})); throw new Error(e.error?.message || 'GPT error'); }
  const raw = ((await res.json()).choices?.[0]?.message?.content || '').trim();
  return JSON.parse(raw.replace(/^```json?\s*/i, '').replace(/```$/, '').trim());
}

async function _tgExecuteFullIntent(intent) {
  const { action, data } = intent;
  const today = todayStr();

  switch (action) {
    // ── Daily Flow ──
    case 'add_tasks': {
      if (!Array.isArray(data) || !data.length) return tgReply('No tasks detected.');
      if (!dailyFlowData[today]) dailyFlowData[today] = { tasks: [], rawText: '', created: new Date().toISOString() };
      data.forEach((name, i) => {
        const c = dailyFlowData[today].tasks.length;
        dailyFlowData[today].tasks.push({ id: Date.now().toString() + i, name: String(name).trim(), done: false, color: DF_TASK_COLORS[c % DF_TASK_COLORS.length], created: new Date().toISOString() });
      });
      saveDailyFlow(); renderDailyFlow();
      return tgReply(`\u2705 Added ${data.length} task${data.length > 1 ? 's' : ''}:\n${data.map(n => '\u2022 ' + n).join('\n')}`);
    }
    case 'done_tasks': {
      const dayData = dailyFlowData[today]; if (!dayData?.tasks) return tgReply('No tasks today.');
      const names = [];
      (Array.isArray(data) ? data : []).forEach(n => { const t = dayData.tasks[n-1]; if (t && !t.done) { t.done = true; names.push(t.name); } });
      if (!names.length) return tgReply('No matching tasks found.');
      saveDailyFlow(); renderDailyFlow();
      const rem = dayData.tasks.filter(t => !t.done).length;
      return tgReply(`\u2705 Done:\n${names.map(n => '\u2022 ' + n).join('\n')}${rem === 0 ? '\n\n\uD83C\uDF89 *All done!*' : ''}`);
    }
    case 'undo_tasks': {
      const dayData = dailyFlowData[today]; if (!dayData?.tasks) return tgReply('No tasks today.');
      const names = [];
      (Array.isArray(data) ? data : []).forEach(n => { const t = dayData.tasks[n-1]; if (t && t.done) { t.done = false; names.push(t.name); } });
      saveDailyFlow(); renderDailyFlow();
      return tgReply(names.length ? `\u21A9\uFE0F Undone:\n${names.map(n => '\u2022 '+n).join('\n')}` : 'No matching tasks.');
    }
    case 'delete_tasks': {
      const dayData = dailyFlowData[today]; if (!dayData?.tasks) return tgReply('No tasks today.');
      const sorted = [...(Array.isArray(data) ? data : [])].sort((a,b) => b-a);
      const names = [];
      sorted.forEach(n => { const idx = n-1; if (idx >= 0 && idx < dayData.tasks.length) { names.push(dayData.tasks[idx].name); dayData.tasks.splice(idx, 1); } });
      saveDailyFlow(); renderDailyFlow();
      return tgReply(names.length ? `\uD83D\uDDD1 Deleted:\n${names.map(n => '\u2022 '+n).join('\n')}` : 'No matching tasks.');
    }

    // ── Habits ──
    case 'habit_done': {
      const h = _tgFindHabit(data?.search || '');
      if (!h) return tgReply('Habit not found. Use /habits to see list.');
      if (!habitLog[today]) habitLog[today] = [];
      if (habitLog[today].includes(h.id)) return tgReply(`"${h.name}" already done today!`);
      habitLog[today].push(h.id);
      saveHabitLog(); renderHabits(); updateDashboard();
      return tgReply(`\u2705 Habit done: *${h.icon || ''} ${h.name}*`);
    }
    case 'habit_undo': {
      const h = _tgFindHabit(data?.search || '');
      if (!h) return tgReply('Habit not found.');
      if (!habitLog[today]?.includes(h.id)) return tgReply(`"${h.name}" not checked off.`);
      habitLog[today] = habitLog[today].filter(id => id !== h.id);
      saveHabitLog(); renderHabits(); updateDashboard();
      return tgReply(`\u21A9\uFE0F Habit undone: *${h.name}*`);
    }

    // ── Calendar ──
    case 'add_event': {
      const title = data?.title; if (!title) return tgReply('No event title detected.');
      const date = data?.date || today;
      const time = data?.time || '';
      const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      calEvents.push({ id, title, date, time, color: (App.currentAccent || '#6b1a1a'), desc: '' });
      saveCalEvents(); renderCalendar(); renderCalPage();
      return tgReply(`\uD83D\uDCC5 Event added: *${title}*\n${getDayLabel(date)}${time ? ' at ' + time : ''}`);
    }
    case 'list_events': return tgHandleEvents('/events ' + (data?.date || today));

    // ── Quran ──
    case 'surah_done': {
      const s = _tgFindSurah(data?.search || '');
      if (!s) return tgReply('Surah not found.');
      if (quranData.checked.includes(s.n)) return tgReply(`Surah ${s.ar} already marked.`);
      quranData.checked.push(s.n);
      saveQuranData(); renderQuranPage();
      const rem = 114 - quranData.checked.length;
      let extra = '';
      if (rem === 0) { quranData.khatmas.push({ date: new Date().toISOString(), surahsOrder: [...quranData.checked] }); saveQuranData(); extra = '\n\n\uD83C\uDF89 *Khatma complete!*'; }
      return tgReply(`\u2705 *${s.ar}* (${s.en}) marked as read! ${rem} remaining.${extra}`);
    }
    case 'surah_undo': {
      const s = _tgFindSurah(data?.search || '');
      if (!s) return tgReply('Surah not found.');
      const idx = quranData.checked.indexOf(s.n);
      if (idx === -1) return tgReply(`${s.ar} not marked.`);
      quranData.checked.splice(idx, 1);
      saveQuranData(); renderQuranPage();
      return tgReply(`\u21A9\uFE0F *${s.ar}* unmarked.`);
    }
    case 'log_pages': {
      const pages = data?.pages || 0;
      if (pages < 1) return tgReply('How many pages?');
      if (!quranData.pagesLog) quranData.pagesLog = {};
      quranData.pagesLog[today] = (quranData.pagesLog[today] || 0) + pages;
      saveQuranData(); renderQuranPage();
      return tgReply(`\uD83D\uDCD6 Logged *${pages}* pages. Today: *${quranData.pagesLog[today]}*`);
    }

    // ── Adhkar ──
    case 'adhkar_done': {
      const period = data?.period || (new Date().getHours() < 15 ? 'morning' : 'evening');
      const nums = Array.isArray(data?.numbers) ? data.numbers : [];
      if (!ramadanData.adhkarDone[today]) ramadanData.adhkarDone[today] = { morning: [], evening: [] };
      const arr = ramadanData.adhkarDone[today][period];
      const source = period === 'morning' ? MORNING_ADHKAR : EVENING_ADHKAR;
      let added = 0;
      nums.forEach(n => { const idx = n-1; if (idx >= 0 && idx < source.length && !arr.includes(idx)) { arr.push(idx); added++; } });
      saveRamadanData(); renderAdhkar(period);
      return tgReply(`\u2705 ${added} ${period} adhkar marked. (${arr.length}/${source.length})${arr.length === source.length ? '\n\n\uD83C\uDF89 *All done!*' : ''}`);
    }
    case 'adhkar_doneall': {
      const period = data?.period || (new Date().getHours() < 15 ? 'morning' : 'evening');
      const source = period === 'morning' ? MORNING_ADHKAR : EVENING_ADHKAR;
      if (!ramadanData.adhkarDone[today]) ramadanData.adhkarDone[today] = { morning: [], evening: [] };
      ramadanData.adhkarDone[today][period] = source.map((_, i) => i);
      saveRamadanData(); renderAdhkar(period);
      return tgReply(`\uD83C\uDF89 *All ${period} adhkar complete!* Barak Allahu fik!`);
    }
    case 'show_adhkar': return tgHandleAdhkarList(data?.period || (new Date().getHours() < 15 ? 'morning' : 'evening'));

    // ── Water ──
    case 'water_add': {
      const glasses = data?.glasses || 1;
      if (!waterData[today]) waterData[today] = { glasses: 0 };
      waterData[today].glasses += glasses;
      saveWaterData(); renderWaterTracker();
      const g = waterData[today].glasses;
      return tgReply(`\uD83D\uDCA7 +${glasses} glass${glasses > 1 ? 'es' : ''}. Total: ${g}/${waterTarget}${g >= waterTarget ? ' \u2705 Goal!' : ''}`);
    }

    // ── Sleep ──
    case 'log_sleep': {
      if (!data?.bedtime || !data?.wakeup) return tgReply('I need bedtime and wake time.');
      const [bh, bm] = data.bedtime.split(':').map(Number);
      const [wh, wm] = data.wakeup.split(':').map(Number);
      let hours = (wh + wm/60) - (bh + bm/60);
      if (hours < 0) hours += 24;
      hours = Math.round(hours * 10) / 10;
      sleepData[today] = { bedtime: data.bedtime, wakeTime: data.wakeup, hours, notes: data.notes || '' };
      saveSleepData(); renderSleepLog(); updateSleepStats();
      return tgReply(`\uD83D\uDECF Sleep logged: *${hours}h*\n${data.bedtime} \u2192 ${data.wakeup}`);
    }

    // ── Show commands ──
    case 'show_tasks':  return tgHandleTasks();
    case 'show_habits': return tgHandleHabits();
    case 'show_quran':  return tgHandleQuran();
    case 'show_status': return tgHandleStatus();

    default:
      return tgReply(`Not sure what to do. Try /help for commands.`);
  }
}

// ─────────────────────────────────────────
// MESSAGE ROUTER
// ─────────────────────────────────────────
function tgProcessMessage(msg) {
  if (String(msg.chat.id) !== String(telegramSettings.chatId)) return;
  if (msg.voice || msg.audio) return tgHandleVoice(msg);
  if (!msg.text) return;
  const text = msg.text.trim();
  const cmd = text.split(/\s/)[0].toLowerCase().replace(/@\w+$/, '');

  // Daily Flow
  if (cmd === '/tasks' || cmd === '/list') return tgHandleTasks();
  if (cmd === '/add' || cmd === '/new') return tgHandleAdd(text);
  if (cmd === '/done' || cmd === '/check') return tgHandleDone(text);
  if (cmd === '/undo') return tgHandleUndo(text);
  if (cmd === '/delete' || cmd === '/del') return tgHandleDeleteTask(text);
  // Habits
  if (cmd === '/habits') return tgHandleHabits();
  if (cmd === '/habit') {
    const sub = text.replace(/^\/habit\s*/i, '').trim().toLowerCase();
    if (sub.startsWith('done')) return tgHandleHabitDone(text);
    if (sub.startsWith('undo')) return tgHandleHabitUndo(text);
    return tgHandleHabits();
  }
  // Calendar
  if (cmd === '/events' || cmd === '/event') {
    const sub = text.replace(/^\/events?\s*/i, '').trim().toLowerCase();
    if (sub.startsWith('add')) return tgHandleAddEvent(text.replace(/^\/events?\s*/i, ''));
    return tgHandleEvents(text);
  }
  // Quran
  if (cmd === '/quran') return tgHandleQuran();
  if (cmd === '/surah') {
    const sub = text.replace(/^\/surah\s*/i, '').trim().toLowerCase();
    if (sub.startsWith('undo')) return tgHandleSurahUndo(text);
    return tgHandleSurahDone(text);
  }
  if (cmd === '/pages' || cmd === '/page') return tgHandlePages(text);
  // Adhkar
  if (cmd === '/morning') return tgHandleAdhkarList('morning');
  if (cmd === '/evening') return tgHandleAdhkarList('evening');
  if (cmd === '/adhkar') {
    const sub = text.replace(/^\/adhkar\s*/i, '').trim().toLowerCase();
    if (sub.startsWith('doneall')) return tgHandleAdhkarDoneAll(text);
    if (sub.startsWith('done')) return tgHandleAdhkarDone(text);
    return tgHandleAdhkarList(new Date().getHours() < 15 ? 'morning' : 'evening');
  }
  // Water
  if (cmd === '/water') return tgHandleWater(text);
  // Sleep
  if (cmd === '/sleep') return tgHandleSleep(text);
  // Status & Help
  if (cmd === '/status' || cmd === '/stats') return tgHandleStatus();
  if (cmd === '/help' || cmd === '/start') return tgHandleHelp();
  // Default: not a command -> treat as task to add
  if (!text.startsWith('/')) return tgHandleAdd('/add ' + text);
  return tgReply('Unknown command. Type /help.');
}

// ─────────────────────────────────────────
// POLLING
// ─────────────────────────────────────────
async function tgPoll() {
  if (!telegramSettings.botToken || !telegramSettings.chatId || !telegramSettings.enabled) return;
  try {
    const data = await tgApiCall('getUpdates', { offset: _tgOffset, timeout: 5, allowed_updates: ['message'] });
    if (data?.ok && data.result?.length > 0) {
      for (const update of data.result) {
        _tgOffset = update.update_id + 1;
        if (update.message) tgProcessMessage(update.message);
      }
    }
  } catch(e) { console.error('[TG Poll]', e.message); }
}

function startTgPolling() {
  if (_tgPollingActive || !telegramSettings.enabled || !telegramSettings.botToken || !telegramSettings.chatId) return;
  _tgPollingActive = true;
  console.log('[TG Bot] Polling started');
  tgPoll();
  _tgPolling = setInterval(tgPoll, 3000);
}

function stopTgPolling() {
  if (_tgPolling) { clearInterval(_tgPolling); _tgPolling = null; }
  _tgPollingActive = false;
  console.log('[TG Bot] Polling stopped');
}

startTgPolling();
// ── Command Palette ──
const CMD_ACTIONS=[
  {icon:'⊞',label:'Go to Dashboard',   action:()=>navigateTo('dashboard')},
  {icon:'▦',label:'Go to Calendar',    action:()=>navigateTo('calendar')},
  {icon:'◈',label:'Go to Habits',       action:()=>navigateTo('habits')},
  {icon:'◎',label:'Go to Focus',        action:()=>navigateTo('focus')},
  {icon:'☽',label:'Go to Sleep',        action:()=>navigateTo('sleep')},
  {icon:'▶',label:'Go to Daily Flow',   action:()=>navigateTo('dailyflow')},
  {icon:'☪',label:'Go to Quran',        action:()=>navigateTo('quran')},
  {icon:'◌',label:'Go to Prayers',      action:()=>navigateTo('prayers')},
  {icon:'◉',label:'Go to Social',       action:()=>navigateTo('social')},
  {icon:'+',label:'New Task',   sub:'Ctrl+N', action:()=>openAddTask()},
  {icon:'+',label:'New Habit',          action:()=>{navigateTo('habits');setTimeout(()=>document.getElementById('openHabitModal').click(),100);}},
  {icon:'☽',label:'Log Sleep',          action:()=>{navigateTo('sleep');setTimeout(()=>document.getElementById('openSleepModal').click(),100);}},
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
const cmdTriggerEl = document.getElementById('cmdTrigger');
if (cmdTriggerEl) cmdTriggerEl.addEventListener('click',openCmdPalette);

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
      hers: { mood: null, moodLabel: null, note: '', updatedAt: null, sleep: null, focusToday: 0, habitsDone: 0, habitsTotal: 0, prayersDone: 0, quranPct: 0, water: 0, waterTarget: 8, recentMessages: [] },
      his:  { mood: null, moodLabel: null, note: '', updatedAt: null, sleep: null, focusToday: 0, habitsDone: 0, habitsTotal: 0, prayersDone: 0, quranPct: 0, water: 0, waterTarget: 8, recentMessages: [] },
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
  if (herQEl) herQEl.textContent = hers.quranPct != null ? `${hers.quranPct}% of Quran` : '';
  const herKEl = document.getElementById('herKhatmaCount');
  if (herKEl && hers.khatmaCount) herKEl.textContent = `${hers.khatmaCount} khatma${hers.khatmaCount>1?'s':''}`;

  // His card
  document.getElementById('hisMoodEmoji').textContent  = his.mood  || '—';
  document.getElementById('hisMoodLabel').textContent  = his.moodLabel || 'No mood set';
  document.getElementById('hisNote').textContent       = his.note  || '';
  document.getElementById('hisSleep').textContent      = his.sleep ? `${his.sleep}h sleep` : '—';
  document.getElementById('hisUpdated').textContent    = his.updatedAt ? timeAgo(his.updatedAt) : 'Not updated yet';
  // His quran
  const hisQEl = document.getElementById('hisQuranPct');
  if (hisQEl) hisQEl.textContent = his.quranPct != null ? `${his.quranPct}% of Quran` : '';
  const hisKEl = document.getElementById('hisKhatmaCount');
  if (hisKEl && his.khatmaCount) hisKEl.textContent = `${his.khatmaCount} khatma${his.khatmaCount>1?'s':''}`;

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

// Setup form (Our Space — removed, safe skip)
const usSetupSaveEl = document.getElementById('usSetupSave');
if (usSetupSaveEl) usSetupSaveEl.addEventListener('click', async () => {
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

// Edit mood panel toggle (Our Space — removed, safe skip)
const editMyMoodEl = document.getElementById('editMyMoodBtn');
if (editMyMoodEl) editMyMoodEl.addEventListener('click', () => {
  const panel = document.getElementById('moodEditPanel');
  const isHidden = panel.style.display === 'none' || panel.style.display === '';
  panel.style.display = isHidden ? 'flex' : 'none';
});

const saveMoodNoteEl = document.getElementById('saveMoodNote');
if (saveMoodNoteEl) saveMoodNoteEl.addEventListener('click', async () => {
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

// Refresh button (Our Space — removed, safe skip)
const usRefreshBtn = document.getElementById('usRefreshBtn');
if (usRefreshBtn) usRefreshBtn.addEventListener('click', renderUsPage);

const usResetBtn = document.getElementById('usResetBtn');
if (usResetBtn) usResetBtn.addEventListener('click', () => {
  localStorage.removeItem('usBinId');
  localStorage.removeItem('usBinKey');
  localStorage.removeItem('myRole');
  renderUsPage();
});


// ══════════════════════════════════════════════════════════
// 👥 SOCIAL PAGE
// ══════════════════════════════════════════════════════════

const SOCIAL_MOODS = [
  { emoji: '😊', label: 'Happy' },
  { emoji: '😌', label: 'Peaceful' },
  { emoji: '🥰', label: 'Grateful' },
  { emoji: '💪', label: 'Motivated' },
  { emoji: '😤', label: 'Focused' },
  { emoji: '🤩', label: 'Excited' },
  { emoji: '😴', label: 'Sleepy' },
  { emoji: '😢', label: 'Sad' },
  { emoji: '😰', label: 'Anxious' },
  { emoji: '😮‍💨', label: 'Tired' },
];

function getSocialData() {
  return JSON.parse(localStorage.getItem('socialData') || '{}');
}
function saveSocialData(d) {
  localStorage.setItem('socialData', JSON.stringify(d));
}

function renderSocialPage() {
  const setupCard = document.getElementById('socialSetupCard');
  const connBar = document.getElementById('socialConnectedBar');
  const binId = getUsBinId();
  const key = getUsBinKey();
  const role = getMyRole();

  if (binId && key && role) {
    // Connected — hide setup, show connected bar
    if (setupCard) setupCard.classList.add('hidden');
    if (connBar) {
      connBar.classList.remove('hidden');
      const textEl = document.getElementById('socialConnectedText');
      const binEl = document.getElementById('socialConnectedBin');
      if (textEl) textEl.textContent = `Connected as ${role === 'hers' ? 'Her' : 'Him'}`;
      if (binEl) binEl.textContent = `Bin: ${binId.slice(0, 8)}...`;
    }
    // Auto-sync our data to partner
    syncAllToUs();
  } else {
    // Not connected — show setup
    if (setupCard) setupCard.classList.remove('hidden');
    if (connBar) connBar.classList.add('hidden');
  }

  renderSocialMoodGrid();
  renderSocialMoodHistory();
  renderSocialMessages('all');
  renderSocialFriends();
  updateSyncStatus();
}

// ── Mood ──
function renderSocialMoodGrid() {
  const grid = document.getElementById('socialMoodGrid');
  if (!grid) return;
  const data = getSocialData();
  const todayMood = data.moods?.[todayStr()]?.emoji || null;

  grid.innerHTML = SOCIAL_MOODS.map(m =>
    `<button class="social-mood-btn${todayMood === m.emoji ? ' active' : ''}" data-emoji="${m.emoji}" title="${m.label}">
      <span class="social-mood-emoji">${m.emoji}</span>
      <span class="social-mood-label">${m.label}</span>
    </button>`
  ).join('');

  // Current mood display
  const currentEl = document.getElementById('socialCurrentMood');
  if (currentEl) {
    if (todayMood) {
      const found = SOCIAL_MOODS.find(m => m.emoji === todayMood);
      currentEl.innerHTML = `Today: ${todayMood} <span style="color:var(--text3)">${found?.label || ''}</span>`;
    } else {
      currentEl.textContent = 'Tap to set your mood for today';
    }
  }

  // Click handlers
  grid.querySelectorAll('.social-mood-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const emoji = btn.dataset.emoji;
      const label = SOCIAL_MOODS.find(m => m.emoji === emoji)?.label || '';
      const d = getSocialData();
      if (!d.moods) d.moods = {};
      d.moods[todayStr()] = { emoji, label, time: new Date().toISOString() };
      saveSocialData(d);
      renderSocialMoodGrid();
      renderSocialMoodHistory();
      syncMoodToUs(emoji, label);
    });
  });
}

function renderSocialMoodHistory() {
  const el = document.getElementById('socialMoodHistory');
  if (!el) return;
  const data = getSocialData();
  const moods = data.moods || {};
  const days = Object.keys(moods).sort((a, b) => b.localeCompare(a)).slice(0, 14);

  if (days.length === 0) {
    el.innerHTML = '<div class="social-mood-empty">No mood history yet</div>';
    return;
  }

  el.innerHTML = days.map(day => {
    const m = moods[day];
    const d = new Date(day + 'T00:00:00');
    const label = d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
    return `<div class="social-mood-history-item">
      <span class="social-mood-h-date">${label}</span>
      <span class="social-mood-h-emoji">${m.emoji}</span>
      <span class="social-mood-h-label">${m.label}</span>
    </div>`;
  }).join('');
}

// Sync all data to Us/JSONBin
async function syncAllToUs(moodEmoji, moodLabel) {
  const role = getMyRole();
  if (!role) return;
  const data = await fetchUsData();
  if (!data) return;
  if (!data[role]) data[role] = {};

  // Mood
  if (moodEmoji) {
    data[role].mood = moodEmoji;
    data[role].moodLabel = moodLabel;
  }

  data[role].updatedAt = new Date().toISOString();

  // Sleep
  const lastSleep = sleepData[todayStr()]?.hours || sleepData[getYesterday()]?.hours || null;
  data[role].sleep = lastSleep;

  // Focus
  const todayFocus = focusData[todayStr()] || 0;
  data[role].focusToday = Math.round(todayFocus / 60); // minutes

  // Habits
  const todayLog = habitLog[todayStr()] || {};
  const habitsDone = Object.values(todayLog).filter(v => v).length;
  data[role].habitsDone = habitsDone;
  data[role].habitsTotal = habits.length;

  // Prayers
  const prayerLog = JSON.parse(localStorage.getItem('prayerLog') || '{}');
  const todayPrayers = prayerLog[todayStr()] || {};
  const prayersDone = Object.values(todayPrayers).filter(v => v).length;
  data[role].prayersDone = prayersDone;

  // Quran
  const quranChecked = JSON.parse(localStorage.getItem('quranChecked') || '[]');
  data[role].quranPct = Math.round(quranChecked.length / 114 * 100);

  // Messages (last 5)
  const msgs = getMessages().slice(-5).map(m => ({ text: m.text, cat: m.cat, time: m.time }));
  data[role].recentMessages = msgs;

  // Water
  data[role].water = waterData[todayStr()] || 0;
  data[role].waterTarget = waterTarget || 8;

  await saveUsData(data);
}

// Backward compat
function syncMoodToUs(emoji, label) { syncAllToUs(emoji, label); }

// ── Messages ──
function getMessages() {
  return JSON.parse(localStorage.getItem('socialMessages') || '[]');
}
function saveMessages(msgs) {
  localStorage.setItem('socialMessages', JSON.stringify(msgs));
}

function renderSocialMessages(filter) {
  const feed = document.getElementById('socialMsgFeed');
  if (!feed) return;
  let msgs = getMessages();
  if (filter && filter !== 'all') {
    msgs = msgs.filter(m => m.cat === filter);
  }
  // Sort newest first
  msgs.sort((a, b) => (b.time || '').localeCompare(a.time || ''));

  if (msgs.length === 0) {
    feed.innerHTML = '<div class="social-msg-empty">No messages yet. Send one!</div>';
    return;
  }

  feed.innerHTML = msgs.map(m => {
    const catColors = { motivation: (App.currentAccent || '#6b1a1a'), reminder: '#c49a3c', duaa: '#7a5a8a' };
    const color = catColors[m.cat] || 'var(--accent)';
    const dateStr = m.time ? timeAgo(m.time) : '';
    return `<div class="social-msg-item">
      <div class="social-msg-top">
        <span class="social-msg-tag" style="background:${color}20;color:${color}">${m.cat || 'general'}</span>
        <span class="social-msg-time">${dateStr}</span>
      </div>
      <div class="social-msg-text">${escHtml(m.text)}</div>
      <button class="social-msg-del" data-id="${m.id}" title="Delete">✕</button>
    </div>`;
  }).join('');

  // Delete handlers
  feed.querySelectorAll('.social-msg-del').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.id;
      const all = getMessages().filter(m => m.id !== id);
      saveMessages(all);
      const activeCat = document.querySelector('.social-msg-cat.active')?.dataset.cat || 'all';
      renderSocialMessages(activeCat);
    });
  });
}

// Send message
const socialSendEl = document.getElementById('socialSendMsg');
if (socialSendEl) socialSendEl.addEventListener('click', () => {
  const input = document.getElementById('socialMsgInput');
  const catSel = document.getElementById('socialMsgCat');
  if (!input || !input.value.trim()) return;
  const msgs = getMessages();
  msgs.push({
    id: Date.now().toString(),
    text: input.value.trim(),
    cat: catSel?.value || 'motivation',
    time: new Date().toISOString(),
    from: 'me',
  });
  saveMessages(msgs);
  input.value = '';
  const activeCat = document.querySelector('.social-msg-cat.active')?.dataset.cat || 'all';
  renderSocialMessages(activeCat);
  showToast('Message sent', 'success');
});

// Message category filter
document.querySelectorAll('.social-msg-cat').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.social-msg-cat').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    renderSocialMessages(btn.dataset.cat);
  });
});

// ── Friends' Progress ──
async function renderSocialFriends() {
  const el = document.getElementById('socialFriendsProgress');
  if (!el) return;

  const role = getMyRole();
  if (!role) {
    el.innerHTML = '<div class="social-no-friends">Connect via JSONBin in the Us page to see friends\' progress.</div>';
    return;
  }

  el.innerHTML = '<div class="social-loading">Loading friend data...</div>';
  const data = await fetchUsData();
  if (!data) {
    el.innerHTML = '<div class="social-no-friends">Could not fetch data. Check connection.</div>';
    return;
  }

  const partnerRole = role === 'hers' ? 'his' : 'hers';
  const partner = data[partnerRole] || {};
  const partnerLabel = partnerRole === 'hers' ? 'Her' : 'Him';

  if (!partner.mood && !partner.sleep && !partner.quranPct) {
    el.innerHTML = `<div class="social-no-friends">${partnerLabel} hasn't updated yet.</div>`;
    return;
  }

  const updatedStr = partner.updatedAt ? timeAgo(partner.updatedAt) : 'unknown';

  const focusMin = partner.focusToday || 0;
  const focusStr = focusMin >= 60 ? `${(focusMin/60).toFixed(1)}h` : `${focusMin}m`;

  el.innerHTML = `
    <div class="social-friend-card">
      <div class="social-friend-header">
        <span class="social-friend-name">${partnerLabel}'s Today</span>
        <span class="social-friend-updated">Updated ${updatedStr}</span>
      </div>
      <div class="social-friend-stats">
        <div class="social-friend-stat">
          <span class="social-friend-stat-icon">${partner.mood || '—'}</span>
          <span class="social-friend-stat-label">${partner.moodLabel || 'No mood'}</span>
        </div>
        <div class="social-friend-stat">
          <span class="social-friend-stat-icon">😴</span>
          <span class="social-friend-stat-label">${partner.sleep ? partner.sleep + 'h sleep' : 'No sleep data'}</span>
        </div>
        <div class="social-friend-stat">
          <span class="social-friend-stat-icon">🎯</span>
          <span class="social-friend-stat-label">${focusStr} focus</span>
        </div>
        <div class="social-friend-stat">
          <span class="social-friend-stat-icon">✅</span>
          <span class="social-friend-stat-label">${partner.habitsDone || 0}/${partner.habitsTotal || 0} habits</span>
        </div>
        <div class="social-friend-stat">
          <span class="social-friend-stat-icon">🕌</span>
          <span class="social-friend-stat-label">${partner.prayersDone || 0}/5 prayers</span>
        </div>
        ${partner.quranPct != null ? `
        <div class="social-friend-stat">
          <span class="social-friend-stat-icon">📖</span>
          <span class="social-friend-stat-label">${partner.quranPct}% Quran</span>
        </div>` : ''}
        <div class="social-friend-stat">
          <span class="social-friend-stat-icon">💧</span>
          <span class="social-friend-stat-label">${partner.water || 0}/${partner.waterTarget || 8} water</span>
        </div>
      </div>
      ${partner.recentMessages?.length ? `
      <div class="social-friend-messages">
        <div class="social-friend-msg-title">Recent Messages</div>
        ${partner.recentMessages.map(m => `
          <div class="social-friend-msg-item">
            <span class="social-friend-msg-cat">${m.cat}</span>
            <span class="social-friend-msg-text">${escHtml(m.text)}</span>
          </div>`).join('')}
      </div>` : ''}
      ${partner.note ? `<div class="social-friend-note">"${escHtml(partner.note)}"</div>` : ''}
    </div>`;
}

function updateSyncStatus() {
  const statusEl = document.getElementById('socialSyncStatus');
  if (!statusEl) return;
  const binId = getUsBinId();
  const role = getMyRole();
  if (binId && role) {
    statusEl.textContent = `Connected as ${role === 'hers' ? 'Her' : 'Him'}`;
    statusEl.style.color = '#34d399';
  } else {
    statusEl.textContent = 'Not connected';
    statusEl.style.color = 'var(--text3)';
  }
}

// Refresh button
const socialRefreshEl = document.getElementById('socialRefreshBtn');
if (socialRefreshEl) socialRefreshEl.addEventListener('click', () => {
  renderSocialPage();
  showToast('Refreshed', 'success');
});

// ── Social Connection Setup ──
// Role toggle
document.querySelectorAll('.social-role-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.social-role-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
  });
});

// Connect button
const socialConnectBtn = document.getElementById('socialConnectBtn');
if (socialConnectBtn) socialConnectBtn.addEventListener('click', async () => {
  const key = document.getElementById('socialBinKeyInput')?.value.trim();
  const existingBinId = document.getElementById('socialBinIdInput')?.value.trim();
  const roleBtn = document.querySelector('.social-role-btn.active');
  const role = roleBtn?.dataset.role || 'hers';

  if (!key) {
    showToast('Please enter your JSONBin API Key', 'error');
    return;
  }

  socialConnectBtn.disabled = true;
  socialConnectBtn.textContent = 'Connecting…';

  let binId = existingBinId;
  if (!binId) {
    // Create a new bin
    binId = await createUsBin(key);
    if (!binId) {
      showToast('Could not create bin. Check your API key.', 'error');
      socialConnectBtn.disabled = false;
      socialConnectBtn.textContent = 'Connect';
      return;
    }
    showToast(`Bin created! Share this ID with your partner: ${binId}`, 'success');
  }

  localStorage.setItem('usBinId', binId);
  localStorage.setItem('usBinKey', key);
  localStorage.setItem('myRole', role);

  socialConnectBtn.disabled = false;
  socialConnectBtn.textContent = 'Connect';

  showToast('Connected successfully!', 'success');
  renderSocialPage();
});

// Disconnect button
const socialDisconnectBtn = document.getElementById('socialDisconnectBtn');
if (socialDisconnectBtn) socialDisconnectBtn.addEventListener('click', () => {
  localStorage.removeItem('usBinId');
  localStorage.removeItem('usBinKey');
  localStorage.removeItem('myRole');
  showToast('Disconnected', 'success');
  renderSocialPage();
});


// ══════════════════════════════════════════════════════════
// 📖 QURAN KHATMA TRACKER
// ══════════════════════════════════════════════════════════

// Verse counts for all 114 surahs
const SURAH_VERSES = [7,286,200,176,120,165,206,75,129,109,123,111,43,52,99,128,111,110,98,135,112,78,118,64,77,227,93,88,69,60,34,30,73,54,45,83,182,88,75,85,54,53,89,59,37,35,38,29,18,45,60,49,62,55,78,96,29,22,24,13,14,11,11,18,12,12,30,52,52,44,28,28,20,56,40,31,50,40,46,42,29,19,36,25,22,17,19,26,30,20,15,21,11,8,8,19,5,8,8,11,11,8,3,9,5,4,7,3,6,3,5,4,5,6];

let qrSelectedSurah = 0;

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

// ── Khatma Deadline Tracker ──
function renderKhatmaDeadline() {
  const deadlineStr = quranData.deadline;
  const deadlineInput = document.getElementById('khatmaDeadline');
  const trackStatus   = document.getElementById('khatmaTrackStatus');
  const trackBadge    = document.getElementById('khatmaTrackBadge');
  const trackInfo     = document.getElementById('khatmaTrackInfo');

  if (deadlineInput && deadlineStr) deadlineInput.value = deadlineStr;

  if (!deadlineStr) { if (trackStatus) trackStatus.style.display = 'none'; return; }
  if (!trackStatus) return;
  trackStatus.style.display = 'flex';
  trackStatus.style.flexDirection = 'column';
  trackStatus.style.alignItems = 'flex-end';

  const now = new Date();
  const deadline = new Date(deadlineStr + 'T23:59:59');
  const daysLeft = Math.max(0, Math.ceil((deadline - now) / 86400000));
  const totalSurahs = 114;
  const doneSurahs  = quranData.checked.length;
  const remaining   = totalSurahs - doneSurahs;

  // Total pages (604) approach
  const totalPages = 604;
  const donePages  = Math.round((doneSurahs / 114) * 604);
  const pagesLeft  = totalPages - donePages;
  const pagesPerDay = daysLeft > 0 ? (pagesLeft / daysLeft) : pagesLeft;

  // Calculate expected progress
  const deadlineDays = Math.max(1, Math.ceil((deadline - (new Date(quranData.deadlineStart || now.toISOString().slice(0,10) + 'T00:00:00'))) / 86400000));
  const totalDays = deadlineDays;
  const elapsed   = totalDays - daysLeft;
  const expectedPct = elapsed / totalDays;
  const actualPct   = doneSurahs / 114;

  let status = 'on-track', label = 'On Track', info = '';
  if (actualPct > expectedPct + 0.05) {
    status = 'ahead'; label = 'Ahead';
    info = `${Math.round((actualPct - expectedPct) * 100)}% ahead of schedule`;
  } else if (actualPct < expectedPct - 0.05) {
    status = 'behind'; label = 'Behind';
    info = `${Math.round((expectedPct - actualPct) * 100)}% behind schedule`;
  } else {
    info = 'Great pace!';
  }

  if (trackBadge) { trackBadge.textContent = label; trackBadge.className = `khatma-track-badge ${status}`; }
  if (trackInfo) trackInfo.textContent = `${daysLeft} days left · ${remaining} surahs to go · ${pagesPerDay.toFixed(1)} pages/day needed`;
}

// ── Hijri Calendar Month View ──
const ISLAMIC_EVENTS = {
  '1-1': 'Islamic New Year', '1-10': 'Day of Ashura',
  '3-12': 'Mawlid al-Nabi', '7-27': 'Isra & Mi\'raj',
  '8-15': 'Mid-Sha\'ban', '9-1': 'Ramadan begins',
  '9-27': 'Laylat al-Qadr (est.)', '10-1': 'Eid al-Fitr',
  '12-8': 'Day of Tarwiyah', '12-9': 'Day of Arafah', '12-10': 'Eid al-Adha',
};

let hijriCalOffset = 0; // month offset from current

function hijriMonthDays(month, year) {
  // Hijri months alternate 30/29, with possible correction for Dhu al-Hijjah in leap years
  const leapYears = [2, 5, 7, 10, 13, 16, 18, 21, 24, 26, 29];
  const isLeap = leapYears.includes(year % 30);
  if (month === 12 && isLeap) return 30;
  return month % 2 === 1 ? 30 : 29;
}

function getHijriMonthStart(hYear, hMonth) {
  // Approximate: find Gregorian date of 1st of Hijri month
  // Use brute force from a known epoch — walk days until we hit the target month
  const target = { year: hYear, month: hMonth };
  // Start from a reasonable date near the target
  const epochGreg = new Date(2024, 5, 7); // ~1 Dhu al-Hijjah 1445
  const epochHijri = { year: 1445, month: 12, day: 1 };

  // Rough estimate: (target - epoch) in Hijri months * 29.53 days
  const monthsDiff = (target.year - epochHijri.year) * 12 + (target.month - epochHijri.month);
  const estDays = Math.round(monthsDiff * 29.53059);
  const estDate = new Date(epochGreg);
  estDate.setDate(estDate.getDate() + estDays);

  // Refine: adjust until toHijri matches
  for (let i = -5; i <= 5; i++) {
    const d = new Date(estDate);
    d.setDate(d.getDate() + i);
    const h = toHijri(d);
    if (h.year === target.year && h.month === target.month && h.day === 1) return d;
  }
  // Fallback: wider search
  for (let i = -15; i <= 15; i++) {
    const d = new Date(estDate);
    d.setDate(d.getDate() + i);
    const h = toHijri(d);
    if (h.year === target.year && h.month === target.month && h.day === 1) return d;
  }
  return estDate; // best estimate
}

function renderHijriCalendar() {
  const now = new Date();
  const todayH = toHijri(now);
  const viewMonth = todayH.month + hijriCalOffset;
  let hMonth = ((viewMonth - 1) % 12 + 12) % 12 + 1;
  let hYear = todayH.year + Math.floor((viewMonth - 1) / 12);

  const monthEl = document.getElementById('hijriCalMonth');
  const subEl = document.getElementById('hijriCalSub');
  const gridEl = document.getElementById('hijriCalGrid');
  const eventsEl = document.getElementById('hijriCalEvents');
  if (!gridEl) return;

  monthEl.textContent = `${HIJRI_MONTHS_AR[hMonth - 1]} ${hYear} هـ`;
  subEl.textContent = HIJRI_MONTHS[hMonth - 1] + ' ' + hYear + ' AH';

  const numDays = hijriMonthDays(hMonth, hYear);
  const firstGreg = getHijriMonthStart(hYear, hMonth);
  const firstDow = (firstGreg.getDay() + 1) % 7; // Sat=0

  let html = '';
  // Empty cells before start
  for (let i = 0; i < firstDow; i++) html += '<div class="hijri-cal-day empty"></div>';

  // Day cells
  const eventKeys = [];
  for (let d = 1; d <= numDays; d++) {
    const eventKey = `${hMonth}-${d}`;
    const event = ISLAMIC_EVENTS[eventKey];
    const isToday = d === todayH.day && hMonth === todayH.month && hYear === todayH.year;
    const classes = ['hijri-cal-day'];
    if (isToday) classes.push('today');
    if (event) { classes.push('has-event'); eventKeys.push({ day: d, name: event }); }

    html += `<div class="${classes.join(' ')}">
      <span class="hijri-day-num">${d}</span>
      ${event ? '<span class="hijri-day-dot"></span>' : ''}
    </div>`;
  }
  gridEl.innerHTML = html;

  // Events list
  if (eventKeys.length > 0) {
    eventsEl.innerHTML = eventKeys.map(e =>
      `<div class="hijri-event-item"><span class="hijri-event-dot"></span><span>${e.name}</span><span class="hijri-event-day">${e.day} ${HIJRI_MONTHS_AR[hMonth - 1]}</span></div>`
    ).join('');
    eventsEl.style.display = 'block';
  } else {
    eventsEl.style.display = 'none';
  }
}

// Keep backwards compat
function renderHijriWidget() { renderHijriCalendar(); }

document.getElementById('hijriPrev')?.addEventListener('click', () => { hijriCalOffset--; renderHijriCalendar(); });
document.getElementById('hijriNext')?.addEventListener('click', () => { hijriCalOffset++; renderHijriCalendar(); });

// ── Quran Bookmark ──
function renderQuranBookmark() {
  const card = document.getElementById('quranBookmarkCard');
  const surahEl = document.getElementById('quranBookmarkSurah');
  if (!card) return;
  const bookmark = quranData.bookmark;
  if (bookmark && bookmark.surah) {
    const s = SURAHS[bookmark.surah - 1];
    card.style.display = 'flex';
    if (surahEl) surahEl.textContent = `${s.ar} — ${s.en} (Surah ${s.n})`;
  } else {
    card.style.display = 'none';
  }
}

document.getElementById('qrBookmark')?.addEventListener('click', () => {
  quranData.bookmark = { surah: qrCurrentSurah, date: new Date().toISOString() };
  saveQuranData();
  const btn = document.getElementById('qrBookmark');
  if (btn) btn.textContent = '★ Bookmarked';
  showToast('Bookmark saved', 'success');
});

document.getElementById('quranBookmarkGo')?.addEventListener('click', () => {
  if (quranData.bookmark?.surah) openQuranReader(quranData.bookmark.surah);
});

// ── Quran Reading Report ──
function renderQuranReport(range) {
  const statsEl = document.getElementById('quranReportStats');
  if (!statsEl) return;

  const now = new Date();
  const checked = quranData.checked || [];
  const khatmas = quranData.khatmas || [];
  const pagesLog = quranData.pagesLog || {};

  if (range === 'month') {
    const thisMonth = now.toISOString().slice(0, 7);
    let pagesThisMonth = 0, daysLogged = 0, streak = 0, maxStreak = 0;

    // Count pages this month
    Object.entries(pagesLog).forEach(([k, v]) => {
      if (k.startsWith(thisMonth)) { pagesThisMonth += v; daysLogged++; }
    });

    // Streak: consecutive days with surahs checked (approximate)
    for (let i = 0; i < 60; i++) {
      const d = new Date(); d.setDate(d.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      if (pagesLog[key] > 0) { streak++; if (streak > maxStreak) maxStreak = streak; }
      else if (i > 0) break;
    }

    const avgPerDay = daysLogged > 0 ? (pagesThisMonth / daysLogged).toFixed(1) : '0';

    statsEl.innerHTML = `
      <div class="quran-rpt-stat"><div class="quran-rpt-val">${checked.length}</div><div class="quran-rpt-lbl">Surahs Read</div></div>
      <div class="quran-rpt-stat"><div class="quran-rpt-val">${Math.round((checked.length / 114) * 604)}</div><div class="quran-rpt-lbl">Est. Pages</div></div>
      <div class="quran-rpt-stat"><div class="quran-rpt-val">${pagesThisMonth}</div><div class="quran-rpt-lbl">Pages This Month</div></div>
      <div class="quran-rpt-stat"><div class="quran-rpt-val">${avgPerDay}</div><div class="quran-rpt-lbl">Avg Pages/Day</div></div>
      <div class="quran-rpt-stat"><div class="quran-rpt-val">${streak}</div><div class="quran-rpt-lbl">Current Streak</div></div>
      <div class="quran-rpt-stat"><div class="quran-rpt-val">${khatmas.length}</div><div class="quran-rpt-lbl">Khatmas</div></div>
    `;
  } else {
    // Yearly
    let totalPages = 0, monthsActive = 0;
    const thisYear = now.getFullYear().toString();
    Object.entries(pagesLog).forEach(([k, v]) => {
      if (k.startsWith(thisYear)) { totalPages += v; }
    });
    // Count active months
    const activeMonths = new Set();
    Object.keys(pagesLog).forEach(k => { if (k.startsWith(thisYear)) activeMonths.add(k.slice(0, 7)); });
    monthsActive = activeMonths.size;

    statsEl.innerHTML = `
      <div class="quran-rpt-stat"><div class="quran-rpt-val">${checked.length}/114</div><div class="quran-rpt-lbl">Surahs Read</div></div>
      <div class="quran-rpt-stat"><div class="quran-rpt-val">${Math.round((checked.length / 114) * 100)}%</div><div class="quran-rpt-lbl">Progress</div></div>
      <div class="quran-rpt-stat"><div class="quran-rpt-val">${totalPages}</div><div class="quran-rpt-lbl">Pages This Year</div></div>
      <div class="quran-rpt-stat"><div class="quran-rpt-val">${monthsActive}</div><div class="quran-rpt-lbl">Active Months</div></div>
      <div class="quran-rpt-stat"><div class="quran-rpt-val">${khatmas.length}</div><div class="quran-rpt-lbl">Khatmas</div></div>
      <div class="quran-rpt-stat"><div class="quran-rpt-val">${khatmas.length > 0 ? new Date(khatmas[khatmas.length - 1].date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '--'}</div><div class="quran-rpt-lbl">Last Khatma</div></div>
    `;
  }
}

document.querySelectorAll('.quran-report-range').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.quran-report-range').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    renderQuranReport(btn.dataset.range);
  });
});

// Deadline event listeners
const khatmaSetDeadlineBtn = document.getElementById('khatmaSetDeadline');
const khatmaClearDeadlineBtn = document.getElementById('khatmaClearDeadline');

if (khatmaSetDeadlineBtn) {
  khatmaSetDeadlineBtn.addEventListener('click', () => {
    const val = document.getElementById('khatmaDeadline').value;
    if (!val) { showToast('Choose a date first', 'error'); return; }
    quranData.deadline = val;
    if (!quranData.deadlineStart) quranData.deadlineStart = todayStr();
    saveQuranData();
    renderKhatmaDeadline();
    showToast('Deadline set', 'success');
  });
}
if (khatmaClearDeadlineBtn) {
  khatmaClearDeadlineBtn.addEventListener('click', () => {
    quranData.deadline = null;
    quranData.deadlineStart = null;
    saveQuranData();
    document.getElementById('khatmaDeadline').value = '';
    document.getElementById('khatmaTrackStatus').style.display = 'none';
    showToast('Deadline cleared', 'success');
  });
}

// ── Render full Quran page ──
function renderQuranPage() {
  renderQuranRing();
  renderQuranStats();
  renderQuranHistory();
  renderQuranSurahs();
  updateQuranGoalBar();
  renderHijriCalendar();
  renderQuranBookmark();
  renderQuranReport('month');

  const goalEl = document.getElementById('quranGoalInput');
  if (goalEl) goalEl.value = quranData.pagesGoal || '';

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

function toggleSurahDone(n) {
  const idx = quranData.checked.indexOf(n);
  if (idx === -1) {
    quranData.checked.push(n);
    showToast(`✓ ${SURAHS[n-1].ar} — بارك الله فيك`, 'success');
  } else {
    quranData.checked.splice(idx, 1);
  }
  saveQuranData();
  if (quranData.checked.length === 114) {
    const khatmaRecord = { date: new Date().toISOString(), surahsOrder: [...quranData.checked] };
    quranData.khatmas.push(khatmaRecord);
    saveQuranData();
    shareKhatmaToUs();
    setTimeout(() => {
      document.getElementById('quranCompletionBanner').style.display = 'flex';
      launchConfetti();
    }, 300);
  } else {
    document.getElementById('quranCompletionBanner').style.display = 'none';
  }
  renderQuranPage();
  syncQuranToUs();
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
    const isDone    = checked.includes(s.n);
    const isActive  = s.n === qrSelectedSurah;
    const verses    = SURAH_VERSES[s.n - 1];
    return `
      <div class="qs-card ${isDone ? 'done' : ''} ${isActive ? 'active' : ''}" data-surah="${s.n}">
        <div class="qs-num">${String(s.n).padStart(2,'0')}</div>
        <div class="qs-info">
          <div class="qs-en">${s.en}</div>
          <div class="qs-ar">${s.ar}</div>
          <div class="qs-meta">${verses} verses · Juz ${s.juz}</div>
        </div>
        <div class="qs-check-btn ${isDone ? 'checked' : ''}" data-check="${s.n}" title="Mark as read">
          ${isDone ? '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"/></svg>' : ''}
        </div>
      </div>`;
  }).join('');

  // Card click → open reader
  grid.querySelectorAll('.qs-card').forEach(card => {
    card.addEventListener('click', (e) => {
      if (e.target.closest('[data-check]')) return;
      openQuranReader(parseInt(card.dataset.surah));
    });
  });

  // Checkmark click → toggle done
  grid.querySelectorAll('[data-check]').forEach(check => {
    check.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleSurahDone(parseInt(check.dataset.check));
    });
  });
}

// ── Quran Reader ──
let qrCurrentSurah = 1;
// In-memory cache (session) — persistent cache stored in localStorage under 'qrSurah_N'
const qrCache = {};

function qrLoadFromStorage(num) {
  try {
    const raw = localStorage.getItem(`qrSurah_${num}`);
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}

function qrSaveToStorage(num, data) {
  try { localStorage.setItem(`qrSurah_${num}`, JSON.stringify(data)); } catch {}
}

async function openQuranReader(num) {
  qrCurrentSurah   = num;
  qrSelectedSurah  = num;
  document.getElementById('quranReaderModal').classList.remove('hidden');
  document.body.style.overflow = 'hidden';
  // Update selected highlight in the list
  document.querySelectorAll('.qs-card').forEach(c => {
    c.classList.toggle('active', parseInt(c.dataset.surah) === num);
  });
  await loadQrSurah(num);
}

function closeQuranReader() {
  document.getElementById('quranReaderModal').classList.add('hidden');
  document.body.style.overflow = '';
}

function toArabicNumerals(n) {
  return n.toString().replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
}

async function loadQrSurah(num) {
  const s = SURAHS[num - 1];
  document.getElementById('qrSurahAr').textContent = s.ar;
  document.getElementById('qrSurahEn').textContent = s.en;

  const markBtn = document.getElementById('qrMarkDone');
  const isDone = quranData.checked.includes(num);
  markBtn.textContent = isDone ? '✓ Done' : 'Mark Done';
  markBtn.style.opacity = isDone ? '0.5' : '1';

  const bookmarkBtn = document.getElementById('qrBookmark');
  if (bookmarkBtn) {
    const isBookmarked = quranData.bookmark?.surah === num;
    bookmarkBtn.textContent = isBookmarked ? '★ Bookmarked' : '☆ Bookmark';
  }

  const prevBtn = document.getElementById('qrPrev');
  const nextBtn = document.getElementById('qrNext');
  if (prevBtn) prevBtn.disabled = num === 1;
  if (nextBtn) nextBtn.disabled = num === 114;

  const body = document.getElementById('qrBody');
  body.innerHTML = '<div class="qr-loading">جاري التحميل…</div>';
  body.scrollTop = 0;

  // 1. Check in-memory cache (fastest)
  if (!qrCache[num]) {
    // 2. Check localStorage (offline, instant after first load)
    const saved = qrLoadFromStorage(num);
    if (saved) qrCache[num] = saved;
  }

  if (qrCache[num]) {
    // Render immediately from cache — no spinner needed
    qrRenderSurah(body, num, qrCache[num], s);
    return;
  }

  // 3. Fetch from free API (first time only)
  try {
    const res  = await fetch(`https://api.alquran.cloud/v1/surah/${num}`);
    const json = await res.json();
    if (json.code !== 200) throw new Error('API error');
    const data = json.data;
    qrCache[num] = data;
    qrSaveToStorage(num, data);   // save for offline use
    qrRenderSurah(body, num, data, s);
  } catch (err) {
    body.innerHTML = `<div class="qr-loading">تعذّر التحميل — يحتاج إنترنت في المرة الأولى فقط<br/><small style="direction:ltr;font-size:11px;opacity:0.5;">${err.message}</small></div>`;
  }
}

function qrRenderSurah(body, num, data, s) {
  const ayahs   = data.ayahs;
  const revType = data.revelationType === 'Meccan' ? 'مكية' : 'مدنية';
  const showBismillah = num !== 1 && num !== 9;

  // Build continuous inline flow: text ﴿num﴾ text ﴿num﴾ ...
  const inlineAyahs = ayahs.map(a =>
    `${a.text} <span class="qr-ayah-num">﴿${toArabicNumerals(a.numberInSurah)}﴾</span> `
  ).join('');

  body.innerHTML = `
    <div class="qr-surah-title-block">
      <div class="qr-title-ornament">﴿ ${toArabicNumerals(num)} ﴾</div>
      <div class="qr-title-name">${s.ar}</div>
      <div class="qr-title-meta">${s.en}  ·  ${revType}  ·  ${data.numberOfAyahs} آية</div>
      <div class="qr-title-divider"></div>
    </div>
    ${showBismillah ? `<div class="qr-bismillah">بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ</div>` : ''}
    <div class="qr-mushaf-text">${inlineAyahs}</div>
  `;
}

document.getElementById('qrClose')?.addEventListener('click', closeQuranReader);
document.getElementById('quranReaderModal')?.addEventListener('click', e => {
  if (e.target === e.currentTarget) closeQuranReader();
});
document.getElementById('qrPrev')?.addEventListener('click', () => {
  if (qrCurrentSurah > 1) loadQrSurah(--qrCurrentSurah);
});
document.getElementById('qrNext')?.addEventListener('click', () => {
  if (qrCurrentSurah < 114) loadQrSurah(++qrCurrentSurah);
});
document.getElementById('qrMarkDone')?.addEventListener('click', () => {
  toggleSurahDone(qrCurrentSurah);
  const isDone = quranData.checked.includes(qrCurrentSurah);
  const markBtn = document.getElementById('qrMarkDone');
  markBtn.textContent = isDone ? '✓ Read' : 'Mark Read';
  markBtn.style.opacity = isDone ? '0.5' : '1';
});
document.addEventListener('keydown', e => {
  const modal = document.getElementById('quranReaderModal');
  if (modal && !modal.classList.contains('hidden')) {
    if (e.key === 'Escape') closeQuranReader();
    if (e.key === 'ArrowRight' && qrCurrentSurah > 1)   loadQrSurah(--qrCurrentSurah);
    if (e.key === 'ArrowLeft'  && qrCurrentSurah < 114) loadQrSurah(++qrCurrentSurah);
  }
});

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
    showToast('Khatma shared!', 'success');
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
document.getElementById('quranSaveGoal')?.addEventListener('click', () => {
  const val = parseInt(document.getElementById('quranGoalInput').value);
  if (val > 0) {
    quranData.pagesGoal = val;
    saveQuranData();
    renderQuranStats();
    updateQuranGoalBar();
    showToast(`Goal set: ${val} pages/day`, 'success');
  }
});

document.getElementById('quranLogPages')?.addEventListener('click', () => {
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
      showToast(`Daily goal reached! ${done}/${goal} pages — ماشاء الله!`, 'success');
    } else {
      showToast(`+${val} pages logged`, 'success');
    }
  }
});

document.getElementById('quranResetKhatma')?.addEventListener('click', () => {
  if (confirm('Start a new Khatma? This will uncheck all surahs (your history is kept).')) {
    quranData.checked = [];
    saveQuranData();
    document.getElementById('quranCompletionBanner').style.display = 'none';
    renderQuranPage();
    showToast('New Khatma started! بسم الله', 'success');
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

// ── PRAYER TIMES (Ramadan page removed — safe skip) ──
const fetchPrayerTimesEl = document.getElementById('fetchPrayerTimes');
if (fetchPrayerTimesEl) fetchPrayerTimesEl.addEventListener('click', async () => {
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
        <div class="qadr-check-item ${night.salah ? 'done' : ''}" data-night="${n}" data-type="salah"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2z"/><path d="M8 12l3 3 5-5"/></svg> Qiyam</div>
        <div class="qadr-check-item ${night.quran ? 'done' : ''}" data-night="${n}" data-type="quran"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg> Quran</div>
        <div class="qadr-check-item ${night.dua ? 'done' : ''}" data-night="${n}" data-type="dua"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M7 11V7a5 5 0 0 1 10 0v4"/><path d="M4 15a8 8 0 0 0 16 0"/></svg> Du'a</div>
        <div class="qadr-check-item ${night.tahajjud ? 'done' : ''}" data-night="${n}" data-type="tahajjud"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg> Tahajjud</div>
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

// ── HIFZ TRACKER (All 114 surahs) ──
let hifzFilter = 'all';

function renderHifzGrid() {
  const grid = document.getElementById('hifzGrid');
  const badge = document.getElementById('hifzBadge');
  const bar = document.getElementById('hifzProgressBar');
  const progressText = document.getElementById('hifzProgressText');
  if (!grid) return;
  const memorized = ramadanData.hifz || [];
  const count = memorized.length;
  const pct = Math.round((count / 114) * 100);

  if (badge) badge.textContent = `${count}/114 surahs`;
  if (bar) bar.style.width = pct + '%';
  if (progressText) progressText.textContent = `${pct}% memorized (${count} of 114)`;

  // Filter surahs
  const filtered = SURAHS.filter(s => {
    if (hifzFilter === 'memorized') return memorized.includes(s.n);
    if (hifzFilter === 'remaining') return !memorized.includes(s.n);
    return true;
  });

  grid.innerHTML = filtered.map(s => `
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
        const surah = SURAHS.find(s => s.n === n);
        showToast(`Memorized ${surah.ar} — ma sha Allah!`, 'success');
      } else {
        ramadanData.hifz.splice(idx, 1);
      }
      saveRamadanData();
      renderHifzGrid();
    });
  });
}

// Hifz filter buttons
document.querySelectorAll('.hifz-filter').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.hifz-filter').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    hifzFilter = btn.dataset.filter;
    renderHifzGrid();
  });
});

// ── Render Prayers Page (master function) ──
function renderPrayersPage() {
  const city = localStorage.getItem('ramadanCity') || '';
  const cityEl = document.getElementById('ramadanCity');
  if (cityEl && city) cityEl.value = city;

  // Restore saved prayer times
  if (ramadanData.prayerTimes && ramadanData.prayerTimes.Fajr) {
    displayPrayerTimes(ramadanData.prayerTimes);
  }

  renderAdhkar('morning');
  renderAdhkar('evening');
  renderHifzGrid();
  startPrayerCountdown();
  updatePrayerNotifBtn();
}

// ── Prayer Notification Toggle ──
function updatePrayerNotifBtn() {
  const btn = document.getElementById('prayerNotifToggle');
  if (!btn) return;
  const enabled = localStorage.getItem('prayerNotifsEnabled') === 'true';
  btn.textContent = enabled ? 'Enabled' : 'Enable';
  btn.classList.toggle('active', enabled);
}

const prayerNotifToggle = document.getElementById('prayerNotifToggle');
if (prayerNotifToggle) {
  prayerNotifToggle.addEventListener('click', async () => {
    const enabled = localStorage.getItem('prayerNotifsEnabled') === 'true';
    if (!enabled) {
      // Request notification permission
      if (Notification.permission === 'default') {
        const perm = await Notification.requestPermission();
        if (perm !== 'granted') { showToast('Notification permission denied', 'error'); return; }
      }
      if (Notification.permission !== 'granted') { showToast('Notifications blocked — check browser settings', 'error'); return; }
      localStorage.setItem('prayerNotifsEnabled', 'true');
      showToast('Prayer notifications enabled', 'success');
      if (ramadanData.prayerTimes && ramadanData.prayerTimes.Fajr) {
        scheduleAllPrayerNotifs(ramadanData.prayerTimes);
      }
    } else {
      localStorage.setItem('prayerNotifsEnabled', 'false');
      showToast('Prayer notifications disabled', 'success');
    }
    updatePrayerNotifBtn();
  });
}

// ── GOOD DEEDS (Ramadan page removed — safe skip) ──
const addDeedEl = document.getElementById('addDeed');
const deedInputEl = document.getElementById('deedInput');
if (addDeedEl) addDeedEl.addEventListener('click', addGoodDeed);
if (deedInputEl) deedInputEl.addEventListener('keydown', e => { if (e.key === 'Enter') addGoodDeed(); });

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
        new Notification('السحور — ٣٠ دقيقة', {
          body: 'تسحّري قبل الفجر — السحور بركة وسنة النبي ﷺ',
          silent: false,
        });
      }, msSuhoor);
      scheduledNotifs.push(t);
    }
  }
}

// Enable notifications button (Ramadan page removed — safe skip)
const enableNotifEl = document.getElementById('enableNotifBtn');
if (enableNotifEl) enableNotifEl.addEventListener('click', async () => {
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

const weeklyReportEl = document.getElementById('weeklyReportBtn');
if (weeklyReportEl) weeklyReportEl.addEventListener('click', showWeeklyReport);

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
      <div class="report-title"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="vertical-align:-2px;margin-right:4px"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>Week of ${new Date(days[0]).toLocaleDateString('en-US',{month:'short',day:'numeric'})} – ${new Date(days[6]).toLocaleDateString('en-US',{month:'short',day:'numeric'})}</div>
    </div>

    <div class="report-grid">
      <div class="report-stat">
        <div class="report-stat-icon"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#f59e0b" stroke-width="2"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/></svg></div>
        <div class="report-stat-val">${morningDone}</div>
        <div class="report-stat-lbl">Morning adhkar<br/><span style="font-size:9px;color:var(--text3);">of ${morningTotal} possible</span></div>
        <div class="report-bar-wrap"><div class="report-bar" style="width:${Math.min(100,Math.round(morningDone/morningTotal*100))}%;background:linear-gradient(90deg,#f59e0b,#fb923c)"></div></div>
      </div>
      <div class="report-stat">
        <div class="report-stat-icon"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#a78bfa" stroke-width="2"><path d="M17 18a5 5 0 0 0-10 0"/><line x1="12" y1="9" x2="12" y2="2"/><line x1="4.22" y1="10.22" x2="5.64" y2="11.64"/><line x1="1" y1="18" x2="3" y2="18"/><line x1="21" y1="18" x2="23" y2="18"/><line x1="18.36" y1="10.22" x2="19.78" y2="11.64"/></svg></div>
        <div class="report-stat-val">${eveningDone}</div>
        <div class="report-stat-lbl">Evening adhkar<br/><span style="font-size:9px;color:var(--text3);">of ${eveningTotal} possible</span></div>
        <div class="report-bar-wrap"><div class="report-bar" style="width:${Math.min(100,Math.round(eveningDone/eveningTotal*100))}%;background:linear-gradient(90deg,#7a5a8a,#6b1a1a)"></div></div>
      </div>
      <div class="report-stat">
        <div class="report-stat-icon"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#5a8a5a" stroke-width="2"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg></div>
        <div class="report-stat-val">${totalDeeds}</div>
        <div class="report-stat-lbl">Good deeds<br/><span style="font-size:9px;color:var(--text3);">logged this week</span></div>
        <div class="report-bar-wrap"><div class="report-bar" style="width:${Math.min(100,totalDeeds*10)}%;background:linear-gradient(90deg,#5a8a5a,#6aaa6a)"></div></div>
      </div>
      <div class="report-stat">
        <div class="report-stat-icon"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#c49a3c" stroke-width="2"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg></div>
        <div class="report-stat-val">${totalPages}</div>
        <div class="report-stat-lbl">Quran pages<br/><span style="font-size:9px;color:var(--text3);">read this week</span></div>
        <div class="report-bar-wrap"><div class="report-bar" style="width:${Math.min(100,Math.round(totalPages/20*100))}%;background:linear-gradient(90deg,#c49a3c,#b8860b)"></div></div>
      </div>
      <div class="report-stat">
        <div class="report-stat-icon"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#6b1a1a" stroke-width="2"><polyline points="20 6 9 17 4 12"/></svg></div>
        <div class="report-stat-val">${quranChecked.length}</div>
        <div class="report-stat-lbl">Surahs read<br/><span style="font-size:9px;color:var(--text3);">in khatma</span></div>
        <div class="report-bar-wrap"><div class="report-bar" style="width:${Math.round(quranChecked.length/114*100)}%;background:linear-gradient(90deg,#6b1a1a,#c49a3c)"></div></div>
      </div>
      <div class="report-stat">
        <div class="report-stat-icon"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#fb923c" stroke-width="2"><path d="M12 2a7 7 0 0 0-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 0 0-7-7z"/><circle cx="12" cy="9" r="2.5"/></svg></div>
        <div class="report-stat-val">${hifzCount}</div>
        <div class="report-stat-lbl">Surahs memorized<br/><span style="font-size:9px;color:var(--text3);">total حفظ</span></div>
        <div class="report-bar-wrap"><div class="report-bar" style="width:${Math.round(hifzCount/24*100)}%;background:linear-gradient(90deg,#fb923c,#f59e0b)"></div></div>
      </div>
      <div class="report-stat">
        <div class="report-stat-icon"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#fbbf24" stroke-width="2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg></div>
        <div class="report-stat-val">${qadrFilled}/10</div>
        <div class="report-stat-lbl">Last 10 nights<br/><span style="font-size:9px;color:var(--text3);">with ibadah logged</span></div>
        <div class="report-bar-wrap"><div class="report-bar" style="width:${qadrFilled*10}%;background:linear-gradient(90deg,#c49a3c,#6b1a1a)"></div></div>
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


// ══════════════════════════════════════════════════════════
// DAILY FLOW — AI Voice Planner
// ══════════════════════════════════════════════════════════

let dailyFlowData = JSON.parse(localStorage.getItem('dailyFlowData') || '{}');
function saveDailyFlow() { localStorage.setItem('dailyFlowData', JSON.stringify(dailyFlowData)); }

const DF_TASK_COLORS = ['#5a8a5a','#6b1a1a','#c49a3c','#7a5a8a','#b8860b','#b94a4a','#5a7a6a','#a36a4a'];

function getDayKey(date) { return date.toISOString().slice(0,10); }
function getDayLabel(dateKey) {
  const d = new Date(dateKey + 'T12:00:00');
  return d.toLocaleDateString('en-US', {weekday:'long', month:'long', day:'numeric'});
}

// ── Voice → Whisper → GPT → Auto-create tasks pipeline ──
let mediaRecorder = null;
let audioChunks   = [];
let isRecording   = false;

function setMicState(recording, statusText) {
  isRecording = recording;
  const btn = document.getElementById('dfMicBtn');
  const st  = document.getElementById('dfMicStatus');
  if (!btn || !st) return;
  if (recording) {
    btn.classList.add('recording');
    st.textContent = statusText || 'Listening… click again to stop';
    st.classList.add('recording');
  } else {
    btn.classList.remove('recording');
    st.textContent = statusText || 'Ready';
    st.classList.remove('recording');
  }
}

// Step 1: Transcribe audio with Whisper (supports webm, ogg, mp4, wav, etc.)
async function whisperTranscribe(blob, apiKey) {
  const ext = (blob.type || '').includes('ogg') ? 'ogg'
            : (blob.type || '').includes('mp4') ? 'mp4'
            : (blob.type || '').includes('wav') ? 'wav'
            : 'webm';
  const formData = new FormData();
  formData.append('file', blob, `audio.${ext}`);
  formData.append('model', 'whisper-1');
  const res = await fetch('https://api.openai.com/v1/audio/transcriptions', {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${apiKey}` },
    body: formData,
  });
  if (!res.ok) {
    const e = await res.json().catch(() => ({}));
    throw new Error(e.error?.message || `Whisper HTTP ${res.status}`);
  }
  return (await res.json()).text || '';
}

// Step 2: Extract tasks from transcript text using GPT-4o
async function extractTasksFromText(transcript, apiKey) {
  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: 'gpt-4o',
      temperature: 0.2,
      max_tokens: 800,
      messages: [
        {
          role: 'user',
          content: `Extract every actionable task from the following speech transcript.
Return ONLY a valid JSON array of task name strings, each short (under 70 chars), specific, starting with a verb.
Rules:
- Do not add numbering or bullets inside the strings
- Merge duplicates, ignore filler words
- If nothing actionable was said, return []

Transcript: "${transcript}"

Example output: ["Call the dentist", "Buy groceries"]`,
        },
      ],
    }),
  });
  if (!res.ok) {
    const e = await res.json().catch(() => ({}));
    throw new Error(e.error?.message || `GPT HTTP ${res.status}`);
  }
  const raw = ((await res.json()).choices?.[0]?.message?.content || '').trim();
  const jsonStr = raw.replace(/^```json?\s*/i, '').replace(/```$/, '').trim();
  return JSON.parse(jsonStr);
}

// Combined pipeline: transcribe → extract tasks
async function chatGPTVoice(blob, apiKey) {
  const transcript = await whisperTranscribe(blob, apiKey);
  const tasks = transcript ? await extractTasksFromText(transcript, apiKey) : [];
  return { transcript, tasks };
}

// Step 3: Create the day folder + tasks automatically
function autoCreateDayPlan(transcript, tasks) {
  const key = getDayKey(new Date());
  if (!dailyFlowData[key]) {
    dailyFlowData[key] = { tasks: [], rawText: transcript, created: new Date().toISOString() };
  }
  tasks.forEach((name, i) => {
    dailyFlowData[key].tasks.push({
      id: Date.now().toString() + i,
      name: String(name).trim(),
      done: false,
      color: DF_TASK_COLORS[i % DF_TASK_COLORS.length],
      created: new Date().toISOString(),
    });
  });
  saveDailyFlow();
  renderDailyFlow();
}

// Full pipeline: audio blob → ChatGPT → tasks in folder
async function processVoiceRecording(blob) {
  const apiKey = localStorage.getItem('openaiKey') || '';
  if (!apiKey) {
    showToast('Add your OpenAI API key in Settings first', 'error');
    document.getElementById('openSettings').click();
    return;
  }

  try {
    setMicState(false, 'ChatGPT is analyzing your voice…');
    const result = await chatGPTVoice(blob, apiKey);
    const transcript = result.transcript || '';
    const tasks = result.tasks || [];

    if (!transcript) { setMicState(false, 'Ready'); showToast('No speech detected — try again', 'error'); return; }

    const ta = document.getElementById('dfVoiceText');
    if (ta) ta.value = transcript;

    if (!Array.isArray(tasks) || tasks.length === 0) {
      setMicState(false, 'Ready');
      showToast('No tasks found in your speech — try being more specific', 'error');
      return;
    }

    autoCreateDayPlan(transcript, tasks);
    setMicState(false, 'Ready');
    showToast(`${tasks.length} tasks added to today automatically`, 'success');

  } catch (err) {
    setMicState(false, 'Ready');
    showToast('ChatGPT error: ' + err.message, 'error');
  }
}

const dfMicBtn = document.getElementById('dfMicBtn');
if (dfMicBtn) {
  dfMicBtn.addEventListener('click', async () => {
    if (isRecording) {
      // Stop → triggers onstop → full pipeline runs
      if (mediaRecorder && mediaRecorder.state !== 'inactive') mediaRecorder.stop();
      return;
    }
    if (!localStorage.getItem('openaiKey')) {
      showToast('Add your OpenAI API key in Settings first', 'error');
      document.getElementById('openSettings').click();
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      audioChunks = [];
      const mimeType = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : '';
      mediaRecorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      mediaRecorder.ondataavailable = (e) => { if (e.data.size > 0) audioChunks.push(e.data); };
      mediaRecorder.onstop = async () => {
        stream.getTracks().forEach(t => t.stop());
        const blob = new Blob(audioChunks, { type: mediaRecorder.mimeType || 'audio/webm' });
        await processVoiceRecording(blob);
      };
      mediaRecorder.start();
      setMicState(true);
    } catch (err) {
      showToast('Microphone access denied — check permissions', 'error');
      setMicState(false);
    }
  });
}

// initVoice is no longer needed but kept as a no-op for compatibility
function initVoice() {}

// ── Parse text into tasks ──
function parseTasksFromText(text) {
  // Split by common separators
  const cleaned = text
    .replace(/today i will |today i'll |today i'll |i will |i'll /gi, '')
    .replace(/,\s*and\s*/gi, ',')
    .replace(/\s+and\s+/gi, ',')
    .split(/[,\n]+/)
    .map(t => t.trim())
    .filter(t => t.length > 2 && t.length < 120);
  return cleaned;
}

// ── Create Day Plan ──
const dfCreateDayBtn = document.getElementById('dfCreateDayBtn');
if (dfCreateDayBtn) {
  dfCreateDayBtn.addEventListener('click', () => {
    const textarea = document.getElementById('dfVoiceText');
    if (!textarea || !textarea.value.trim()) { showToast('Write or say what you plan to do today', 'error'); return; }
    const rawText = textarea.value.trim();
    const tasks   = parseTasksFromText(rawText);
    if (tasks.length === 0) { showToast('Could not detect tasks — try listing them with commas', 'error'); return; }

    const key = getDayKey(new Date());
    if (!dailyFlowData[key]) {
      dailyFlowData[key] = { tasks: [], rawText, created: new Date().toISOString() };
    }
    tasks.forEach((name, i) => {
      dailyFlowData[key].tasks.push({
        id: Date.now().toString() + i,
        name,
        done: false,
        color: DF_TASK_COLORS[i % DF_TASK_COLORS.length],
        created: new Date().toISOString(),
      });
    });
    saveDailyFlow();
    textarea.value = '';
    renderDailyFlow();
    showToast(`${tasks.length} tasks added to today`, 'success');
  });
}

// ── Render Daily Flow ──
function renderDailyFlow() {
  const list  = document.getElementById('dfFoldersList');
  const empty = document.getElementById('dfEmptyState');
  if (!list) return;

  const keys = Object.keys(dailyFlowData).sort((a,b) => b.localeCompare(a));

  if (keys.length === 0) {
    list.innerHTML = '';
    if (empty) empty.classList.remove('hidden');
    document.getElementById('dfAnalytics').style.display = 'none';
    return;
  }
  if (empty) empty.classList.add('hidden');

  list.innerHTML = keys.map(key => renderDayFolder(key)).join('');

  // Attach events
  list.querySelectorAll('.df-folder-header').forEach(header => {
    header.addEventListener('click', (e) => {
      if (e.target.closest('.df-folder-del')) return;
      const folder = header.closest('.df-folder');
      folder.classList.toggle('open');
    });
  });

  list.querySelectorAll('.df-task-check').forEach(chk => {
    chk.addEventListener('click', (e) => {
      e.stopPropagation();
      const key = chk.dataset.key;
      const id  = chk.dataset.id;
      const task = dailyFlowData[key]?.tasks.find(t => t.id === id);
      if (task) { task.done = !task.done; saveDailyFlow(); renderDailyFlow(); }
    });
  });

  list.querySelectorAll('.df-task-del').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const key = btn.dataset.key;
      const id  = btn.dataset.id;
      if (dailyFlowData[key]) {
        dailyFlowData[key].tasks = dailyFlowData[key].tasks.filter(t => t.id !== id);
        saveDailyFlow(); renderDailyFlow();
      }
    });
  });

  // Inline edit
  list.querySelectorAll('.df-task-edit').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const key = btn.dataset.key, id = btn.dataset.id;
      const task = dailyFlowData[key]?.tasks.find(t => t.id === id);
      if (!task) return;
      const nameEl = list.querySelector(`.df-task-name[data-key="${key}"][data-id="${id}"]`);
      if (!nameEl) return;
      const input = document.createElement('input');
      input.type = 'text'; input.className = 'df-task-edit-input'; input.value = task.name;
      nameEl.replaceWith(input);
      input.focus(); input.select();
      const save = () => {
        const val = input.value.trim();
        if (val && val !== task.name) { task.name = val; saveDailyFlow(); }
        renderDailyFlow();
      };
      input.addEventListener('blur', save);
      input.addEventListener('keydown', ev => { if (ev.key === 'Enter') save(); if (ev.key === 'Escape') renderDailyFlow(); });
    });
  });

  // Reorder tasks
  list.querySelectorAll('.df-task-move').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const key = btn.dataset.key, id = btn.dataset.id, dir = btn.dataset.dir;
      const tasks = dailyFlowData[key]?.tasks;
      if (!tasks) return;
      const idx = tasks.findIndex(t => t.id === id);
      if (idx < 0) return;
      const newIdx = dir === 'up' ? idx - 1 : idx + 1;
      if (newIdx < 0 || newIdx >= tasks.length) return;
      [tasks[idx], tasks[newIdx]] = [tasks[newIdx], tasks[idx]];
      saveDailyFlow(); renderDailyFlow();
    });
  });

  list.querySelectorAll('.df-add-task-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const key   = btn.dataset.key;
      const input = list.querySelector(`.df-task-input[data-key="${key}"]`);
      if (!input || !input.value.trim()) return;
      if (!dailyFlowData[key]) return;
      const tasksCount = dailyFlowData[key].tasks.length;
      dailyFlowData[key].tasks.push({
        id: Date.now().toString(),
        name: input.value.trim(),
        done: false,
        color: DF_TASK_COLORS[tasksCount % DF_TASK_COLORS.length],
        created: new Date().toISOString(),
      });
      input.value = '';
      saveDailyFlow(); renderDailyFlow();
    });
  });

  list.querySelectorAll('.df-task-input').forEach(inp => {
    inp.addEventListener('keydown', e => {
      if (e.key === 'Enter') { inp.closest('.df-folder-body').querySelector('.df-add-task-btn').click(); }
    });
    inp.addEventListener('click', e => e.stopPropagation());
  });

  list.querySelectorAll('.df-folder-del').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const key = btn.dataset.key;
      if (confirm(`Delete plan for ${getDayLabel(key)}?`)) {
        delete dailyFlowData[key];
        saveDailyFlow(); renderDailyFlow();
      }
    });
  });

  // Open today's folder by default
  const todayFolder = list.querySelector(`.df-folder[data-key="${getDayKey(new Date())}"]`);
  if (todayFolder) todayFolder.classList.add('open');

  renderDailyFlowAnalytics();
}

function renderDayFolder(key) {
  const day    = dailyFlowData[key];
  const tasks  = day.tasks || [];
  const done   = tasks.filter(t => t.done).length;
  const total  = tasks.length;
  const pct    = total > 0 ? Math.round((done / total) * 100) : 0;

  return `
    <div class="df-folder" data-key="${key}">
      <div class="df-folder-header">
        <div class="df-folder-title">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>
          ${escHtml(getDayLabel(key))}
        </div>
        <div class="df-folder-meta">
          <span class="df-folder-stats">${done}/${total} done · ${pct}%</span>
          <button class="df-folder-del task-btn delete" data-key="${key}" title="Delete day plan">✕</button>
          <span class="df-folder-chevron">▾</span>
        </div>
      </div>
      <div class="df-folder-body">
        ${tasks.length === 0 ? '<div style="font-size:11px;color:var(--text3);text-align:center;padding:8px;">No tasks yet — add one below</div>' : ''}
        <div class="df-task-list">
          ${tasks.map((t, idx) => `
            <div class="df-task-item ${t.done ? 'done' : ''}" data-id="${t.id}">
              <div class="df-task-check" data-key="${key}" data-id="${t.id}">
                <div class="df-task-check-inner"></div>
              </div>
              <div class="df-task-color" style="background:${t.color}"></div>
              <div class="df-task-name" data-key="${key}" data-id="${t.id}">${escHtml(t.name)}</div>
              <div class="df-task-actions">
                ${idx > 0 ? `<button class="df-task-move" data-key="${key}" data-id="${t.id}" data-dir="up" title="Move up">↑</button>` : ''}
                ${idx < tasks.length - 1 ? `<button class="df-task-move" data-key="${key}" data-id="${t.id}" data-dir="down" title="Move down">↓</button>` : ''}
                <button class="df-task-edit" data-key="${key}" data-id="${t.id}" title="Edit">✎</button>
                <button class="df-task-del" data-key="${key}" data-id="${t.id}">✕</button>
              </div>
            </div>
          `).join('')}
        </div>

        <div class="df-task-input-row">
          <input type="text" class="df-task-input" data-key="${key}" placeholder="Add a task…"/>
          <button class="btn-primary df-add-task-btn" data-key="${key}" style="font-size:11px;padding:6px 12px;flex-shrink:0;">+ Add</button>
        </div>

        <div class="df-folder-chart">
          <div class="df-folder-chart-title">Progress</div>
          <div class="df-progress-bar-wrap"><div class="df-progress-bar" style="width:${pct}%"></div></div>
          <div class="df-progress-text">${done} of ${total} tasks completed</div>
        </div>
      </div>
    </div>
  `;
}

// ── Daily Flow Analytics ──
function renderDailyFlowAnalytics() {
  const section = document.getElementById('dfAnalytics');
  const keys = Object.keys(dailyFlowData);
  if (keys.length < 2) { if (section) section.style.display = 'none'; return; }
  if (section) section.style.display = 'block';

  // Weekly bar chart
  const weekCanvas = document.getElementById('dfWeekCanvas');
  if (weekCanvas) drawDFWeekChart(weekCanvas);

  // Donut chart (overall completion)
  const donut = document.getElementById('dfDonutCanvas');
  const center = document.getElementById('dfDonutCenter');
  if (donut) {
    const allTasks = keys.flatMap(k => dailyFlowData[k].tasks || []);
    const allDone  = allTasks.filter(t => t.done).length;
    const pct = allTasks.length > 0 ? Math.round((allDone / allTasks.length) * 100) : 0;
    if (center) center.textContent = pct + '%';
    drawDonut(donut, pct);
  }
}

function drawDFWeekChart(canvas) {
  const today = new Date();
  const pts = [];
  for (let i = 6; i >= 0; i--) {
    const d   = new Date(today); d.setDate(d.getDate() - i);
    const key = getDayKey(d);
    const day = dailyFlowData[key];
    const tasks = day ? day.tasks : [];
    const done  = tasks.filter(t => t.done).length;
    const total = tasks.length;
    pts.push({
      label: d.toLocaleDateString('en-US', {weekday:'short'}),
      value: total > 0 ? Math.round((done/total)*100) : 0,
      isToday: key === getDayKey(today),
    });
  }
  drawSmoothLineChart(canvas, pts, { lineColor:'var(--accent)', areaColor:'var(--accent-soft)', formatVal: v => v+'%', formatY: v => v+'%', minMax: 100, height: 140 });
}

function drawDonut(canvas, pct) {
  const ctx = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height;
  const cx = W/2, cy = H/2, r = Math.min(W,H)/2 - 8;
  ctx.clearRect(0,0,W,H);
  // Background
  ctx.beginPath(); ctx.arc(cx,cy,r,0,Math.PI*2);
  ctx.strokeStyle = 'rgba(255,255,255,0.05)'; ctx.lineWidth = 14; ctx.stroke();
  // Fill
  if (pct > 0) {
    ctx.beginPath(); ctx.arc(cx,cy,r,-Math.PI/2,-Math.PI/2 + (pct/100)*Math.PI*2);
    const grad = ctx.createLinearGradient(0,0,W,H);
    grad.addColorStop(0, App.currentAccent || '#6b1a1a'); grad.addColorStop(1, getComputedStyle(document.documentElement).getPropertyValue('--gold').trim() || '#c49a3c');
    ctx.strokeStyle = grad; ctx.lineWidth = 14; ctx.lineCap = 'round'; ctx.stroke();
  }
}

// ── Daily Flow Reports ──
const dfReportPanel = document.getElementById('dfReportPanel');
const dfReportClose = document.getElementById('dfReportClose');
const dfToggleReports = document.getElementById('dfToggleReports');

if (dfToggleReports) {
  dfToggleReports.addEventListener('click', () => {
    dfReportPanel.classList.toggle('hidden');
    if (!dfReportPanel.classList.contains('hidden')) renderDFReport('week');
  });
}
if (dfReportClose) dfReportClose.addEventListener('click', () => dfReportPanel.classList.add('hidden'));

document.querySelectorAll('.df-report-range').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.df-report-range').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    renderDFReport(btn.dataset.range);
  });
});

function renderDFReport(range) {
  const chartEl = document.getElementById('dfReportChart');
  const statsEl = document.getElementById('dfReportStats');
  if (!chartEl) return;

  const now = new Date();
  const rangeMap = { week: 7, month: 30, '3month': 90, '6month': 180, year: 365 };
  const daysBack = rangeMap[range] || 7;

  // Build daily data
  let buckets = [];
  if (range === 'year') {
    // Monthly buckets
    for (let i = 11; i >= 0; i--) {
      const d = new Date(); d.setMonth(d.getMonth() - i);
      const m = d.getMonth(), y = d.getFullYear();
      const label = d.toLocaleDateString('en-US', { month: 'short' });
      let total = 0, done = 0;
      Object.entries(dailyFlowData).forEach(([k, v]) => {
        const dd = new Date(k + 'T12:00:00');
        if (dd.getMonth() === m && dd.getFullYear() === y) {
          const tasks = v.tasks || [];
          total += tasks.length;
          done += tasks.filter(t => t.done).length;
        }
      });
      buckets.push({ label, total, done, pct: total > 0 ? Math.round((done / total) * 100) : 0 });
    }
  } else {
    const step = range === '3month' || range === '6month' ? 7 : 1;
    const numBuckets = Math.ceil(daysBack / step);
    for (let i = numBuckets - 1; i >= 0; i--) {
      const startDay = i * step;
      const endDay = Math.min(startDay + step, daysBack);
      let total = 0, done = 0, label = '';
      for (let j = startDay; j < endDay; j++) {
        const d = new Date(now); d.setDate(d.getDate() - j);
        const key = getDayKey(d);
        const day = dailyFlowData[key];
        if (day) {
          const tasks = day.tasks || [];
          total += tasks.length;
          done += tasks.filter(t => t.done).length;
        }
        if (j === startDay) {
          label = step === 1
            ? (range === 'week' ? d.toLocaleDateString('en-US', { weekday: 'short' }) : d.getDate().toString())
            : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
        }
      }
      buckets.unshift({ label, total, done, pct: total > 0 ? Math.round((done / total) * 100) : 0 });
    }
  }

  // Bar chart
  const maxPct = 100;
  let html = '<div class="df-report-bar-chart">';
  buckets.forEach(b => {
    const h = (b.pct / maxPct) * 100;
    const color = b.pct >= 80 ? '#34d399' : b.pct >= 50 ? '#fbbf24' : b.pct > 0 ? '#f87171' : 'var(--bg4)';
    html += `<div class="df-report-bar-col">
      <div class="df-report-bar-val">${b.pct > 0 ? b.pct + '%' : ''}</div>
      <div class="df-report-bar-track"><div class="df-report-bar-fill" style="height:${h}%;background:${color}"></div></div>
      <div class="df-report-bar-label">${b.label}</div>
    </div>`;
  });
  html += '</div>';
  chartEl.innerHTML = html;

  // Stats
  const allKeys = Object.keys(dailyFlowData).sort();
  const since = new Date(now); since.setDate(since.getDate() - daysBack);
  const sinceKey = getDayKey(since);
  const relevant = allKeys.filter(k => k >= sinceKey);

  let totalTasks = 0, doneTasks = 0;
  relevant.forEach(k => {
    const tasks = dailyFlowData[k]?.tasks || [];
    totalTasks += tasks.length;
    doneTasks += tasks.filter(t => t.done).length;
  });
  const completionRate = totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : 0;
  const avgPerDay = relevant.length > 0 ? (totalTasks / relevant.length).toFixed(1) : '0';

  // Most productive day
  let bestDay = { key: '', rate: 0, done: 0, total: 0 };
  relevant.forEach(k => {
    const tasks = dailyFlowData[k]?.tasks || [];
    const d = tasks.filter(t => t.done).length;
    const rate = tasks.length > 0 ? d / tasks.length : 0;
    if (rate > bestDay.rate) bestDay = { key: k, rate, done: d, total: tasks.length };
  });

  if (statsEl) {
    statsEl.innerHTML = `
      <div class="df-report-stat-card"><div class="df-report-stat-val">${completionRate}%</div><div class="df-report-stat-lbl">Completion Rate</div></div>
      <div class="df-report-stat-card"><div class="df-report-stat-val">${totalTasks}</div><div class="df-report-stat-lbl">Total Tasks</div></div>
      <div class="df-report-stat-card"><div class="df-report-stat-val">${doneTasks}</div><div class="df-report-stat-lbl">Completed</div></div>
      <div class="df-report-stat-card"><div class="df-report-stat-val">${avgPerDay}</div><div class="df-report-stat-lbl">Avg/Day</div></div>
      <div class="df-report-stat-card"><div class="df-report-stat-val">${relevant.length}</div><div class="df-report-stat-lbl">Active Days</div></div>
      <div class="df-report-stat-card"><div class="df-report-stat-val">${bestDay.key ? getDayLabel(bestDay.key).split(',')[0] : '--'}</div><div class="df-report-stat-lbl">Best Day</div></div>
    `;
  }
}

// Clear old button
const dfClearOldBtn = document.getElementById('dfClearOldBtn');
if (dfClearOldBtn) {
  dfClearOldBtn.addEventListener('click', () => {
    const cutoff = new Date(); cutoff.setDate(cutoff.getDate() - 30);
    const cutoffKey = getDayKey(cutoff);
    const before = Object.keys(dailyFlowData).length;
    Object.keys(dailyFlowData).forEach(k => { if (k < cutoffKey) delete dailyFlowData[k]; });
    const after = Object.keys(dailyFlowData).length;
    saveDailyFlow(); renderDailyFlow();
    showToast(`Cleared ${before - after} old day(s)`, 'success');
  });
}

// Init voice recognition
initVoice();

// ══════════════════════════════════════════════════════════
// Reports Page — consolidated app-wide reports
// ══════════════════════════════════════════════════════════
function renderReportsPage() {
  const grid = document.getElementById('reportsGrid');
  if (!grid) return;
  const range = document.getElementById('reportRange')?.value || 'month';

  // Helper: get date range
  const today = new Date();
  const todayKey = todayStr();
  let startDate;
  if (range === 'week') {
    startDate = new Date(today); startDate.setDate(today.getDate() - 7);
  } else if (range === 'month') {
    startDate = new Date(today); startDate.setMonth(today.getMonth() - 1);
  } else {
    startDate = new Date('2020-01-01');
  }
  const startKey = startDate.toISOString().slice(0,10);
  const dayCount = Math.ceil((today - startDate) / 86400000) || 1;

  // ── Focus stats ──
  let focusTotal = 0, focusDays = 0;
  Object.entries(focusData).forEach(([k, v]) => { if (k >= startKey) { focusTotal += v; if (v > 0) focusDays++; } });
  const focusHours = (focusTotal / 3600).toFixed(1);
  const focusAvg = (focusTotal / 3600 / dayCount).toFixed(1);
  const sessCount = focusSessions.filter(s => s.date >= startKey).length;

  // ── Sleep stats ──
  let sleepTotal = 0, sleepCount = 0, bestSleep = 0;
  Object.entries(sleepData).forEach(([k, v]) => { if (k >= startKey && v?.hours) { sleepTotal += v.hours; sleepCount++; bestSleep = Math.max(bestSleep, v.hours); } });
  const sleepAvg = sleepCount > 0 ? (sleepTotal / sleepCount).toFixed(1) : '--';

  // ── Habits stats ──
  let habitDone = 0, habitTotal = 0;
  Object.entries(habitLog).forEach(([k, logs]) => { if (k >= startKey) { Object.values(logs).forEach(v => { habitTotal++; if (v) habitDone++; }); } });
  const habitPct = habitTotal > 0 ? Math.round(habitDone / habitTotal * 100) : 0;
  let bestStreak = 0, bestStreakHabit = '';
  habits.forEach(h => {
    const streak = typeof getHabitStreak === 'function' ? getHabitStreak(h.id) : 0;
    if (streak > bestStreak) { bestStreak = streak; bestStreakHabit = h.name; }
  });

  // ── Prayer stats ──
  const prayerLog = JSON.parse(localStorage.getItem('prayerLog') || '{}');
  let prayersTotal = 0, prayersDone = 0;
  Object.entries(prayerLog).forEach(([k, logs]) => { if (k >= startKey) { prayersTotal += 5; Object.values(logs).forEach(v => { if (v) prayersDone++; }); } });
  const prayerPct = prayersTotal > 0 ? Math.round(prayersDone / prayersTotal * 100) : 0;

  // ── Quran stats ──
  const quranChecked = JSON.parse(localStorage.getItem('quranChecked') || '[]');
  const quranPct = Math.round(quranChecked.length / 114 * 100);

  // ── Tasks stats ──
  const doneTasks = tasks.filter(t => t.done && t.completedAt && t.completedAt >= startKey).length;
  const totalTasks = tasks.length;

  // ── Water stats ──
  let waterDays = 0, waterHit = 0;
  Object.entries(waterData).forEach(([k, v]) => { if (k >= startKey) { waterDays++; if (v >= (waterTarget || 8)) waterHit++; } });

  grid.innerHTML = `
    <!-- Focus Report -->
    <div class="report-section">
      <div class="report-section-header">
        <div class="report-section-icon">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
        </div>
        <div>
          <div class="report-section-title">Focus Time</div>
          <div class="report-section-sub">${sessCount} sessions logged</div>
        </div>
      </div>
      <div class="report-stat-row"><span class="report-stat-label">Total Hours</span><span class="report-stat-value accent">${focusHours}h</span></div>
      <div class="report-stat-row"><span class="report-stat-label">Daily Average</span><span class="report-stat-value">${focusAvg}h</span></div>
      <div class="report-stat-row"><span class="report-stat-label">Active Days</span><span class="report-stat-value">${focusDays}</span></div>
      <div class="report-mini-bar"><div class="report-mini-bar-fill" style="width:${Math.min(100, focusDays / dayCount * 100)}%"></div></div>
    </div>

    <!-- Sleep Report -->
    <div class="report-section">
      <div class="report-section-header">
        <div class="report-section-icon" style="background:var(--gold-soft);color:var(--gold);">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>
        </div>
        <div>
          <div class="report-section-title">Sleep</div>
          <div class="report-section-sub">${sleepCount} nights tracked</div>
        </div>
      </div>
      <div class="report-stat-row"><span class="report-stat-label">Average Sleep</span><span class="report-stat-value gold">${sleepAvg}h</span></div>
      <div class="report-stat-row"><span class="report-stat-label">Total Hours</span><span class="report-stat-value">${sleepTotal.toFixed(1)}h</span></div>
      <div class="report-stat-row"><span class="report-stat-label">Best Night</span><span class="report-stat-value">${bestSleep.toFixed(1)}h</span></div>
    </div>

    <!-- Habits Report -->
    <div class="report-section">
      <div class="report-section-header">
        <div class="report-section-icon" style="background:rgba(90,138,90,0.1);color:var(--green);">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20 6 9 17 4 12"/></svg>
        </div>
        <div>
          <div class="report-section-title">Habits</div>
          <div class="report-section-sub">${habits.length} active habits</div>
        </div>
      </div>
      <div class="report-stat-row"><span class="report-stat-label">Completion Rate</span><span class="report-stat-value green">${habitPct}%</span></div>
      <div class="report-stat-row"><span class="report-stat-label">Completed</span><span class="report-stat-value">${habitDone}/${habitTotal}</span></div>
      <div class="report-stat-row"><span class="report-stat-label">Best Streak</span><span class="report-stat-value">${bestStreak}d — ${bestStreakHabit || 'N/A'}</span></div>
      <div class="report-mini-bar"><div class="report-mini-bar-fill" style="width:${habitPct}%;background:linear-gradient(90deg,var(--green),#8aba8a);"></div></div>
    </div>

    <!-- Prayers Report -->
    <div class="report-section">
      <div class="report-section-header">
        <div class="report-section-icon" style="background:rgba(74,122,181,0.1);color:var(--blue);">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg>
        </div>
        <div>
          <div class="report-section-title">Prayers</div>
          <div class="report-section-sub">5 daily prayers tracked</div>
        </div>
      </div>
      <div class="report-stat-row"><span class="report-stat-label">Completion</span><span class="report-stat-value" style="color:var(--blue);">${prayerPct}%</span></div>
      <div class="report-stat-row"><span class="report-stat-label">Prayers Done</span><span class="report-stat-value">${prayersDone}/${prayersTotal}</span></div>
      <div class="report-mini-bar"><div class="report-mini-bar-fill" style="width:${prayerPct}%;background:linear-gradient(90deg,var(--blue),#7a9ac5);"></div></div>
    </div>

    <!-- Quran Report -->
    <div class="report-section">
      <div class="report-section-header">
        <div class="report-section-icon" style="background:var(--gold-soft);color:var(--gold);">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>
        </div>
        <div>
          <div class="report-section-title">Quran Khatma</div>
          <div class="report-section-sub">${quranChecked.length}/114 surahs</div>
        </div>
      </div>
      <div class="report-stat-row"><span class="report-stat-label">Progress</span><span class="report-stat-value gold">${quranPct}%</span></div>
      <div class="report-stat-row"><span class="report-stat-label">Surahs Done</span><span class="report-stat-value">${quranChecked.length}</span></div>
      <div class="report-stat-row"><span class="report-stat-label">Remaining</span><span class="report-stat-value">${114 - quranChecked.length}</span></div>
      <div class="report-mini-bar"><div class="report-mini-bar-fill" style="width:${quranPct}%;background:linear-gradient(90deg,var(--gold),#daba6c);"></div></div>
    </div>

    <!-- Tasks & Water Report -->
    <div class="report-section">
      <div class="report-section-header">
        <div class="report-section-icon" style="background:rgba(122,90,138,0.1);color:var(--purple);">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><line x1="9" y1="3" x2="9" y2="21"/></svg>
        </div>
        <div>
          <div class="report-section-title">Tasks & Water</div>
          <div class="report-section-sub">Productivity overview</div>
        </div>
      </div>
      <div class="report-stat-row"><span class="report-stat-label">Tasks Completed</span><span class="report-stat-value">${doneTasks}</span></div>
      <div class="report-stat-row"><span class="report-stat-label">Total Tasks</span><span class="report-stat-value">${totalTasks}</span></div>
      <div class="report-stat-row"><span class="report-stat-label">Water Target Days</span><span class="report-stat-value">${waterHit}/${waterDays}</span></div>
      ${bestStreak > 0 ? `
      <div class="report-highlight">
        <div class="report-highlight-icon">🔥</div>
        <div class="report-highlight-text"><strong>${bestStreak}-day streak</strong> on ${bestStreakHabit}</div>
      </div>` : ''}
    </div>
  `;
}

// Reports range selector
const reportRangeEl = document.getElementById('reportRange');
if (reportRangeEl) reportRangeEl.addEventListener('change', renderReportsPage);

// ══════════════════════════════════════════════════════════
// Expose all functions on App namespace for modular access
// This bridges the internal functions so module files can
// reference them and enables future incremental extraction.
// ══════════════════════════════════════════════════════════
App.updateDashboard     = updateDashboard;
App.renderDashHabitsToday = renderDashHabitsToday;
App.renderDashPrayerTimes = renderDashPrayerTimes;
App.renderDashHeatmap   = renderDashHeatmap;
App.updateRamadanTracker = updateRamadanTracker;
App.drawFocusChart      = drawFocusChart;
App.drawSleepChartDash  = drawSleepChartDash;
App.drawHabitChart      = drawHabitChart;
App.drawSmoothLineChart = drawSmoothLineChart;
App.getLast7Days        = getLast7Days;
App.renderWaterTracker  = renderWaterTracker;
App.updateIftarCountdown = updateIftarCountdown;
App.startClock          = startClock;
App.renderQuote         = renderQuote;
App.renderIslamicContent = renderIslamicContent;
App.checkRecurringTasks = checkRecurringTasks;
App.renderCalendar      = renderCalendar;
App.renderCalPage       = renderCalPage;
App.launchConfetti      = launchConfetti;
App.renderTasks         = renderTasks;
App.renderHabits        = renderHabits;
App.updateFocusTodayLabel = updateFocusTodayLabel;
App.renderFocusWeek     = renderFocusWeek;
App.renderFocusReport   = renderFocusReport;
App.updateFocusDisplay  = updateFocusDisplay;
App.renderSleepLog      = renderSleepLog;
App.updateSleepStats    = updateSleepStats;
App.renderSleepQuote    = renderSleepQuote;
App.renderSleepReport   = renderSleepReport;
App.renderQuranPage     = renderQuranPage;
App.renderKhatmaDeadline = renderKhatmaDeadline;
App.renderHijriCalendar = typeof renderHijriCalendar !== 'undefined' ? renderHijriCalendar : function(){};
App.renderDailyFlow     = renderDailyFlow;
App.renderDFReport      = renderDFReport;
App.renderPrayersPage   = renderPrayersPage;
App.renderAdhkar        = renderAdhkar;
App.renderHifzGrid      = renderHifzGrid;
App.renderSocialPage    = renderSocialPage;
App.renderReportsPage   = renderReportsPage;

// Re-render charts/UI when theme changes
document.addEventListener('theme-changed', () => {
  selectedFolderColor = App.currentAccent || '#6b1a1a';
  const activePage = document.querySelector('.page.active');
  if (activePage && activePage.id === 'page-dashboard') {
    try { drawFocusChart(); } catch(e) {}
    try { drawSleepChartDash(); } catch(e) {}
    try { drawHabitChart(); } catch(e) {}
    try { renderDashHabitsToday(); } catch(e) {}
    try { renderDashPrayerTimes(); } catch(e) {}
    try { renderDashHeatmap(); } catch(e) {}
  }
  if (activePage && activePage.id === 'page-calendar') {
    try { renderCalendar(); renderCalPage(); } catch(e) {}
  }
  if (activePage && activePage.id === 'page-focus') {
    try { renderFocusWeek(); } catch(e) {}
  }
});

// Error handling: graceful fallbacks
window.onerror = function(msg, src, line) {
  console.error(`[Taskflow Error] ${msg} at ${src}:${line}`);
  return false;
};

}); // end DOMContentLoaded