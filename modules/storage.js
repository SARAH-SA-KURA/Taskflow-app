// ══════════════════════════════════════════════════════════
// Storage Module — Centralized localStorage wrapper
// ══════════════════════════════════════════════════════════

window.App = window.App || {};

(function(App) {
  'use strict';

  // ── Load ──
  function loadJSON(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key) || JSON.stringify(fallback)); }
    catch(e) { return fallback; }
  }
  function loadStr(key, fallback) {
    return localStorage.getItem(key) || fallback;
  }
  function loadInt(key, fallback) {
    return parseInt(localStorage.getItem(key) || String(fallback));
  }

  // ── Save ──
  function saveJSON(key, data) { localStorage.setItem(key, JSON.stringify(data)); }
  function saveStr(key, val)   { localStorage.setItem(key, val); }
  function remove(key)         { localStorage.removeItem(key); }

  // ── App State (mutable references shared across modules) ──
  App.state = {
    tasks:      loadJSON('tasks', []),
    habits:     loadJSON('habits', []),
    focusData:  loadJSON('focusData', {}),
    habitLog:   loadJSON('habitLog', {}),
    sleepData:  loadJSON('sleepData', {}),
    waterData:  loadJSON('waterData', {}),
    calEvents:  loadJSON('calendarEvents', []),
    theme:      loadStr('theme', 'dark'),
    iftarTime:  loadStr('iftarTime', ''),
    waterTarget: loadInt('waterTarget', 8),

    // UI state
    currentTaskFilter: 'all',
    editingTaskId:     null,
    editingHabitId:    null,
    selectedHabitColor: '#16a34a',
    calendarDate:      new Date(),
    cmdSelectedIndex:  0,

    // Focus timer state
    focusStartTime:   null,
    focusAccumulated: 0,
    focusInterval:    null,
    focusPaused:      false,
  };

  // ── Convenience save functions ──
  App.saveTasks     = () => saveJSON('tasks',      App.state.tasks);
  App.saveHabits    = () => saveJSON('habits',     App.state.habits);
  App.saveFocusData = () => saveJSON('focusData',  App.state.focusData);
  App.saveHabitLog  = () => saveJSON('habitLog',   App.state.habitLog);
  App.saveSleepData = () => saveJSON('sleepData',  App.state.sleepData);
  App.saveWaterData = () => saveJSON('waterData',  App.state.waterData);
  App.saveCalEvents = () => saveJSON('calendarEvents', App.state.calEvents);

  // ── Generic accessors ──
  App.loadJSON = loadJSON;
  App.saveJSON = saveJSON;
  App.loadStr  = loadStr;
  App.saveStr  = saveStr;
  App.loadInt  = loadInt;
  App.remove   = remove;

  // ── Data Migration Strategy ──
  // Version-based migration: increment APP_DATA_VERSION when schema changes.
  // Migration functions transform data from old format to new format.
  const APP_DATA_VERSION = 1;
  App.migrateData = function() {
    const currentVersion = loadInt('appDataVersion', 0);
    if (currentVersion >= APP_DATA_VERSION) return;

    // Future migrations go here:
    // if (currentVersion < 2) { /* migrate v1 → v2 */ }

    localStorage.setItem('appDataVersion', String(APP_DATA_VERSION));
  };
  App.migrateData();

  // ── Consistent Key Reference ──
  // All localStorage keys used by the app:
  App.STORAGE_KEYS = {
    tasks: 'tasks',
    habits: 'habits',
    focusData: 'focusData',
    habitLog: 'habitLog',
    sleepData: 'sleepData',
    waterData: 'waterData',
    calEvents: 'calendarEvents',
    theme: 'theme',
    iftarTime: 'iftarTime',
    waterTarget: 'waterTarget',
    quranData: 'quranData',
    ramadanData: 'ramadanData',
    dailyFlowData: 'dailyFlowFolders',
    socialData: 'socialData',
    socialMessages: 'socialMessages',
    devData: 'devData',
    focusSessions: 'focusSessions',
    habitFolders: 'habitFolders',
    habitCollapsed: 'habitCollapsed',
    sidebarCollapsed: 'sidebarCollapsed',
    usBinId: 'usBinId',
    usBinKey: 'usBinKey',
    myRole: 'myRole',
  };

})(window.App);
