# FitBal

A workout app that balances your body. It runs on your Windows PC, and any phone on the same Wi-Fi opens it by link or QR code.

- **Body map**: green is ready to train, amber is light work only, red is still recovering. 16 muscles and 4 joints, each tracked on its own.
- **Counterbalance**: work a part or a joint and you owe its physio move, on the side that did the work. It stays on Home until you do it, or for a week. The pairs are `PHYSIO` in `web/src/model/data.js`.
- **Workouts**: 14 ready-made ones, logged set by set. Each exercise shows how to do it before you start, in a moving picture and short steps. After it come one or two strength moves to even out each session.
- **Timer, stopwatch and rest**: a countdown with beeps for holds and rounds, a stopwatch whose time is saved with the set, and a rest that starts by itself between sets.
- **Programs**: pick one, make your own, let your stats decide, or use one that someone else on your Wi-Fi shared.
- **Your areas**: which muscles get most of your work and which are neglected, over the last 28 days.
- **Statistics**: gain is the work you put in, tax is the recovery you still owe. Tax drops to zero after 72 hours.

**[Download FitBal-Setup.exe](https://github.com/MichaelGaga/fitBal/releases/tag/latest)** from the Latest release.
FitBal looks for a newer version when it opens, and installs it when you press **Update now**.

## Good to know

- Your PC has to be on, with FitBal on too. Phones reach it only on your own network.
- Closing the window keeps FitBal on, with its icon by the clock. **Close FitBal** turns it off.
- There are no passwords: anyone on your Wi-Fi with the link can open it and tap any name.
- Workouts are kept in `%APPDATA%\FitBal` on your PC, with a copy for each of the last 7 days. Nothing is sent anywhere else.

## How it is built

React for the screens and one small Go program that serves them, keeps the workouts and shows the window.

| Folder | What it is |
| --- | --- |
| `web/src/model` | Model: the exercises, the rules for recovery and balance, and saving |
| `web/src/screens`, `web/src/ui` | View: each screen, and the pieces they share |
| `web/src/hooks` | Controller: what happens when something is tapped |
| `web/src/host.jsx` | The window on the PC, with the link and the QR code |
| `server` | The Windows program, with the updater in `update.go` |
| `installer` | Makes `FitBal-Setup.exe` |
| `tests` | Drives the whole app, the installer and an update |

`./build.sh` makes the installer (Node 22+, Go 1.24+, go-winres and NSIS, on Linux).

## Releasing

Change the version in `server/version.txt`, write what is new in `release-notes.md`, and push to `main`.
GitHub builds it, tests it on a real Windows PC and puts it on Latest. Installed copies then offer the update.
A push that leaves the version alone is tested but not released.
