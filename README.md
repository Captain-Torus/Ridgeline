# RIDGELINE

A 3D stylized freeride & slopestyle mountain biking game built with Three.js, TypeScript, and Vite.

## Mountain Runs (2.5 km Each)
- **Pine Line (Flow):** Alpine pine bike park with cedar bridges, rollers, and mega kickers.
- **Red Rock Ridge (Hard):** Steep desert freeride with 4 exposed knife-edge 2x score ridges and twin canyon gaps.
- **Apex Slopestyle (Pro):** High-alpine slopestyle featuring fallen cedar gorges, curved timber wallrides, trick boxes, spines, and whale tails.
- **Blackwood DH (Extreme):** Harsh dark-forest downhill with solid-obstacle rock gardens, 8 deep-forest freestyle side trails, and 9.4m DarkFEST gaps.
- **Classified Invitational (Hidden):** Unlockable man-made Super Big Air festival stadium with 10.6m–12.2m kickers, scaffolding, floodlights, twin wallrides, and a whale tail.

## Features
- **Pro Bike Shop (`P`):** 4 multi-tier performance upgrades (Factory Suspension, Carbon Frame, Pro Drivetrain, Enduro Grip Tires) and metallic/pro Locker cosmetics.
- **Challenge & Bounty Board (`T`):** 16 persistent trick, run, and master bounties with live mid-run cash toasts.
- **Cloud Accounts & Global Leaderboards (`O`):** Optional Sign Up / Sign In via Supabase with automatic guest-to-account merge, cross-device cloud saves, and Global Top-10 High Scores & Fastest Times per mountain.
- **Career & Risk/Reward Scoring:** Persistent Medals (Bronze / Silver / Gold), live trick racking, fast fly-to-score banking, and exponential bail penalties (`-500`, `-1,000`, `-2,000`, `-4,000`).

## Controls (100% Keyboard)
- `W` / `Up` — Pedal (coasting auto-flows downhill) · Fresh air press: Frontflip
- `S` / `Down` — Smooth speed-check brake · Fresh air press: Backflip
- `A` / `D` or `Left` / `Right` — Carve berms · Mid-air spins (`S + A/D` Cork, `W + A/D` Bio)
- `Space` — Hold to Pump into lips, release to Pop / Bunny-hop
- `V` — Hold to Wheelie / Manual (keeps streak alive between jumps)
- `X` — Handlebar Spin (in air, during a wheelie, or rolling)
- `Q` / `E` — Moto Whip · `Shift` — Mid-air Tabletop
- `1–5` — Barspin · Tailwhip · Tabletop · Superman · No-Hander
- `P` Shop · `T` Bounties · `L` Locker · `C` Camera · `G` Time of Day · `R` Checkpoint · `F` Summit · `Esc` Mountain Menu

## Local Development
```bash
npm install
npm run dev
```
