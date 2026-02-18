const { ipcRenderer } = require('electron');

// ---- Window Controls ----
document.getElementById('btnClose').addEventListener('click', () => ipcRenderer.send('win-close'));
document.getElementById('btnMin').addEventListener('click',   () => ipcRenderer.send('win-minimize'));
document.getElementById('btnMax').addEventListener('click',   () => ipcRenderer.send('win-maximize'));

// ---- State ----
let tasks = JSON.parse(localStorage.getItem('tasks') || '[]');
let categories = JSON.parse(localStorage.getItem('categories') || '[]');
let theme = localStorage.getItem('theme') || 'dark';
let currentFilter = 'all';
let currentCategory = null;
let editingTaskId = null;
let selectedColor = '#b79bff';

const COLORS = [
  '#b79bff','#ff7eb3','#5cb8e0','#5ce0a8',
  '#e0a95c','#e05c5c','#7ec8e3','#b8e05c',
  '#e05cb8','#5c7ae0'
];

// ---- Init ----
applyTheme();
renderSidebar();
renderTasks();
updateCounts();

// ---- Theme ----
document.getElementById('themeToggle').addEventListener('click', () => {
  theme = theme === 'dark' ? 'light' : 'dark';
  localStorage.setItem('theme', theme);
  applyTheme();
});

function applyTheme() {
  document.body.className = theme;
  document.getElementById('themeToggle').textContent = theme === 'dark' ? '☀' : '☽';
}

// ---- Save helpers ----
function saveTasks() { localStorage.setItem('tasks', JSON.stringify(tasks)); }
function saveCategories() { localStorage.setItem('categories', JSON.stringify(categories)); }

// ---- Sidebar nav ----
document.querySelectorAll('.nav-item[data-filter]').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.nav-item').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    currentFilter = btn.dataset.filter;
    currentCategory = null;
    updateViewTitle();
    renderTasks();
  });
});

// ---- Sidebar render ----
function renderSidebar() {
  const list = document.getElementById('categoryList');
  list.innerHTML = '';
  categories.forEach(cat => {
    const count = tasks.filter(t => t.category === cat.id && !t.done).length;
    const btn = document.createElement('button');
    btn.className = 'cat-item' + (currentCategory === cat.id ? ' active' : '');
    btn.innerHTML = `
      <span class="cat-dot" style="background:${cat.color}"></span>
      <span>${cat.name}</span>
      <span class="cat-count">${count}</span>
      <button class="cat-delete" data-id="${cat.id}" title="Delete category">✕</button>
    `;
    btn.addEventListener('click', (e) => {
      if (e.target.classList.contains('cat-delete')) return;
      document.querySelectorAll('.nav-item').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.cat-item').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      currentFilter = 'category';
      currentCategory = cat.id;
      updateViewTitle();
      renderTasks();
    });
    btn.querySelector('.cat-delete').addEventListener('click', (e) => {
      e.stopPropagation();
      deleteCategory(cat.id);
    });
    list.appendChild(btn);
  });

  // Update category dropdown in modal
  const sel = document.getElementById('taskCategory');
  const prev = sel.value;
  sel.innerHTML = '<option value="">— None —</option>';
  categories.forEach(cat => {
    const opt = document.createElement('option');
    opt.value = cat.id;
    opt.textContent = cat.name;
    sel.appendChild(opt);
  });
  sel.value = prev;
}

function deleteCategory(id) {
  categories = categories.filter(c => c.id !== id);
  tasks = tasks.map(t => t.category === id ? {...t, category: ''} : t);
  saveCategories();
  saveTasks();
  if (currentCategory === id) { currentFilter = 'all'; currentCategory = null; }
  renderSidebar();
  renderTasks();
  updateCounts();
}

// ---- Counts ----
function updateCounts() {
  const today = todayStr();
  document.getElementById('countAll').textContent = tasks.filter(t => !t.done).length;
  document.getElementById('countDone').textContent = tasks.filter(t => t.done).length;
  document.getElementById('countToday').textContent = tasks.filter(t => !t.done && t.due === today).length;
}

function todayStr() {
  return new Date().toISOString().slice(0,10);
}

// ---- View title ----
function updateViewTitle() {
  const titles = { all: 'All Tasks', today: 'Today', done: 'Completed' };
  if (currentFilter === 'category' && currentCategory) {
    const cat = categories.find(c => c.id === currentCategory);
    document.getElementById('viewTitle').textContent = cat ? cat.name : 'Category';
  } else {
    document.getElementById('viewTitle').textContent = titles[currentFilter] || 'All Tasks';
  }
  const sub = new Date().toLocaleDateString('en-US', { weekday:'long', year:'numeric', month:'long', day:'numeric' });
  document.getElementById('viewSubtitle').textContent = sub;
}

updateViewTitle();

// ---- Render Tasks ----
function renderTasks() {
  const list = document.getElementById('taskList');
  const empty = document.getElementById('emptyState');
  const search = document.getElementById('searchInput').value.toLowerCase();
  const sort = document.getElementById('sortSelect').value;
  const priorityFilter = document.getElementById('filterPriority').value;
  const today = todayStr();

  let filtered = [...tasks];

  // View filter
  if (currentFilter === 'today') filtered = filtered.filter(t => !t.done && t.due === today);
  else if (currentFilter === 'done') filtered = filtered.filter(t => t.done);
  else if (currentFilter === 'category') filtered = filtered.filter(t => t.category === currentCategory);
  else filtered = filtered.filter(t => !t.done);

  // Priority filter
  if (priorityFilter !== 'all') filtered = filtered.filter(t => t.priority === priorityFilter);

  // Search
  if (search) {
    filtered = filtered.filter(t =>
      t.title.toLowerCase().includes(search) ||
      (t.notes || '').toLowerCase().includes(search) ||
      (t.tags || []).some(tag => tag.toLowerCase().includes(search))
    );
  }

  // Sort
  const PRIO = { high: 3, medium: 2, low: 1 };
  filtered.sort((a, b) => {
    if (sort === 'priority') return (PRIO[b.priority]||0) - (PRIO[a.priority]||0);
    if (sort === 'due') {
      if (!a.due) return 1;
      if (!b.due) return -1;
      return a.due.localeCompare(b.due);
    }
    if (sort === 'alpha') return a.title.localeCompare(b.title);
    return new Date(b.created) - new Date(a.created);
  });

  list.innerHTML = '';

  if (filtered.length === 0) {
    empty.classList.remove('hidden');
    return;
  }
  empty.classList.add('hidden');

  filtered.forEach(task => {
    const cat = categories.find(c => c.id === task.category);
    const card = document.createElement('div');
    card.className = `task-card p-${task.priority}${task.done ? ' done' : ''}`;
    card.dataset.id = task.id;

    // Due label
    let dueHtml = '';
    if (task.due) {
      let cls = 'task-due';
      let label = `📅 ${formatDate(task.due)}`;
      if (!task.done) {
        if (task.due < today) { cls += ' overdue'; label = `⚠ Overdue — ${formatDate(task.due)}`; }
        else if (task.due === today) { cls += ' due-today'; label = `⏰ Due Today`; }
      }
      dueHtml = `<span class="${cls}">${label}</span>`;
    }

    // Tags
    const tagHtml = (task.tags || [])
      .filter(Boolean)
      .map(t => `<span class="task-tag">${t.trim()}</span>`)
      .join('');

    // Cat badge
    const catHtml = cat
      ? `<span class="task-cat-badge" style="background:${cat.color}22;color:${cat.color}">${cat.name}</span>`
      : '';

    card.innerHTML = `
      <div class="task-check" data-id="${task.id}"></div>
      <div class="task-body">
        <div class="task-title">${escHtml(task.title)}</div>
        ${task.notes ? `<div class="task-notes">${escHtml(task.notes)}</div>` : ''}
        <div class="task-meta">
          ${catHtml}
          ${dueHtml}
          ${tagHtml}
        </div>
      </div>
      <div class="task-actions">
        <button class="task-btn edit" data-id="${task.id}" title="Edit">✏</button>
        <button class="task-btn delete" data-id="${task.id}" title="Delete">🗑</button>
      </div>
    `;

    card.querySelector('.task-check').addEventListener('click', () => toggleTask(task.id));
    card.querySelector('.task-btn.edit').addEventListener('click', () => openEdit(task.id));
    card.querySelector('.task-btn.delete').addEventListener('click', () => deleteTask(task.id));

    list.appendChild(card);
  });
}

function escHtml(str) {
  return str.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}

function formatDate(d) {
  if (!d) return '';
  const [y, m, day] = d.split('-');
  return new Date(y, m-1, day).toLocaleDateString('en-US', { month:'short', day:'numeric', year:'numeric' });
}

// ---- Task CRUD ----
function toggleTask(id) {
  const t = tasks.find(t => t.id === id);
  if (t) { t.done = !t.done; t.completedAt = t.done ? new Date().toISOString() : null; }
  saveTasks();
  renderTasks();
  updateCounts();
  renderSidebar();
}

function deleteTask(id) {
  tasks = tasks.filter(t => t.id !== id);
  saveTasks();
  renderTasks();
  updateCounts();
  renderSidebar();
}

function openEdit(id) {
  const t = tasks.find(t => t.id === id);
  if (!t) return;
  editingTaskId = id;
  document.getElementById('modalTitle').textContent = 'Edit Task';
  document.getElementById('taskTitle').value = t.title;
  document.getElementById('taskNotes').value = t.notes || '';
  document.getElementById('taskCategory').value = t.category || '';
  document.getElementById('taskPriority').value = t.priority || 'medium';
  document.getElementById('taskDueDate').value = t.due || '';
  document.getElementById('taskTags').value = (t.tags || []).join(', ');
  showModal();
}

// ---- Add Task Modal ----
document.getElementById('openAddModal').addEventListener('click', () => {
  editingTaskId = null;
  document.getElementById('modalTitle').textContent = 'New Task';
  document.getElementById('taskTitle').value = '';
  document.getElementById('taskNotes').value = '';
  document.getElementById('taskCategory').value = '';
  document.getElementById('taskPriority').value = 'medium';
  document.getElementById('taskDueDate').value = '';
  document.getElementById('taskTags').value = '';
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
    notes: document.getElementById('taskNotes').value.trim(),
    category: document.getElementById('taskCategory').value,
    priority: document.getElementById('taskPriority').value,
    due: document.getElementById('taskDueDate').value,
    tags: document.getElementById('taskTags').value.split(',').map(t => t.trim()).filter(Boolean),
  };

  if (editingTaskId) {
    const idx = tasks.findIndex(t => t.id === editingTaskId);
    if (idx !== -1) tasks[idx] = { ...tasks[idx], ...taskData };
  } else {
    tasks.unshift({
      id: Date.now().toString(),
      ...taskData,
      done: false,
      created: new Date().toISOString(),
      completedAt: null,
    });
  }

  saveTasks();
  hideModal();
  renderTasks();
  updateCounts();
  renderSidebar();
});

// Enter key to save
document.getElementById('taskTitle').addEventListener('keydown', e => { if (e.key === 'Enter') document.getElementById('saveTask').click(); });

// ---- Category Modal ----
function renderSwatches() {
  const wrap = document.getElementById('colorSwatches');
  wrap.innerHTML = '';
  COLORS.forEach(c => {
    const s = document.createElement('div');
    s.className = 'swatch' + (c === selectedColor ? ' selected' : '');
    s.style.background = c;
    s.title = c;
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
  saveCategories();
  renderSidebar();
  hideCatModal();
});

document.getElementById('catName').addEventListener('keydown', e => { if (e.key === 'Enter') document.getElementById('saveCat').click(); });

// ---- Search & filters ----
document.getElementById('searchInput').addEventListener('input', renderTasks);
document.getElementById('sortSelect').addEventListener('change', renderTasks);
document.getElementById('filterPriority').addEventListener('change', renderTasks);

// ---- Keyboard shortcuts ----
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { hideModal(); hideCatModal(); }
  if ((e.ctrlKey || e.metaKey) && e.key === 'n') {
    e.preventDefault();
    document.getElementById('openAddModal').click();
  }
});