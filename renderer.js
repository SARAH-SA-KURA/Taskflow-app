const { ipcRenderer } = require('electron');

// ── Window Controls ──
document.getElementById('btnClose').addEventListener('click', () => ipcRenderer.send('win-close'));
document.getElementById('btnMin').addEventListener('click',   () => ipcRenderer.send('win-minimize'));
document.getElementById('btnMax').addEventListener('click',   () => ipcRenderer.send('win-maximize'));

// ── State ──
let tasks      = JSON.parse(localStorage.getItem('tasks')      || '[]');
let categories = JSON.parse(localStorage.getItem('categories') || '[]');
let focusData  = JSON.parse(localStorage.getItem('focusData')  || '{}');
let theme      = localStorage.getItem('theme') || 'dark';
let currentFilter   = 'all';
let currentCategory = null;
let editingTaskId   = null;
let selectedColor   = '#5de8c0';
let calendarDate    = new Date();

// Focus timer state
let focusInterval  = null;
let focusSeconds   = 0;
let focusRunning   = false;

const COLORS = ['#5de8c0','#ff6eb4','#ff6b8a','#ffb347','#7eb3ff','#b87eff','#ff7eb3','#ffe47a','#7ef5d8','#ffa07a'];

const QUOTES = [
  { text: "The secret of getting ahead is getting started.", author: "Mark Twain" },
  { text: "You don't have to be perfect to be amazing.", author: "Unknown" },
  { text: "Done is better than perfect.", author: "Sheryl Sandberg" },
  { text: "It always seems impossible until it's done.", author: "Nelson Mandela" },
  { text: "Progress, not perfection.", author: "Unknown" },
  { text: "Believe you can and you're halfway there.", author: "Theodore Roosevelt" },
  { text: "Small steps every day lead to big results.", author: "Unknown" },
  { text: "Your future self will thank you.", author: "Unknown" },
  { text: "Start where you are. Use what you have.", author: "Arthur Ashe" },
  { text: "The harder you work, the luckier you get.", author: "Gary Player" },
  { text: "Don't watch the clock; do what it does. Keep going.", author: "Sam Levenson" },
  { text: "You've got this. One thing at a time 🌿", author: "Unknown" },
];

// ── Init ──
applyTheme();
startClock();
renderQuote();
initStars();
renderSidebar();
renderTasks();
updateCounts();
updateProgress();
updateFocusTodayLabel();

// ── Theme ──
document.getElementById('themeToggle').addEventListener('click', () => {
  theme = theme === 'dark' ? 'light' : 'dark';
  localStorage.setItem('theme', theme);
  applyTheme();
});
function applyTheme() {
  document.body.className = theme;
  document.getElementById('themeToggle').textContent = theme === 'dark' ? '☀' : '☽';
}

// ── Clock ──
function startClock() {
  function tick() {
    const now = new Date();
    const h = String(now.getHours()).padStart(2,'0');
    const m = String(now.getMinutes()).padStart(2,'0');
    const s = String(now.getSeconds()).padStart(2,'0');
    const timeEl = document.getElementById('clockTime');
    const dateEl = document.getElementById('clockDate');
    if (timeEl) timeEl.textContent = `${h}:${m}:${s}`;
    if (dateEl) dateEl.textContent = now.toLocaleDateString('en-US', { weekday:'short', month:'short', day:'numeric' });
  }
  tick();
  setInterval(tick, 1000);
}

// ── Quote ──
function renderQuote() {
  const today  = new Date().toDateString();
  const stored = JSON.parse(localStorage.getItem('quoteData') || '{}');
  let q;
  if (stored.date === today) {
    q = stored.quote;
  } else {
    q = QUOTES[Math.floor(Math.random() * QUOTES.length)];
    localStorage.setItem('quoteData', JSON.stringify({ date: today, quote: q }));
  }
  const el = document.getElementById('quoteText');
  const au = document.getElementById('quoteAuthor');
  if (el) el.textContent = `"${q.text}"`;
  if (au) au.textContent = `— ${q.author}`;
}

// ── Stars ──
function initStars() {
  const canvas = document.getElementById('starsCanvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  let W, H;
  function resize() { W = canvas.width = window.innerWidth; H = canvas.height = window.innerHeight; }
  resize();
  window.addEventListener('resize', resize);
  const stars = Array.from({ length: 80 }, () => ({
    x: Math.random() * window.innerWidth,
    y: Math.random() * window.innerHeight,
    r: Math.random() * 1.5 + 0.3,
    a: Math.random() * Math.PI * 2,
    speed: Math.random() * 0.008 + 0.003,
    opacity: Math.random() * 0.5 + 0.1,
    color: Math.random() > 0.5 ? '#5de8c0' : '#ff6eb4',
  }));
  function draw() {
    ctx.clearRect(0, 0, W, H);
    stars.forEach(s => {
      s.a += s.speed;
      const pulse = Math.sin(s.a) * 0.3 + 0.7;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r * pulse, 0, Math.PI * 2);
      ctx.fillStyle = s.color;
      ctx.globalAlpha = s.opacity * pulse;
      ctx.fill();
      ctx.globalAlpha = 1;
    });
    requestAnimationFrame(draw);
  }
  draw();
}

// ── Confetti ──
function launchConfetti() {
  const canvas = document.getElementById('confettiCanvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  canvas.width = window.innerWidth; canvas.height = window.innerHeight;
  const colors = ['#ff6eb4','#5de8c0','#ffb347','#ff6b8a','#7ef5d8','#ffe47a','#b87eff'];
  const pieces = Array.from({ length: 120 }, () => ({
    x: Math.random() * canvas.width,
    y: Math.random() * canvas.height - canvas.height,
    r: Math.random() * 6 + 3,
    color: colors[Math.floor(Math.random() * colors.length)],
    tiltAngle: 0, tiltSpeed: Math.random() * 0.1 + 0.05,
    vy: Math.random() * 3 + 2, vx: Math.random() * 2 - 1,
  }));
  let frame = 0; const maxFrames = 160;
  function animate() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    pieces.forEach(p => {
      p.tiltAngle += p.tiltSpeed; p.y += p.vy; p.x += p.vx;
      const tilt = Math.sin(p.tiltAngle) * 12;
      ctx.beginPath(); ctx.lineWidth = p.r; ctx.strokeStyle = p.color;
      ctx.globalAlpha = Math.max(0, 1 - frame / maxFrames);
      ctx.moveTo(p.x + tilt + p.r / 2, p.y);
      ctx.lineTo(p.x + tilt, p.y + tilt + p.r / 2);
      ctx.stroke();
    });
    ctx.globalAlpha = 1; frame++;
    if (frame < maxFrames) requestAnimationFrame(animate);
    else ctx.clearRect(0, 0, canvas.width, canvas.height);
  }
  animate();
}

// ── Progress ──
function updateProgress() {
  const total = tasks.length;
  const done  = tasks.filter(t => t.done).length;
  const pct   = total === 0 ? 0 : Math.round((done / total) * 100);
  const fill  = document.getElementById('progressFill');
  const label = document.getElementById('progressPct');
  if (fill)  fill.style.width = pct + '%';
  if (label) label.textContent = pct + '%';
}

// ── Focus Timer ──
function todayStr() { return new Date().toISOString().slice(0,10); }

function saveFocusData() { localStorage.setItem('focusData', JSON.stringify(focusData)); }

function updateFocusDisplay() {
  const h = Math.floor(focusSeconds / 3600);
  const m = Math.floor((focusSeconds % 3600) / 60);
  const s = focusSeconds % 60;
  const el = document.getElementById('focusDisplay');
  if (el) el.textContent = `${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;
}

function updateFocusTodayLabel() {
  const today   = todayStr();
  const total   = (focusData[today] || 0);
  const h       = Math.floor(total / 3600);
  const m       = Math.floor((total % 3600) / 60);
  const el      = document.getElementById('focusTodayTotal');
  if (el) el.textContent = `${h}h ${m}m`;
}

document.getElementById('focusStart').addEventListener('click', () => {
  if (focusRunning) return;
  focusRunning = true;
  document.getElementById('focusStart').classList.add('hidden');
  document.getElementById('focusStop').classList.remove('hidden');
  focusInterval = setInterval(() => {
    focusSeconds++;
    updateFocusDisplay();
  }, 1000);
});

document.getElementById('focusStop').addEventListener('click', () => {
  if (!focusRunning) return;
  focusRunning = false;
  clearInterval(focusInterval);
  document.getElementById('focusStop').classList.add('hidden');
  document.getElementById('focusStart').classList.remove('hidden');

  // Save seconds to today
  const today = todayStr();
  focusData[today] = (focusData[today] || 0) + focusSeconds;
  focusSeconds = 0;
  updateFocusDisplay();
  updateFocusTodayLabel();
  saveFocusData();
  drawChart();
  renderCalendar();
});

// ── Chart ──
function drawChart() {
  const canvas = document.getElementById('hoursChart');
  if (!canvas) return;
  const ctx  = canvas.getContext('2d');
  const W    = canvas.width  = canvas.parentElement.clientWidth - 40;
  const H    = canvas.height = 160;

  ctx.clearRect(0, 0, W, H);

  // Get last 7 days
  const days = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const key   = d.toISOString().slice(0,10);
    const label = d.toLocaleDateString('en-US', { weekday: 'short' });
    const hours = ((focusData[key] || 0) / 3600);
    days.push({ label, hours, key });
  }

  const maxH  = Math.max(...days.map(d => d.hours), 1);
  const padL  = 36, padR = 10, padT = 10, padB = 30;
  const chartW = W - padL - padR;
  const chartH = H - padT - padB;
  const barW   = (chartW / days.length) * 0.5;
  const gap    = chartW / days.length;

  // Gridlines
  ctx.strokeStyle = 'rgba(93,232,192,0.08)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 4; i++) {
    const y = padT + chartH - (i / 4) * chartH;
    ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(W - padR, y); ctx.stroke();
    ctx.fillStyle = 'rgba(93,232,192,0.4)';
    ctx.font = '9px Nunito';
    ctx.textAlign = 'right';
    ctx.fillText(`${((maxH * i) / 4).toFixed(1)}h`, padL - 4, y + 3);
  }

  // Bars
  days.forEach((d, i) => {
    const x   = padL + i * gap + gap / 2 - barW / 2;
    const bH  = d.hours === 0 ? 0 : Math.max(4, (d.hours / maxH) * chartH);
    const y   = padT + chartH - bH;
    const today = todayStr();

    const grad = ctx.createLinearGradient(0, y, 0, padT + chartH);
    if (d.key === today) {
      grad.addColorStop(0, '#ff6eb4');
      grad.addColorStop(1, 'rgba(255,110,180,0.2)');
    } else {
      grad.addColorStop(0, '#5de8c0');
      grad.addColorStop(1, 'rgba(93,232,192,0.15)');
    }

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(x, y, barW, bH, [6, 6, 0, 0]);
    ctx.fill();

    // Label
    ctx.fillStyle = d.key === today ? '#ff6eb4' : 'rgba(93,232,192,0.6)';
    ctx.font = `${d.key === today ? 'bold ' : ''}10px Nunito`;
    ctx.textAlign = 'center';
    ctx.fillText(d.label, padL + i * gap + gap / 2, H - 8);

    // Hours label on bar
    if (d.hours > 0) {
      ctx.fillStyle = '#fff';
      ctx.font = '9px Nunito';
      ctx.fillText(`${d.hours.toFixed(1)}h`, padL + i * gap + gap / 2, y - 4);
    }
  });
}

// ── Calendar ──
function renderCalendar() {
  const label = document.getElementById('calMonthLabel');
  const grid  = document.getElementById('calendarGrid');
  if (!label || !grid) return;

  const year  = calendarDate.getFullYear();
  const month = calendarDate.getMonth();
  const today = new Date();

  label.textContent = calendarDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

  grid.innerHTML = '';

  // Day names
  ['Su','Mo','Tu','We','Th','Fr','Sa'].forEach(d => {
    const el = document.createElement('div');
    el.className = 'cal-day-name';
    el.textContent = d;
    grid.appendChild(el);
  });

  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  for (let i = 0; i < firstDay; i++) {
    const el = document.createElement('div');
    el.className = 'cal-day empty';
    grid.appendChild(el);
  }

  for (let d = 1; d <= daysInMonth; d++) {
    const date = new Date(year, month, d);
    const key  = date.toISOString().slice(0,10);
    const el   = document.createElement('div');
    el.className = 'cal-day';
    el.textContent = d;
    if (date.toDateString() === today.toDateString()) el.classList.add('today');
    if (focusData[key] && focusData[key] > 0) el.classList.add('has-work');
    grid.appendChild(el);
  }
}

document.getElementById('calPrev').addEventListener('click', () => {
  calendarDate.setMonth(calendarDate.getMonth() - 1);
  renderCalendar();
});
document.getElementById('calNext').addEventListener('click', () => {
  calendarDate.setMonth(calendarDate.getMonth() + 1);
  renderCalendar();
});

// ── Nav & view switching ──
function showView(filter) {
  const taskView  = document.getElementById('taskView');
  const dashView  = document.getElementById('dashboardView');
  if (filter === 'dashboard') {
    taskView.classList.add('hidden');
    dashView.classList.remove('hidden');
    setTimeout(() => { drawChart(); renderCalendar(); }, 50);
    document.getElementById('dashSubtitle').textContent =
      new Date().toLocaleDateString('en-US', { weekday:'long', year:'numeric', month:'long', day:'numeric' });
  } else {
    dashView.classList.add('hidden');
    taskView.classList.remove('hidden');
  }
}

document.querySelectorAll('.nav-item[data-filter]').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.nav-item').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    currentFilter = btn.dataset.filter;
    currentCategory = null;
    showView(currentFilter);
    if (currentFilter !== 'dashboard') { updateViewTitle(); renderTasks(); }
  });
});

// ── Sidebar render ──
function saveTasks()      { localStorage.setItem('tasks',      JSON.stringify(tasks)); }
function saveCategories() { localStorage.setItem('categories', JSON.stringify(categories)); }

function renderSidebar() {
  const list = document.getElementById('categoryList');
  list.innerHTML = '';
  categories.forEach(cat => {
    const count = tasks.filter(t => t.category === cat.id && !t.done).length;
    const btn   = document.createElement('button');
    btn.className = 'cat-item' + (currentCategory === cat.id ? ' active' : '');
    btn.innerHTML = `
      <span class="cat-dot" style="background:${cat.color}"></span>
      <span>${cat.name}</span>
      <span class="cat-count">${count}</span>
      <button class="cat-delete" data-id="${cat.id}">✕</button>
    `;
    btn.addEventListener('click', (e) => {
      if (e.target.classList.contains('cat-delete')) return;
      document.querySelectorAll('.nav-item,.cat-item').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      currentFilter = 'category'; currentCategory = cat.id;
      showView(currentFilter); updateViewTitle(); renderTasks();
    });
    btn.querySelector('.cat-delete').addEventListener('click', (e) => { e.stopPropagation(); deleteCategory(cat.id); });
    list.appendChild(btn);
  });
  const sel  = document.getElementById('taskCategory');
  const prev = sel.value;
  sel.innerHTML = '<option value="">— None —</option>';
  categories.forEach(cat => {
    const opt = document.createElement('option');
    opt.value = cat.id; opt.textContent = cat.name;
    sel.appendChild(opt);
  });
  sel.value = prev;
}

function deleteCategory(id) {
  categories = categories.filter(c => c.id !== id);
  tasks = tasks.map(t => t.category === id ? { ...t, category: '' } : t);
  saveCategories(); saveTasks();
  if (currentCategory === id) { currentFilter = 'all'; currentCategory = null; }
  renderSidebar(); renderTasks(); updateCounts(); updateProgress();
}

// ── Counts ──
function updateCounts() {
  const today = todayStr();
  document.getElementById('countAll').textContent   = tasks.filter(t => !t.done).length;
  document.getElementById('countDone').textContent  = tasks.filter(t => t.done).length;
  document.getElementById('countToday').textContent = tasks.filter(t => !t.done && t.due === today).length;
}

// ── View title ──
function updateViewTitle() {
  const titles = { all: 'All Tasks', today: 'Today', done: 'Completed' };
  if (currentFilter === 'category' && currentCategory) {
    const cat = categories.find(c => c.id === currentCategory);
    document.getElementById('viewTitle').textContent = cat ? cat.name : 'Category';
  } else {
    document.getElementById('viewTitle').textContent = titles[currentFilter] || 'All Tasks';
  }
  document.getElementById('viewSubtitle').textContent =
    new Date().toLocaleDateString('en-US', { weekday:'long', year:'numeric', month:'long', day:'numeric' });
}
updateViewTitle();

// ── Render Tasks ──
function renderTasks() {
  const list   = document.getElementById('taskList');
  const empty  = document.getElementById('emptyState');
  const search = document.getElementById('searchInput').value.toLowerCase();
  const sort   = document.getElementById('sortSelect').value;
  const pf     = document.getElementById('filterPriority').value;
  const today  = todayStr();

  let filtered = [...tasks];
  if      (currentFilter === 'today')    filtered = filtered.filter(t => !t.done && t.due === today);
  else if (currentFilter === 'done')     filtered = filtered.filter(t => t.done);
  else if (currentFilter === 'category') filtered = filtered.filter(t => t.category === currentCategory);
  else                                   filtered = filtered.filter(t => !t.done);

  if (pf !== 'all') filtered = filtered.filter(t => t.priority === pf);
  if (search) filtered = filtered.filter(t =>
    t.title.toLowerCase().includes(search) ||
    (t.notes || '').toLowerCase().includes(search) ||
    (t.tags || []).some(tag => tag.toLowerCase().includes(search))
  );

  const PRIO = { high: 3, medium: 2, low: 1 };
  filtered.sort((a, b) => {
    if (sort === 'priority') return (PRIO[b.priority]||0) - (PRIO[a.priority]||0);
    if (sort === 'due') { if (!a.due) return 1; if (!b.due) return -1; return a.due.localeCompare(b.due); }
    if (sort === 'alpha') return a.title.localeCompare(b.title);
    return new Date(b.created) - new Date(a.created);
  });

  list.innerHTML = '';
  if (filtered.length === 0) { empty.classList.remove('hidden'); return; }
  empty.classList.add('hidden');

  filtered.forEach(task => {
    const cat  = categories.find(c => c.id === task.category);
    const card = document.createElement('div');
    card.className = `task-card p-${task.priority}${task.done ? ' done' : ''}`;

    let dueHtml = '';
    if (task.due) {
      let cls = 'task-due', label = `📅 ${formatDate(task.due)}`;
      if (!task.done) {
        if (task.due < today)      { cls += ' overdue';   label = `⚠ Overdue — ${formatDate(task.due)}`; }
        else if (task.due === today){ cls += ' due-today'; label = `⏰ Due Today`; }
      }
      dueHtml = `<span class="${cls}">${label}</span>`;
    }

    const tagHtml = (task.tags || []).filter(Boolean).map(t => `<span class="task-tag">${t.trim()}</span>`).join('');
    const catHtml = cat ? `<span class="task-cat-badge" style="background:${cat.color}22;color:${cat.color}">${cat.name}</span>` : '';

    card.innerHTML = `
      <div class="task-check"></div>
      <div class="task-body">
        <div class="task-title">${escHtml(task.title)}</div>
        ${task.notes ? `<div class="task-notes">${escHtml(task.notes)}</div>` : ''}
        <div class="task-meta">${catHtml}${dueHtml}${tagHtml}</div>
      </div>
      <div class="task-actions">
        <button class="task-btn edit"   title="Edit">✏</button>
        <button class="task-btn delete" title="Delete">🗑</button>
      </div>
    `;
    card.querySelector('.task-check').addEventListener('click', () => toggleTask(task.id));
    card.querySelector('.task-btn.edit').addEventListener('click', () => openEdit(task.id));
    card.querySelector('.task-btn.delete').addEventListener('click', () => deleteTask(task.id));
    list.appendChild(card);
  });
}

function escHtml(str) { return str.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }
function formatDate(d) {
  if (!d) return '';
  const [y,m,day] = d.split('-');
  return new Date(y,m-1,day).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'});
}

// ── Task CRUD ──
function toggleTask(id) {
  const t = tasks.find(t => t.id === id);
  if (!t) return;
  t.done = !t.done;
  t.completedAt = t.done ? new Date().toISOString() : null;
  if (t.done) launchConfetti();
  saveTasks(); renderTasks(); updateCounts(); updateProgress(); renderSidebar();
}
function deleteTask(id) {
  tasks = tasks.filter(t => t.id !== id);
  saveTasks(); renderTasks(); updateCounts(); updateProgress(); renderSidebar();
}
function openEdit(id) {
  const t = tasks.find(t => t.id === id);
  if (!t) return;
  editingTaskId = id;
  document.getElementById('modalTitle').textContent = 'Edit Task';
  document.getElementById('taskTitle').value    = t.title;
  document.getElementById('taskNotes').value    = t.notes || '';
  document.getElementById('taskCategory').value = t.category || '';
  document.getElementById('taskPriority').value = t.priority || 'medium';
  document.getElementById('taskDueDate').value  = t.due || '';
  document.getElementById('taskTags').value     = (t.tags || []).join(', ');
  showModal();
}

// ── Modal ──
document.getElementById('openAddModal').addEventListener('click', () => {
  editingTaskId = null;
  document.getElementById('modalTitle').textContent = 'New Task';
  ['taskTitle','taskNotes','taskTags','taskDueDate'].forEach(id => document.getElementById(id).value = '');
  document.getElementById('taskCategory').value = '';
  document.getElementById('taskPriority').value = 'medium';
  showModal();
});

function showModal() { document.getElementById('modal').classList.remove('hidden'); document.getElementById('taskTitle').focus(); }
function hideModal() { document.getElementById('modal').classList.add('hidden'); editingTaskId = null; }
document.getElementById('closeModal').addEventListener('click', hideModal);
document.getElementById('cancelModal').addEventListener('click', hideModal);
document.getElementById('modal').addEventListener('click', e => { if (e.target === document.getElementById('modal')) hideModal(); });

document.getElementById('saveTask').addEventListener('click', () => {
  const title = document.getElementById('taskTitle').value.trim();
  if (!title) { document.getElementById('taskTitle').focus(); return; }
  const taskData = {
    title,
    notes:    document.getElementById('taskNotes').value.trim(),
    category: document.getElementById('taskCategory').value,
    priority: document.getElementById('taskPriority').value,
    due:      document.getElementById('taskDueDate').value,
    tags:     document.getElementById('taskTags').value.split(',').map(t => t.trim()).filter(Boolean),
  };
  if (editingTaskId) {
    const idx = tasks.findIndex(t => t.id === editingTaskId);
    if (idx !== -1) tasks[idx] = { ...tasks[idx], ...taskData };
  } else {
    tasks.unshift({ id: Date.now().toString(), ...taskData, done: false, created: new Date().toISOString(), completedAt: null });
  }
  saveTasks(); hideModal(); renderTasks(); updateCounts(); updateProgress(); renderSidebar();
});

document.getElementById('taskTitle').addEventListener('keydown', e => { if (e.key === 'Enter') document.getElementById('saveTask').click(); });

// ── Category Modal ──
function renderSwatches() {
  const wrap = document.getElementById('colorSwatches');
  wrap.innerHTML = '';
  COLORS.forEach(c => {
    const s = document.createElement('div');
    s.className = 'swatch' + (c === selectedColor ? ' selected' : '');
    s.style.background = c;
    s.addEventListener('click', () => {
      selectedColor = c;
      document.querySelectorAll('.swatch').forEach(sw => sw.classList.remove('selected'));
      s.classList.add('selected');
    });
    wrap.appendChild(s);
  });
}
document.getElementById('addCategoryBtn').addEventListener('click', () => {
  selectedColor = COLORS[0];
  document.getElementById('catName').value = '';
  renderSwatches();
  document.getElementById('catModal').classList.remove('hidden');
  document.getElementById('catName').focus();
});
function hideCatModal() { document.getElementById('catModal').classList.add('hidden'); }
document.getElementById('closeCatModal').addEventListener('click', hideCatModal);
document.getElementById('cancelCatModal').addEventListener('click', hideCatModal);
document.getElementById('catModal').addEventListener('click', e => { if (e.target === document.getElementById('catModal')) hideCatModal(); });
document.getElementById('saveCat').addEventListener('click', () => {
  const name = document.getElementById('catName').value.trim();
  if (!name) { document.getElementById('catName').focus(); return; }
  categories.push({ id: Date.now().toString(), name, color: selectedColor });
  saveCategories(); renderSidebar(); hideCatModal();
});
document.getElementById('catName').addEventListener('keydown', e => { if (e.key === 'Enter') document.getElementById('saveCat').click(); });

// ── Search & filters ──
document.getElementById('searchInput').addEventListener('input', renderTasks);
document.getElementById('sortSelect').addEventListener('change', renderTasks);
document.getElementById('filterPriority').addEventListener('change', renderTasks);

// ── Keyboard shortcuts ──
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { hideModal(); hideCatModal(); }
  if ((e.ctrlKey || e.metaKey) && e.key === 'n') { e.preventDefault(); document.getElementById('openAddModal').click(); }
});