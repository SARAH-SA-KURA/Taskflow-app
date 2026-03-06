# Taskflow - Full Project Analysis

## 1. Project Overview

**Taskflow** is a feature-rich, offline-first personal productivity desktop application built with **Electron**. It goes far beyond a simple to-do list -- it is a comprehensive life management dashboard that blends task management, habit tracking, focus sessions, sleep logging, Islamic spiritual tools (Quran, prayers, adhkar), a social/mood feature, and detailed analytics -- all in a single, beautifully themed desktop app.

- **App ID:** `com.taskflow.app`
- **Product Name:** Taskflow
- **Version:** 1.0.0
- **Platform Target:** Windows (portable), macOS (dmg), Linux (AppImage)

---

## 2. Technology Stack

| Layer | Technology |
|---|---|
| **Runtime** | Electron v28+ (Chromium-based desktop shell) |
| **Language** | Vanilla JavaScript (no frameworks -- no React, Vue, etc.) |
| **Markup** | Single-page HTML (`index.html`) + floating timer window (`float.html`) |
| **Styling** | Custom CSS with CSS variables for theming (~171KB `styles.css`) |
| **Fonts** | Google Fonts: Playfair Display, DM Sans, Amiri (Arabic), JetBrains Mono |
| **Data Storage** | `localStorage` (all data persists locally, no backend/database) |
| **Build Tool** | electron-builder v24 |
| **IPC** | Electron `ipcMain` / `ipcRenderer` (with `nodeIntegration: true`, `contextIsolation: false`) |
| **External APIs** | Aladhan API (prayer times), JSONBin (social sync), Telegram Bot API (reminders) |

---

## 3. Project File Structure

```
todo-electron/
  main.js              # Electron main process (window creation, IPC handlers)
  index.html           # Main app UI (~73KB, single-page with all pages inline)
  float.html           # Floating always-on-top timer mini-window
  renderer.js          # Core app logic (~296KB, all features implemented here)
  styles.css           # Full styling (~171KB, dark/light + 4 color themes)
  package.json         # Project config, scripts, build settings
  icon.ico             # App icon
  modules/
    storage.js         # Centralized localStorage wrapper + app state
    utils.js           # Shared utilities, constants, quotes, Ayahs, Allah names
    theme.js           # Theme engine (dark/light mode + 4 color palettes)
    sidebar.js         # Navigation (top navbar), page routing, Hijri date
    dashboard.js       # Dashboard module (stub, logic in renderer.js)
    calendar.js        # Calendar module (stub)
    habits.js          # Habits module (stub)
    focus.js           # Focus timer module (stub)
    sleep.js           # Sleep module (stub)
    dailyflow.js       # Daily Flow / voice planner module (stub)
    quran.js           # Quran reader / khatma tracker module (stub)
    prayers.js         # Prayer times, adhkar, hifz tracker module (stub)
    social.js          # Social / mood / messages module (stub)
```

> **Note:** Most module files (`focus.js`, `quran.js`, etc.) are stubs that declare the namespace. The actual implementation of all features lives in `renderer.js` (~6000+ lines).

---

## 4. Architecture & Logic

### 4.1 Main Process (`main.js`)
- Creates a frameless `BrowserWindow` (1280x820, min 960x640).
- `nodeIntegration: true` and `contextIsolation: false` (direct access to Node.js APIs from renderer).
- Handles window controls via IPC: `win-close`, `win-minimize`, `win-maximize`.
- Creates an **always-on-top floating timer window** (`float.html`) for focus mode -- small transparent overlay (280x96) pinned to bottom-right of screen.
- Bridges timer data between main window and float window via IPC (`update-float-timer`, `float-action`, etc.).
- Grants microphone permission for voice recognition features.

### 4.2 State Management (`modules/storage.js`)
- All app state stored in a single `App.state` object, loaded from `localStorage` at boot.
- Managed data: tasks, habits, focusData, habitLog, sleepData, waterData, calendarEvents, theme, iftarTime, waterTarget.
- Save functions (`App.saveTasks()`, `App.saveHabits()`, etc.) serialize state back to localStorage.
- Includes a data migration strategy with versioning for future schema changes.

### 4.3 Renderer Bootstrap (`renderer.js`)
- On `DOMContentLoaded`, initializes theme, sidebar, clock, quotes, Islamic content, recurring tasks, dashboard, tasks, habits, focus, sleep, and Ramadan countdown.
- Runs periodic updates: clock (1s), Allah names rotation (30s), iftar countdown (60s).
- All page rendering is function-based: `renderTasks()`, `renderHabits()`, `renderCalendar()`, `renderQuranPage()`, etc.

### 4.4 Navigation (`modules/sidebar.js`)
- Top navbar with 10 pages: Dashboard, Calendar, Habits, Focus, Sleep, Quran, Prayers, Daily Flow, Reports, Social.
- `App.navigateTo(page)` handles page transitions with fade animations.
- Each page triggers its own rendering functions on activation.

---

## 5. Features & Detailed UI Descriptions (All 10 Pages)

---

### 5.1 Dashboard Page

**What the user sees:**

The Dashboard is the landing page and the most visually dense screen in the app. It is a vertically scrollable page divided into 4 distinct zones:

**Zone 1 -- Hero Section (3-column grid):**
- **Left column (largest):** A tall greeting card with a rich gradient background flowing from dark burgundy (`#3d1a0e`) to accent red (`#6b1a1a`). At the top, the current date is displayed in small monospace text (e.g., "SATURDAY, 28 FEBRUARY 2026") preceded by a small arrow icon. Below it, a large heading in Playfair Display serif font reads something like "Good Morning." -- the first word is bold white, the second is italic with reduced opacity, giving an elegant editorial feel. At the bottom of the card are small pill-shaped badges: a "LIVE" badge with a pulsing green dot, a "WEEK 9 / 52" badge, a "Q1 - FEB" badge, and during Ramadan, a golden Arabic badge reading "رمضان كريم". A subtle radial gold glow decorates the top-right corner.
- **Middle column (280px):** A dark-toned dhikr card centered vertically. At the top, a tiny "DAILY DHIKR" label in muted uppercase. Below, a Quranic ayah displayed in the Amiri Arabic font in gold color, right-to-left, with generous line-height. Below the ayah, a small muted reference text (e.g., the Hijri date). The card has a subtle radial gold glow overlay.
- **Right column (220px):** A Ramadan tracker card. A large moon emoji at top, "Ramadan" in Playfair heading font, a subtitle like "Day 11 of 30 - 1447 AH", then a gold progress bar (6px tall, rounded) showing completion, and below it "Ramadan 1" on the left and "19 days left" on the right in small gold text.

**Zone 2 -- Stat Cards (5-column grid):**
Five identical stat cards in a single row, each with:
- A colored left border (3px) -- red for Focus, green for Habits, gold for Sleep, blue for Prayers, accent for Streak.
- A tiny uppercase label (e.g., "FOCUS", "HABITS").
- A large stat value in 2rem bold text (e.g., "3.2h", "7/11", "6.5h").
- A subtitle line in muted text (e.g., "today - 47h this month").
- A small trend badge in the top-right corner (e.g., "^12%" in green or "v4%" in red).
- A thin 4px progress bar at the bottom with colored fill.
- The whole card lifts slightly on hover with deepened shadow.

**Zone 3 -- Charts & Live Data (3-column grid: 1fr, 260px, 260px):**
- **Left (largest):** A "Weekly Activity" card with a tab switcher at the top (FOCUS / SLEEP / HABITS tabs in small uppercase). Below, a Canvas-rendered smooth line chart showing 7 days of data. The chart has no external library -- it's custom-drawn with gradient fills below the line, dotted grid lines, and animated transitions.
- **Middle:** A "Habits Today" card showing an SVG ring (46px) at the top with a percentage inside, then a scrollable checklist of habits. Each habit row has a circular checkbox (green when done), the habit name, and a streak count in gold. Completed habits get a line-through and reduced opacity.
- **Right:** A dark prayer card with a deep burgundy background. At top, a "NEXT PRAYER" bar showing the prayer name (e.g., "Maghrib") on the left and a countdown timer in gold monospace on the right with "REMAINING" label beneath. Below, all 5 prayer times listed vertically with colored dots (active prayer highlighted), and at the bottom an iftar row with a moon emoji, "IFTAR" label, and the time in large gold monospace.

**Zone 4 -- Heatmap & Calendar (2-column grid):**
- **Left:** A GitHub-style habit heatmap grid. Each row is a habit, with 30 small squares (16x16px, 3px radius) colored in 4 intensity levels from transparent to full accent color. Row labels are truncated habit names.
- **Right (420px):** A mini calendar with month navigation arrows, a 7-column grid of day cells. Today is highlighted with the accent color. Days with events have a tiny dot below the number. Below the calendar grid, a "Today's Events" section with event items showing a colored dot and event text.

**Additional Dashboard elements:**
- A water tracker card showing small glass icons (22x28px) in a flex row -- filled glasses have a blue gradient fill. Below: water count, "+ Add Glass" button, and "- Remove" button.
- A motivational quote rendered somewhere on the page.

---

### 5.2 Calendar Page

**What the user sees:**

A two-panel horizontal layout:

- **Left panel (events):** A tall panel with a "Today's Events" header. Events are listed vertically. Each event card has a left accent border, event title, time, and description. When no events exist, an empty state shows a calendar SVG icon, "No events for this day" text, and a hint to click "Add Event".
- **Right panel (calendar grid):** A full-size monthly calendar. At the top, left/right arrow buttons flank the month title (e.g., "February 2026") in a heading font. Below, 7 weekday headers (Sun-Sat) in tiny uppercase. The days are laid out in a 7-column grid. Each day cell is a small square (aspect ratio 1:1) with:
  - Hover: background darkens, text brightens.
  - Today: filled with accent color, white text, bold.
  - Has events: tiny accent dot below the number.
  - Clicking a day shows its events in the left panel.
- **Top right:** An "Add Event" button (primary style, gradient accent background, white text, plus icon).

Both panels have the same card styling: `var(--bg2)` background, subtle border, rounded corners (10px).

---

### 5.3 Habits Page

**What the user sees:**

A page with header "Habit Tracker" in Playfair heading font, subtitle "Build consistency, one day at a time". Two buttons top-right: "New Folder" (ghost style with folder icon) and "+ New Habit" (primary gradient).

**Three tabs below:** Today | Progress | Reports -- pill-shaped tab buttons with accent highlight on active.

**Today Tab:**
- A summary bar at top showing "Done today: 4/11" with a progress bar and percentage.
- Below, habits organized into collapsible **folder groups**. Each folder has a colored header bar showing folder name, habit count, and a collapse toggle. Inside, habits are listed as rows with:
  - A circular colored checkbox (matching habit color).
  - Habit name.
  - Current streak count (e.g., "12 days" in gold).
  - When checked, the row dims and the name gets a line-through.
- If no habits, an empty state shows a circle SVG with a plus sign and "No habits yet."

**Progress Tab:**
- All habits listed with their full history grids and detailed stats.

**Reports Tab:**
- Range tabs: Week | Month | 3 Months | 6 Months | Year.
- Analytics content including completion rates, streaks, and trends.

**Habit Modal (popup):**
- Overlay with a centered card: "New Habit" title, close button, form fields for name, color picker (8 color swatches), folder assignment. Save/Cancel buttons at bottom.

---

### 5.4 Focus Page

**What the user sees:**

This page has no scrolling -- it fills the entire viewport (`position: absolute; inset: 0; overflow: hidden`). The background is the app's base dark color.

**Center of screen -- Main Focus Card:**
- A small label at top: "Deep Work Session" in uppercase muted text.
- A text input: "What are you working on?" -- a clean, minimal input for session labeling.
- **The timer ring:** A large SVG circle (200x200 viewBox, radius 85) centered prominently. The background ring is a subtle stroke. The fill ring uses a gradient from burgundy to gold, with `stroke-linecap: round`. Inside the ring:
  - Large monospace digits: "00:00:00" (hours:minutes:seconds) in bright text.
  - Below the digits, a status label: "Ready to focus" (changes to "Focusing..." when active).
  - An inner glow effect radiates from the center.
- **Action buttons** below the ring:
  - Before starting: a single large "Start" button (gradient accent).
  - While running: "Pause" (ghost), "End & Save" (stop, red-ish), "Restart" (ghost) in a row.
- **Float button:** A small button "Float" with a window icon -- creates the mini floating window.
- **Today stat:** "Today: 3h 42m" in muted text below everything.

**Right side -- History Card:**
- Range tabs: Week | Month | Year.
- A list of daily focus totals for the selected period.
- Report stats below (total hours, average, etc.).
- "Recent Sessions" log showing individual sessions with labels, durations, and timestamps.

**Floating Timer (separate window -- `float.html`):**
- A tiny pill-shaped window (260x80px) with rounded corners (18px), always on top of all apps.
- Dark gradient background (burgundy to dark red) with blur backdrop.
- Left: a circular progress ring (48x48) with the elapsed minutes inside.
- Middle: "FOCUS" label with a pulsing green dot, and large monospace time display "01:23:45".
- Right: two small icon buttons (pause and stop) stacked vertically, and an expand button below.
- The entire window is draggable.

---

### 5.5 Sleep Page

**What the user sees:**

Header: "Sleep Tracker" with subtitle "Track your rest for better performance". Top-right: "+ Log Sleep" primary button.

**Quote card at top:**
- A card with a crescent moon icon, a motivational sleep quote in italic, and source attribution below. Soft background styling.

**3 stat cards in a row:**
- **Last Night:** Large value (e.g., "7.5"), "hours" subtitle, with a colored progress bar.
- **7-Day Average:** Same layout showing weekly average.
- **Quality:** Shows a quality rating (e.g., "Good", "Poor") with a descriptive subtitle.

**Two tabs:** Sleep Log | Reports.

**Sleep Log Tab:**
- A vertical list of sleep entries. Each entry shows: date, bedtime, wake time, duration, and a quality indicator.

**Reports Tab:**
- Range buttons: Week | Month | Year.
- A chart area for sleep data visualization.
- Summary statistics grid below.

**Sleep Modal:**
- Form fields: bedtime (time input), wake time (time input), quality rating selector, optional notes. Save/Cancel buttons.

---

### 5.6 Quran Page

**What the user sees:**

Header: Arabic title "القرآن الكريم" in Amiri font (22px), subtitle "Track your Khatma -- may Allah accept it from you". Buttons: "New Khatma" (ghost) and "Save Goal" (primary).

**Khatma Deadline Card:**
- A horizontal card split into left and right. Left: "Khatma Deadline" title, a date input, "Set Deadline" and "Clear" buttons. Right (shown when set): a badge "On Track" or "Behind" with tracking info.

**Hijri Calendar:**
- A full month calendar using the Islamic Hijri calendar. Navigation arrows, month name in Arabic, weekday headers (Sat-Fri, as Islamic week starts Saturday). Day cells styled like the main calendar. Below: events for selected Hijri day.

**Quran Progress Ring (large):**
- An SVG ring (200x200) with a gold gradient fill (`#c49a3c` to `#dab85c` to `#b8860b`). Inside: the completion percentage (e.g., "45%"), "of Quran" label, and "51 / 114" surahs done count. Background ring in muted color.

**Khatma History Card:**
- A list of completed khatmas with dates. If none, shows encouraging text "No completed khatmas yet. You can do it!"

**Reading Report Card:**
- Range tabs: Month | Year. Statistics on reading activity.

**Bookmark Card (shown when bookmark exists):**
- A star icon, "Continue Reading" label, surah name, and "Open" button.

**Completion Banner (shown when 114/114):**
- A celebratory gradient card (green tones) with Arabic text "ماشاء الله! أتممتِ ختمة كاملة", English congratulation, and a du'a in Arabic.

**Surah Grid:**
- Filter buttons: All | Read | Remaining.
- A grid of 114 surah cards. Each shows surah number, Arabic name, English name. Read surahs are visually distinct (checked/highlighted). Clicking opens the Quran Reader modal.

**Quran Reader Modal (full overlay):**
- A dark overlay with a large centered panel. Header has Prev/Next navigation, surah name in Arabic and English, Bookmark button, "Mark Read" primary button, and close button. The body shows the surah text (Arabic) loaded dynamically, with a loading state "جاري التحميل..." while fetching.

---

### 5.7 Prayers Page

**What the user sees:**

Header: "Prayers" with subtitle "Prayer times, Adkar, and Hifz tracker". A city input field ("Your city e.g. Marrakesh") and "Get Times" button for fetching prayer times from the Aladhan API.

**Prayer Times Row (6 cards in a horizontal row):**
Five prayer cards + one "Next Prayer" card. Each prayer card shows:
- Arabic name in Amiri font (e.g., "الفجر") with English below ("Fajr").
- The prayer time below (e.g., "05:42").
- The next-prayer card is highlighted and shows a countdown timer.

**Notification toggle row:**
- Bell icon, "Prayer Notifications" label, and an "Enable" toggle button.

**Prayers Grid (2-column layout):**

**Left column -- Morning Adhkar card:**
- Header with sun icon, Arabic title "أذكار الصباح", English subtitle "Morning Remembrance", and a badge showing progress (e.g., "3/12").
- A scrollable list of dhikr items. Each item shows Arabic text, a repeat counter, and tap-to-count interaction.

**Right column -- Evening Adhkar card:**
- Same layout as morning, with moon icon, "أذكار المساء", "Evening Remembrance".

**Bottom (spanning 2 columns) -- Hifz Tracker:**
- Header with book icon, Arabic "حفظ القرآن", "Quran Memorization Tracker", and a badge showing count (e.g., "23 surahs").
- A progress bar showing memorization percentage.
- Filter buttons: All 114 | Memorized | Remaining.
- A grid of all 114 surahs as small clickable cells. Memorized surahs are highlighted. Clicking toggles memorization status.

---

### 5.8 Daily Flow Page

**What the user sees:**

Header: "Daily Flow" with subtitle "Plan your day with your voice -- let it build your day for you". A "Reports" ghost button with bar-chart icon.

**Voice Input Card:**
- A card with a microphone icon and "Voice Planner" title. Hint text: "Say: Today I will do this, this and that..."
- Left: a large textarea with placeholder text showing an example.
- Right: a large circular microphone button (accent-colored), a status indicator ("Ready"), and a "Create Day Plan" primary button below.

**Day Folders Section:**
- "My Days" section title with a "Clear Old" button.
- A list of day folders (one per planned day). Each folder shows the date, a list of tasks within it (with checkboxes), and completion progress.
- Empty state: circle SVG with plus, "No days planned yet" message.

**Analytics Section (toggled):**
- A "Weekly Overview" card with a Canvas bar chart.
- A "Completion Rate" card with a donut chart (Canvas) and percentage in the center.

**Report Panel (slide-in):**
- Range tabs: Week | Month | 3 Month | 6 Month | Year.
- Chart area and stats grid for productivity metrics.

---

### 5.9 Reports Page

**What the user sees:**

Header: "Reports" with subtitle "Your complete productivity overview". A dropdown select for range: "This Week", "This Month" (default), "All Time".

**Reports Grid:**
- Dynamically generated cards showing consolidated data from all modules: focus hours, habit completion rates, sleep averages, prayer stats, Quran reading, daily flow completion. Each card follows the standard dash-card styling with titles, values, and visualizations.

---

### 5.10 Social Page

**What the user sees:**

Header: "Social" with subtitle "Share motivation and see your friends' progress". A "Refresh" ghost button with a circular arrow icon.

**Connection Setup Card (shown when not connected):**
- A large centered card with a people icon in accent color.
- Title: "Connect with your partner".
- Description: "Share your mood, progress, and messages in real-time using a free JSONBin API."
- Three numbered setup steps explaining how to get a JSONBin API key and connect.
- Form fields: API Key input, Bin ID input (optional), role selector ("Her" / "Him" with emoji buttons), and a full-width "Connect" primary button.

**Connected Bar (shown when connected):**
- A horizontal bar with a green dot, "Connected as Her" text, Bin ID, and a "Disconnect" ghost button.

**Social Layout (3-card grid):**

**Card 1 -- My Mood:**
- Header with smiley icon and "My Mood" title.
- An emoji grid for picking current mood.
- Current mood display below (e.g., the selected emoji + label).
- "Mood History" section showing a timeline of past mood entries with timestamps.

**Card 2 -- Messages:**
- Header with chat bubble icon and "Messages" title.
- Category filter tabs: All | Motivation | Reminder | Du'a.
- A message feed showing sent and received messages with timestamps and categories.
- Bottom input row: category dropdown, text input, "Send" primary button.

**Card 3 (spanning 2 columns) -- Friends' Progress:**
- Header with people icon.
- Shows the partner's productivity data (focus hours, habits, etc.) synced via JSONBin.
- Sync status indicator at bottom: "Sync via JSONBin" label and connection status.

---

## 6. Global UI/UX Elements

### 6.1 Custom Titlebar
A 32px-tall fixed bar at the very top. Left side: brand dot and "Taskflow" name (both hidden in current CSS -- clean minimal look). Center: a dua (Arabic supplication) that rotates every 2 hours with a fade animation. Right side: a dark/light mode toggle button (moon/sun icon), then three window control buttons:
- Minimize (dash): amber on hover.
- Maximize (square): accent on hover.
- Close (X): red (#ff4d4d) on hover.
All buttons are 28x20px rounded rectangles.

### 6.2 Top Navbar
A 56px-tall navigation bar below the titlebar. Left: "TaskFlow" logo in Playfair italic (first part normal weight, "Flow" is bold). Then 10 tab buttons in a horizontal row. Active tab has: accent-soft background, accent text color, bold weight, and a 2px accent underline. Hover shows a subtle background. Right side: Gregorian date + Hijri date (gold, Arabic font, RTL), a bordered clock box showing time in JetBrains Mono bold, a gear icon button for the theme panel, and a "Focus" pill button in accent with a play triangle icon.

### 6.3 Info Strip
A 28px strip below the navbar showing metadata pills: current day (uppercase monospace), week number, quarter, and a Ramadan badge (gold Arabic text in a gold-bordered pill). Subtle `bg2` background.

### 6.4 Floating Theme Panel
A 280px-wide floating card that appears from the top-right (fixed position) with a slide-in animation. Contains:
- "Appearance" title with close button.
- **Color Theme section:** 4 swatches in a 2x2 grid (Maroon, Baby Pink, Deep Blue, Noir). Each swatch shows a gradient preview circle and label. Active has accent border and accent-soft background.
- **Mode section:** Light / Dark toggle buttons in a 2-column grid with sun/moon icons. Active is highlighted.
- A divider line, then a "Settings -- API Keys & Telegram" button.

### 6.5 Command Palette
An overlay triggered by keyboard shortcut (Ctrl+K). A centered box with:
- Search input with magnifying glass icon and "ESC" hint.
- Results list below, dynamically filtered as user types.
- Supports navigating to pages, creating tasks, toggling theme, etc.

### 6.6 Toast Notifications
A small notification bar that slides in from the bottom. Shows success/error/info messages for 3 seconds then fades out.

### 6.7 Confetti Canvas
A full-screen canvas overlay (`position: fixed; inset: 0; z-index: 9999`) for celebration effects when completing all habits, finishing a khatma, etc.

### 6.8 Modals
Overlay-based modal system with:
- Dark semi-transparent backdrop.
- Centered card with header (title + close button), body (form fields), and footer (Cancel + Save buttons).
- Used for: Task creation/editing, Habit creation/editing, Sleep logging, Event creation, Settings.

---

## 7. Theming System

### 7.1 Four Color Themes

**Maroon (Default):**
- Accents: `#6b1a1a` (burgundy), `#8b2f2f`, `#a34444`
- Gold: `#c49a3c`
- Dark BG: `#120a0a` (near-black with red undertone)
- Light BG: `#faf8f5` (warm parchment)

**Baby Pink:**
- Accents: `#d4607a` (rose), `#e07a94`, `#e8a0b4`
- Gold replaced by pink: `#e8a0b4`
- Dark BG: `#0d0a0c` (near-black with purple undertone)
- Light BG: `#fdf6f8` (soft pink tint)

**Deep Blue:**
- Accents: `#1a4d8c` (navy), `#2563a8`, `#4a7ab5`
- Gold replaced by blue: `#4a7ab5`
- Dark BG: `#080a10` (near-black with blue undertone)
- Light BG: `#f5f8fd` (cool blue tint)

**Noir:**
- Accents: adaptive -- light gray `#d0d0d0` in dark mode, dark `#222222` in light mode
- Monochrome design, no color accents
- Dark BG: `#0a0a0a` (pure black)
- Light BG: `#f5f5f5` (pure light gray)

### 7.2 Theme Application
30+ CSS custom properties are dynamically set on `:root` when theme changes. JavaScript also manually updates inline styles on specific elements (navbar, titlebar, stat cards, prayer card, greeting card, etc.) for complete coverage. A `theme-changed` custom event is dispatched so charts can re-render.

---

## 8. Data Flow

```
User Action --> renderer.js function --> App.state mutation --> localStorage save
                                                  |
                                          DOM re-render (manual)
```

- No virtual DOM or reactive framework -- all UI updates are **imperative DOM manipulation**.
- State changes trigger explicit `render*()` function calls.
- Data persists via `localStorage` (no server, no cloud by default).
- Optional cloud sync via **JSONBin** for the Social/Us features.
- Optional **Telegram Bot** integration for reminders.

---

## 9. Key Integrations

| Integration | Purpose |
|---|---|
| **Aladhan API** | Fetch accurate prayer times by city name |
| **JSONBin** | Cloud sync for Social/Us page (mood sharing between two people) |
| **Telegram Bot API** | Send daily reminders and notifications at configured time |
| **Web Speech API** | Voice input for Daily Flow task creation (browser-native) |

---

## 10. Build & Distribution

- `npm start` -- runs the app in development mode via Electron.
- `npm run build` -- packages the app via electron-builder.
- **Windows**: portable `.exe` (no installer needed).
- **macOS**: `.dmg` disk image.
- **Linux**: `.AppImage`.
- Build output goes to `dist/` folder.

---

## 11. Summary

Taskflow is a monolithic, offline-first Electron desktop app that serves as an all-in-one personal productivity and Islamic lifestyle dashboard. It is built entirely with vanilla HTML/CSS/JS (no frameworks), uses localStorage for all persistence, and features a sophisticated multi-theme design system with dark/light modes and 4 color palettes. The app is notable for its deep Islamic integration (Quran tracker, prayer times, adhkar, Ramadan tools, Hijri calendar) alongside standard productivity features (tasks, habits, focus timer, sleep tracking, calendar). The UI follows a modern card-based design with custom Canvas charts, SVG progress rings, and polished micro-interactions -- delivering a premium desktop experience entirely without a single UI framework.
