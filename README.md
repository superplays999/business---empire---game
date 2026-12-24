# Business Empire Championship

Live 2-hour tournament game built with **Node.js**, **Express**, and **Socket.io** for teams of 2 (**CEO** and **Manager**, roles permanently locked across all 3 levels).

## Live URLs (Render)
- **Host Projector Console:** `https://business-empire-game-1.onrender.com/` (or `/index.html`)
- **Player Mobile Terminal:** `https://business-empire-game-1.onrender.com/player.html`

## Required Repository Structure
```text
business---empire---game/
├── package.json
├── server.js
├── README.md
└── public/
    ├── index.html
    ├── player.html
    └── audio/
        ├── bgm-level1.mp3        # Bossa Antigua (Host projector)
        ├── bgm-level2.mp3        # Lobby Time (Host projector)
        ├── bgm-level3.mp3        # Chopin Nocturne in E-flat Major (Host projector)
        └── emergency-siren.mp3   # Continuous unmutable crisis siren (Player phones)
