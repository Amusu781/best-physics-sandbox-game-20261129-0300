// The seven Crumbleworks challenges. Each level names its goal in plain
// words, its par (the parts budget a tidy build needs), its star thresholds
// and the fixed scenery the level starts with. Goal checking lives in
// world.js; this file only describes what is asked for.
export const LEVELS = [
  {
    id: 1,
    name: 'Bridge the Gap',
    short: 'Bridge',
    brief: 'Span the ditch before the cart drives over — it rolls on its own motor. Beams snap if they are too long — brace them.',
    goal: 'Get the cart to the flag',
    parts: 14,
    bombs: 0,
    timeLimit: 0,
    stars: { parts: 10, time: 45 },
    gap: { x0: 600, x1: 800, y: 724 },
    cart: { x: 430, y: 660 },
    flag: { x: 900, y: 724 },
  },
  {
    id: 2,
    name: 'Tower High',
    short: 'Tower',
    brief: 'Stack beams and blocks up to the painted line. A wobbly tower counts for nothing — it must stand still.',
    goal: 'Build above the line and hold it',
    parts: 18,
    bombs: 0,
    timeLimit: 0,
    stars: { parts: 12, time: 60 },
    lineY: 420,
    holdSeconds: 3,
  },
  {
    id: 3,
    name: 'Wrecking Boss',
    short: 'Wrecking',
    brief: 'Boss job: flatten the fortress. You have three bombs — place them where the beams carry the most weight.',
    goal: 'Knock the crown below the red line',
    parts: 6,
    bombs: 3,
    timeLimit: 0,
    stars: { parts: 4, time: 40 },
    crownLineY: 480,
  },
  {
    id: 4,
    name: 'Protect the Egg',
    short: 'Egg',
    brief: 'The egg drops left of the nest. Guide it in: fans blow it right, a beam ramp rolls it in — and land it soft.',
    goal: 'Land the egg in the nest, unbroken',
    parts: 12,
    bombs: 0,
    timeLimit: 0,
    stars: { parts: 8, time: 30 },
    eggDrop: { x: 500, y: 140 },
    nest: { x: 780, y: 700, w: 200 },
  },
  {
    id: 5,
    name: 'Windmill Racer',
    short: 'Racer',
    brief: 'Build a rolling machine and let the yard fans push it to the flag. Wheels roll, boxes slide — choose well.',
    goal: 'Roll your vehicle to the flag',
    parts: 12,
    bombs: 0,
    timeLimit: 0,
    stars: { parts: 8, time: 35 },
    start: { x: 180, y: 660 },
    flag: { x: 1120, y: 724 },
    fans: [{ x: 420, y: 640, dir: 1 }, { x: 760, y: 640, dir: 1 }],
  },
  {
    id: 6,
    name: 'Quake Boss',
    short: 'Quake',
    brief: 'Boss job: the ground shakes for ten seconds. Build a shelter over the lantern and keep it standing.',
    goal: 'Keep the lantern safe through the quake',
    parts: 16,
    bombs: 0,
    timeLimit: 10,
    stars: { parts: 10, time: 10 },
    lantern: { x: 640, y: 660 },
    quakeSeconds: 10,
  },
  {
    id: 7,
    name: 'Free Build',
    short: 'Free Build',
    brief: 'The whole yard is yours. No goal, no timer — build, smash, and see what the engine does with it.',
    goal: 'Build anything you like',
    parts: 60,
    bombs: 6,
    timeLimit: 0,
    stars: { parts: 0, time: 0 },
  },
];

/** Upgrades earned between levels: stronger steel, more parts, bigger bombs. */
export const UPGRADES = [
  { id: 'steel', name: 'Steel Beams', cost: 2, desc: 'Beams hold twice the strain before snapping.' },
  { id: 'parts', name: 'Bigger Crate', cost: 2, desc: '+8 parts on every level.' },
  { id: 'bombs', name: 'Heavy Powder', cost: 3, desc: 'Bombs hit harder and you carry +2.' },
  { id: 'rope', name: 'Tough Rope', cost: 2, desc: 'Ropes stretch further before breaking.' },
];

export function levelById(id) {
  return LEVELS.find((level) => level.id === id) || LEVELS[0];
}

/** How many stars a perfect run earns across all seven levels. */
export const MAX_STARS = LEVELS.length * 3;
