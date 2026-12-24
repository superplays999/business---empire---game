const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');
const crypto = require('crypto');

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' } });

app.use(express.static(path.join(__dirname, 'public')));
app.get('/', (_req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));

// ================= CONSTANTS =================
const HINT_COST = 50000;
const SKIP_PENALTY = 300000;

const LEVEL_META = {
  1: { name: 'Convenience Store', audio: '/audio/bgm-level1.mp3', count: 20, emergencyId: 'EMG-1' },
  2: { name: 'Fine-Dining Restaurant', audio: '/audio/bgm-level2.mp3', count: 20, emergencyId: 'EMG-2' },
  3: { name: 'Luxury Hotel & Resort', audio: '/audio/bgm-level3.mp3', count: 19, emergencyId: 'EMG-3' }
};

const FOUNDATIONS = {
  scratch: { label: 'Scratch Start', cash: 10000000, goodwillStart: 0.0, penaltyMult: 1.0 },
  established: { label: 'Established Venture', cash: 6500000, goodwillStart: 4.0, penaltyMult: 1.5 }
};

// ================= 3 MACRO EMERGENCIES (15s, UNMUTABLE SIREN) =================
const EMERGENCIES = {
  'EMG-1': {
    id: 'EMG-1', level: 1, title: 'MARKET SQUARE RIOT', timer: 15, role: 'BOTH', isEmergency: true,
    prompt: 'Street unrest just erupted outside your Convenience Store. Windows are rattling across the block. Joint emergency order:',
    hint: 'Protect people first—shutters and police beat surge-pricing greed.',
    concept: 'Public Economics — Crisis Risk & Duty of Care',
    options: [
      { text: 'Lower steel shutters, shelter staff inside & contact police', cashDelta: -85000, goodwillDelta: 0.3, correct: true },
      { text: 'Stay open with double surge prices to capture panic demand', cashDelta: -420000, goodwillDelta: -0.6, correct: false },
      { text: 'Leave store unlocked and tell staff to run out immediately', cashDelta: -580000, goodwillDelta: -0.35, correct: false }
    ]
  },
  'EMG-2': {
    id: 'EMG-2', level: 2, title: 'DISTRICT GAS MAIN SURGE', timer: 15, role: 'BOTH', isEmergency: true,
    prompt: 'Municipal sensors detect a critical gas-line pressure spike underneath the restaurant strip. Joint emergency order:',
    hint: 'Shut the master gas valve and evacuate calmly before finishing any plates.',
    concept: 'Operations & Risk Management — Emergency Containment',
    options: [
      { text: 'Cut main gas valve, halt stoves & evacuate guests cleanly', cashDelta: -180000, goodwillDelta: 0.3, correct: true },
      { text: 'Finish current tasting-menu tickets before checking the valve', cashDelta: -950000, goodwillDelta: -0.8, correct: false },
      { text: 'Open back vents and keep grilling at half flame', cashDelta: -720000, goodwillDelta: -0.65, correct: false }
    ]
  },
  'EMG-3': {
    id: 'EMG-3', level: 3, title: 'WATERFRONT CYCLONE POWER OUTAGE', timer: 15, role: 'BOTH', isEmergency: true,
    prompt: 'A coastal cyclone severed the district grid. Elevators and chillers across your Luxury Hotel went dark. Joint emergency order:',
    hint: 'Power elevators, medical bay, and guest comms on backup diesel first.',
    concept: 'Enterprise Resilience & Public Safety Economics',
    options: [
      { text: 'Trigger backup generator for elevators, med-bay & guest comms', cashDelta: -260000, goodwillDelta: 0.35, correct: true },
      { text: 'Dedicate backup power to lobby chandeliers & casino bar', cashDelta: -1100000, goodwillDelta: -0.85, correct: false },
      { text: 'Wait 30 minutes for municipal grid before alerting guests', cashDelta: -880000, goodwillDelta: -0.6, correct: false }
    ]
  }
};

// ================= 59 NUMBERED DECISIONS (38 NEW / 21 RECURRING) =================
// L1: 20 (5 recurring) | L2: 20 (7 recurring) | L3: 19 (9 recurring)
// Timers: 30s solo MCQ | 45s cameo | 60s financial math
// Positive goodwill calibrated so Scratch Start (0.0★) can climb to 4.5–5.0★ with strong play
const DECISIONS = [
  // ---------- LEVEL 1: CONVENIENCE STORE (20) ----------
  { id: 'L1-01', num: 1, level: 1, role: 'CEO', timer: 30, isRecurring: false, concept: 'Microeconomics 1 — Opportunity Cost',
    prompt: 'Launch lease choice: a $12,000/mo corner plot near transit or a $5,000/mo back-alley unit. Transit delivers 3x daily footfall.',
    hint: 'Compare lost footfall revenue against rent savings, not rent alone.',
    options: [
      { text: 'Lease the transit corner plot to capture footfall velocity', cashDelta: 480000, goodwillDelta: 0.25, correct: true },
      { text: 'Take the alley unit purely to minimize fixed rent', cashDelta: -260000, goodwillDelta: -0.2, correct: false },
      { text: 'Delay opening 6 months waiting for zero-deposit terms', cashDelta: -320000, goodwillDelta: -0.1, correct: false }
    ] },
  { id: 'L1-02', num: 2, level: 1, role: 'Manager', timer: 30, isRecurring: false, concept: 'Microeconomics 1 — Price Elasticity',
    prompt: 'Morning milk and bread are daily essentials with inelastic demand nearby, while premium pastries are elastic.',
    hint: 'Keep staples fair (+3%) to protect loyalty; earn higher margin on non-essential treats.',
    options: [
      { text: 'Price staples competitively (+3%) & keep healthy margin on pastries', cashDelta: 340000, goodwillDelta: 0.25, correct: true },
      { text: 'Spike milk prices 35% because shoppers need it anyway', cashDelta: -210000, goodwillDelta: -0.45, correct: false },
      { text: 'Sell both staples and luxury pastries below cost permanently', cashDelta: -410000, goodwillDelta: 0.05, correct: false }
    ] },
  { id: 'L1-03', num: 3, level: 1, role: 'CEO', timer: 60, isRecurring: false, concept: 'Mathematics 1 — Break-Even Analysis',
    prompt: 'Fixed monthly overhead = $12,000. Avg basket price = $10, variable cost = $6 (pre-calc contribution margin = $4/basket). Monthly break-even?',
    hint: 'Divide Fixed Overhead ($12,000) by Contribution Margin ($4).',
    options: [
      { text: '1,200 baskets', cashDelta: -280000, goodwillDelta: -0.1, correct: false },
      { text: '3,000 baskets', cashDelta: 520000, goodwillDelta: 0.2, correct: true },
      { text: '2,000 baskets', cashDelta: -240000, goodwillDelta: -0.1, correct: false }
    ] },
  { id: 'L1-04', num: 4, level: 1, role: 'Manager', timer: 30, isRecurring: false, concept: 'Business Management — Inventory & Spoilage',
    prompt: 'A dairy distributor offers 15% off if you buy 4x your weekly yogurt need, though shelf life is only 6 days.',
    hint: 'Spoilage write-offs quickly erase a 15% bulk wholesale discount.',
    options: [
      { text: 'Order lean weekly batches matched to 6-day turn', cashDelta: 310000, goodwillDelta: 0.25, correct: true },
      { text: 'Take the 4x bulk deal for the headline discount', cashDelta: -340000, goodwillDelta: -0.25, correct: false },
      { text: 'Drop dairy completely from the cold case', cashDelta: -250000, goodwillDelta: -0.3, correct: false }
    ] },
  { id: 'L1-05', num: 5, level: 1, role: 'BOTH', timer: 45, isRecurring: false, isCameo: true,
    cameoAnswers: ['shazam', 'shazam!'],
    concept: 'Management & Micro — Shrinkage, Liability & PR',
    prompt: 'CAMEO: Two masked robbers crash through the door demanding cash while two electric-powered teens in hoodies zap snacks outside! Joint action:',
    hint: 'Never risk staff lives over register cash—comply safely and claim insurance.',
    options: [
      { text: 'Comply calmly, keep staff safe, trigger silent alarm & insure', cashDelta: 460000, goodwillDelta: 0.4, correct: true },
      { text: 'Lock exit doors and hand staff bats to block the robbers', cashDelta: -580000, goodwillDelta: -0.5, correct: false },
      { text: 'Livestream the burglary on store socials for engagement', cashDelta: -390000, goodwillDelta: -0.35, correct: false }
    ] },
  { id: 'L1-06', num: 6, level: 1, role: 'CEO', timer: 30, isRecurring: false, concept: 'Probability & Statistics — Expected Value',
    prompt: 'Promo scratch-box display: 20% chance +$500k, 80% chance -$100k (pre-calc EV = +$20k). Guaranteed beverage rack nets +$180k.',
    hint: 'Compare pre-calc EV (+$20k) directly against guaranteed +$180k.',
    options: [
      { text: 'Install the guaranteed +$180k beverage rack', cashDelta: 410000, goodwillDelta: 0.25, correct: true },
      { text: 'Gamble floor space on the scratch-box display', cashDelta: -290000, goodwillDelta: -0.05, correct: false },
      { text: 'Split checkout floor equally with zero shelf audits', cashDelta: -140000, goodwillDelta: -0.1, correct: false }
    ] },
  { id: 'L1-07', num: 7, level: 1, role: 'Manager', timer: 30, isRecurring: false, concept: 'Microeconomics 1 — Diminishing Marginal Utility',
    prompt: 'Shoppers happily buy 1 cold snack bar at checkout, rarely 3 at full price. How do you lift average basket size?',
    hint: 'Offer marginal value on unit #2 rather than forcing bulky packs.',
    options: [
      { text: 'Tiered bundle: Buy 2, get 30% off the second bar', cashDelta: 360000, goodwillDelta: 0.25, correct: true },
      { text: 'Force a minimum 3-bar pack at full unit price', cashDelta: -270000, goodwillDelta: -0.3, correct: false },
      { text: 'Raise single-bar price 50% to make packs look cheaper', cashDelta: -220000, goodwillDelta: -0.25, correct: false }
    ] },
  { id: 'L1-08', num: 8, level: 1, role: 'CEO', timer: 30, isRecurring: false, concept: 'Business Management — Profit vs. Working Capital',
    prompt: 'A local contractor wants $180k in lunches on 60-day uncollateralized credit, draining your cash reserve.',
    hint: 'Paper profit does not pay suppliers—cap receivables exposure.',
    options: [
      { text: 'Require weekly prepaid tab with 5% loyalty discount', cashDelta: 390000, goodwillDelta: 0.25, correct: true },
      { text: 'Approve open 60-day credit with zero deposit', cashDelta: -360000, goodwillDelta: -0.1, correct: false },
      { text: 'Ban contractors from the store entirely', cashDelta: -190000, goodwillDelta: -0.25, correct: false }
    ] },
  { id: 'L1-09', num: 9, level: 1, role: 'Manager', timer: 30, isRecurring: false, concept: 'Microeconomics 1 — Time-Based Pricing',
    prompt: 'Midnight shift costs run higher for security & lighting while nearby diners are closed.',
    hint: 'Transparent modest surcharges cover cost without predatory gouging.',
    options: [
      { text: 'Modest +8% late-night surcharge on snacks with clear signage', cashDelta: 350000, goodwillDelta: 0.2, correct: true },
      { text: 'Double every item price after 11 PM silently at the register', cashDelta: -310000, goodwillDelta: -0.5, correct: false },
      { text: 'Offer 50% midnight markdowns during peak staff-cost hours', cashDelta: -280000, goodwillDelta: 0.05, correct: false }
    ] },
  { id: 'L1-10', num: 10, level: 1, role: 'CEO', timer: 60, isRecurring: false, concept: 'Mathematics 1 — Weighted Gross Margin',
    prompt: 'Sales mix: 60% staples @ 15% margin (pre-calc 0.09) + 40% snacks @ 40% margin (pre-calc 0.16). Blended gross margin?',
    hint: 'Add the two pre-calculated weighted components: 0.09 + 0.16.',
    options: [
      { text: '27.5%', cashDelta: -210000, goodwillDelta: 0, correct: false },
      { text: '25.0%', cashDelta: 510000, goodwillDelta: 0.2, correct: true },
      { text: '21.0%', cashDelta: -230000, goodwillDelta: 0, correct: false }
    ] },
  { id: 'L1-11', num: 11, level: 1, role: 'Manager', timer: 30, isRecurring: true, concept: 'Microeconomics 1 — Price Elasticity [Recurring]',
    prompt: 'RECURRING: A rival across the avenue slashes soda prices 20% for a weekend promo.',
    hint: 'Targeted bundling defends profit margin better than a price war.',
    options: [
      { text: 'Counter with soda+snack combo deal without cutting shelf prices', cashDelta: 380000, goodwillDelta: 0.25, correct: true },
      { text: 'Cut every beverage in the store 35% below wholesale', cashDelta: -390000, goodwillDelta: 0.05, correct: false },
      { text: 'Hide all sodas until Monday to avoid price comparisons', cashDelta: -260000, goodwillDelta: -0.35, correct: false }
    ] },
  { id: 'L1-12', num: 12, level: 1, role: 'CEO', timer: 30, isRecurring: false, concept: 'Public Economics — Negative Externalities',
    prompt: 'City council imposes a steep fine and litter levy on single-use plastic bags discarded near the curb.',
    hint: 'Internalize the externality cleanly with reusable incentives.',
    options: [
      { text: 'Switch to compostable bags + $0.10 fee waived for reusable totes', cashDelta: 330000, goodwillDelta: 0.3, correct: true },
      { text: 'Keep handing out free plastic bags and ignore warnings', cashDelta: -420000, goodwillDelta: -0.4, correct: false },
      { text: 'Stop providing any bags and blame customers verbally', cashDelta: -220000, goodwillDelta: -0.35, correct: false }
    ] },
  { id: 'L1-13', num: 13, level: 1, role: 'Manager', timer: 30, isRecurring: false, concept: 'Business Management — Loss-Leader Marketing',
    prompt: 'Commuters buy coffee elsewhere before walking past your aisle of high-margin breakfast wraps.',
    hint: 'Loss leaders only pay off when paired beside high-margin cross-sells.',
    options: [
      { text: '$1 fresh brewed coffee beside full-margin breakfast sandwiches', cashDelta: 390000, goodwillDelta: 0.25, correct: true },
      { text: 'Charge $7 for instant coffee to maximize single-cup margin', cashDelta: -250000, goodwillDelta: -0.3, correct: false },
      { text: 'Give free coffee to everyone with no cross-sell placement', cashDelta: -330000, goodwillDelta: 0.05, correct: false }
    ] },
  { id: 'L1-14', num: 14, level: 1, role: 'CEO', timer: 30, isRecurring: true, concept: 'Probability & Statistics — Expected Value [Recurring]',
    prompt: 'RECURRING: A cooler vendor pitches a $120k extended warranty. Pre-calc expected repair cost over 3 yrs is $35k (10% × $350k).',
    hint: 'Compare warranty price ($120k) against expected repair cost ($35k).',
    options: [
      { text: 'Decline the overpriced warranty & self-insure in cash reserve', cashDelta: 370000, goodwillDelta: 0.2, correct: true },
      { text: 'Buy the $120k warranty for peace of mind anyway', cashDelta: -260000, goodwillDelta: 0, correct: false },
      { text: 'Skip preventive coil cleaning to save $10k', cashDelta: -310000, goodwillDelta: -0.15, correct: false }
    ] },
  { id: 'L1-15', num: 15, level: 1, role: 'BOTH', timer: 45, isRecurring: false, isCameo: true,
    cameoAnswers: ['ddlj', 'dilwale dulhania le jayenge'],
    concept: 'Business Management — Empathy, Compliance & Brand Goodwill',
    prompt: 'CAMEO: Past midnight closing, a rain-soaked tourist in a black leather jacket bangs on the shutter begging for Disprin tablets for his fiancée! Joint action:',
    hint: 'Help safely within OTC rules—unforgettable service builds massive goodwill.',
    options: [
      { text: 'Sell authorized OTC tablets safely via service hatch with water', cashDelta: 420000, goodwillDelta: 0.45, correct: true },
      { text: 'Slam the shutter harder and yell for him to take the next train', cashDelta: -180000, goodwillDelta: -0.55, correct: false },
      { text: 'Demand $200 cash "after-hours bribe" for a $2 packet', cashDelta: -320000, goodwillDelta: -0.65, correct: false }
    ] },
  { id: 'L1-16', num: 16, level: 1, role: 'Manager', timer: 30, isRecurring: false, concept: 'International Economics — Import Tariffs',
    prompt: 'An 18% import tariff hits your top European energy drink. Local equivalent costs 22% less with identical ratings.',
    hint: 'Diversify shelf supply instead of eating a permanent tariff hit.',
    options: [
      { text: 'Keep limited imported stock at full price; push local alternative', cashDelta: 370000, goodwillDelta: 0.2, correct: true },
      { text: 'Absorb the entire 18% tariff quietly out of store margin', cashDelta: -310000, goodwillDelta: 0.05, correct: false },
      { text: 'Buy smuggled grey-market stock from an unverified van', cashDelta: -520000, goodwillDelta: -0.5, correct: false }
    ] },
  { id: 'L1-17', num: 17, level: 1, role: 'CEO', timer: 30, isRecurring: true, concept: 'Business Management — Early-Pay Working Capital [Recurring]',
    prompt: 'RECURRING: Wholesaler offers "2/10 net 30" (pre-calc ~37% annualized return for paying 20 days early). You hold ample idle cash.',
    hint: 'Earning ~37% annualized crushes idle checking interest.',
    options: [
      { text: 'Pay on day 10 to capture the 2% early-payment discount', cashDelta: 400000, goodwillDelta: 0.25, correct: true },
      { text: 'Wait until day 45 and risk supplier holdbacks', cashDelta: -290000, goodwillDelta: -0.2, correct: false },
      { text: 'Borrow on a 28% APR credit card to pay day 1', cashDelta: -260000, goodwillDelta: -0.05, correct: false }
    ] },
  { id: 'L1-18', num: 18, level: 1, role: 'Manager', timer: 30, isRecurring: true, concept: 'Public Economics — Externalities [Recurring]',
    prompt: 'RECURRING: Your noisy back-alley backup generator wakes up upstairs apartment tenants every Tuesday.',
    hint: 'Preventing neighbor backlash avoids fines and lease hostility.',
    options: [
      { text: 'Fit an acoustic baffle hood & schedule tests at 11 AM', cashDelta: 290000, goodwillDelta: 0.3, correct: true },
      { text: 'Ignore complaints because your lease allows equipment', cashDelta: -330000, goodwillDelta: -0.5, correct: false },
      { text: 'Disconnect the backup generator altogether', cashDelta: -410000, goodwillDelta: -0.1, correct: false }
    ] },
  { id: 'L1-19', num: 19, level: 1, role: 'CEO', timer: 60, isRecurring: false, concept: 'Probability & Statistics — Safety Stock (1σ)',
    prompt: 'Monsoon umbrella demand: mean = 100/wk, std dev = 20. Pre-calc 1σ buffer (120 units) cuts stockout risk from 50% to 16% at minimal storage cost.',
    hint: 'Use a balanced 1-sigma buffer (120 units) instead of extremes.',
    options: [
      { text: 'Stock 120 umbrellas (mean + 1σ buffer)', cashDelta: 480000, goodwillDelta: 0.2, correct: true },
      { text: 'Stock 60 umbrellas to avoid leftovers', cashDelta: -290000, goodwillDelta: -0.25, correct: false },
      { text: 'Stock 400 umbrellas tying up warehouse cash', cashDelta: -340000, goodwillDelta: 0, correct: false }
    ] },
  { id: 'L1-20', num: 20, level: 1, role: 'Manager', timer: 30, isRecurring: true, concept: 'Microeconomics 1 — Marginal Cost Pricing [Recurring]',
    prompt: 'RECURRING: At 9 PM, 40 fresh bakery loaves remain unsold. Bake cost is sunk; tomorrow they are unsellable.',
    hint: 'Recover any price above zero marginal disposal cost transparently.',
    options: [
      { text: 'Final-hour 40% clearance rack marked "Day-End Bake"', cashDelta: 320000, goodwillDelta: 0.25, correct: true },
      { text: 'Dump all 40 loaves in the alley bin to protect brand pride', cashDelta: -230000, goodwillDelta: -0.3, correct: false },
      { text: 'Re-bag them tomorrow labeled "Freshly Baked"', cashDelta: -450000, goodwillDelta: -0.65, correct: false }
    ] },

  // ---------- LEVEL 2: FINE-DINING RESTAURANT (20) ----------
  { id: 'L2-01', num: 21, level: 2, role: 'CEO', timer: 30, isRecurring: false, setsQualityFlag: true,
    concept: 'Intermediate Micro — Quality Signaling & Appliances',
    prompt: 'Opening kitchen build-out: Invest in commercial convection ovens & cold-chain storage, OR save cash with budget secondhand fryers?',
    hint: 'Equipment shortcuts carry hidden future consequences during kitchen inspections.',
    options: [
      { text: 'Invest in commercial convection ovens & cold-chain storage', cashDelta: 420000, goodwillDelta: 0.3, correct: true },
      { text: 'Cut costs with secondhand fryers & no blast chiller', cashDelta: -180000, goodwillDelta: -0.25, correct: false, triggersQualityCut: true },
      { text: 'Spend budget on gold bathroom faucets, zero kitchen upgrades', cashDelta: -360000, goodwillDelta: -0.35, correct: false, triggersQualityCut: true }
    ] },
  { id: 'L2-02', num: 22, level: 2, role: 'Manager', timer: 30, isRecurring: false, concept: 'Intermediate Micro — Asymmetric Information',
    prompt: 'Diners hesitate to spend $120/head at an unknown kitchen because they cannot verify hygiene or sourcing beforehand.',
    hint: 'Reduce uncertainty through visible proof rather than loud slogans.',
    options: [
      { text: 'Glass-walled open kitchen & printed local farm provenance', cashDelta: 440000, goodwillDelta: 0.25, correct: true },
      { text: 'Opaque black curtains & vague "World-Class Quality" banner', cashDelta: -240000, goodwillDelta: -0.25, correct: false },
      { text: 'Pay agencies to delete negative online reviews', cashDelta: -490000, goodwillDelta: -0.55, correct: false }
    ] },
  { id: 'L2-03', num: 23, level: 2, role: 'CEO', timer: 60, isRecurring: false, concept: 'Mathematics 1 — Nightly Contribution Margin',
    prompt: 'Tasting menu: Price $140, ingredients $42, gas/garnish $8 (pre-calc unit CM = $90). With 40 covers/night, total nightly CM?',
    hint: 'Multiply pre-calculated unit CM ($90) × 40 covers.',
    options: [
      { text: '$2,800', cashDelta: -260000, goodwillDelta: 0, correct: false },
      { text: '$3,600', cashDelta: 560000, goodwillDelta: 0.2, correct: true },
      { text: '$5,600', cashDelta: -280000, goodwillDelta: 0, correct: false }
    ] },
  { id: 'L2-04', num: 24, level: 2, role: 'Manager', timer: 30, isRecurring: false, concept: 'Business Management — Capacity & Service Buffering',
    prompt: 'Friday bookings surge. Overbooking 30% guarantees full tables after no-shows, but risks 45-minute waits for confirmed guests.',
    hint: 'Card holds cut no-shows without alienating confirmed diners.',
    options: [
      { text: 'Require $25/seat card hold + realistic 10-min seating buffer', cashDelta: 410000, goodwillDelta: 0.25, correct: true },
      { text: 'Overbook 30% blindly & turn confirmed tables away', cashDelta: -360000, goodwillDelta: -0.55, correct: false },
      { text: 'Cancel reservations altogether—walk-ins only for fine dining', cashDelta: -290000, goodwillDelta: -0.25, correct: false }
    ] },
  { id: 'L2-05', num: 25, level: 2, role: 'BOTH', timer: 45, isRecurring: false, isCameo: true,
    cameoAnswers: ['ratatouille'],
    concept: 'Intermediate Micro — Authentic Value vs. Hype Signaling',
    prompt: 'CAMEO: A towering, gaunt food critic with razor cheekbones sits silently at Table 4 and demands "Give me perspective." Joint dish call:',
    hint: 'Authentic craft executed perfectly beats theatrical gimmicks.',
    options: [
      { text: 'Serve a meticulously crafted, soulful classic perfected by the chef', cashDelta: 620000, goodwillDelta: 0.45, correct: true },
      { text: 'Spray dry-ice truffle foam onto an undercooked steak for drama', cashDelta: -420000, goodwillDelta: -0.45, correct: false },
      { text: 'Slip an envelope of cash under his napkin before dessert', cashDelta: -680000, goodwillDelta: -0.8, correct: false }
    ] },
  { id: 'L2-06', num: 26, level: 2, role: 'CEO', timer: 30, isRecurring: true, concept: 'Microeconomics 1 — Price Discrimination [Recurring]',
    prompt: 'RECURRING: Tables sit 70% empty between 5:00–6:30 PM while 8:00 PM has a waitlist.',
    hint: 'Segment demand by time slot without cannibalizing prime dinner rates.',
    options: [
      { text: 'Launch a 5 PM 3-course Sunset Pre-Fixe for early diners', cashDelta: 450000, goodwillDelta: 0.25, correct: true },
      { text: 'Slash prime 8 PM prices 40% to match slow hours', cashDelta: -380000, goodwillDelta: 0, correct: false },
      { text: 'Charge a $40 empty-table penalty on 5 PM walk-ins', cashDelta: -290000, goodwillDelta: -0.4, correct: false }
    ] },
  { id: 'L2-07', num: 27, level: 2, role: 'Manager', timer: 30, isRecurring: false, concept: 'Intermediate Micro — Game Theory (Nash)',
    prompt: 'A rival across the square slashes tasting menus by 30%. Matching drags both restaurants below break-even.',
    hint: 'Avoid destructive price-war equilibria—differentiate on value.',
    options: [
      { text: 'Hold menu price & add complimentary sommelier-paired amuse-bouche', cashDelta: 430000, goodwillDelta: 0.25, correct: true },
      { text: 'Undercut them by 45% to "punish" their move', cashDelta: -510000, goodwillDelta: -0.1, correct: false },
      { text: 'Spread anonymous rumors about their kitchen online', cashDelta: -620000, goodwillDelta: -0.7, correct: false }
    ] },
  { id: 'L2-08', num: 28, level: 2, role: 'CEO', timer: 30, isRecurring: false, concept: 'Business Management — Marketing ROI & Credibility',
    prompt: 'Marketing budget of $150k: flash-viral prank influencer vs. respected regional culinary magazine & tasting night.',
    hint: 'Match channel credibility to fine-dining clientele.',
    options: [
      { text: 'Host regional food editors & verified local culinary guide review', cashDelta: 440000, goodwillDelta: 0.25, correct: true },
      { text: 'Pay a prank influencer to stage a fake kitchen fight', cashDelta: -380000, goodwillDelta: -0.45, correct: false },
      { text: 'Shove 20,000 glossy flyers onto parked car windshields', cashDelta: -260000, goodwillDelta: -0.25, correct: false }
    ] },
  { id: 'L2-09', num: 29, level: 2, role: 'Manager', timer: 30, isRecurring: true, setsQualityFlag: true,
    concept: 'Business Management — Ingredient Quality & Par Levels [Recurring]',
    prompt: 'RECURRING: Dry-aged ribeye & produce trims create 18% kitchen waste mid-week. Choose your sourcing/prep fix (hidden future impact!).',
    hint: 'Tie fresh prep to bookings—never swap to cheap frozen suppliers or re-freeze meat.',
    options: [
      { text: 'Forecast fresh prep from booking book & craft jus from trims', cashDelta: 390000, goodwillDelta: 0.25, correct: true },
      { text: 'Switch to cheap pre-frozen boxed steaks to stop waste', cashDelta: -220000, goodwillDelta: -0.25, correct: false, triggersQualityCut: true },
      { text: 'Refreeze thawed ribeye twice to hide excess ordering', cashDelta: -480000, goodwillDelta: -0.55, correct: false, triggersQualityCut: true }
    ] },
  { id: 'L2-10', num: 30, level: 2, role: 'CEO', timer: 30, isRecurring: false, concept: 'Intermediate Micro — Choice Under Uncertainty',
    prompt: 'White truffle harvest looks volatile: lock 60% of supply on a fixed forward contract vs. 100% gamble on spot market surges.',
    hint: 'Hedge core inputs partially to protect menu margins.',
    options: [
      { text: 'Hedge 60% via fixed forward contract; source 40% spot flexibility', cashDelta: 430000, goodwillDelta: 0.2, correct: true },
      { text: 'Bet 100% on spot auctions during peak holiday week', cashDelta: -340000, goodwillDelta: -0.1, correct: false },
      { text: 'Swap in synthetic truffle oil without updating the menu', cashDelta: -490000, goodwillDelta: -0.6, correct: false }
    ] },
  { id: 'L2-11', num: 31, level: 2, role: 'Manager', timer: 30, isRecurring: true, concept: 'Microeconomics 1 — Price Elasticity [Recurring]',
    prompt: 'RECURRING: Vintage wine carries inelastic prestige demand; house filtered water triggers backlash if overpriced.',
    hint: 'Protect margin on cellar bottles; keep basics hospitable.',
    options: [
      { text: 'Maintain cellar wine markups; keep filtered sparkling water complimentary', cashDelta: 410000, goodwillDelta: 0.3, correct: true },
      { text: 'Charge $18 for tap water and zero markup on vintage Bordeaux', cashDelta: -360000, goodwillDelta: -0.5, correct: false },
      { text: 'Drop wine service entirely to simplify dishwashing', cashDelta: -310000, goodwillDelta: -0.25, correct: false }
    ] },
  { id: 'L2-12', num: 32, level: 2, role: 'CEO', timer: 30, isRecurring: false, concept: 'Public Economics — Tax Incidence',
    prompt: 'City enacts a 10% dining luxury tax. High-end demand is relatively inelastic compared to supply.',
    hint: 'Inelastic buyers absorb most of a transparent tax cleanly.',
    options: [
      { text: 'Pass 7% transparently on menu while absorbing 3% via efficiency', cashDelta: 420000, goodwillDelta: 0.2, correct: true },
      { text: 'Absorb the entire 10% permanently at zero menu adjustment', cashDelta: -440000, goodwillDelta: 0.05, correct: false },
      { text: 'Add a hidden 22% "tax + admin" fee only after cards swipe', cashDelta: -460000, goodwillDelta: -0.65, correct: false }
    ] },
  { id: 'L2-13', num: 33, level: 2, role: 'BOTH', timer: 45, isRecurring: false, isCameo: true, qualityLock: true,
    cameoAnswers: ['kitchen nightmares', 'gordon ramsay', 'hells kitchen', 'hell\'s kitchen', 'masterchef'],
    concept: 'Intermediate Micro — Quality Lock & Reputation Risk',
    prompt: 'CAMEO: Gordon Ramsay & Sankha Ghosh storm straight into your kitchen mid-service demanding fresh signature plates NOW! (Locked if you skimped in #21 or #29!)',
    hint: 'Teams that invested in proper ovens & fresh sourcing pass cleanly; skimmers get quality-locked.',
    options: [
      { text: 'Cook signature dish fresh from cold-chain farm stock on new ovens', cashDelta: 650000, goodwillDelta: 0.45, correct: true },
      { text: 'Blame the line cooks on camera & refuse to pause service', cashDelta: -580000, goodwillDelta: -0.55, correct: false },
      { text: 'QUALITY LOCKED: Forced to microwave frozen backup trays!', cashDelta: -850000, goodwillDelta: -0.75, correct: false, isLockedFallback: true }
    ] },
  { id: 'L2-14', num: 34, level: 2, role: 'Manager', timer: 30, isRecurring: false, concept: 'Business Management — HR Incentives & Retention',
    prompt: 'Sous-chefs are quitting because servers earn triple in tips while back-of-house runs intense heat.',
    hint: 'Shared tip-pooling aligns front and back of house quality.',
    options: [
      { text: 'Transparent tip-pool sharing across kitchen & floor + bonus KPI', cashDelta: 430000, goodwillDelta: 0.25, correct: true },
      { text: 'Tell chefs to "be grateful for base pay" and change nothing', cashDelta: -360000, goodwillDelta: -0.3, correct: false },
      { text: 'Dock server wages arbitrarily with zero policy clarity', cashDelta: -310000, goodwillDelta: -0.35, correct: false }
    ] },
  { id: 'L2-15', num: 35, level: 2, role: 'CEO', timer: 60, isRecurring: false, concept: 'Probability & Statistics — RevPASH Optimization',
    prompt: 'Pre-calculated RevPASH/hr: Layout A = $58/seat, Layout B (mix of 2-tops & 4-tops) = $72/seat, Layout C (all 8-tops) = $49/seat.',
    hint: 'Pick the configuration with the highest Revenue Per Available Seat Hour.',
    options: [
      { text: 'Layout A ($58/seat)', cashDelta: -140000, goodwillDelta: 0, correct: false },
      { text: 'Layout B ($72/seat flexible 2-top / 4-top mix)', cashDelta: 560000, goodwillDelta: 0.2, correct: true },
      { text: 'Layout C ($49/seat all banquet tables)', cashDelta: -310000, goodwillDelta: -0.1, correct: false }
    ] },
  { id: 'L2-16', num: 36, level: 2, role: 'Manager', timer: 30, isRecurring: true, concept: 'Intermediate Micro — Asymmetric Info [Recurring]',
    prompt: 'RECURRING: A guest reports a severe tree-nut allergy on a dish whose glaze contains trace almond oil.',
    hint: 'Full allergen transparency and separate prep protect life and brand trust.',
    options: [
      { text: 'Full allergen matrix check & dedicated nut-free prep station', cashDelta: 380000, goodwillDelta: 0.3, correct: true },
      { text: 'Scrape off visible garnish and serve the same pan', cashDelta: -720000, goodwillDelta: -0.85, correct: false },
      { text: 'Tell the guest to pick around the sauce themselves', cashDelta: -410000, goodwillDelta: -0.6, correct: false }
    ] },
  { id: 'L2-17', num: 37, level: 2, role: 'CEO', timer: 30, isRecurring: true, concept: 'International Economics — Tariffs & FX [Recurring]',
    prompt: 'RECURRING: Imported Champagne jumps 25% due to tariff + Euro surge. Regional traditional-method sparkling scores 92/100 blind.',
    hint: 'Offer honest high-quality substitutes instead of disguising origins.',
    options: [
      { text: 'Feature curated regional sparkling alongside reserve Champagne', cashDelta: 420000, goodwillDelta: 0.2, correct: true },
      { text: 'Refill empty French bottles with cheap local fizz', cashDelta: -690000, goodwillDelta: -0.85, correct: false },
      { text: 'Keep pouring French house fizz at a net loss per glass', cashDelta: -360000, goodwillDelta: 0.05, correct: false }
    ] },
  { id: 'L2-18', num: 38, level: 2, role: 'BOTH', timer: 45, isRecurring: false, isCameo: true,
    cameoAnswers: ['thor'],
    concept: 'Business Management — Breakage Recovery & Hospitality',
    prompt: 'CAMEO: A towering bearded customer in a red cloak slams his mug down shouting "ANOTHER!" shattering crystal glassware across the bar! Joint call:',
    hint: 'Serve warmly while calmly adding a breakage-replacement fee to his bill.',
    options: [
      { text: 'Serve another drink and add a glass-replacement surcharge to his bill', cashDelta: 560000, goodwillDelta: 0.4, correct: true },
      { text: 'Eat the breakage cost silently and smile nervously', cashDelta: -210000, goodwillDelta: 0.05, correct: false },
      { text: 'Try to tackle him across the bar counter yourself', cashDelta: -640000, goodwillDelta: -0.5, correct: false }
    ] },
  { id: 'L2-19', num: 39, level: 2, role: 'Manager', timer: 30, isRecurring: true, concept: 'Public Economics — Externalities [Recurring]',
    prompt: 'RECURRING: Neighboring apartments complain of kitchen exhaust grease & rooftop jazz volume past 11 PM.',
    hint: 'Fix filtration and acoustics before city licensing steps in.',
    options: [
      { text: 'Install carbon scrubbers, grease trap & acoustic terrace panels', cashDelta: 370000, goodwillDelta: 0.3, correct: true },
      { text: 'Crank the speakers louder to drown out complaints', cashDelta: -440000, goodwillDelta: -0.65, correct: false },
      { text: 'Dump fryer oil down the sidewalk storm drain at midnight', cashDelta: -620000, goodwillDelta: -0.75, correct: false }
    ] },
  { id: 'L2-20', num: 40, level: 2, role: 'CEO', timer: 30, isRecurring: true, concept: 'Game Theory — Platform Lock-In [Recurring]',
    prompt: 'RECURRING: A delivery app offers homepage placement for a 2-year exclusive contract at a 30% commission cut.',
    hint: 'Single-channel exclusivity destroys fine-dining margins and bargaining power.',
    options: [
      { text: 'Reject exclusivity; run direct web takeout + non-exclusive pickup', cashDelta: 460000, goodwillDelta: 0.25, correct: true },
      { text: 'Sign 2-year 30% exclusive lock-in on full fine-dining menu', cashDelta: -480000, goodwillDelta: -0.15, correct: false },
      { text: 'List dishes at double price only on the app with fake names', cashDelta: -310000, goodwillDelta: -0.4, correct: false }
    ] },

  // ---------- LEVEL 3: LUXURY HOTEL & RESORT (19) ----------
  { id: 'L3-01', num: 41, level: 3, role: 'CEO', timer: 30, isRecurring: false, concept: 'International Economics — Exchange Rate Risk & BoP',
    prompt: 'European tour operators book 40% of next quarter’s suites in Euros payable in 90 days. FX volatility is widening.',
    hint: 'Hedge core receivables forward instead of gambling on currency swings.',
    options: [
      { text: 'Forward-hedge 75% of EUR receivables at known local conversion', cashDelta: 640000, goodwillDelta: 0.2, correct: true },
      { text: 'Leave 100% unhedged hoping the Euro rallies', cashDelta: -480000, goodwillDelta: 0, correct: false },
      { text: 'Cancel European bookings and rely only on walk-in tourists', cashDelta: -590000, goodwillDelta: -0.35, correct: false }
    ] },
  { id: 'L3-02', num: 42, level: 3, role: 'Manager', timer: 30, isRecurring: false, concept: 'Public Economics — Debt Sustainability',
    prompt: 'Financing the new spa wing in a rising-rate cycle: fixed green bond (5.8%) vs. uncapped floating bank revolver (5.4% + hikes).',
    hint: 'Match long-life assets with predictable fixed-rate debt.',
    options: [
      { text: 'Issue fixed-rate 5.8% green bond matching long asset life', cashDelta: 620000, goodwillDelta: 0.3, correct: true },
      { text: 'Borrow short-term uncapped floating debt for a 15-yr wing', cashDelta: -540000, goodwillDelta: -0.1, correct: false },
      { text: 'Raid employee pension reserve quietly to skip borrowing', cashDelta: -980000, goodwillDelta: -0.8, correct: false }
    ] },
  { id: 'L3-03', num: 43, level: 3, role: 'CEO', timer: 60, isRecurring: false, concept: 'Mathematics 1 — Net Present Value (NPV)',
    prompt: 'Penthouse remodel costs $4.0M upfront. Pre-calculated Present Value of 5-year incremental cash flows = $4.6M. What is NPV?',
    hint: 'NPV = PV of inflows ($4.6M) minus initial cost ($4.0M).',
    options: [
      { text: '+$600,000 (Accept project)', cashDelta: 740000, goodwillDelta: 0.2, correct: true },
      { text: '-$600,000 (Reject project)', cashDelta: -420000, goodwillDelta: -0.05, correct: false },
      { text: '$8.6M (Accept project)', cashDelta: -460000, goodwillDelta: 0, correct: false }
    ] },
  { id: 'L3-04', num: 44, level: 3, role: 'Manager', timer: 30, isRecurring: true, concept: 'Intermediate Micro — Quality Signaling [Recurring]',
    prompt: 'RECURRING: Five-star auditors grade linen consistency, concierge response time, and discreet housekeeping.',
    hint: 'Consistent micro-standards defend luxury pricing power.',
    options: [
      { text: 'Standardize butler SLA + 600-TC linen replacement cycle', cashDelta: 560000, goodwillDelta: 0.35, correct: true },
      { text: 'Cut housekeeping staffing 40% during diplomatic summits', cashDelta: -580000, goodwillDelta: -0.6, correct: false },
      { text: 'Display a "6-Star" plaque bought online without upgrades', cashDelta: -450000, goodwillDelta: -0.45, correct: false }
    ] },
  { id: 'L3-05', num: 45, level: 3, role: 'BOTH', timer: 45, isRecurring: false, isCameo: true,
    cameoAnswers: ['home alone 2', 'home alone', 'lost in new york'],
    concept: 'Business Management — KYC Verification & Fraud Liability',
    prompt: 'CAMEO: A sharp 10-year-old boy checks in alone using his dad’s gold credit card, insisting his father is in a meeting upstairs! Joint call:',
    hint: 'Verify cardholder authorization politely—neither blindly approve nor humiliate.',
    options: [
      { text: 'Welcome him to the lounge while verifying cardholder ID & consent', cashDelta: 680000, goodwillDelta: 0.45, correct: true },
      { text: 'Hand over penthouse suite keys immediately with zero verification', cashDelta: -720000, goodwillDelta: -0.35, correct: false },
      { text: 'Chase him out through the lobby shouting "thief!"', cashDelta: -490000, goodwillDelta: -0.65, correct: false }
    ] },
  { id: 'L3-06', num: 46, level: 3, role: 'CEO', timer: 30, isRecurring: false, concept: 'International Economics — FDI & Risk Sharing',
    prompt: 'Expanding to an overseas harbor: co-invest JV with reputable local REIT vs. 100% debt-funded solo build.',
    hint: 'Shared equity reduces sovereign/permit risk and debt strain.',
    options: [
      { text: 'Form a 55/45 Joint Venture with local REIT sharing FX & permit risk', cashDelta: 690000, goodwillDelta: 0.25, correct: true },
      { text: 'Take 100% uncollateralized debt solo in unfamiliar regulation', cashDelta: -680000, goodwillDelta: -0.1, correct: false },
      { text: 'Bribe municipal officials under the table to skip permits', cashDelta: -1150000, goodwillDelta: -0.9, correct: false }
    ] },
  { id: 'L3-07', num: 47, level: 3, role: 'Manager', timer: 30, isRecurring: true, concept: 'Microeconomics 1 — Dynamic Pricing [Recurring]',
    prompt: 'RECURRING: Formula-1 weekend sells out the city. Last 12 suites attract global bidders.',
    hint: 'Price unsold inventory dynamically while honoring existing confirmed rates.',
    options: [
      { text: 'Dynamic surge on unsold inventory; honor all confirmed loyalty rates', cashDelta: 640000, goodwillDelta: 0.25, correct: true },
      { text: 'Cancel confirmed regular guests to resell their suites 5x higher', cashDelta: -780000, goodwillDelta: -0.8, correct: false },
      { text: 'Cap last suites at 50% off regular Tuesday rate', cashDelta: -520000, goodwillDelta: 0.05, correct: false }
    ] },
  { id: 'L3-08', num: 48, level: 3, role: 'CEO', timer: 30, isRecurring: false, concept: 'International Economics — Comparative Advantage',
    prompt: 'Your hillside botanical farm costs $900k/yr; specialist exporters supply equal certified oils for $380k/yr.',
    hint: 'Focus capital where your luxury brand holds comparative advantage.',
    options: [
      { text: 'Outsource botanicals to specialist; invest $520k saved in guest tech', cashDelta: 650000, goodwillDelta: 0.25, correct: true },
      { text: 'Keep running the $900k farm purely to say "we grow it"', cashDelta: -490000, goodwillDelta: 0.05, correct: false },
      { text: 'Cut spa treatments entirely despite high booking margins', cashDelta: -540000, goodwillDelta: -0.35, correct: false }
    ] },
  { id: 'L3-09', num: 49, level: 3, role: 'Manager', timer: 30, isRecurring: true, concept: 'Game Theory — Fee Transparency [Recurring]',
    prompt: 'RECURRING: Rival 5-star drops its $75 daily "resort fee" to zero in a headline ad campaign.',
    hint: 'Eliminate sneaky fees and compete on transparent all-in value.',
    options: [
      { text: 'Abolish hidden resort fee & include transparent spa/breakfast credits', cashDelta: 590000, goodwillDelta: 0.35, correct: true },
      { text: 'Double the hidden resort fee quietly at checkout desk', cashDelta: -640000, goodwillDelta: -0.7, correct: false },
      { text: 'Add a mandatory $40 "elevator usage fee" instead', cashDelta: -560000, goodwillDelta: -0.65, correct: false }
    ] },
  { id: 'L3-10', num: 50, level: 3, role: 'CEO', timer: 60, isRecurring: false, concept: 'Probability & Statistics — Occupancy EV',
    prompt: 'Contract A: Guaranteed 80% corporate block = $4.0M. Contract B (spot): 50% chance $5.2M, 50% chance $2.0M (pre-calc EV = $3.6M).',
    hint: 'Contract A dominates on both expected value ($4.0M vs $3.6M) and lower risk.',
    options: [
      { text: 'Lock Contract A ($4.0M guaranteed, zero variance)', cashDelta: 720000, goodwillDelta: 0.2, correct: true },
      { text: 'Gamble on Contract B (EV = $3.6M)', cashDelta: -480000, goodwillDelta: -0.05, correct: false },
      { text: 'Hold half the block unbooked with no sales outreach', cashDelta: -540000, goodwillDelta: -0.1, correct: false }
    ] },
  { id: 'L3-11', num: 51, level: 3, role: 'Manager', timer: 30, isRecurring: true, concept: 'Public Economics — Tax Incidence [Recurring]',
    prompt: 'RECURRING: Tourism board hikes municipal bed occupancy tax by 6% earmarked for harbor cleanup.',
    hint: 'Itemize statutory levies cleanly at checkout.',
    options: [
      { text: 'Itemize statutory 6% clearly on booking checkout & highlight harbor fund', cashDelta: 540000, goodwillDelta: 0.25, correct: true },
      { text: 'Refuse to remit collected municipal tax to boost cash flow', cashDelta: -920000, goodwillDelta: -0.75, correct: false },
      { text: 'Hide tax inside a bloated 18% "City Admin Fee"', cashDelta: -510000, goodwillDelta: -0.5, correct: false }
    ] },
  { id: 'L3-12', num: 52, level: 3, role: 'CEO', timer: 30, isRecurring: false, concept: 'Public Economics — Public Goods & Free-Riders',
    prompt: 'City asks 3 waterfront hotels to co-fund coastal promenade lighting (a non-excludable public good).',
    hint: 'Binding cost-sharing eliminates free-riding while raising area value.',
    options: [
      { text: 'Co-fund under binding city-and-hotel tripartite cost-share contract', cashDelta: 580000, goodwillDelta: 0.35, correct: true },
      { text: 'Refuse participation completely even if promenade goes dark', cashDelta: -490000, goodwillDelta: -0.4, correct: false },
      { text: 'Pay 100% unilaterally with zero city maintenance guarantee', cashDelta: -420000, goodwillDelta: 0.1, correct: false }
    ] },
  { id: 'L3-13', num: 53, level: 3, role: 'BOTH', timer: 45, isRecurring: false, isCameo: true,
    cameoAnswers: ['kajol', 'sidharth malhotra', 'k3g', 'my name is khan', 'student of the year', 'shershaah', 'kabhi khushi kabhie gham'],
    concept: 'Business Management — Confirmed-Guest Goodwill vs. Buyout',
    prompt: 'CAMEO: Kajol & Sidharth Malhotra arrive with a 60-person film crew demanding the entire main floor NOW—forcing confirmed guests to relocate! Joint call:',
    hint: 'Bumping confirmed paying guests sparks mutiny; protect core reputation.',
    options: [
      { text: 'Politely decline moving existing guests; offer off-peak terrace slot', cashDelta: 650000, goodwillDelta: 0.45, correct: true },
      { text: 'Accommodate film crew & force existing guests out to another hotel', cashDelta: -420000, goodwillDelta: -0.75, correct: false },
      { text: 'Charge the crew triple while double-booking rooms secretly', cashDelta: -690000, goodwillDelta: -0.8, correct: false }
    ] },
  { id: 'L3-14', num: 54, level: 3, role: 'Manager', timer: 30, isRecurring: true, concept: 'Intermediate Micro — Asymmetric Info [Recurring]',
    prompt: 'RECURRING: Corporate ESG buyers demand third-party proof of low-carbon operations before signing a 3-year retreat contract.',
    hint: 'Independent audits beat unverified PDF sustainability claims.',
    options: [
      { text: 'Commission accredited independent energy & waste certification audit', cashDelta: 610000, goodwillDelta: 0.3, correct: true },
      { text: 'Slap a green-leaf graphic onto your PDF brochure with no data', cashDelta: -540000, goodwillDelta: -0.5, correct: false },
      { text: 'Decline corporate ESG bids entirely', cashDelta: -470000, goodwillDelta: -0.15, correct: false }
    ] },
  { id: 'L3-15', num: 55, level: 3, role: 'CEO', timer: 30, isRecurring: true, concept: 'International Economics — Trade Barriers [Recurring]',
    prompt: 'RECURRING: Port quota delays Italian lobby marble 8 weeks. Certified domestic granite ships in 5 days at 30% lower cost.',
    hint: 'Use quality domestic substitutes instead of costly air-freight panics.',
    options: [
      { text: 'Switch lobby spec to certified domestic granite & open on schedule', cashDelta: 630000, goodwillDelta: 0.2, correct: true },
      { text: 'Charter cargo jets to air-freight 20 tons of marble from Milan', cashDelta: -820000, goodwillDelta: 0, correct: false },
      { text: 'Leave bare plywood floors through peak tourist season', cashDelta: -610000, goodwillDelta: -0.55, correct: false }
    ] },
  { id: 'L3-16', num: 56, level: 3, role: 'Manager', timer: 30, isRecurring: true, concept: 'Business Management — Service Recovery [Recurring]',
    prompt: 'RECURRING: Peak festival night leaves you 2 suites short due to an emergency plumbing repair.',
    hint: 'Generous partner upgrade + transport prevents viral negative reviews.',
    options: [
      { text: 'Walk 2 guests to sister 5-star free + chauffeur & return voucher', cashDelta: 560000, goodwillDelta: 0.3, correct: true },
      { text: 'Hand them cots in the banquet hallway at full rack rate', cashDelta: -720000, goodwillDelta: -0.8, correct: false },
      { text: 'Lock front desk until morning and stop answering calls', cashDelta: -840000, goodwillDelta: -0.85, correct: false }
    ] },
  { id: 'L3-17', num: 57, level: 3, role: 'CEO', timer: 60, isRecurring: false, concept: 'Mathematics 1 — Weighted Avg Cost of Capital (WACC)',
    prompt: 'Capital mix: 60% debt @ 6% after-tax (pre-calc 3.6%) + 40% equity @ 11% (pre-calc 4.4%). Blended WACC hurdle rate?',
    hint: 'Sum the two pre-calculated components: 3.6% + 4.4%.',
    options: [
      { text: '8.5%', cashDelta: -360000, goodwillDelta: 0, correct: false },
      { text: '8.0%', cashDelta: 740000, goodwillDelta: 0.2, correct: true },
      { text: '7.2%', cashDelta: -390000, goodwillDelta: 0, correct: false }
    ] },
  { id: 'L3-18', num: 58, level: 3, role: 'Manager', timer: 30, isRecurring: true, concept: 'Public Economics — Externalities [Recurring]',
    prompt: 'RECURRING: Coastal water stress & peak grid tariffs threaten operating cost and city goodwill.',
    hint: 'Solar microgrids + greywater recycling lower long-term cost & impact.',
    options: [
      { text: 'Install rooftop solar microgrid + closed-loop greywater irrigation', cashDelta: 620000, goodwillDelta: 0.35, correct: true },
      { text: 'Run unfiltered diesel turbines 24/7 next to the beach', cashDelta: -660000, goodwillDelta: -0.7, correct: false },
      { text: 'Drain freshwater pools nightly into city storm gutters', cashDelta: -580000, goodwillDelta: -0.65, correct: false }
    ] },
  { id: 'L3-19', num: 59, level: 3, role: 'CEO', timer: 30, isRecurring: true, concept: 'Business Management — Capital Allocation Finale [Recurring]',
    prompt: 'RECURRING: Championship closing board vote: allocate surplus cash from a record year.',
    hint: 'Durable empires balance modest shareholder dividends with resilient reserves.',
    options: [
      { text: 'Split 60% into crisis & expansion reserve, 40% disciplined dividend', cashDelta: 700000, goodwillDelta: 0.25, correct: true },
      { text: 'Pay out 100% cash + borrow more purely for headline hype', cashDelta: -690000, goodwillDelta: -0.25, correct: false },
      { text: 'Move surplus cash into volatile meme coins under personal name', cashDelta: -1050000, goodwillDelta: -0.85, correct: false }
    ] }
];

// ================= GAME STATE =================
let state = createInitialState();

function createInitialState() {
  return {
    phase: 'lobby', // lobby | foundation | active | emergency | round_result | debrief | final
    level: 1,
    decisionCursor: -1,
    activeItem: null,
    roundStartedAt: null,
    roundEndsAt: null,
    roundTimerHandle: null,
    maxTeams: null, // null = unlimited; host can configure live
    teams: {}, // teamKey -> team object
    sessions: {}, // sessionToken -> { teamKey, role }
    submissions: {}, // teamKey -> { CEO?: {...}, Manager?: {...} }
    hintsUsed: {}, // teamKey -> true (charged once per team per round)
    antiCheatLogs: [],
    ticker: [
      'LIVE: Business Empire Championship — Market Ledger Desk Online',
      'TEAMS: Pair up as CEO + Manager — Roles lock permanently for all 3 levels',
      'FOUNDATIONS: Scratch ($10M, 0.0★, 1.0x penalty) OR Established ($6.5M, 4.0★, 1.5x penalty)',
      'RULES: Hint costs $50,000 | Skip costs $300,000 | Fullscreen anti-cheat enforced!'
    ],
    debriefPayload: null,
    finalStandings: null
  };
}

function getLevelDecisions(lvl) {
  return DECISIONS.filter((d) => d.level === lvl);
}

function teamKeyFromName(name) {
  return String(name || '').trim().toLowerCase().replace(/\s+/g, ' ').slice(0, 32);
}

function pushTicker(msg) {
  state.ticker.unshift(msg);
  state.ticker = state.ticker.slice(0, 14);
  io.emit('ticker:update', { items: state.ticker });
}

function getGoodwillBonus(avgStars) {
  const s = Number(Number(avgStars || 0).toFixed(2));
  if (s >= 4.5) return 2000000;
  if (s >= 4.0) return 1500000;
  if (s >= 3.5) return 1000000;
  return 0;
}

function sortStandings(a, b) {
  if (a.disqualified !== b.disqualified) return a.disqualified ? 1 : -1;
  return b.projectedScore - a.projectedScore;
}

function computeTeamSummary(t) {
  const levelsPlayed = Object.keys(t.levels).map(Number);
  const avgNetWorth = levelsPlayed.length
    ? Math.round(levelsPlayed.reduce((s, l) => s + t.levels[l].cash, 0) / levelsPlayed.length)
    : 0;
  const avgGoodwill = levelsPlayed.length
    ? Number((levelsPlayed.reduce((s, l) => s + t.levels[l].goodwill, 0) / levelsPlayed.length).toFixed(2))
    : 0;
  const bonus = t.disqualified ? 0 : getGoodwillBonus(avgGoodwill);
  const curLvl = t.levels[state.level];
  return {
    teamKey: t.teamKey,
    teamName: t.name,
    ceoConnected: !!t.members.CEO?.connected,
    managerConnected: !!t.members.Manager?.connected,
    ceoPresent: !!t.members.CEO,
    managerPresent: !!t.members.Manager,
    foundation: curLvl?.foundation || null,
    currentCash: curLvl?.cash ?? 0,
    currentGoodwill: curLvl?.goodwill ?? 0,
    avgNetWorth,
    avgGoodwill,
    goodwillBonus: bonus,
    projectedScore: t.disqualified ? 0 : avgNetWorth + bonus,
    mistakes: t.mistakes,
    recurringMistakes: t.recurringMistakes,
    cheatAlerts: t.cheatAlerts,
    totalFines: t.totalFines,
    disqualified: !!t.disqualified,
    disqualifyReason: t.disqualifyReason || '',
    kitchenQualityCut: !!t.kitchenQualityCut,
    submitted: isTeamSubmitted(t)
  };
}

function isTeamSubmitted(t) {
  if (t.disqualified || !state.activeItem) return false;
  const sub = state.submissions[t.teamKey] || {};
  if (state.activeItem.role === 'CEO') return !!sub.CEO;
  if (state.activeItem.role === 'Manager') return !!sub.Manager;
  const needCEO = !!t.members.CEO;
  const needMgr = !!t.members.Manager;
  if (!needCEO && !needMgr) return false;
  return (!needCEO || !!sub.CEO) && (!needMgr || !!sub.Manager);
}

function sanitizeActiveForPlayer(item, team) {
  if (!item) return null;
  const locked = !!(item.qualityLock && team?.kitchenQualityCut);
  return {
    id: item.id,
    num: item.num || null,
    level: item.level,
    title: item.title || `Decision #${item.num}`,
    role: item.role,
    timer: item.timer,
    isRecurring: !!item.isRecurring,
    isCameo: !!item.isCameo,
    isEmergency: !!item.isEmergency,
    qualityLocked: locked,
    prompt: locked
      ? `${item.prompt}\n\n[QUALITY LOCK ACTIVE] Because you cut kitchen equipment/ingredients earlier, fresh prep is disabled—you must face the frozen-food fallout.`
      : item.prompt,
    options: item.options.map((o, idx) => ({
      index: idx,
      text: o.text,
      disabled: locked ? !o.isLockedFallback : !!o.isLockedFallback
    }))
  };
}

function buildPublicState() {
  const teams = Object.values(state.teams)
    .map(computeTeamSummary)
    .sort(sortStandings);
  const resolvedPhase = ['round_result', 'debrief', 'final'].includes(state.phase);
  return {
    phase: state.phase,
    level: state.level,
    levelMeta: LEVEL_META[state.level],
    decisionCursor: state.decisionCursor,
    totalInLevel: getLevelDecisions(state.level).length,
    maxTeams: state.maxTeams,
    hintCost: HINT_COST,
    skipPenalty: SKIP_PENALTY,
    activeItem: state.activeItem
      ? {
          id: state.activeItem.id,
          num: state.activeItem.num || null,
          title: state.activeItem.title || `Decision #${state.activeItem.num}`,
          role: state.activeItem.role,
          timer: state.activeItem.timer,
          isRecurring: !!state.activeItem.isRecurring,
          isCameo: !!state.activeItem.isCameo,
          isEmergency: !!state.activeItem.isEmergency,
          prompt: state.activeItem.prompt,
          concept: resolvedPhase ? state.activeItem.concept : 'Hidden until resolved'
        }
      : null,
    roundEndsAt: state.roundEndsAt,
    teams,
    antiCheatLogs: state.antiCheatLogs.slice(0, 20),
    ticker: state.ticker,
    debriefPayload: state.debriefPayload,
    finalStandings: state.finalStandings
  };
}

function buildPlayerPayload(token) {
  const info = state.sessions[token];
  if (!info) return null;
  const t = state.teams[info.teamKey];
  if (!t) return null;
  const lvl = t.levels[state.level] || null;
  const sub = state.submissions[t.teamKey] || {};
  const partnerRole = info.role === 'CEO' ? 'Manager' : 'CEO';
  const hintUnlocked = !!state.hintsUsed[t.teamKey];
  return {
    sessionToken: token,
    teamName: t.name,
    role: info.role,
    phase: state.phase,
    level: state.level,
    levelName: LEVEL_META[state.level].name,
    foundation: lvl?.foundation || null,
    cash: lvl?.cash ?? 0,
    goodwill: lvl?.goodwill ?? 0,
    mistakes: t.mistakes,
    recurringMistakes: t.recurringMistakes,
    cheatAlerts: t.cheatAlerts,
    totalFines: t.totalFines,
    disqualified: !!t.disqualified,
    disqualifyReason: t.disqualifyReason || '',
    kitchenQualityCut: !!t.kitchenQualityCut,
    hintCost: HINT_COST,
    skipPenalty: SKIP_PENALTY,
    partnerConnected: !!t.members[partnerRole]?.connected,
    partnerSubmitted: !!sub[partnerRole],
    mySubmitted: !!sub[info.role],
    teamSubmitted: isTeamSubmitted(t),
    activeItem: sanitizeActiveForPlayer(state.activeItem, t),
    roundEndsAt: state.roundEndsAt,
    hintUsed: hintUnlocked,
    hintText: hintUnlocked && state.activeItem ? state.activeItem.hint : null,
    lastResult: t.lastResult || null,
    debriefPayload: state.phase === 'debrief' ? state.debriefPayload : null,
    finalStanding: state.phase === 'final' && state.finalStandings
      ? state.finalStandings.find((s) => s.teamKey === t.teamKey) || null
      : null
  };
}

function broadcastState() {
  io.emit('state:sync', buildPublicState());
  for (const [token, info] of Object.entries(state.sessions)) {
    const member = state.teams[info.teamKey]?.members?.[info.role];
    if (member?.socketId) {
      io.to(member.socketId).emit('player:session', buildPlayerPayload(token));
    }
  }
}

function clearRoundTimer() {
  if (state.roundTimerHandle) {
    clearTimeout(state.roundTimerHandle);
    state.roundTimerHandle = null;
  }
}

function ensureTeamLevel(t) {
  if (!t.levels[state.level]) {
    t.levels[state.level] = {
      foundation: 'scratch',
      cash: FOUNDATIONS.scratch.cash,
      goodwill: FOUNDATIONS.scratch.goodwillStart
    };
  }
}

function matchCameoGuess(guesses, answers) {
  return guesses.some((raw) => {
    const g = String(raw || '').toLowerCase().trim();
    if (g.length < 3) return false;
    return answers.some((ans) => g === ans || ans.includes(g) || g.includes(ans));
  });
}

function worstWrongOption(opts) {
  const wrongs = opts.filter((o) => !o.correct && !o.isLockedFallback);
  if (!wrongs.length) return opts[0];
  return wrongs.reduce((w, cur) => (cur.cashDelta < w.cashDelta ? cur : w), wrongs[0]);
}

function resolveActiveRound() {
  clearRoundTimer();
  const item = state.activeItem;
  if (!item || (state.phase !== 'active' && state.phase !== 'emergency')) return;

  io.emit('siren:play', { active: false });
  const teamOutcomes = [];
  let roundErrors = 0;
  let activeTeamCount = 0;

  for (const t of Object.values(state.teams)) {
    if (t.disqualified) continue;
    const lvl = t.levels[state.level];
    if (!lvl) continue;
    activeTeamCount++;

    const sub = state.submissions[t.teamKey] || {};
    const penaltyMult = FOUNDATIONS[lvl.foundation || 'scratch'].penaltyMult;
    const locked = !!(item.qualityLock && t.kitchenQualityCut);
    const fallbackOpt = item.options.find((o) => o.isLockedFallback);
    const correctOpt = item.options.find((o) => o.correct);
    const defaultWrong = worstWrongOption(item.options);

    let outcomeType = 'wrong'; // win | mismatch_half | skip | wrong | timeout | locked
    let cashDelta = 0;
    let gwDelta = 0;
    let cameoBonus = 0;
    let triggerQuality = false;

    if (locked && fallbackOpt) {
      outcomeType = 'locked';
      cashDelta = fallbackOpt.cashDelta;
      gwDelta = fallbackOpt.goodwillDelta;
    } else if (item.role !== 'BOTH') {
      const s = sub[item.role];
      if (!s) {
        outcomeType = 'timeout';
        cashDelta = defaultWrong.cashDelta;
        gwDelta = defaultWrong.goodwillDelta;
        triggerQuality = !!defaultWrong.triggersQualityCut;
      } else if (s.skipped) {
        outcomeType = 'skip';
        cashDelta = -SKIP_PENALTY;
        gwDelta = 0;
      } else {
        const chosen = item.options[s.optionIndex] || defaultWrong;
        triggerQuality = !!chosen.triggersQualityCut;
        if (chosen.correct) {
          outcomeType = 'win';
          cashDelta = chosen.cashDelta;
          gwDelta = chosen.goodwillDelta;
        } else {
          outcomeType = 'wrong';
          cashDelta = chosen.cashDelta;
          gwDelta = chosen.goodwillDelta;
        }
      }
    } else {
      // Joint decision (BOTH): collect active member submissions
      const activeRoles = [];
      if (t.members.CEO) activeRoles.push('CEO');
      if (t.members.Manager) activeRoles.push('Manager');
      if (activeRoles.length === 0) activeRoles.push('CEO', 'Manager');

      const entries = activeRoles.map((r) => {
        const s = sub[r];
        if (!s) return { status: 'timeout', opt: null, guess: '' };
        if (s.skipped) return { status: 'skip', opt: null, guess: s.movieGuess || '' };
        const opt = item.options[s.optionIndex] || defaultWrong;
        return { status: opt.correct ? 'correct' : 'wrong', opt, guess: s.movieGuess || '' };
      });

      const corrects = entries.filter((e) => e.status === 'correct');
      const wrongs = entries.filter((e) => e.status === 'wrong');
      const skips = entries.filter((e) => e.status === 'skip');
      const timeouts = entries.filter((e) => e.status === 'timeout');
      triggerQuality = wrongs.some((e) => !!e.opt?.triggersQualityCut);

      if (corrects.length === entries.length) {
        outcomeType = 'win';
        cashDelta = correctOpt.cashDelta;
        gwDelta = correctOpt.goodwillDelta;
        if (item.isCameo && cashDelta > 0) {
          const guesses = entries.map((e) => e.guess).filter(Boolean);
          if (matchCameoGuess(guesses, item.cameoAnswers || [])) {
            cameoBonus = Math.round(cashDelta * 0.5);
            cashDelta += cameoBonus;
          }
        }
      } else if (timeouts.length > 0) {
        // Any timeout triggers full penalty (worst wrong option)
        outcomeType = 'timeout';
        const harsh = wrongs.length
          ? wrongs.reduce((w, cur) => (cur.opt.cashDelta < w.cashDelta ? cur.opt : w), wrongs[0].opt)
          : defaultWrong;
        cashDelta = harsh.cashDelta;
        gwDelta = harsh.goodwillDelta;
      } else if (wrongs.length > 0 && corrects.length > 0) {
        // Confirmed mismatch rule: 1 right + 1 wrong => HALF the wrong option's penalty
        outcomeType = 'mismatch_half';
        const wOpt = wrongs[0].opt;
        cashDelta = wOpt.cashDelta < 0 ? Math.round(wOpt.cashDelta * 0.5) : 0;
        gwDelta = wOpt.goodwillDelta < 0 ? Number((wOpt.goodwillDelta * 0.5).toFixed(2)) : 0;
      } else if (skips.length === entries.length || (skips.length > 0 && wrongs.length === 0)) {
        // Both skipped OR 1 correct + 1 skip => flat $300,000 skip penalty (charged once)
        outcomeType = 'skip';
        cashDelta = -SKIP_PENALTY;
        gwDelta = 0;
      } else if (wrongs.length > 0 && skips.length > 0) {
        // 1 wrong + 1 skip => full wrong penalty (at least skip penalty)
        outcomeType = 'wrong';
        const wOpt = wrongs[0].opt;
        cashDelta = Math.min(-SKIP_PENALTY, wOpt.cashDelta);
        gwDelta = wOpt.goodwillDelta;
      } else {
        // Both wrong => full penalty of the harsher wrong option
        outcomeType = 'wrong';
        const harsh = wrongs.reduce((w, cur) => (cur.opt.cashDelta < w.cashDelta ? cur.opt : w), wrongs[0].opt);
        cashDelta = harsh.cashDelta;
        gwDelta = harsh.goodwillDelta;
      }
    }

    if (item.setsQualityFlag && triggerQuality) {
      t.kitchenQualityCut = true;
    }

    if (gwDelta < 0) {
      gwDelta = Number((gwDelta * penaltyMult).toFixed(2));
    }

    lvl.cash = Math.max(0, lvl.cash + cashDelta);
    lvl.goodwill = Math.max(0, Math.min(5, Number((lvl.goodwill + gwDelta).toFixed(2))));

    const won = outcomeType === 'win';
    if (!won) {
      roundErrors++;
      t.mistakes++;
      if (item.isRecurring) t.recurringMistakes++;
    }
    t.levelHistory.push({
      level: state.level,
      id: item.id,
      title: item.title || `Decision #${item.num}`,
      concept: item.concept,
      isRecurring: !!item.isRecurring,
      wrong: !won
    });

    t.lastResult = {
      id: item.id,
      won,
      outcomeType,
      cashDelta,
      cameoBonus,
      goodwillDelta: gwDelta,
      concept: item.concept,
      bestMove: correctOpt?.text || '',
      qualityLockedHit: locked,
      isRecurring: !!item.isRecurring
    };
    teamOutcomes.push({ teamName: t.name, ...t.lastResult });
  }

  state.phase = 'round_result';
  state.roundEndsAt = null;
  pushTicker(
    `RESOLVED: ${item.title || `Decision #${item.num}`} — ${roundErrors}/${activeTeamCount} team(s) slipped • Concept: ${item.concept}`
  );
  io.emit('round:result', {
    id: item.id,
    title: item.title || `Decision #${item.num}`,
    concept: item.concept,
    outcomes: teamOutcomes
  });
  broadcastState();
}

function startActiveItem(item, isEmergency = false) {
  clearRoundTimer();
  state.activeItem = item;
  state.submissions = {};
  state.hintsUsed = {};
  state.phase = isEmergency ? 'emergency' : 'active';
  state.roundStartedAt = Date.now();
  state.roundEndsAt = Date.now() + item.timer * 1000;

  if (isEmergency) {
    io.emit('siren:play', {
      active: true,
      emergencyTitle: item.title,
      emergencyText: item.prompt,
      durationSec: item.timer
    });
    pushTicker(`BREAKING EMERGENCY: ${item.title} — Unmutable siren active for ${item.timer}s!`);
  } else {
    io.emit('siren:play', { active: false });
    pushTicker(
      `LIVE L${item.level}: ${item.isCameo ? 'CAMEO JOINT DECISION' : `Decision #${item.num}`} (${item.role}) — ${item.timer}s`
    );
  }

  state.roundTimerHandle = setTimeout(resolveActiveRound, item.timer * 1000 + 300);
  broadcastState();
}

function triggerDebrief() {
  clearRoundTimer();
  io.emit('siren:play', { active: false });
  const levelHist = Object.values(state.teams)
    .filter((t) => !t.disqualified)
    .flatMap((t) => t.levelHistory.filter((h) => h.level === state.level));
  const total = levelHist.length || 1;
  const wrongs = levelHist.filter((h) => h.wrong);
  const errRate = wrongs.length / total;
  const durationSec = Math.round(30 + Math.min(15, errRate * 25)); // 30s to 45s

  const map = {};
  for (const w of wrongs) {
    if (!map[w.id]) {
      map[w.id] = { id: w.id, title: w.title, concept: w.concept, isRecurring: w.isRecurring, misses: 0 };
    }
    map[w.id].misses++;
  }
  const missedConcepts = Object.values(map).sort((a, b) => b.misses - a.misses);
  state.debriefPayload = {
    level: state.level,
    levelName: LEVEL_META[state.level].name,
    durationSec,
    errorPercent: Math.round(errRate * 100),
    missedConcepts
  };
  state.phase = 'debrief';
  state.roundEndsAt = Date.now() + durationSec * 1000;
  io.emit('debrief:open', state.debriefPayload);
  pushTicker(`LEVEL ${state.level} DEBRIEF (${durationSec}s): ${missedConcepts.length} concept(s) flagged.`);
  broadcastState();
}

// ================= SOCKET HANDLERS =================
io.on('connection', (socket) => {
  socket.emit('state:sync', buildPublicState());

  socket.on('host:join', () => {
    socket.join('host');
    socket.emit('state:sync', buildPublicState());
  });

  socket.on('player:register', ({ sessionToken, teamName, role }) => {
    const cleanName = String(teamName || '').trim().slice(0, 32);
    if (!cleanName || !['CEO', 'Manager'].includes(role)) {
      return socket.emit('player:error', { message: 'Enter a valid team name and select CEO or Manager.' });
    }
    const key = teamKeyFromName(cleanName);
    let team = state.teams[key];

    if (!team) {
      if (state.maxTeams && Object.keys(state.teams).length >= state.maxTeams) {
        return socket.emit('player:error', { message: `Tournament cap reached (${state.maxTeams} teams max).` });
      }
      team = {
        teamKey: key,
        name: cleanName,
        members: {},
        levels: {},
        mistakes: 0,
        recurringMistakes: 0,
        cheatAlerts: 0,
        totalFines: 0,
        disqualified: false,
        disqualifyReason: '',
        kitchenQualityCut: false,
        levelHistory: [],
        lastResult: null
      };
      state.teams[key] = team;
      pushTicker(`NEW TEAM JOINED: ${cleanName} entered the Championship!`);
    }

    if (team.disqualified) {
      return socket.emit('player:error', { message: 'This team has been disqualified by the Host.' });
    }

    const holder = team.members[role];
    if (holder && holder.token !== sessionToken) {
      return socket.emit('player:error', {
        message: `${role} role for "${team.name}" is already permanently locked.`
      });
    }

    const token = sessionToken && state.sessions[sessionToken]
      ? sessionToken
      : crypto.randomBytes(12).toString('hex');

    team.members[role] = { token, socketId: socket.id, connected: true };
    state.sessions[token] = { teamKey: key, role };

    if (state.phase === 'active' || state.phase === 'emergency') {
      ensureTeamLevel(team);
    }

    socket.emit('player:session', buildPlayerPayload(token));
    broadcastState();
  });

  socket.on('player:resume', ({ sessionToken }) => {
    const info = state.sessions[sessionToken];
    if (!info || !state.teams[info.teamKey]) {
      return socket.emit('player:error', { message: 'Session expired. Register again.' });
    }
    const t = state.teams[info.teamKey];
    if (t.members[info.role]) {
      t.members[info.role].socketId = socket.id;
      t.members[info.role].connected = true;
    }
    socket.emit('player:session', buildPlayerPayload(sessionToken));
    if (state.phase === 'emergency' && state.activeItem && !t.disqualified) {
      socket.emit('siren:play', {
        active: true,
        emergencyTitle: state.activeItem.title,
        emergencyText: state.activeItem.prompt,
        durationSec: Math.max(1, Math.ceil((state.roundEndsAt - Date.now()) / 1000))
      });
    }
    broadcastState();
  });

  socket.on('player:select_foundation', ({ sessionToken, foundation }) => {
    const info = state.sessions[sessionToken];
    if (!info || !FOUNDATIONS[foundation]) return;
    const t = state.teams[info.teamKey];
    if (!t || t.disqualified || t.levels[state.level]) return;
    const cfg = FOUNDATIONS[foundation];
    t.levels[state.level] = {
      foundation,
      cash: cfg.cash,
      goodwill: cfg.goodwillStart
    };
    pushTicker(`${t.name} locked ${cfg.label} ($${(cfg.cash / 1e6).toFixed(1)}M • ${cfg.goodwillStart.toFixed(1)}★) for L${state.level}!`);
    broadcastState();
  });

  socket.on('player:use_hint', ({ sessionToken }) => {
    const info = state.sessions[sessionToken];
    if (!info || !state.activeItem) return;
    if (state.phase !== 'active' && state.phase !== 'emergency') return;
    const t = state.teams[info.teamKey];
    if (!t || t.disqualified) return;
    ensureTeamLevel(t);

    if (!state.hintsUsed[t.teamKey]) {
      state.hintsUsed[t.teamKey] = true;
      t.levels[state.level].cash = Math.max(0, t.levels[state.level].cash - HINT_COST);
      pushTicker(`${t.name} bought a Hint (-$${HINT_COST.toLocaleString('en-US')})!`);
    }
    broadcastState();
  });

  socket.on('player:submit_answer', ({ sessionToken, optionIndex, movieGuess, skipped }) => {
    const info = state.sessions[sessionToken];
    if (!info || !state.activeItem) return;
    if (state.phase !== 'active' && state.phase !== 'emergency') return;

    const t = state.teams[info.teamKey];
    if (!t || t.disqualified) return;
    if (state.activeItem.role !== 'BOTH' && state.activeItem.role !== info.role) return;

    ensureTeamLevel(t);
    if (!state.submissions[t.teamKey]) state.submissions[t.teamKey] = {};
    if (state.submissions[t.teamKey][info.role]) return;

    let finalIdx = skipped ? null : Number(optionIndex);
    if (state.activeItem.qualityLock && t.kitchenQualityCut && !skipped) {
      const fb = state.activeItem.options.findIndex((o) => o.isLockedFallback);
      if (fb >= 0) finalIdx = fb;
    }

    state.submissions[t.teamKey][info.role] = {
      optionIndex: finalIdx,
      movieGuess: String(movieGuess || '').trim().slice(0, 60),
      skipped: !!skipped
    };

    broadcastState();

    const activeTeams = Object.values(state.teams).filter((tm) => !tm.disqualified && !!tm.levels[state.level]);
    if (activeTeams.length > 0 && activeTeams.every(isTeamSubmitted)) {
      resolveActiveRound();
    }
  });

  socket.on('player:anti_cheat', ({ sessionToken, reason }) => {
    const info = state.sessions[sessionToken];
    if (!info || !state.teams[info.teamKey]) return;
    const t = state.teams[info.teamKey];
    if (t.disqualified) return;
    t.cheatAlerts++;
    const label = reason === 'fullscreen_exit'
      ? 'Exited Fullscreen'
      : reason === 'window_blur'
        ? 'Window Blur / App Switch'
        : 'Tab Switch / Minimized';
    const log = {
      teamKey: t.teamKey,
      teamName: t.name,
      role: info.role,
      type: 'strike',
      reason: label,
      count: t.cheatAlerts,
      timestamp: new Date().toLocaleTimeString('en-IN', { hour12: false })
    };
    state.antiCheatLogs.unshift(log);
    state.antiCheatLogs = state.antiCheatLogs.slice(0, 40);
    io.emit('anti_cheat:alert', log);
    pushTicker(`ANTI-CHEAT STRIKE #${t.cheatAlerts}: ${t.name} (${info.role}) — ${label}!`);
    broadcastState();
  });

  // ===== HOST CONTROLS =====
  socket.on('host:set_max_teams', ({ maxTeams }) => {
    const n = Number(maxTeams);
    state.maxTeams = n > 0 ? Math.floor(n) : null;
    pushTicker(state.maxTeams ? `HOST: Max teams cap set to ${state.maxTeams}.` : 'HOST: Max teams cap removed (unlimited).');
    broadcastState();
  });

  socket.on('host:fine_team', ({ teamKey, amount, reason }) => {
    const t = state.teams[teamKey];
    const fine = Math.max(0, Math.round(Number(amount) || 0));
    if (!t || fine <= 0) return;
    ensureTeamLevel(t);
    t.levels[state.level].cash = Math.max(0, t.levels[state.level].cash - fine);
    t.totalFines += fine;
    const cleanReason = String(reason || 'Host Anti-Cheat Fine').trim().slice(0, 80);
    state.antiCheatLogs.unshift({
      teamKey: t.teamKey,
      teamName: t.name,
      role: 'HOST',
      type: 'fine',
      reason: `FINED -$${fine.toLocaleString('en-US')} (${cleanReason})`,
      count: t.cheatAlerts,
      timestamp: new Date().toLocaleTimeString('en-IN', { hour12: false })
    });
    state.antiCheatLogs = state.antiCheatLogs.slice(0, 40);
    pushTicker(`HOST FINE: ${t.name} deducted -$${fine.toLocaleString('en-US')} — ${cleanReason}`);
    broadcastState();
  });

  socket.on('host:disqualify_team', ({ teamKey, reason }) => {
    const t = state.teams[teamKey];
    if (!t || t.disqualified) return;
    const cleanReason = String(reason || 'Repeated Anti-Cheat Strikes').trim().slice(0, 80);
    t.disqualified = true;
    t.disqualifyReason = cleanReason;
    state.antiCheatLogs.unshift({
      teamKey: t.teamKey,
      teamName: t.name,
      role: 'HOST',
      type: 'dq',
      reason: `DISQUALIFIED (${cleanReason})`,
      count: t.cheatAlerts,
      timestamp: new Date().toLocaleTimeString('en-IN', { hour12: false })
    });
    state.antiCheatLogs = state.antiCheatLogs.slice(0, 40);
    pushTicker(`DISQUALIFIED: ${t.name} removed by Host — ${cleanReason}`);
    broadcastState();
  });

  socket.on('host:reinstate_team', ({ teamKey }) => {
    const t = state.teams[teamKey];
    if (!t || !t.disqualified) return;
    t.disqualified = false;
    t.disqualifyReason = '';
    pushTicker(`REINSTATED: ${t.name} returned to live standings by Host.`);
    broadcastState();
  });

  socket.on('host:start_level', ({ level }) => {
    const lvl = Number(level);
    if (!LEVEL_META[lvl]) return;
    clearRoundTimer();
    io.emit('siren:play', { active: false });
    state.level = lvl;
    state.decisionCursor = -1;
    state.activeItem = null;
    state.phase = 'foundation';
    state.roundEndsAt = null;
    state.debriefPayload = null;
    pushTicker(`LEVEL ${lvl} OPEN: ${LEVEL_META[lvl].name} — Lock Scratch ($10M, 0★) or Established ($6.5M, 4★)!`);
    broadcastState();
  });

  socket.on('host:next_decision', () => {
    const list = getLevelDecisions(state.level);
    for (const t of Object.values(state.teams)) {
      if (!t.disqualified) ensureTeamLevel(t);
    }
    const nextIdx = state.decisionCursor + 1;
    if (nextIdx >= list.length) {
      return triggerDebrief();
    }
    state.decisionCursor = nextIdx;
    startActiveItem(list[nextIdx], false);
  });

  socket.on('host:trigger_emergency', ({ level }) => {
    const lvl = Number(level) || state.level;
    const emg = EMERGENCIES[`EMG-${lvl}`];
    if (!emg) return;
    for (const t of Object.values(state.teams)) {
      if (!t.disqualified) ensureTeamLevel(t);
    }
    startActiveItem(emg, true);
  });

  socket.on('host:end_round', () => {
    resolveActiveRound();
  });

  socket.on('host:start_debrief', triggerDebrief);

  socket.on('host:final_results', () => {
    clearRoundTimer();
    io.emit('siren:play', { active: false });
    state.finalStandings = Object.values(state.teams)
      .map(computeTeamSummary)
      .sort(sortStandings);
    state.phase = 'final';
    state.roundEndsAt = null;
    const champ = state.finalStandings.find((s) => !s.disqualified);
    pushTicker(`CHAMPIONSHIP COMPLETE! Winner: ${champ ? champ.teamName : 'TBD'}`);
    io.emit('final:standings', { standings: state.finalStandings });
    broadcastState();
  });

  socket.on('host:push_ticker', ({ text }) => {
    const clean = String(text || '').trim().slice(0, 140);
    if (clean) pushTicker(`DESK: ${clean}`);
  });

  socket.on('host:reset_game', () => {
    clearRoundTimer();
    io.emit('siren:play', { active: false });
    state = createInitialState();
    broadcastState();
  });

  socket.on('disconnect', () => {
    for (const info of Object.values(state.sessions)) {
      const m = state.teams[info.teamKey]?.members?.[info.role];
      if (m && m.socketId === socket.id) {
        m.connected = false;
        broadcastState();
        break;
      }
    }
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log(`Business Empire Championship running on :${PORT}`));
