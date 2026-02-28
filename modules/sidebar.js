// ══════════════════════════════════════════════════════════
// Sidebar Module — Navigation & collapse
// ══════════════════════════════════════════════════════════

window.App = window.App || {};

(function(App) {
  'use strict';
  const S = App.state;

  function applySidebar() {
    // Top navbar layout — no collapse needed
  }

  // Hijri date conversion
  App.toHijri = function(date) {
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
  };

  App.getHijriString = function(date, arabic) {
    const h = App.toHijri(date);
    if (arabic) return `${h.day} ${App.HIJRI_MONTHS_AR[h.month - 1]} ${h.year}`;
    return `${h.day} ${App.HIJRI_MONTHS[h.month - 1]} ${h.year} AH`;
  };

  App.navigateTo = function(page) {
    const currentPage = document.querySelector('.page.active');
    if (currentPage) {
      currentPage.style.opacity = '0';
      currentPage.style.transform = 'translateY(-6px)';
      currentPage.style.transition = 'opacity 0.15s ease, transform 0.15s ease';
    }

    setTimeout(() => {
      document.querySelectorAll('.page').forEach(p => {
        p.classList.remove('active');
        p.style.opacity = '';
        p.style.transform = '';
        p.style.transition = '';
      });
      const el = document.getElementById('page-' + page);
      if (el) el.classList.add('active');

      document.querySelectorAll('.nav-item').forEach(b => b.classList.remove('active'));

      // Float timer visibility
      const floatTimer = document.getElementById('floatTimer');
      if (page === 'focus') {
        if (floatTimer) floatTimer.classList.add('hidden');
      } else if (S.focusInterval) {
        if (floatTimer) floatTimer.classList.remove('hidden');
      }

      const btn = document.querySelector(`.nav-item[data-page="${page}"]`);
      if (btn) btn.classList.add('active');

      // Page-specific rendering
      if (page === 'dashboard') { App.updateDashboard(); App.drawFocusChart(); App.drawSleepChartDash(); App.drawHabitChart(); if(App.renderWaterTracker)App.renderWaterTracker(); if(App.renderDashHabitsToday)App.renderDashHabitsToday(); if(App.renderDashPrayerTimes)App.renderDashPrayerTimes(); if(App.renderDashHeatmap)App.renderDashHeatmap(); }
      if (page === 'calendar')  { App.renderCalendar(); App.renderCalPage(); }
      if (page === 'habits')    { App.renderHabits(); }
      if (page === 'sleep')     { App.renderSleepLog(); App.updateSleepStats(); App.renderSleepQuote(); }
      if (page === 'quran')     { App.renderQuranPage(); App.renderKhatmaDeadline(); }
      if (page === 'dailyflow') { App.renderDailyFlow(); }
      if (page === 'prayers')   { App.renderPrayersPage(); }
      if (page === 'reports')   { App.renderReportsPage(); }
      if (page === 'social')    { App.renderSocialPage(); }
    }, 150);
  };

  window.navigateTo = App.navigateTo;

  App.initSidebar = function() {
    // Tooltips for collapsed mode
    document.querySelectorAll('.nav-item[data-page]').forEach(btn => {
      const label = btn.querySelector('.nav-label');
      if (label) btn.setAttribute('data-tooltip', label.textContent.trim());
      btn.addEventListener('click', () => App.navigateTo(btn.dataset.page));
    });

    applySidebar();

    // Sidebar toggle removed — now using top navbar

    // Window controls
    document.getElementById('btnClose')?.addEventListener('click', () => App.sendIpc('win-close'));
    document.getElementById('btnMin')?.addEventListener('click', () => App.sendIpc('win-minimize'));
    document.getElementById('btnMax')?.addEventListener('click', () => App.sendIpc('win-maximize'));
  };

})(window.App);
