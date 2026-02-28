// ══════════════════════════════════════════════════════════
// Theme Module — Dark/light toggle + color themes + floating panel
// ══════════════════════════════════════════════════════════

window.App = window.App || {};

(function(App) {
  'use strict';
  const S = App.state;

  // ── Complete color theme definitions ──
  // Each theme defines FULL palettes for both dark & light modes
  const COLOR_THEMES = {
    maroon: {
      accent: '#6b1a1a', accent2: '#8b2f2f', accent3: '#a34444',
      accentRgb: '107,26,26',
      accentDark: '#3d1a0e',
      gold: '#c49a3c', goldSoft: 'rgba(196,154,60,0.15)',
      green: '#5a8a5a', blue: '#4a7ab5', amber: '#c49a3c', red: '#b94a4a', purple: '#7a5a8a',
      dark: {
        bg: '#120a0a', bg2: '#1a0f0f', bg3: '#221414', bg4: '#2a1a1a', bg5: '#332020',
        glass: 'rgba(255,255,255,0.02)', glass2: 'rgba(107,26,26,0.06)',
        border: 'rgba(255,255,255,0.06)', border2: 'rgba(196,154,60,0.25)', border3: 'rgba(255,255,255,0.10)',
        line: 'rgba(255,255,255,0.06)', line2: 'rgba(255,255,255,0.04)', surface: '#1a0f0f',
        text: '#f5f0eb', text2: '#a89a8a', text3: '#5a4a3a',
        shadow: '0 2px 8px rgba(0,0,0,0.5)', shadowLg: '0 8px 32px rgba(0,0,0,0.7)',
        navbarBg: '#1a0f0f', titlebarBg: '#1a0f0f',
        statCardBg: '#1a0f0f', statCardBorder: 'rgba(255,255,255,0.06)',
        cardBg: '#1a0f0f', cardBorder: 'rgba(255,255,255,0.06)'
      },
      light: {
        bg: '#faf8f5', bg2: '#f5f0eb', bg3: '#ede6dc', bg4: '#ddd4c8', bg5: '#cdc3b5',
        glass: 'rgba(107,26,26,0.02)', glass2: 'rgba(107,26,26,0.04)',
        border: 'rgba(90,60,30,0.10)', border2: 'rgba(196,154,60,0.30)', border3: 'rgba(90,60,30,0.15)',
        line: 'rgba(90,60,30,0.10)', line2: 'rgba(90,60,30,0.06)', surface: '#ffffff',
        text: '#2a1a0a', text2: '#5a4a3a', text3: '#9a8a7a',
        shadow: '0 2px 8px rgba(40,20,0,0.06)', shadowLg: '0 8px 32px rgba(40,20,0,0.10)',
        navbarBg: '#ffffff', titlebarBg: '#ffffff',
        statCardBg: '#ffffff', statCardBorder: 'rgba(107,26,26,0.08)',
        cardBg: '#ffffff', cardBorder: 'rgba(107,26,26,0.08)'
      }
    },
    pink: {
      accent: '#d4607a', accent2: '#e07a94', accent3: '#e8a0b4',
      accentRgb: '212,96,122',
      accentDark: '#7a1e38',
      gold: '#e8a0b4', goldSoft: 'rgba(212,96,122,0.12)',
      green: '#5a8a5a', blue: '#7a8ab5', amber: '#d4a06a', red: '#d45a5a', purple: '#a06a9a',
      dark: {
        bg: '#0d0a0c', bg2: '#141012', bg3: '#1c151a', bg4: '#241c22', bg5: '#2e222a',
        glass: 'rgba(255,255,255,0.02)', glass2: 'rgba(212,96,122,0.06)',
        border: 'rgba(255,255,255,0.06)', border2: 'rgba(212,96,122,0.25)', border3: 'rgba(255,255,255,0.10)',
        line: 'rgba(255,255,255,0.06)', line2: 'rgba(255,255,255,0.04)', surface: '#141012',
        text: '#f5eef0', text2: '#a8929a', text3: '#5a4a52',
        shadow: '0 2px 8px rgba(0,0,0,0.5)', shadowLg: '0 8px 32px rgba(0,0,0,0.7)',
        navbarBg: '#141012', titlebarBg: '#141012',
        statCardBg: '#141012', statCardBorder: 'rgba(255,255,255,0.06)',
        cardBg: '#141012', cardBorder: 'rgba(255,255,255,0.06)'
      },
      light: {
        bg: '#fdf6f8', bg2: '#faeef2', bg3: '#f5e0e8', bg4: '#ecd0dc', bg5: '#e0bfce',
        glass: 'rgba(212,96,122,0.02)', glass2: 'rgba(212,96,122,0.04)',
        border: 'rgba(160,60,80,0.10)', border2: 'rgba(212,96,122,0.25)', border3: 'rgba(160,60,80,0.15)',
        line: 'rgba(160,60,80,0.10)', line2: 'rgba(160,60,80,0.06)', surface: '#ffffff',
        text: '#2a0a14', text2: '#6a3a4a', text3: '#a07a8a',
        shadow: '0 2px 8px rgba(80,20,40,0.06)', shadowLg: '0 8px 32px rgba(80,20,40,0.10)',
        navbarBg: '#ffffff', titlebarBg: '#ffffff',
        statCardBg: '#ffffff', statCardBorder: 'rgba(212,96,122,0.10)',
        cardBg: '#ffffff', cardBorder: 'rgba(212,96,122,0.10)'
      }
    },
    blue: {
      accent: '#1a4d8c', accent2: '#2563a8', accent3: '#4a7ab5',
      accentRgb: '26,77,140',
      accentDark: '#0d2d5a',
      gold: '#4a7ab5', goldSoft: 'rgba(26,77,140,0.12)',
      green: '#5a8a5a', blue: '#4a7ab5', amber: '#8a9ac4', red: '#6a5ab4', purple: '#5a6a9a',
      dark: {
        bg: '#080a10', bg2: '#0d1018', bg3: '#121822', bg4: '#1a2030', bg5: '#22283a',
        glass: 'rgba(255,255,255,0.02)', glass2: 'rgba(26,77,140,0.06)',
        border: 'rgba(255,255,255,0.06)', border2: 'rgba(26,77,140,0.25)', border3: 'rgba(255,255,255,0.10)',
        line: 'rgba(255,255,255,0.06)', line2: 'rgba(255,255,255,0.04)', surface: '#0d1018',
        text: '#e8eef5', text2: '#8a9aaa', text3: '#4a5a6a',
        shadow: '0 2px 8px rgba(0,0,0,0.5)', shadowLg: '0 8px 32px rgba(0,0,0,0.7)',
        navbarBg: '#0d1018', titlebarBg: '#0d1018',
        statCardBg: '#0d1018', statCardBorder: 'rgba(255,255,255,0.06)',
        cardBg: '#0d1018', cardBorder: 'rgba(255,255,255,0.06)'
      },
      light: {
        bg: '#f5f8fd', bg2: '#eef3fa', bg3: '#dde8f5', bg4: '#c8d8ee', bg5: '#b0c8e4',
        glass: 'rgba(26,77,140,0.02)', glass2: 'rgba(26,77,140,0.04)',
        border: 'rgba(20,50,100,0.10)', border2: 'rgba(26,77,140,0.25)', border3: 'rgba(20,50,100,0.15)',
        line: 'rgba(20,50,100,0.10)', line2: 'rgba(20,50,100,0.06)', surface: '#ffffff',
        text: '#0a1a2a', text2: '#3a4a6a', text3: '#7a8a9a',
        shadow: '0 2px 8px rgba(0,20,60,0.06)', shadowLg: '0 8px 32px rgba(0,20,60,0.10)',
        navbarBg: '#ffffff', titlebarBg: '#ffffff',
        statCardBg: '#ffffff', statCardBorder: 'rgba(26,77,140,0.10)',
        cardBg: '#ffffff', cardBorder: 'rgba(26,77,140,0.10)'
      }
    },
    noir: {
      // Noir dark: white accents on black. Noir light: black accents on white.
      accent: '#888888', accent2: '#999999', accent3: '#aaaaaa',
      accentRgb: '136,136,136',
      accentDark: '#1a1a1a',
      gold: '#888888', goldSoft: 'rgba(136,136,136,0.12)',
      green: '#5a8a5a', blue: '#6a7a8a', amber: '#8a8a7a', red: '#8a5a5a', purple: '#7a6a8a',
      dark: {
        bg: '#0a0a0a', bg2: '#111111', bg3: '#1a1a1a', bg4: '#222222', bg5: '#2a2a2a',
        glass: 'rgba(255,255,255,0.03)', glass2: 'rgba(255,255,255,0.05)',
        border: 'rgba(255,255,255,0.08)', border2: 'rgba(255,255,255,0.15)', border3: 'rgba(255,255,255,0.12)',
        line: 'rgba(255,255,255,0.08)', line2: 'rgba(255,255,255,0.05)', surface: '#141414',
        text: '#e8e8e8', text2: '#888888', text3: '#555555',
        shadow: '0 2px 8px rgba(0,0,0,0.6)', shadowLg: '0 8px 32px rgba(0,0,0,0.8)',
        navbarBg: '#111111', titlebarBg: '#111111',
        statCardBg: '#141414', statCardBorder: 'rgba(255,255,255,0.08)',
        cardBg: '#141414', cardBorder: 'rgba(255,255,255,0.08)'
      },
      light: {
        bg: '#f5f5f5', bg2: '#eeeeee', bg3: '#e2e2e2', bg4: '#d5d5d5', bg5: '#c8c8c8',
        glass: 'rgba(0,0,0,0.02)', glass2: 'rgba(0,0,0,0.04)',
        border: 'rgba(0,0,0,0.08)', border2: 'rgba(0,0,0,0.15)', border3: 'rgba(0,0,0,0.12)',
        line: 'rgba(0,0,0,0.08)', line2: 'rgba(0,0,0,0.05)', surface: '#ffffff',
        text: '#1a1a1a', text2: '#555555', text3: '#888888',
        shadow: '0 2px 8px rgba(0,0,0,0.08)', shadowLg: '0 8px 32px rgba(0,0,0,0.12)',
        navbarBg: '#ffffff', titlebarBg: '#ffffff',
        statCardBg: '#ffffff', statCardBorder: 'rgba(0,0,0,0.08)',
        cardBg: '#ffffff', cardBorder: 'rgba(0,0,0,0.08)'
      }
    }
  };

  // In dark mode, noir uses light-colored accents; in light mode, dark accents
  function getNoirAccents(isDark) {
    if (isDark) {
      return { accent: '#d0d0d0', accent2: '#b0b0b0', accent3: '#909090', accentRgb: '208,208,208', accentDark: '#404040' };
    }
    return { accent: '#222222', accent2: '#444444', accent3: '#666666', accentRgb: '34,34,34', accentDark: '#000000' };
  }

  // Current color theme
  S.colorTheme = localStorage.getItem('colorTheme') || 'maroon';

  App.applyTheme = function() {
    const root = document.documentElement;
    const isDark = S.theme !== 'light';
    root.setAttribute('data-theme', isDark ? 'dark' : 'light');
    document.body.className = isDark ? '' : 'light';

    const ct = COLOR_THEMES[S.colorTheme] || COLOR_THEMES.maroon;
    const palette = isDark ? ct.dark : ct.light;

    // Noir special handling: accent colors change based on mode
    let accent = ct.accent, accent2 = ct.accent2, accent3 = ct.accent3,
        accentRgb = ct.accentRgb, accentDark = ct.accentDark;
    if (S.colorTheme === 'noir') {
      const noirAccents = getNoirAccents(isDark);
      accent = noirAccents.accent; accent2 = noirAccents.accent2;
      accent3 = noirAccents.accent3; accentRgb = noirAccents.accentRgb;
      accentDark = noirAccents.accentDark;
    }

    // ── Set ALL CSS variables ──
    root.style.setProperty('--accent', accent);
    root.style.setProperty('--accent2', accent2);
    root.style.setProperty('--accent3', accent3);
    root.style.setProperty('--accent-glow', `rgba(${accentRgb},0.22)`);
    root.style.setProperty('--accent-soft', `rgba(${accentRgb},0.08)`);
    root.style.setProperty('--accent-ghost', `rgba(${accentRgb},0.06)`);
    root.style.setProperty('--accent-dark', accentDark);

    root.style.setProperty('--gold', ct.gold);
    root.style.setProperty('--gold-soft', ct.goldSoft);
    root.style.setProperty('--green', ct.green);
    root.style.setProperty('--blue', ct.blue);
    root.style.setProperty('--amber', ct.amber);
    root.style.setProperty('--red', ct.red);
    root.style.setProperty('--purple', ct.purple);

    // Backgrounds
    root.style.setProperty('--bg', palette.bg);
    root.style.setProperty('--bg2', palette.bg2);
    root.style.setProperty('--bg3', palette.bg3);
    root.style.setProperty('--bg4', palette.bg4);
    root.style.setProperty('--bg5', palette.bg5);
    root.style.setProperty('--glass', palette.glass);
    root.style.setProperty('--glass2', palette.glass2);

    // Borders
    root.style.setProperty('--border', palette.border);
    root.style.setProperty('--border2', palette.border2);
    root.style.setProperty('--border3', palette.border3);
    root.style.setProperty('--line', palette.line);
    root.style.setProperty('--line2', palette.line2);
    root.style.setProperty('--surface', palette.surface);

    // Text
    root.style.setProperty('--text', palette.text);
    root.style.setProperty('--text2', palette.text2);
    root.style.setProperty('--text3', palette.text3);

    // Shadows
    root.style.setProperty('--shadow', palette.shadow);
    root.style.setProperty('--shadow-lg', palette.shadowLg);
    root.style.setProperty('--shadow-accent', `0 4px 20px rgba(${accentRgb},${isDark ? '0.20' : '0.10'})`);

    // ── Dynamic elements that use inline/hardcoded colors ──

    // Navbar
    const navbar = document.querySelector('.top-navbar');
    if (navbar) {
      navbar.style.background = palette.navbarBg;
      navbar.style.borderBottomColor = isDark ? palette.border : `rgba(${accentRgb},0.08)`;
      navbar.style.boxShadow = isDark ? 'none' : `0 1px 0 rgba(${accentRgb},0.04), 0 4px 20px rgba(${accentRgb},0.03)`;
    }

    // Titlebar
    const titlebar = document.querySelector('.titlebar');
    if (titlebar) titlebar.style.background = palette.titlebarBg;

    // Stat cards
    document.querySelectorAll('.stat-card').forEach(card => {
      card.style.background = palette.statCardBg;
      card.style.borderColor = palette.statCardBorder;
    });

    // All dash-cards
    document.querySelectorAll('.dash-card').forEach(card => {
      if (!card.classList.contains('dash-prayer-card')) {
        card.style.background = palette.cardBg;
        card.style.borderColor = palette.cardBorder;
      }
    });

    // Prayer card in dashboard
    const prayerCard = document.querySelector('.dash-prayer-card');
    if (prayerCard) {
      prayerCard.style.background = accentDark;
      prayerCard.style.borderColor = `rgba(${accentRgb},0.3)`;
    }

    // Hero greeting card
    const heroCard = document.querySelector('.hero-greeting-card');
    if (heroCard) {
      heroCard.style.background = `linear-gradient(135deg, ${accentDark} 0%, ${accent} 60%, ${accentDark} 100%)`;
    }

    // Dhikr card
    const dhikrCard = document.querySelector('.hero-dhikr-card');
    if (dhikrCard) {
      dhikrCard.style.background = accentDark;
    }

    // Ramadan card
    const ramadanCard = document.querySelector('.hero-ramadan-card');
    if (ramadanCard) {
      ramadanCard.style.background = palette.cardBg;
      ramadanCard.style.borderColor = palette.cardBorder;
    }

    // Calendar events panel, grid panel
    document.querySelectorAll('.calendar-events-panel, .calendar-grid-panel').forEach(el => {
      el.style.background = palette.bg2;
      el.style.borderColor = palette.border;
    });

    // Titlebar icons
    const dark  = document.getElementById('themeIconDark');
    const light = document.getElementById('themeIconLight');
    if (dark && light) {
      if (!isDark) { dark.classList.add('hidden'); light.classList.remove('hidden'); }
      else { dark.classList.remove('hidden'); light.classList.add('hidden'); }
    }
    document.querySelectorAll('.theme-icon-sun').forEach(el => el.classList.toggle('hidden', isDark));
    document.querySelectorAll('.theme-icon-moon').forEach(el => el.classList.toggle('hidden', !isDark));

    const themeLabel = document.querySelector('.theme-label');
    if (themeLabel) themeLabel.textContent = isDark ? 'Light Mode' : 'Dark Mode';

    // Update floating theme panel mode buttons
    const lightBtn = document.getElementById('modeLightBtn');
    const darkBtn = document.getElementById('modeDarkBtn');
    if (lightBtn && darkBtn) {
      lightBtn.classList.toggle('active', !isDark);
      darkBtn.classList.toggle('active', isDark);
    }

    // Update color theme swatches
    document.querySelectorAll('.tp-color').forEach(el => {
      el.classList.toggle('active', el.dataset.colorTheme === S.colorTheme);
    });

    // Store accentRgb for renderer.js canvas charts
    App.accentRgb = accentRgb;
    App.currentAccent = accent;
    App.currentAccentDark = accentDark;

    // Trigger custom event so renderer.js can re-render charts
    document.dispatchEvent(new CustomEvent('theme-changed'));
  };

  App.toggleTheme = function() {
    S.theme = S.theme === 'dark' ? 'light' : 'dark';
    localStorage.setItem('theme', S.theme);
    App.applyTheme();
  };

  App.setTheme = function(mode) {
    S.theme = mode;
    localStorage.setItem('theme', S.theme);
    App.applyTheme();
  };

  App.setColorTheme = function(themeName) {
    if (!COLOR_THEMES[themeName]) return;
    S.colorTheme = themeName;
    localStorage.setItem('colorTheme', themeName);
    App.applyTheme();
  };

  App.toggleThemePanel = function() {
    const panel = document.getElementById('themePanel');
    if (panel) panel.classList.toggle('hidden');
  };

  App.initTheme = function() {
    // Titlebar theme toggle
    const btn1 = document.getElementById('themeToggleBtn');
    if (btn1) btn1.addEventListener('click', App.toggleTheme);

    // Gear icon → open floating theme panel
    const btn2 = document.getElementById('sidebarThemeToggle');
    if (btn2) btn2.addEventListener('click', (e) => {
      e.stopPropagation();
      App.toggleThemePanel();
    });

    // Theme panel close button
    const closeBtn = document.getElementById('themePanelClose');
    if (closeBtn) closeBtn.addEventListener('click', () => {
      document.getElementById('themePanel')?.classList.add('hidden');
    });

    // Close theme panel when clicking outside
    document.addEventListener('click', (e) => {
      const panel = document.getElementById('themePanel');
      if (panel && !panel.classList.contains('hidden')) {
        if (!panel.contains(e.target) && e.target.id !== 'sidebarThemeToggle' && !e.target.closest('#sidebarThemeToggle')) {
          panel.classList.add('hidden');
        }
      }
    });

    // Color theme swatches
    document.querySelectorAll('.tp-color').forEach(btn => {
      btn.addEventListener('click', () => App.setColorTheme(btn.dataset.colorTheme));
    });

    // Mode buttons in floating panel
    const lightBtn = document.getElementById('modeLightBtn');
    const darkBtn = document.getElementById('modeDarkBtn');
    if (lightBtn) lightBtn.addEventListener('click', () => App.setTheme('light'));
    if (darkBtn) darkBtn.addEventListener('click', () => App.setTheme('dark'));

    // Settings button inside theme panel → opens settings modal
    const tpSettings = document.getElementById('tpSettingsBtn');
    if (tpSettings) tpSettings.addEventListener('click', () => {
      document.getElementById('themePanel')?.classList.add('hidden');
      const settingsBtn = document.getElementById('openSettings');
      if (settingsBtn) {
        settingsBtn.classList.remove('hidden');
        settingsBtn.click();
        settingsBtn.classList.add('hidden');
      }
    });

    App.applyTheme();
  };

})(window.App);
