# MinuteVault — Daily Site Time-Budget Manager

> Assign daily minute allowances to time-sink sites with gradual grayscale wind-downs and a mindful +5 Min gate.

**Manifest V3 (`v1.0.0`)** · Local-First · Zero Login · Zero Tracking

![MinuteVault Preview](docs/preview.png)

## What It Can Do (Screenshots)

| 1. Time Budget Dashboard | 2. Custom Domain Caps |
| :---: | :---: |
| ![1. Time Budget Dashboard](docs/01-overview.png)<br>_Shows today's active domain usage against configured daily limits._ | ![2. Custom Domain Caps](docs/02-action.png)<br>_Add per-site daily minute budgets with visual progress bars._ |

| 3. Usage Reset Controls | 4. Restore Defaults |
| :---: | :---: |
| ![3. Usage Reset Controls](docs/03-controls.png)<br>_Reset today's counters independently without deleting site budgets._ | ![4. Restore Defaults](docs/04-result.png)<br>_Restores starter budgets cleanly in one click._ |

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
  01-overview.png
  02-action.png
  03-controls.png
  04-result.png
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
