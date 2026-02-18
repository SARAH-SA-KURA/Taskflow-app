# ✦ Taskflow — Local To-Do Desktop App

A beautiful, feature-rich to-do list app that runs locally on your Windows laptop using Electron.

---

## Features
- ✅ Add, edit, delete tasks
- ✓ Mark tasks as complete
- 🏷 Categories with custom colors
- 📅 Due dates with overdue indicators
- 🔺 Priority levels (High / Medium / Low)
- 🌙 Dark / Light mode toggle
- 🔍 Search + sort + filter
- 💾 All data saved locally on your machine (no internet needed)

---

## Setup (One-Time)

### Prerequisites
You need **Node.js** installed. Download it from: https://nodejs.org  
(Choose the **LTS** version)

### Steps

1. **Unzip** this folder somewhere on your computer (e.g. `C:\Users\YourName\todo-electron`)

2. **Open a terminal** in that folder:
   - Press `Win + R`, type `cmd`, hit Enter
   - Then type: `cd C:\Users\YourName\todo-electron`

3. **Install dependencies** (only needed once):
   ```
   npm install
   ```

4. **Run the app:**
   ```
   npm start
   ```

---

## Running it in the future

Just open a terminal in the folder and run:
```
npm start
```

Or you can create a shortcut: make a `.bat` file anywhere with this content:
```bat
@echo off
cd /d "C:\Users\YourName\todo-electron"
npm start
```
Then double-click the `.bat` file to launch the app instantly!

---

## Keyboard Shortcuts
| Shortcut | Action |
|---|---|
| `Ctrl + N` | Add new task |
| `Enter` (in title field) | Save task |
| `Escape` | Close modal |

---

## Your Data
All tasks and categories are saved in your browser's local storage inside the Electron app. They persist between sessions automatically. No cloud, no account, no internet required.
