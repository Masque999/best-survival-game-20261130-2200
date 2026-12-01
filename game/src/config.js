// Emberwild — tuning constants. One clear job: every number the game balances on lives here.
export const WORLD_W = 2400;
export const WORLD_H = 1800;
export const VIEW_W = 1280;
export const VIEW_H = 800;

export const DAY_LENGTH = 240; // seconds per full day/night cycle
export const NIGHT_START = 0.62; // fraction of the cycle where night begins
export const DAY_START = 0.98; // fraction where the next dawn begins

export const PLAYER = {
  radius: 14,
  speed: 175,
  maxHp: 100,
  maxHunger: 100,
  hungerDrain: 100 / 300, // full belly to empty in 5 minutes
  nightHungerMult: 1.5,
  starveDps: 2,
  fireHeal: 1.6, // hp per second while warm by a campfire
  useRange: 110, // how far from the player a click can reach
  targetRange: 80, // how close to the click a target must be
  swingTime: 0.28, // seconds the swing animation lasts
};

export const NODE_HP = { tree: 3, rock: 3, bush: 1, tuft: 1 };
export const YIELD = { tree: { wood: 2 }, rock: { stone: 2 }, bush: { berry: 2 }, tuft: { fiber: 1 } };
export const RESPAWN = { tree: 45, rock: 60, bush: 25, tuft: 20 };

export const CRAFT = {
  fire: { label: 'Campfire', cost: { wood: 5, stone: 3 }, key: 'C', blurb: 'Light, warmth, wolves keep away' },
  torch: { label: 'Torch', cost: { wood: 2, fiber: 1 }, key: 'T', blurb: 'Carry light with you at night' },
  spear: { label: 'Spear', cost: { wood: 3, stone: 2 }, key: 'V', blurb: 'Your clicks hit wolves much harder' },
  spikes: { label: 'Spike wall', cost: { wood: 4 }, key: 'X', blurb: 'A wooden barrier wolves cannot cross' },
  bandage: { label: 'Bandage', cost: { fiber: 2, berry: 1 }, key: 'H', blurb: 'Heal 30 health right away' },
};

export const WOLF = {
  radius: 15,
  speed: 108,
  nightSpeed: 128,
  hp: 3,
  bite: 8,
  biteCd: 1.1,
  spearDmg: 3,
  fistDmg: 1,
  fireKeepAway: 150, // wolves will not come closer than this to a lit fire
  spikeBlock: 46, // wolves stop this far from a spike wall
};

export const EAT = { hunger: 25, hp: 5 }; // one berry

export const SCORE = { day: 100, gather: 2, craft: 10, wolf: 25 };
