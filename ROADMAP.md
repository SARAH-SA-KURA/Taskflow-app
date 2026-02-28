# Taskflow — Full Rebuild Checklist

> Step-by-step rebuild plan for every section of the app.
> Check off each item as completed. Follow the order top to bottom.

---

## Status Legend

| Symbol | Meaning      |
|--------|--------------|
| `[ ]`  | Pending      |
| `[~]`  | In Progress  |
| `[x]`  | Done         |

---

## STEP 1 — Theme System

**Goal:** Clean light/dark mode with proper fonts, shadows, and spacing.

### 1.1 Dark Mode

- [x] Background: pure black (`#000000`)
- [x] Sidebar background: black
- [x] Text color: white (`#FFFFFF`)
- [x] Accent color for buttons/links — blue (`#3b82f6`)
- [x] Card backgrounds: very dark grey (`#0a0a0a`)
- [x] Border color: dark grey (`rgba(255,255,255,0.08)`)

### 1.2 Light Mode

- [x] Background: pure white (`#FFFFFF`)
- [x] Sidebar background: white
- [x] Text color: black (`#000000`)
- [x] Accent color matches dark mode — blue (`#2563eb`)
- [x] Card backgrounds: very light grey (`#fafafa`)
- [x] Border color: light grey (`rgba(0,0,0,0.08)`)

### 1.3 Theme Toggle Button

- [x] Place toggle button in sidebar header (always visible)
- [x] Sun icon for light mode / Moon icon for dark mode (SVG, no emoji)
- [x] Smooth CSS transition when switching (0.3s ease)
- [x] Save preference to localStorage
- [x] Load saved theme on app start

### 1.4 Sidebar Toggle Button

- [x] Add button to collapse/expand sidebar
- [x] Collapsed: icons only (62px width)
- [x] Expanded: icons + labels (220px width)
- [x] Smooth width transition
- [x] Save collapsed state to localStorage

### 1.5 Fonts

- [x] English text: Inter (modern sans-serif with system fallbacks)
- [x] Arabic text: Cairo (beautiful Arabic UI font) + Amiri Quran (for Quran text)
- [x] Load fonts via Google Fonts
- [x] Set proper `font-family` fallbacks via CSS variables

### 1.6 Design Tokens

- [x] Soft shadows on all cards (`--shadow`, `--shadow-lg`)
- [x] Rounded corners on all cards and buttons (`--radius: 12px`)
- [x] Clean spacing: consistent padding via spacing scale (`--sp-xs` to `--sp-xl`)
- [x] All CSS values use CSS custom properties (variables)

---

## STEP 2 — Main Layout

**Goal:** Sidebar + main content area, all pages accessible from sidebar.

### 2.1 Sidebar Navigation Items

- [x] Dashboard
- [x] Calendar
- [x] Habit Tracker
- [x] Focus Time
- [x] Sleep
- [x] Daily Flow (AI)
- [x] Quran
- [x] Prayers
- [x] Social / Friends

### 2.2 Layout Structure

- [x] Sidebar fixed on the left
- [x] Main content area fills remaining width
- [x] Smooth page transitions (fade + slide-up)
- [x] Active page highlighted in sidebar
- [x] Each page is a `<div class="page">` toggled by JS

### 2.3 Remove Old Pages

- [x] Remove Dev page
- [x] Remove Ramadan page (prayer times moved to Prayers page)
- [x] Remove "Our Space" page (replaced by Social section)
- [x] Clean up unused HTML, CSS, and JS for removed pages

---

## STEP 3 — Dashboard

**Goal:** Home screen with greeting, quick stats, and navigation shortcuts.

### 3.1 Greeting Section

- [x] Dynamic greeting based on time:
  - Morning (5am–12pm): "Good Morning"
  - Afternoon (12pm–5pm): "Good Afternoon"
  - Evening (5pm–9pm): "Good Evening"
  - Night (9pm–5am): "Good Night"
- [x] Display a duaa or Quran ayah below the greeting
- [x] Rotate ayah/duaa every few hours or on each visit

### 3.2 Mini Calendar Widget

- [x] Small calendar showing current month
- [x] Highlight today's date
- [x] Show dots on days that have events
- [x] Click on a day → show that day's events in a tooltip or panel
- [x] "View All" button → navigates to Calendar page

### 3.3 Today's Events

- [x] List of events for today (from Calendar data)
- [x] Show event title, time, and category
- [x] "View All" button → navigates to Calendar page

### 3.4 Quick Reports (Stat Cards)

- [x] **Sleep summary**: last night's hours + weekly average
- [x] **Study/Focus hours**: today's focus time + weekly total
- [x] **Completed habits**: X of Y completed today
- [x] **Focus time summary**: total deep work this week
- [x] **Daily flow summary**: tasks completed today from Daily Flow
- [x] Each card is clickable → navigates to the relevant page

---

## STEP 4 — Calendar

**Goal:** Full calendar view with event management.

### 4.1 Layout

- [x] Right side: monthly calendar grid
- [x] Left side: event list for selected day
- [x] Navigation arrows to go to previous/next month
- [x] Month and year displayed in header

### 4.2 Calendar Grid

- [x] 7-column grid (Sun–Sat or Mon–Sun based on locale)
- [x] Each day cell shows the date number
- [x] Days with events show a colored dot indicator
- [x] Today's date is highlighted
- [x] Clicking a day selects it and updates the event list

### 4.3 Event List (Left Panel)

- [x] Shows all events for the selected day
- [x] Each event shows: title, time, category/color
- [x] "Add Event" button to create new events
- [x] Edit and delete events
- [x] Events saved to localStorage

### 4.4 Event Creation Modal

- [x] Title input
- [x] Date picker (pre-filled with selected day)
- [x] Time picker (start time)
- [x] Category/color selector
- [x] Optional description
- [x] Save and Cancel buttons

### 4.5 Integration

- [x] Dashboard "View All" button links here
- [x] Events data shared with Dashboard mini calendar

---

## STEP 5 — Habit Tracker

**Goal:** Create and track habits with folders, colors, and reports.

### 5.1 Habit Management

- [x] Create new habits (name, icon/color)
- [x] Edit habit name and color
- [x] Delete habits (with confirmation)
- [x] Mark habits as complete for today (checkbox)
- [x] Undo completion within the same day

### 5.2 Folder System

- [x] Create folders to group habits
- [x] Custom folder names (e.g., "Morning Routine", "Health", "Study")
- [x] Custom folder colors
- [x] Assign habits to folders via dropdown
- [x] Expand/collapse folders
- [x] Habits without a folder appear in "Ungrouped"

### 5.3 Progress Display

- [x] Show completion percentage for today
- [x] Show streak count per habit (consecutive days completed)
- [x] Visual progress bar per habit
- [x] Color-coded status (done = accent, pending = grey)

### 5.4 Reports

- [x] **Weekly report**: 7-day grid showing completion per habit
- [x] **Monthly report**: calendar heatmap of daily completion rate
- [x] **3-month report**: summary with per-habit bars
- [x] **6-month report**: summary with per-habit bars
- [x] **Yearly report**: 12-month summary with totals
- [x] Show overall completion percentage per time range
- [x] Show best streak per habit

---

## STEP 6 — Focus Time (Deep Work)

**Goal:** Timer for tracking deep work sessions with reports.

### 6.1 Timer System

- [x] Normal timer (count-up, not Pomodoro)
- [x] Large circular display showing elapsed time (HH:MM:SS)
- [x] Smooth pulse animation while running
- [x] Glow ring effect around the timer circle

### 6.2 Control Buttons

- [x] **Start** — begins the timer
- [x] **Pause** — pauses the timer, shows "Resume" to continue
- [x] **Stop** — ends session and saves elapsed time
- [x] **Restart** — resets the timer to 00:00:00 without saving
- [x] **Minimize/Float** — shrinks timer to a small floating window

### 6.3 Floating Mini Timer

- [x] Small always-on-top window (Electron `alwaysOnTop: true`)
- [x] Shows current time and pause/resume button
- [x] Stays visible when navigating to other pages
- [x] Draggable to any corner
- [x] Click "Expand" to go back to Focus page
- [x] Click "Stop" to end session from the float
- [x] IPC sync between float window and main window

### 6.4 Session Tracking

- [x] Save each session: date, duration, optional label
- [x] Show "Today's total" on the Focus page
- [x] Allow user to name the session (e.g., "Math study", "Project work")

### 6.5 Reports

- [x] **Weekly report**: bar chart of daily focus hours (Mon–Sun)
- [x] **Monthly report**: bar chart or line chart of daily focus hours
- [x] **Yearly report**: monthly totals as bar chart
- [x] Show total hours, average per day, best day

---

## STEP 7 — Sleep Tracker

**Goal:** Track daily sleep hours with reports and motivational content.

### 7.1 Daily Sleep Entry

- [x] Input field to add hours slept (number input or slider)
- [x] Auto-set today's date, allow editing for past days
- [x] Save to localStorage
- [x] Show last night's sleep prominently

### 7.2 Sleep Display

- [x] Show total sleep for the current week
- [x] Show average sleep per night
- [x] Color indicator: green (7–9h), yellow (5–7h), red (<5h)
- [x] Sleep quality label: "Great", "Good", "Needs Improvement"

### 7.3 Reports

- [x] **Weekly report**: bar chart of daily sleep hours
- [x] **Monthly report**: line chart or bar chart
- [x] **Yearly report**: monthly averages as bar chart
- [x] Show average, best night, worst night

### 7.4 Motivational Content

- [x] Display motivational quotes about healthy sleep
- [x] Rotate quotes daily or on each visit
- [x] Examples: Hadith about sleep, health tips, Prophet's sleep sunnah
- [x] Clean card design for the quote display

---

## STEP 8 — Daily Flow (AI Feature)

**Goal:** Voice-powered daily task planner with AI extraction and reports.

### 8.1 Voice Recording System

- [x] "Start Recording" button (microphone icon)
- [x] Use Whisper API for voice-to-text (superior accuracy)
- [x] Show real-time transcription as user speaks
- [x] "Stop Recording" button to finish
- [x] Display transcribed text for review before processing

### 8.2 AI Task Extraction

- [x] Send transcribed text to ChatGPT API (OpenAI GPT-4o)
- [x] Prompt: "Extract tasks from this text and return a structured list"
- [x] Parse API response into individual tasks
- [x] Display extracted tasks for user to confirm/edit
- [x] Handle API errors gracefully (show error message, allow retry)

### 8.3 Auto-Folder Creation

- [x] Create a folder named: Day + Date (e.g., "Monday 10 March 2026")
- [x] Populate folder with extracted tasks as a checklist
- [x] Each task: checkbox, edit button, delete button
- [x] Tasks saved to localStorage under the date key

### 8.4 Task Management

- [x] Mark tasks as complete (checkbox)
- [x] Edit task text inline
- [x] Delete individual tasks
- [x] Add tasks manually (text input)
- [x] Reorder tasks (up/down buttons)
- [x] Show completion progress (X of Y tasks done)

### 8.5 Reports

- [x] **Weekly report**: tasks created vs completed per day
- [x] **Monthly report**: productivity trend chart
- [x] **3-month report**: summary with stats
- [x] **6-month report**: summary with stats
- [x] **Yearly report**: 12-month overview
- [x] Show: most productive day, average completion rate, total tasks

### 8.6 Messaging Integration (Future)

- [ ] WhatsApp or Telegram reminder:
  - Morning: "What are the tasks you want to complete today?"
  - Evening: "You completed X/Y tasks today."
- [ ] Start with Telegram Bot API (free, easier)
- [ ] User provides bot token in settings
- [ ] App sends messages at user-configured times

---

## STEP 9 — Quran Section

**Goal:** Full Quran reading experience with tracking and Hijri calendar.

### 9.1 Hijri Calendar

- [x] Display Hijri calendar (month view)
- [x] Show both Hijri and Gregorian dates
- [x] Highlight Islamic events (Ramadan, Eid al-Fitr, Eid al-Adha, etc.)
- [x] Navigation: previous/next Hijri month
- [x] Mark Khatma milestones on the calendar

### 9.2 Khatma Tracker

- [x] User selects a deadline date for completing the Quran
- [x] Calculate and display:
  - Progress percentage (pages read / 604 total pages)
  - Pages left to read
  - Required daily reading amount (pages per day)
- [x] Visual progress bar
- [x] Status indicator: "On track" / "Ahead" / "Behind"
- [x] Save progress to localStorage

### 9.3 Surah List View

- [x] 3-column layout for the 114 surahs
- [x] Each surah card shows:
  - Surah number
  - English name
  - Arabic name (in Arabic font)
  - Number of verses (ayat)
- [x] Selected surah highlighted with:
  - Rounded corners
  - Soft shadow
  - Accent border
- [x] Click on surah → opens Quran Page View for that surah

### 9.4 Quran Page View

- [x] Traditional Arabic calligraphy style
- [x] Black Arabic text on white background (even in dark mode)
- [x] Beautiful Arabic font (Amiri Quran or similar)
- [x] Verse numbers displayed inside small circles (۱, ۲, ۳...)
- [x] Classic Mushaf layout (inline ayat, right-to-left)
- [x] Page navigation (previous/next page)
- [x] Surah header (Bismillah) styled traditionally
- [x] Bookmark current reading position

### 9.5 Monthly Report

- [x] Number of times Quran completed (khatmas)
- [x] Pages read this month
- [x] Average pages per day
- [x] Reading streak (consecutive days)

---

## STEP 10 — Prayers Section

**Goal:** Prayer times, adkar, and Quran memorization tracker.

### 10.1 Prayer Times

- [x] Display 5 daily prayer times (Fajr, Dhuhr, Asr, Maghrib, Isha)
- [x] Auto-detect location (Geolocation API) or manual city input
- [x] Use prayer times API (e.g., Aladhan API)
- [x] Highlight current/next prayer
- [x] Show time remaining until next prayer
- [x] Update prayer times daily

### 10.2 Prayer Notifications

- [x] Desktop notification before each prayer (5 or 10 minutes before)
- [x] Optional adhan sound
- [x] User can enable/disable notifications per prayer
- [x] Notification settings saved to localStorage

### 10.3 Morning Adkar

- [x] List of morning adhkar with Arabic text
- [x] Translation below each dhikr (English or user's language)
- [x] Counter for each dhikr (e.g., "Say 3 times", "Say 33 times")
- [x] Click to count down, mark as done when reached target
- [x] Reset daily
- [x] Track completion (show "Morning Adkar: Done" or "X/Y remaining")

### 10.4 Evening Adkar

- [x] Same features as morning adkar
- [x] Different set of adhkar for evening
- [x] Track separately from morning adkar

### 10.5 Hifz Tracker (Quran Memorization)

- [x] List all 114 surahs
- [x] User marks surahs or pages as memorized
- [x] Show memorization progress (X/114 surahs or X/604 pages)
- [x] Progress bar visualization
- [x] Track revision schedule (filter: memorized/remaining)
- [x] Save progress to localStorage

---

## STEP 11 — Social / Friends Section

**Goal:** Share motivation and progress with friends.

### 11.1 Motivational Messages

- [x] Users can share motivational messages
- [x] Message input with send button
- [x] Display messages in a feed/timeline layout
- [x] Timestamps on each message

### 11.2 Cute Messages

- [x] Share cute/encouraging messages
- [x] Optional message categories (motivation, reminder, duaa)
- [x] Simple card design for each message

### 11.3 Mood Status

- [x] Set current mood (happy, focused, tired, stressed, grateful, etc.)
- [x] Display mood with icon/color
- [x] Friends can see your current mood
- [x] Mood history log

### 11.4 Friends' Progress (View Only)

- [x] See friends' sleep hours (today / this week)
- [x] See friends' work/focus hours
- [x] See friends' Hifz progress (memorization percentage)
- [x] Privacy: users choose what to share

### 11.5 Data Sync

- [x] Use a simple backend (JSONBin, Firebase, or Supabase)
- [x] Each user has a unique ID or code
- [x] Add friends by sharing/entering codes
- [x] Real-time or periodic sync of shared data
- [x] Fallback: show "offline" if sync unavailable

---

## STEP 12 — Design & Polish

**Goal:** Make everything feel clean, minimal, modern, professional, and calm.

### 12.1 Overall Design Principles

- [x] No emojis anywhere — use SVG icons only
- [x] Consistent card design across all pages
- [x] Consistent button styles (rounded, soft, clear hover states)
- [x] Consistent form inputs (clean, bordered, focused state with accent color)
- [x] Consistent spacing scale (8px, 12px, 16px, 20px, 24px, 32px)

### 12.2 Animations

- [x] Page transition: fade-in (0.2s)
- [x] Card entrance: fade-in + slight slide-up
- [x] Button hover: subtle scale (1.02) + shadow increase
- [x] Button click: slight scale-down (0.98)
- [x] Progress bars: smooth fill animation
- [x] Toggle switch: smooth slide

### 12.3 Islamic Identity

- [x] Respectful use of Arabic typography
- [x] Quran text always displayed with proper font and right-to-left
- [x] Bismillah header styled traditionally
- [x] Optional subtle Islamic geometric patterns as background decoration
- [x] Prayer and adkar sections feel spiritually calm (softer colors, more spacing)

### 12.4 Accessibility

- [x] Sufficient color contrast in both themes
- [x] All buttons have descriptive titles/aria-labels
- [x] Keyboard navigation for all major actions
- [x] Focus indicators visible on interactive elements

---

## STEP 13 — Code Quality & Architecture

**Goal:** Clean, maintainable codebase.

### 13.1 File Structure

- [x] Split `renderer.js` into modules:
  - `modules/theme.js` — theme toggle logic
  - `modules/sidebar.js` — sidebar navigation & Hijri date
  - `modules/dashboard.js` — dashboard rendering
  - `modules/calendar.js` — calendar logic
  - `modules/habits.js` — habit tracker
  - `modules/focus.js` — focus timer
  - `modules/sleep.js` — sleep tracker
  - `modules/dailyflow.js` — daily flow / AI
  - `modules/quran.js` — Quran reader
  - `modules/prayers.js` — prayer times, adkar, hifz
  - `modules/social.js` — social features
  - `modules/storage.js` — localStorage wrapper
  - `modules/utils.js` — shared utilities

### 13.2 Data Management

- [x] Centralized save/load functions in `storage.js`
- [x] Consistent data key naming in localStorage
- [x] Data migration strategy for app updates

### 13.3 Error Handling

- [x] Graceful fallbacks for API failures (prayer times, AI, sync)
- [x] User-friendly error messages (toast notifications)
- [x] No blank screens or broken states

---

## Implementation Order (Recommended)

| Order | Step | Section | Why First |
|-------|------|---------|-----------|
| 1 | Step 1 | Theme System | Foundation — everything else builds on this |
| 2 | Step 2 | Main Layout | Structure — sidebar and pages must work first |
| 3 | Step 3 | Dashboard | Home screen — users see this first |
| 4 | Step 4 | Calendar | Core feature, linked from Dashboard |
| 5 | Step 5 | Habit Tracker | Core productivity feature |
| 6 | Step 6 | Focus Time | Core productivity feature |
| 7 | Step 7 | Sleep Tracker | Simple, quick to build |
| 8 | Step 9 | Quran Section | Important Islamic feature |
| 9 | Step 10 | Prayers Section | Important Islamic feature |
| 10 | Step 8 | Daily Flow (AI) | Complex — needs API integration |
| 11 | Step 11 | Social / Friends | Complex — needs backend sync |
| 12 | Step 12 | Design & Polish | Final polish after all features work |
| 13 | Step 13 | Code Quality | Refactor after everything is stable |

---

## Progress Tracker

| Section | Status | Notes |
|---------|--------|-------|
| Theme System | `[x]` | Done — Inter + Cairo fonts, blue accent both modes, sidebar toggle |
| Main Layout | `[x]` | Done — 9 nav items, 3 new pages, 3 old pages removed |
| Dashboard | `[x]` | Done — greeting, ayah, stat cards, today's events, charts |
| Calendar | `[x]` | Done — full CRUD, month grid, event list, color categories |
| Habit Tracker | `[x]` | Done — folders, streaks, progress bars, 5 report ranges |
| Focus Time | `[x]` | Done — restart button, session labels, week/month/year reports, session log |
| Sleep Tracker | `[x]` | Done — tabs, bar chart reports (week/month/year), quality labels, quote rotation |
| Daily Flow (AI) | `[x]` | Done — voice+GPT pipeline, inline edit, reorder, 5 report ranges |
| Quran Section | `[x]` | Done — Hijri calendar, bookmark, reading reports, Islamic events |
| Prayers Section | `[x]` | Done — prayer times, notifications, adkar, Hifz 114 surahs |
| Social / Friends | `[x]` | Done — mood tracker, messages with categories, friend progress via JSONBin |
| Design & Polish | `[x]` | Done — SVG icons, card animations, form polish, Islamic identity, accessibility |
| Code Quality | `[x]` | Done — 13 module files, App namespace, storage wrapper, data migration, error handling |

---

*Last updated: February 2026*
*App: Taskflow — Personal Productivity & Islamic Companion*
