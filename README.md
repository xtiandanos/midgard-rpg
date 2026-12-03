# Midgard Chronicles 🗡️

A **Ragnarok-style 2D isometric RPG** for the browser — original Norse-inspired
world, classes, job progression, stats, skills, monsters, loot, dungeons and
MVP bosses. Built web-first and **installable on mobile as a PWA**.

> 📋 Planning docs (this repo is docs-only for now):
> - [`docs/FEATURES.md`](docs/FEATURES.md) — the full feature list
> - [`docs/TODO.md`](docs/TODO.md) — phased build plan

## Target platform: best of web + mobile

| Choice | Why |
|---|---|
| **React + Vite + TypeScript** | Same proven stack as our other games; fast HMR, clean TS |
| **PWA (`vite-plugin-pwa`)** | Installable on iOS/Android home screens, offline play, no app store needed |
| **Canvas world (PixiJS-grade 2D)** + **HTML/CSS UI overlay** | Isometric sprite world on canvas; crisp DOM UI scales perfectly on phones |
| **Pure engine modules + React UI** | Same architecture as tide-bastion / wild-stampede: framework-free game logic, React only for HUD/menus |
| **Local-first saves (localStorage/IndexedDB)** | Play instantly, no account required |
| **Supabase (later phase)** | Accounts, cloud save sync, party/trade/multiplayer — optional layer on top |
| **Web Audio procedural SFX/music** | No asset downloads; matches our other games |
| **Touch + mouse parity** | Tap-to-move + virtual joystick, context-sensitive touch UI |

## Status

📝 **Planning phase** — gameplay implementation starts at Phase 0 in the TODO.
