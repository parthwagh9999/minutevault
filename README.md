# MinuteVault — Daily Site Time-Budget Manager

> Assign daily minute allowances to time-sink sites with gradual grayscale wind-downs and a mindful +5 Min gate.

**Manifest V3 (`v1.0.0`)** · Local-First · Zero Login · Zero Tracking

![MinuteVault Preview](docs/preview.png)

## Overview
Set daily minute budgets for distracting sites with gentle grayscale wind-downs. Built using `Toolbar Action Popup, Content Script Page Integration, Background Service Worker` with `chrome.storage.local` persistence and zero external dependencies.

## Features
- Accurate foreground active-time tracking (exact elapsed seconds) with `chrome.idle` awareness and 15m Pause/Snooze toggle
- Per-site daily minute budgets with local-midnight reset, inline minute editing, and automatic 14-day history pruning
- Gradual 2-minute backdrop grayscale wind-down curtain before locking (preserving page layout & media auto-pause)
- Mindful 10-second '+5 Min' intention gate granting 5 full minutes without trapping
- Clickable Today's Top Active Sites breakdown + Reset Today, Clear All Budgets, and Restore Defaults controls

## Reset & Data Controls
Dedicated recovery and reset actions are built into the UI so you can clear state cleanly at any point:

- `Restore Defaults`
- `Clear All`
- `Reset Today`

## Permissions & Privacy
**Permissions declared in `manifest.json`:** `tabs, storage, alarms, idle, scripting`

- **`tabs`**: Reads/manages open browser tabs, URLs, or titles only when performing user-initiated tab actions.
- **`storage`**: Persists user preferences, rules, and local data inside `chrome.storage` without external servers.
- **`alarms`**: Schedules periodic background timers and non-blocking reminders cleanly under Manifest V3.
- **`idle`**: Detects system idle or locked states to pause timers or background checks automatically.
- **`scripting`**: Injects local styles or reader/helper scripts into pages when requested.

- **Host access (`<all_urls>`)**: Used solely for local DOM integration without sending page data off-device.

All data stays inside your browser profile. See [PRIVACY.md](PRIVACY.md).

## Install Locally (Developer Mode)
1. Clone or download this repository:
   ```bash
   git clone https://github.com/parthwagh9999/minutevault.git
   ```
2. Open Chrome and go to `chrome://extensions`.
3. Enable **Developer mode** in the top-right corner.
4. Click **Load unpacked** and select the cloned `minutevault` folder.

## Project Structure
```text
minutevault/
.gitignore
LICENSE.md
PRIVACY.md
README.md
background.js
manifest.json
content/
  budget_guard.js
docs/
  preview.png
icons/
  icon128.png
  icon16.png
  icon48.png
popup/
  popup.css
  popup.html
  popup.js
```

## License
Source-Available for **Personal, Non-Commercial Use Only**. See [LICENSE.md](LICENSE.md).
