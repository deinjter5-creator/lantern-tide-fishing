// Lantern Tide — every tuning number, species, bait, spot and colour in one place.
// The playfield is a fixed 1280x720 logical cross-section: pier and sky above the
// waterline, the whole water column below it, so depth is a real choice the player
// can see. The renderer scales it to the window; no rule depends on screen size.

export const FIELD = { width: 1280, height: 720, surfaceY: 226, bedY: 692 };
export const STEP = 1 / 60;

/** Where the angler stands and the rod tip rests before a cast. */
export const ANGLER = { x: 196, deckY: 238, tipX: 322, tipY: 128 };

/** One night of fishing: dusk to dawn in eight minutes of play. */
export const NIGHT = {
  seconds: 480,
  startHour: 19,
  targetCoins: 500,
  phases: [
    { until: 0.22, name: 'Dusk', sky: ['#2b2a55', '#7a4a6e', '#e88a5a'], glow: 0.55 },
    { until: 0.62, name: 'Moonrise', sky: ['#101736', '#23305e', '#3d4a7d'], glow: 0.8 },
    { until: 0.86, name: 'Deep night', sky: ['#070d26', '#12204a', '#1d3263'], glow: 1 },
    { until: 1.01, name: 'First light', sky: ['#1d2a52', '#5a5a86', '#e8a06a'], glow: 0.6 },
  ],
};

/** Depth bands the depth gauge names, as fractions of the water column. */
export const BANDS = [
  { name: 'Shallows', from: 0, to: 0.3 },
  { name: 'Mid-water', from: 0.3, to: 0.62 },
  { name: 'The deep', from: 0.62, to: 0.86 },
  { name: 'The bed', from: 0.86, to: 1 },
];

/**
 * The twelve species of the lantern bay. depth is the band centre they cruise
 * (0 surface, 1 bed); fight names the pattern they pull with once hooked;
 * bait lists the baits they favour; spots the water they favour; hours the
 * night fraction they are awake for. value is coins per kilogram, roughly.
 */
export const SPECIES = [
  { id: 'minnow', name: 'Glass Minnow', rarity: 'Common', depth: 0.12, spread: 0.1,
    size: [0.06, 0.16], value: 26, strength: 0.25, fight: 'flutter',
    bait: ['worm', 'glow'], spots: ['pier', 'kelp', 'channel'], hours: [0, 1],
    body: '#bfe6f2', belly: '#eefaff', fin: '#7fc4dd', pattern: 'stripe', len: 34, girth: 0.3,
    note: 'Silver as window glass. Bites anything that moves.' },
  { id: 'perch', name: 'Cinder Perch', rarity: 'Common', depth: 0.3, spread: 0.14,
    size: [0.2, 0.7], value: 34, strength: 0.4, fight: 'surge',
    bait: ['worm', 'spoon'], spots: ['pier', 'kelp'], hours: [0, 0.9],
    body: '#e07a3f', belly: '#f7c489', fin: '#b34a26', pattern: 'bars', len: 52, girth: 0.46,
    note: 'Ember-orange flanks, bold at dusk around the pilings.' },
  { id: 'darter', name: 'Kelp Darter', rarity: 'Common', depth: 0.42, spread: 0.16,
    size: [0.15, 0.5], value: 40, strength: 0.45, fight: 'dash',
    bait: ['spoon', 'glow'], spots: ['kelp'], hours: [0, 1],
    body: '#4fae7d', belly: '#cfe8b8', fin: '#2e7d5b', pattern: 'spots', len: 56, girth: 0.34,
    note: 'Threads the kelp like a green needle. Fast, then gone.' },
  { id: 'tetra', name: 'Lantern Tetra', rarity: 'Uncommon', depth: 0.2, spread: 0.12,
    size: [0.1, 0.3], value: 88, strength: 0.35, fight: 'flutter',
    bait: ['glow'], spots: ['pier', 'channel'], hours: [0.18, 1],
    body: '#3f6fd8', belly: '#a8d8ff', fin: '#7fd0ff', pattern: 'glowline', len: 42, girth: 0.38,
    note: 'Carries its own small lamp. Comes to yours.' },
  { id: 'carp', name: 'Velvet Carp', rarity: 'Uncommon', depth: 0.55, spread: 0.16,
    size: [0.8, 2.6], value: 46, strength: 0.65, fight: 'sulk',
    bait: ['worm', 'shrimp'], spots: ['pier', 'kelp'], hours: [0, 0.85],
    body: '#8a5aa8', belly: '#e3c8f2', fin: '#5f3a7d', pattern: 'scales', len: 74, girth: 0.52,
    note: 'Slow, heavy, unbothered. Sits down and thinks about it.' },
  { id: 'eel', name: 'Brine Eel', rarity: 'Uncommon', depth: 0.68, spread: 0.15,
    size: [0.5, 1.8], value: 62, strength: 0.7, fight: 'zigzag',
    bait: ['shrimp', 'worm'], spots: ['kelp', 'channel'], hours: [0.25, 1],
    body: '#3d7a6e', belly: '#b8e0d0', fin: '#26544a', pattern: 'stripe', len: 92, girth: 0.24,
    note: 'All muscle and bad intentions, side to side.' },
  { id: 'mackerel', name: 'Storm Mackerel', rarity: 'Uncommon', depth: 0.34, spread: 0.18,
    size: [0.6, 2.0], value: 58, strength: 0.75, fight: 'dash',
    bait: ['spoon'], spots: ['channel'], hours: [0, 0.75],
    body: '#4a7fa5', belly: '#dceef7', fin: '#2c5878', pattern: 'bars', len: 78, girth: 0.36,
    note: 'Runs like weather. The spoon is the only argument it hears.' },
  { id: 'skate', name: 'Pearl Skate', rarity: 'Rare', depth: 0.93, spread: 0.05,
    size: [1.2, 4.2], value: 74, strength: 0.8, fight: 'sulk',
    bait: ['shrimp'], spots: ['pier', 'channel'], hours: [0.3, 1],
    body: '#c9b8a3', belly: '#f2ead9', fin: '#a08a6e', pattern: 'spots', len: 88, girth: 0.62,
    note: 'A pale wing asleep on the sand. Waking it is work.' },
  { id: 'lanternfish', name: 'Abyss Lanternfish', rarity: 'Rare', depth: 0.8, spread: 0.1,
    size: [0.4, 1.4], value: 130, strength: 0.7, fight: 'zigzag',
    bait: ['glow', 'shrimp'], spots: ['channel'], hours: [0.4, 1],
    body: '#2a3a6e', belly: '#5a7ac8', fin: '#16224a', pattern: 'glowline', len: 66, girth: 0.44,
    note: 'A row of blue lamps down each flank, lit from inside.' },
  { id: 'sturgeon', name: 'Gilded Sturgeon', rarity: 'Rare', depth: 0.9, spread: 0.07,
    size: [2.5, 8.0], value: 96, strength: 1.0, fight: 'surge',
    bait: ['shrimp', 'worm'], spots: ['channel', 'pier'], hours: [0.35, 1],
    body: '#b8912f', belly: '#f0d98a', fin: '#7d5f1a', pattern: 'scales', len: 116, girth: 0.42,
    note: 'Armoured in dull gold. The old ones are older than the pier.' },
  { id: 'ray', name: 'Moonveil Ray', rarity: 'Epic', depth: 0.58, spread: 0.2,
    size: [2.0, 6.5], value: 150, strength: 1.05, fight: 'dash',
    bait: ['glow', 'spoon'], spots: ['channel', 'kelp'], hours: [0.45, 0.95],
    body: '#7a8fd0', belly: '#e8efff', fin: '#4a5fa8', pattern: 'glowline', len: 104, girth: 0.58,
    note: 'Flies underwater, trailing light like a torn veil.' },
  { id: 'leviathan', name: 'Old Lantern Leviathan', rarity: 'Legendary', depth: 0.85, spread: 0.08,
    size: [9, 18], value: 220, strength: 1.45, fight: 'leviathan',
    bait: ['glow'], spots: ['channel'], hours: [0.55, 0.92],
    body: '#1d4a5e', belly: '#7fd8c8', fin: '#0f2f3d', pattern: 'glowline', len: 168, girth: 0.5,
    note: 'The light the harbour watches for. It watches back.' },
];

/** Baits: price to unlock, then free forever; each speaks to different fish. */
export const BAITS = [
  { id: 'worm', name: 'Pier Worm', price: 0, blurb: 'Honest. Everything shallow respects it.' },
  { id: 'spoon', name: 'Silver Spoon', price: 60, blurb: 'Flashes on the jig. Hunters cannot leave it.' },
  { id: 'glow', name: 'Glow Grub', price: 110, blurb: 'Lit from within. The deep comes up to look.' },
  { id: 'shrimp', name: 'Moon Shrimp', price: 170, blurb: 'Bottom-feeders and eels lose their manners.' },
];

/** Gear tracks: each level changes the cast or the fight, not just a number. */
export const GEAR = [
  { id: 'rod', name: 'Rod', levels: [
    { name: 'Bamboo Rod', price: 0, blurb: 'Bends like it means it.' },
    { name: 'Willow Rod', price: 90, blurb: 'Longer casts, quicker hook-set.' },
    { name: 'Carbon Rod', price: 220, blurb: 'Casts to the channel edge. Reels fast.' },
    { name: 'Lantern Rod', price: 420, blurb: 'The tip glows. Fish notice. So do you.' },
  ] },
  { id: 'line', name: 'Line', levels: [
    { name: 'Twine', price: 0, blurb: 'Snaps if you bully it.' },
    { name: 'Braided Line', price: 80, blurb: 'Holds a harder pull before it sings.' },
    { name: 'Silk Line', price: 200, blurb: 'Strong and forgiving at the red.' },
    { name: 'Moonthread', price: 380, blurb: 'Nearly unbreakable. Nearly.' },
  ] },
  { id: 'lantern', name: 'Lantern', levels: [
    { name: 'Candle Jar', price: 0, blurb: 'A modest circle of welcome.' },
    { name: 'Oil Lantern', price: 70, blurb: 'Wider light, braver fish.' },
    { name: 'Storm Lantern', price: 180, blurb: 'Rare shapes gather at the edge.' },
    { name: 'Harbour Light', price: 340, blurb: 'The whole bay can see your bait.' },
  ] },
];

/** The three places to fish from, switched with 1 / 2 / 3 between casts. */
export const SPOTS = [
  { id: 'pier', name: 'The Pier', key: '1', blurb: 'Pilings, perch and patience. Shallow and kind.' },
  { id: 'kelp', name: 'Kelp Bed', key: '2', blurb: 'Green halls. Darters and eels thread the fronds.' },
  { id: 'channel', name: 'Deep Channel', key: '3', blurb: 'Cold black water. Everything legendary lives here.' },
];

/** Weather that rolls through the night and changes the fishing. */
export const WEATHER = [
  { id: 'calm', name: 'Calm', bite: 1, drift: 0, blurb: 'Glass water. Every ripple reads.' },
  { id: 'breeze', name: 'Breeze', bite: 0.95, drift: 14, blurb: 'The bait drifts downwind. Mind the kelp.' },
  { id: 'rain', name: 'Warm rain', bite: 1.35, drift: 4, blurb: 'Rain dimples the surface and fish rise to it.' },
  { id: 'current', name: 'Moon current', bite: 1.1, drift: -22, blurb: 'The tide pulls the bait toward the deep.' },
];

export const FIGHT = {
  reelRate: 0.16,        // fraction of the remaining line gained per second reeling
  runRate: 0.11,         // fraction lost per second while the fish runs hard
  tensionRise: 0.55,     // tension gained per second reeling against a run
  tensionFall: 0.7,      // tension shed per second with the rod eased
  snapAfter: 0.55,       // seconds pinned at full tension before the line goes
  slackAfter: 1.6,       // seconds of total slack during a run before the hook slips
  staminaDrain: 0.045,   // fish stamina lost per second of honest pressure
};

export const PALETTE = {
  ink: '#0a1024',
  panel: 'rgba(10,16,38,0.82)',
  panelEdge: 'rgba(168,216,255,0.35)',
  text: '#f2f6ff',
  muted: '#a9bce0',
  gold: '#f2c94c',
  lantern: '#ffb84d',
  good: '#7fe0a8',
  danger: '#ff7a6e',
  waterTop: '#1d4a6e',
  waterMid: '#123a5e',
  waterDeep: '#081c38',
};

export const FONT = 'Georgia, "Times New Roman", serif';
export const FONT_UI = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export const BEST_KEY = 'lantern-tide.best-night';
