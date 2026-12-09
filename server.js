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
    "LOCAL CIVIC ALERT: Police advising shopkeepers on Main Street to stay alert for suspicious activity."
  ],
  2: [
    "CULINARY WIRE: Rumors of high-profile food critics touring the downtown fine-dining district tonight.",
    "SUPPLY CHAIN: Regional produce and dairy prices fluctuating; kitchen procurement costs under scrutiny.",
    "DINING TRENDS: Customers increasingly sensitive to ingredient freshness across upscale eateries."
  ],
  3: [
    "VIP AVIATION: Private charters arriving from Chicago and Mumbai ahead of tonight's city gala.",
    "ENTERTAINMENT DESK: A major Bollywood film crew is scouting waterfront hotels for an unscheduled shoot.",
    "GRID ADVISORY: Coastal storm warnings issued for the luxury hotel district tonight."
  ]
};

// Level-Specific Macro Emergencies (Interrupts all teams simultaneously)
const LEVEL_EMERGENCIES = {
  1: {
    id: 'em_l1',
    title: "🚨 MACRO EMERGENCY: Market Square Flash Riot!",
    concept: "[Crisis Management & Asset Protection]",
    desc: "Sudden street unrest erupts outside every storefront in the district! Fleeing crowds are pounding on your glass doors.",
    options: ["Open doors as an emergency public shelter", "Lock down steel security shutters immediately"]
  },
  2: {
    id: 'em_l2',
    title: "🚨 MACRO EMERGENCY: District Gas Main Surge!",
    concept: "[Operational Safety & Liability]",
    desc: "Authorities report a hazardous gas pressure spike across the restaurant block during peak Saturday dinner service!",
    options: ["Evacuate guests immediately & comp all meals", "Switch to cold-prep menu & keep dining room open"]
  },
  3: {
    id: 'em_l3',
    title: "🚨 MACRO EMERGENCY: Waterfront Cyclone Power Outage!",
    concept: "[Disaster Continuity & Guest Welfare]",
    desc: "A sudden coastal squall knocks out primary municipal power across all waterfront luxury resorts!",
    options: ["Run full backup generators & waive guest fees", "Restrict power to essential services & secure lobby"]
  }
};

// Joint Cameo Definitions & Scoring Rules
const JOINT_CAMEOS = {
  'l1_shazam': {
    correctIndex: 1, // Option B: Give free beer/snacks & leave him alone
    validGuesses: ['shazam', 'shazam!', 'shazam 2019'],
    baseRewardCash: 800000,
    baseRewardRating: 0.4,
    partialPenaltyCash: -350000,
    partialPenaltyRating: -0.25,
    fullPenaltyCash: -750000,
    fullPenaltyRating: -0.5,
    mistakeSummary: "Shazam! Store Robbery: Calling police or tasing a lightning-powered hero destroys your storefront/grid; letting him take snacks turns his viral heroism into massive foot traffic."
  },
  'l1_ddlj': {
    correctIndex: 0, // Option A: Refuse entry (Store is closed)
    validGuesses: ['ddlj', 'dilwale dulhania le jayenge'],
    baseRewardCash: 0, // Right decision = $0 gain, avoids loss
    baseRewardRating: 0.05,
    partialPenaltyCash: -400000,
    partialPenaltyRating: -0.35,
    fullPenaltyCash: -850000,
    fullPenaltyRating: -0.65,
    mistakeSummary: "Midnight Disprin Knock (DDLJ): Unlocking the store after hours lets Raj pull a bait-and-switch for beer, smashing shelves on his way out."
  },
  'l2_ratatouille': {
    correctIndex: 3, // Option D: Vegetable stew with fresh basil on top
    validGuesses: ['ratatouille'],
    baseRewardCash: 1000000,
    baseRewardRating: 0.45,
    partialPenaltyCash: -300000,
    partialPenaltyRating: -0.25,
    fullPenaltyCash: -700000,
    fullPenaltyRating: -0.5,
    usesQualityGradient: true,
    mistakeSummary: "Critic at Gusteau's (Ratatouille): Anton Ego wanted the humble layered vegetable stew with fresh basil—and even then, cheap ingredients dampen his final rating."
  },
  'l2_ramsay': {
    correctIndex: 0, // Evaluated via Quality Score + accountability
    validGuesses: ['hells kitchen', "hell's kitchen", 'kitchen nightmares', 'gordon ramsay'],
    baseRewardCash: 1200000,
    baseRewardRating: 0.5,
    partialPenaltyCash: -450000,
    partialPenaltyRating: -0.35,
    fullPenaltyCash: -950000,
    fullPenaltyRating: -0.65,
    isCriticsInspection: true,
    mistakeSummary: "Gordon Ramsay & Sankha Ghosh Inspection: Cutting corners on kitchen equipment and ingredient quality caused the critics to pan your food."
  },
  'l3_homealone': {
    correctIndex: 1, // Option B: Call parents & kick him out
    validGuesses: ['home alone 2', 'home alone 2: lost in new york', 'home alone'],
    baseRewardCash: 600000,
    baseRewardRating: 0.25,
    partialPenaltyCash: -600000,
    partialPenaltyRating: -0.4,
    fullPenaltyCash: -1400000,
    fullPenaltyRating: -0.75,
    mistakeSummary: "Unaccompanied Kid (Home Alone 2): Letting Kevin McCallister check in alone with his dad's card unleashes hotel-wide chaos and fraud chargebacks."
  },
  'l3_kajol': {
    correctIndex: 1, // Option B: Politely tell no to Kajol (lesser goodwill loss)
    validGuesses: [], // No movie/show reference — no guessing
    noGuess: true,
    baseRewardCash: 0,
    baseRewardRating: -0.15, // Small goodwill dip for saying no
    partialPenaltyCash: -250000,
    partialPenaltyRating: -0.45,
    fullPenaltyCash: -500000,
    fullPenaltyRating: -0.80, // Heavy net goodwill loss from guest protests
    mistakeSummary: "Kajol & Sidharth Malhotra Crew Walk-In: Displacing booked guests into smaller rooms sparked severe guest protests that outweighed the celebrity PR boost."
  }
};

const gameState = {
  teams: {},
  currentLevel: 1,
  finalRevealed: false,
  emergencyTriggeredForLevel: false,
  emergencyTimerPending: false,
  activeEmergency: null,
  emergencyResponses: {}
};

function calculateGoodwillBonus(rating) {
  if (rating >= 4.5) return 2000000;
  if (rating >= 4.0) return 1400000;
  if (rating >= 3.5) return 800000;
  if (rating >= 3.0) return 400000;
  return 0;
}

function checkAndScheduleMacroEmergency() {
  if (gameState.emergencyTriggeredForLevel || gameState.emergencyTimerPending) return;
  const teamsList = Object.values(gameState.teams);
  if (teamsList.length === 0) return;

  // Trigger only when all active teams have passed at least Q1
  const allPassedQ1 = teamsList.every(t => (t.ceoProgress >= 1 || t.managerProgress >= 1));
  if (allPassedQ1) {
    gameState.emergencyTimerPending = true;
    const randomDelayMs = Math.floor(Math.random() * 10000) + 12000;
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
    const mult = team.startMode === 'ESTABLISHED' ? 1.5 : 1.0;

    if (ceoChoice === undefined && mgrChoice === undefined) {
      team.cash -= 300000;
      team.currentRating = Math.max(1.0, +(team.currentRating - (0.2 * mult)).toFixed(2));
    } else {
      const chosen = ceoChoice !== undefined ? ceoChoice : mgrChoice;
      if (chosen === 0) {
        team.cash -= 100000;
        team.currentRating = Math.min(5.0, +(team.currentRating + 0.25).toFixed(2));
      } else {
        team.cash += 50000;
        team.currentRating = Math.max(1.0, +(team.currentRating - (0.12 * mult)).toFixed(2));
      }
    }
  });

  gameState.activeEmergency = null;
  io.emit('macro_emergency_end');
  io.emit('state_update', gameState);
  io.emit('host_news_ticker', `✅ EMERGENCY CONTAINED: District stabilized. Normal operations resumed.`);
}

setInterval(() => {
  if (gameState.activeEmergency) return;
  const pool = LEVEL_NEWS_FEED[gameState.currentLevel] || [];
  if (pool.length > 0) {
    const headline = pool[Math.floor(Math.random() * pool.length)];
    io.emit('host_news_ticker', headline);
  }
}, 22000);

io.on('connection', (socket) => {
  socket.emit('state_update', gameState);
  if (gameState.activeEmergency) {
    socket.emit('macro_emergency_start', gameState.activeEmergency);
  }

  // 1. Register Team with Day 0 Start Mode (SCRATCH vs ESTABLISHED)
  socket.on('register_team', ({ persistentName, venueName, role, startMode }) => {
    const cleanName = persistentName.trim();
    if (!cleanName) return;

    let team = gameState.teams[cleanName];
    if (!team) {
      const isEstablished = startMode === 'ESTABLISHED';
      team = {
        persistentName: cleanName,
        venueName: venueName.trim() || 'Enterprise',
        startMode: isEstablished ? 'ESTABLISHED' : 'SCRATCH',
        // Scratch: $10M cash, 3.2 stars | Established: $6.5M cash, 4.6 stars (Trust takes years to earn, seconds to break)
        cash: isEstablished ? 6500000 : 10000000,
        assets: 0,
        debt: 0,
        currentRating: isEstablished ? 4.6 : 3.2,
        qualityScore: 50, // 0 to 100 scale for Level 2 budgeting decisions
        ceoProgress: 0,
        managerProgress: 0,
        jointSubmissions: {}, // cameoId -> { CEO: {choice, guess}, MANAGER: {choice, guess} }
        mistakesByLevel: { 1: [], 2: [], 3: [] },
        conceptHistory: {} // conceptTag -> level where first missed
      };
      gameState.teams[cleanName] = team;
      const modeLabel = isEstablished ? "Established Habit Venture" : "Bootstrapped Startup";
      io.emit('host_news_ticker', `NEW LISTING: ${cleanName} entered as ${modeLabel}!`);
    } else if (venueName && venueName.trim()) {
      team.venueName = venueName.trim();
    }

    socket.join(cleanName);
    const savedProgress = role === 'CEO' ? team.ceoProgress : team.managerProgress;
    socket.emit('resume_session', { team, role, savedProgress, currentLevel: gameState.currentLevel });
    io.emit('state_update', gameState);
  });

  // 2. Solo Decision Submission (Includes Quality Budgeting & 65:35 Recurring Concept Tracking)
  socket.on('submit_solo_choice', (payload) => {
    const { persistentName, role, choiceIndex, isHintUsed, isSkipUsed, qTitle, conceptTag, qualityDelta, isLevel2FoodQuestion } = payload;
    const team = gameState.teams[persistentName];
    if (!team) return;

    const lvl = gameState.currentLevel;
    // "Trust takes years to earn, seconds to break" -> Established businesses lose 1.5x goodwill on errors
    const trustSensitivity = team.startMode === 'ESTABLISHED' ? 1.5 : 1.0;

    // Apply Level 2 Budgeting Quality adjustments if applicable
    if (typeof qualityDelta === 'number') {
      team.qualityScore = Math.max(0, Math.min(100, team.qualityScore + qualityDelta));
    }

    let newsMsg = "";
    if (isSkipUsed || choiceIndex === -1) {
      team.cash -= 300000;
      const rLoss = +(0.2 * trustSensitivity).toFixed(2);
      team.currentRating = Math.max(1.0, +(team.currentRating - rLoss).toFixed(2));
      recordMistake(team, lvl, qTitle, conceptTag, -300000, -rLoss, "Timer expired or decision forfeited.");
      newsMsg = `OPERATIONS: ${persistentName} forfeited a decision timer! (-$300,000)`;
    } else {
      if (isHintUsed) team.cash -= 50000;

      if (choiceIndex === 0) {
        let gain = 250000;
        let rGain = 0.12;

        // Level 2 Customer Quality Sensitivity: low ingredient/kitchen quality dampens customer satisfaction
        if (lvl === 2 && isLevel2FoodQuestion && team.qualityScore < 50) {
          const qualityPenalty = (50 - team.qualityScore) / 100; // up to 0.50 rating drag
          rGain = +(rGain - qualityPenalty).toFixed(2);
          if (rGain < 0) {
            recordMistake(team, lvl, qTitle, conceptTag, 0, rGain, "Customers noticed cheap ingredient/kitchen quality through the taste.");
          }
        }

        team.cash += gain;
        team.currentRating = Math.max(1.0, Math.min(5.0, +(team.currentRating + rGain).toFixed(2)));
        newsMsg = `MARKET PULSE: ${persistentName} executed a strong strategic call!`;
      } else {
        const penalties = [75000, 150000, 225000];
        const cashLoss = penalties[choiceIndex - 1] || 150000;
        const baseRatingDrop = [0.12, 0.2, 0.28][choiceIndex - 1] || 0.2;
        const rLoss = +(baseRatingDrop * trustSensitivity).toFixed(2);

        team.cash -= cashLoss;
        team.currentRating = Math.max(1.0, +(team.currentRating - rLoss).toFixed(2));

        recordMistake(team, lvl, qTitle, conceptTag, -cashLoss, -rLoss, "Suboptimal trade-off hurt margins and customer sentiment.");
        newsMsg = `MARKET PULSE: ${persistentName} suffered a setback on ${qTitle.split(':')[0]}.`;
      }
    }

    if (role === 'CEO') team.ceoProgress++;
    else team.managerProgress++;

    io.emit('state_update', gameState);
    io.emit('host_news_ticker', newsMsg);
    checkAndScheduleMacroEmergency();
  });

  // 3. Joint Cameo Submission ("One Wrong Call Drags Team Down" + "One Right Guess Saves Team")
  socket.on('submit_joint_cameo', ({ persistentName, role, cameoId, choiceIndex, movieGuess, qTitle, conceptTag }) => {
    const team = gameState.teams[persistentName];
    const cameoSpec = JOINT_CAMEOS[cameoId];
    if (!team || !cameoSpec) return;

    if (!team.jointSubmissions[cameoId]) {
      team.jointSubmissions[cameoId] = {};
    }
    team.jointSubmissions[cameoId][role] = {
      choiceIndex,
      movieGuess: (movieGuess || "").trim().toLowerCase()
    };

    if (role === 'CEO') team.ceoProgress++;
    else team.managerProgress++;

    const sub = team.jointSubmissions[cameoId];
    // Resolve once both partners have submitted (or immediately if solo testing after 3s fallback)
    if (sub.CEO && sub.MANAGER) {
      resolveJointCameo(team, cameoId, cameoSpec, sub.CEO, sub.MANAGER, qTitle, conceptTag);
    } else {
      // Fallback timer in case only 1 player is connected during testing
      setTimeout(() => {
        const latestSub = team.jointSubmissions[cameoId];
        if (latestSub && !latestSub.resolved) {
          const p1 = latestSub.CEO || latestSub.MANAGER;
          resolveJointCameo(team, cameoId, cameoSpec, p1, p1, qTitle, conceptTag);
        }
      }, 4000);
    }

    io.emit('state_update', gameState);
  });

  // 4. Emergency Modal Submission
  socket.on('submit_emergency_choice', ({ persistentName, role, choiceIndex }) => {
    if (!gameState.activeEmergency) return;
    if (!gameState.emergencyResponses[persistentName]) {
      gameState.emergencyResponses[persistentName] = {};
    }
    gameState.emergencyResponses[persistentName][role] = choiceIndex;

    const allTeams = Object.keys(gameState.teams);
    const allResponded = allTeams.every(tName => {
      const r = gameState.emergencyResponses[tName];
      return r && (r.CEO !== undefined || r.MANAGER !== undefined);
    });
    if (allResponded && allTeams.length > 0) {
      resolveMacroEmergency();
    }
  });

  // 5. Request End-of-Level Mistake Debrief
  socket.on('request_level_debrief', ({ persistentName }) => {
    const team = gameState.teams[persistentName];
    if (!team) return;
    const lvlMistakes = team.mistakesByLevel[gameState.currentLevel] || [];
    socket.emit('show_level_debrief', {
      level: gameState.currentLevel,
      mistakes: lvlMistakes
    });
  });

  // Host Controls
  socket.on('set_level', (lvl) => {
    gameState.currentLevel = lvl;
    gameState.emergencyTriggeredForLevel = false;
    gameState.emergencyTimerPending = false;
    gameState.activeEmergency = null;

    Object.values(gameState.teams).forEach(t => {
      t.ceoProgress = 0;
      t.managerProgress = 0;
    });

    const levelNames = { 1: "Convenience Store", 2: "Fine-Dining Restaurant", 3: "Luxury Hotel & Resort" };
    io.emit('level_changed', { level: lvl });
    io.emit('state_update', gameState);
    io.emit('host_news_ticker', `LEVEL ${lvl} OPEN: ${levelNames[lvl]} sector trading has begun!`);
  });

  socket.on('manual_trigger_emergency', () => fireMacroEmergency());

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

function resolveJointCameo(team, cameoId, spec, ceoSub, mgrSub, qTitle, conceptTag) {
  if (team.jointSubmissions[cameoId].resolved) return;
  team.jointSubmissions[cameoId].resolved = true;

  const lvl = gameState.currentLevel;
  const trustSensitivity = team.startMode === 'ESTABLISHED' ? 1.5 : 1.0;

  // Check Decision Correctness
  let ceoRight = ceoSub.choiceIndex === spec.correctIndex;
  let mgrRight = mgrSub.choiceIndex === spec.correctIndex;

  // Special rule for Gordon Ramsay & Sankha Ghosh Inspection: depends on Quality Score >= 60
  if (spec.isCriticsInspection) {
    const qualityPassed = team.qualityScore >= 60;
    ceoRight = qualityPassed && (ceoSub.choiceIndex === 0);
    mgrRight = qualityPassed && (mgrSub.choiceIndex === 0);
  }

  // Check Movie/Show Guess ("One right guess saves the team", zero penalty if wrong)
  let guessedRight = false;
  if (!spec.noGuess && spec.validGuesses.length > 0) {
    guessedRight = spec.validGuesses.some(g =>
      ceoSub.movieGuess.includes(g) || mgrSub.movieGuess.includes(g)
    );
  }

  // Resolution: "One wrong call bends toward the wrong decision"
  if (ceoRight && mgrRight) {
    let cashGain = spec.baseRewardCash;
    let ratingGain = spec.baseRewardRating;

    // Ratatouille quality modifier
    if (spec.usesQualityGradient && team.qualityScore < 55) {
      ratingGain = -0.25; // Critic liked dish choice, but cheap ingredients hurt goodwill
      recordMistake(team, lvl, qTitle, conceptTag, 0, -0.25, "Anton Ego loved the Ratatouille concept, but cheap ingredients hurt your final Goodwill.");
    }

    // Apply +50% Bonus Multiplier if movie/show guessed right
    if (guessedRight && cashGain > 0) {
      cashGain = Math.round(cashGain * 1.5);
      ratingGain = +(ratingGain + 0.15).toFixed(2);
    }

    team.cash += cashGain;
    team.currentRating = Math.max(1.0, Math.min(5.0, +(team.currentRating + ratingGain).toFixed(2)));
    io.emit('host_news_ticker', `🎬 CAMEO MASTERCLASS: ${team.persistentName} nailed the encounter${guessedRight ? ' + BONUS MOVIE GUESS!' : '!'}`);
  } else if (ceoRight || mgrRight) {
    // Split call -> bends toward wrong decision
    const cLoss = spec.partialPenaltyCash;
    const rLoss = +(spec.partialPenaltyRating * trustSensitivity).toFixed(2);
    team.cash += cLoss;
    team.currentRating = Math.max(1.0, +(team.currentRating + rLoss).toFixed(2));
    recordMistake(team, lvl, qTitle, conceptTag, cLoss, rLoss, `Split executive call! One partner made the wrong move, pulling the outcome negative. (${spec.mistakeSummary})`);
    io.emit('host_news_ticker', `⚠️ SPLIT CALL: ${team.persistentName} disagreed during a VIP encounter and suffered fallout!`);
  } else {
    // Both wrong -> full consequence
    const cLoss = spec.fullPenaltyCash;
    const rLoss = +(spec.fullPenaltyRating * trustSensitivity).toFixed(2);
    team.cash += cLoss;
    team.currentRating = Math.max(1.0, +(team.currentRating + rLoss).toFixed(2));
    recordMistake(team, lvl, qTitle, conceptTag, cLoss, rLoss, spec.mistakeSummary);
    io.emit('host_news_ticker', `💥 CAMEO DISASTER: ${team.persistentName} misread the room completely!`);
  }
}

function recordMistake(team, lvl, qTitle, conceptTag, cashDelta, ratingDelta, advice) {
  const levelNames = { 1: "Convenience Store", 2: "Fine-Dining Restaurant", 3: "Luxury Hotel" };
  let isRepeat = false;
  let repeatNote = "";

  if (conceptTag && team.conceptHistory[conceptTag] && team.conceptHistory[conceptTag] < lvl) {
    isRepeat = true;
    const prevLvl = team.conceptHistory[conceptTag];
    repeatNote = `⚠️ Similar mistake made again in ${levelNames[lvl]} as to what was made in ${levelNames[prevLvl]}!`;
  } else if (conceptTag && !team.conceptHistory[conceptTag]) {
    team.conceptHistory[conceptTag] = lvl;
  }

  team.mistakesByLevel[lvl].push({
    title: qTitle,
    concept: conceptTag,
    cashLoss: cashDelta,
    ratingLoss: ratingDelta,
    advice,
    isRepeat,
    repeatNote
  });
}

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log(`Server running on port ${PORT}`));
