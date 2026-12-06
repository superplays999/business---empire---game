const express = require('express');
const http = require('http');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: "*" } });

app.use(express.static('public'));

// Level-Specific Ambient & Probabilistic Warnings (No Cross-Level Leaks)
const LEVEL_NEWS_FEED = {
  1: [
    "DISTRICT WATCH: Heavy foot traffic reported near the central transit hub this afternoon.",
    "WEATHER ADVISORY: Dark clouds gathering over the market square; sudden downpour possible later today.",
    "LOCAL CIVIC ALERT: Large crowd gathering near Main Street; police advising shopkeepers to stay alert."
  ],
  2: [
    "CULINARY WIRE: Unconfirmed reports of a renowned food critic touring downtown restaurants tonight.",
    "SUPPLY CHAIN: Wholesale produce prices fluctuating due to regional highway delays.",
    "HEALTH & SAFETY: Municipal inspectors conducting spot hygiene checks across the dining district."
  ],
  3: [
    "VIP AVIATION: Multiple private jets scheduled to land ahead of tonight's high-profile city gala.",
    "TOURISM BOARD: Luxury occupancy rates hitting seasonal highs across the waterfront.",
    "GRID ADVISORY: Temporary power fluctuations reported in the upper hotel district."
  ]
};

// Level-Specific Macro Emergencies (Interrupts all teams simultaneously)
const LEVEL_EMERGENCIES = {
  1: {
    id: 'em_l1',
    title: "🚨 MACRO EMERGENCY: Market Square Flash Riot!",
    concept: "[Crisis Management & Asset Protection]",
    desc: "Sudden unrest erupts outside every storefront in the district! Fleeing crowds are pounding on your glass doors.",
    options: ["Open doors as an emergency public shelter", "Lock down steel security shutters immediately"]
  },
  2: {
    id: 'em_l2',
    title: "🚨 MACRO EMERGENCY: District Gas Main Leak!",
    concept: "[Operational Safety & Liability]",
    desc: "Authorities report a gas pressure surge across the restaurant block during peak dinner service!",
    options: ["Evacuate guests immediately & comp meals", "Switch to cold-prep menu & keep dining room open"]
  },
  3: {
    id: 'em_l3',
    title: "🚨 MACRO EMERGENCY: Waterfront Storm Surge!",
    concept: "[Disaster Continuity & Guest Welfare]",
    desc: "A sudden coastal squall knocks out primary municipal power across all luxury resorts!",
    options: ["Run full backup generators & waive guest fees", "Restrict power to essential services & secure lobby"]
  }
};

const gameState = {
  teams: {},
  currentLevel: 1,
  finalRevealed: false,
  emergencyTriggeredForLevel: false,
  emergencyTimerPending: false,
  activeEmergency: null,
  emergencyResponses: {} // persistentName -> { CEO: idx, MANAGER: idx }
};

function calculateGoodwillBonus(rating) {
  if (rating >= 4.5) return 2000000;
  if (rating >= 4.0) return 1400000;
  if (rating >= 3.5) return 800000;
  if (rating >= 3.0) return 400000;
  return 0;
}

// Checks if all teams are in the active level and have completed at least Q1
function checkAndScheduleMacroEmergency() {
  if (gameState.emergencyTriggeredForLevel || gameState.emergencyTimerPending) return;

  const teamsList = Object.values(gameState.teams);
  if (teamsList.length === 0) return;

  // Criteria: Every active team must have completed at least Q1 (both CEO and Manager >= 1, or active player >= 1)
  const allPassedQ1 = teamsList.every(t => (t.ceoProgress >= 1 || t.managerProgress >= 1));

  if (allPassedQ1) {
    gameState.emergencyTimerPending = true;
    // Random short window (8 to 18 seconds) after all teams pass Q1 so CEO & Manager hit it together
    const randomDelayMs = Math.floor(Math.random() * 10000) + 8000;
    setTimeout(() => {
      fireMacroEmergency();
    }, randomDelayMs);
  }
}

function fireMacroEmergency() {
  if (gameState.emergencyTriggeredForLevel) return;
  gameState.emergencyTriggeredForLevel = true;
  gameState.emergencyTimerPending = false;
  gameState.emergencyResponses = {};

  const emergency = LEVEL_EMERGENCIES[gameState.currentLevel];
  gameState.activeEmergency = emergency;

  io.emit('macro_emergency_start', emergency);
  io.emit('host_news_ticker', `🚨 BREAKING DISTRICT ALERT: ${emergency.title} — All executives responding NOW!`);

  // Auto-resolve after 15 seconds + 1s buffer
  setTimeout(() => {
    resolveMacroEmergency();
  }, 16000);
}

function resolveMacroEmergency() {
  if (!gameState.activeEmergency) return;

  Object.values(gameState.teams).forEach(team => {
    const resp = gameState.emergencyResponses[team.persistentName] || {};
    const ceoChoice = resp.CEO;
    const mgrChoice = resp.MANAGER;

    // Resolution: Option 0 = High Goodwill/Costly, Option 1 = Safe Cash/Lower Goodwill, Timeout = Penalty
    if (ceoChoice === undefined && mgrChoice === undefined) {
      team.cash -= 300000;
      team.currentRating = Math.max(1.0, +(team.currentRating - 0.2).toFixed(2));
    } else {
      const chosen = ceoChoice !== undefined ? ceoChoice : mgrChoice;
      if (chosen === 0) {
        team.cash -= 100000;
        team.currentRating = Math.min(5.0, +(team.currentRating + 0.25).toFixed(2));
      } else {
        team.cash += 50000;
        team.currentRating = Math.max(1.0, +(team.currentRating - 0.1).toFixed(2));
      }
    }
  });

  gameState.activeEmergency = null;
  io.emit('macro_emergency_end');
  io.emit('state_update', gameState);
  io.emit('host_news_ticker', `✅ EMERGENCY CONTAINED: All district businesses have stabilized. Normal operations resumed.`);
}

// Rotate level-appropriate ambient rumors every 25 seconds if no urgent news fired
setInterval(() => {
  if (gameState.activeEmergency) return;
  const pool = LEVEL_NEWS_FEED[gameState.currentLevel] || [];
  if (pool.length > 0) {
    const headline = pool[Math.floor(Math.random() * pool.length)];
    io.emit('host_news_ticker', headline);
  }
}, 25000);

io.on('connection', (socket) => {
  socket.emit('state_update', gameState);
  if (gameState.activeEmergency) {
    socket.emit('macro_emergency_start', gameState.activeEmergency);
  }

  socket.on('register_team', ({ persistentName, venueName, role }) => {
    const cleanName = persistentName.trim();
    if (!cleanName) return;

    let team = gameState.teams[cleanName];
    if (!team) {
      team = {
        persistentName: cleanName,
        venueName: venueName.trim() || 'Enterprise',
        cash: 10000000,
        assets: 0,
        debt: 0,
        currentRating: 5.0,
        ceoProgress: 0,
        managerProgress: 0,
        hintsUsed: 0,
        skipsUsed: 0
      };
      gameState.teams[cleanName] = team;
      io.emit('host_news_ticker', `MARKET ENTRY: ${cleanName} (${team.venueName}) opened for Level ${gameState.currentLevel}!`);
    } else if (venueName && venueName.trim()) {
      team.venueName = venueName.trim();
    }

    socket.join(cleanName);
    const savedProgress = role === 'CEO' ? team.ceoProgress : team.managerProgress;
    socket.emit('resume_session', { team, role, savedProgress, currentLevel: gameState.currentLevel });
    io.emit('state_update', gameState);
  });

  // Normal Solo Question Submission (Does NOT include emergencies)
  socket.on('submit_solo_choice', ({ persistentName, role, choiceIndex, isHintUsed, isSkipUsed }) => {
    const team = gameState.teams[persistentName];
    if (!team) return;

    let newsMsg = "";
    if (isSkipUsed || choiceIndex === -1) {
      team.cash -= 300000;
      team.skipsUsed++;
      newsMsg = `OPERATIONS: ${persistentName} forfeited a decision timer! (-$300,000)`;
    } else {
      if (isHintUsed) {
        team.cash -= 50000;
        team.hintsUsed++;
      }
      if (choiceIndex === 0) {
        team.cash += 250000;
        team.currentRating = Math.min(5.0, +(team.currentRating + 0.1).toFixed(2));
        newsMsg = `MARKET PULSE: ${persistentName} posted strong gains on their latest move!`;
      } else {
        const penalties = [50000, 100000, 150000];
        team.cash -= penalties[choiceIndex - 1] || 100000;
        team.currentRating = Math.max(1.0, +(team.currentRating - 0.15).toFixed(2));
        newsMsg = `MARKET PULSE: ${persistentName} hit an operational snag!`;
      }
    }

    if (role === 'CEO') team.ceoProgress++;
    else team.managerProgress++;

    io.emit('state_update', gameState);
    io.emit('host_news_ticker', newsMsg);

    // Evaluate if macro emergency trigger criteria are now met
    checkAndScheduleMacroEmergency();
  });

  // Emergency Modal Submission (Does NOT increment question progress)
  socket.on('submit_emergency_choice', ({ persistentName, role, choiceIndex }) => {
    if (!gameState.activeEmergency) return;
    if (!gameState.emergencyResponses[persistentName]) {
      gameState.emergencyResponses[persistentName] = {};
    }
    gameState.emergencyResponses[persistentName][role] = choiceIndex;

    // If all registered teams have responded, resolve early
    const allTeams = Object.keys(gameState.teams);
    const allResponded = allTeams.every(tName => {
      const r = gameState.emergencyResponses[tName];
      return r && (r.CEO !== undefined || r.MANAGER !== undefined);
    });
    if (allResponded && allTeams.length > 0) {
      resolveMacroEmergency();
    }
  });

  // Host Controls
  socket.on('set_level', (lvl) => {
    gameState.currentLevel = lvl;
    gameState.emergencyTriggeredForLevel = false;
    gameState.emergencyTimerPending = false;
    gameState.activeEmergency = null;

    // Reset question index per level while keeping Net Worth & Goodwill
    Object.values(gameState.teams).forEach(t => {
      t.ceoProgress = 0;
      t.managerProgress = 0;
    });

    const levelNames = { 1: "Convenience Store", 2: "Fine-Dining Restaurant", 3: "Luxury Hotel & Resort" };
    io.emit('level_changed', { level: lvl });
    io.emit('state_update', gameState);
    io.emit('host_news_ticker', `LEVEL ${lvl} STARTED: Welcome to the ${levelNames[lvl]} sector!`);
  });

  socket.on('manual_trigger_emergency', () => {
    fireMacroEmergency();
  });

  socket.on('toggle_final_reveal', () => {
    gameState.finalRevealed = !gameState.finalRevealed;
    if (gameState.finalRevealed) {
      io.emit('host_news_ticker', `🏆 CHAMPIONSHIP FINALE: Goodwill Cash Bonuses unlocked and added to Net Worth!`);
    }
    io.emit('state_update', gameState);
  });

  socket.on('reset_game', () => {
    gameState.teams = {};
    gameState.currentLevel = 1;
    gameState.finalRevealed = false;
    gameState.emergencyTriggeredForLevel = false;
    gameState.emergencyTimerPending = false;
    gameState.activeEmergency = null;
    io.emit('state_update', gameState);
    io.emit('force_client_reset');
    io.emit('host_news_ticker', `SYSTEM RESET: Ready for Level 1 onboarding.`);
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log(`Server running on port ${PORT}`));
