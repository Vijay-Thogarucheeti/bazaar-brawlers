/** Every balance number in the game lives here. Change, rebuild, redeploy. */
export const TICK = 30;
export const DT = 1 / TICK;
export const SNAP_EVERY = 2; // broadcast every 2 ticks = 15 per second
export const MAX_PLAYERS = 10;

export const BAL = {
  playerHp: 100,
  kitHeal: 25,
  kitTtl: 10,
  kitEvery: [7, 12] as [number, number],
  specialCd: 3,
  reviveTime: 3,
  reviveRange: 70,
  reviveHp: 45,
  hurtInvuln: 0.8,
  /** Scaling with the number of connected players (n). */
  enemyCount: (n: number) => 1 + 0.42 * (n - 1),
  enemyHp: (n: number) => 1 + 0.13 * (n - 1),
  enemyDmg: (n: number) => Math.min(1.12, 0.58 + 0.075 * (n - 1)),
  bossHp: (n: number) => 1 + 0.95 * (n - 1),
  /** Small teams get longer pauses between boss attacks. */
  bossRest: (n: number) => Math.max(.78, 1.45 - 0.13 * (n - 1)),
  maxAlive: (n: number) => 4 + 2 * n,
  /** A boss can never lose more than this share of its max health per second, however many attack. */
  bossMaxLossPerSec: 0.03,
  /** Boss stops, roars and calls helpers at these health fractions. They cannot be skipped. */
  bossGates: [0.66, 0.33],
};

export const LANE = { min: 0, max: 170 };
export const ZONE_W = 1300;
export const ZONES = 4; // three waves + boss arena

export interface HeroDef {
  id: string; name: string; job: string; blurb: string;
  basic: string; special: string; specialDesc: string; passive: string;
  color: string; accent: string;
  speed: number; dmg: number; cd: number; range: number; ranged: boolean;
  /** Multiplier on damage taken. */ taken: number;
  /** Multiplier on how close enemy attacks must land. */ size: number;
  bars: [number, number, number]; // toughness, attack, speed (1-5) for the UI
}
export const HEROES: HeroDef[] = [
  { id: 'saffron', name: 'Saffron', job: 'Street-kitchen chef', blurb: 'Runs the busiest stall on Lantern Street.', basic: 'Iron-pan swings that hit everyone in front', special: 'Flare-Up', specialDesc: 'A ring of cooking fire that hurts and keeps burning.', passive: 'Wide swing: every hit reaches several enemies', color: '#e4572e', accent: '#ffd166', speed: 205, dmg: 11, cd: .42, range: 82, ranged: false, taken: .92, size: 1, bars: [3, 4, 3] },
  { id: 'dhola', name: 'Dhola', job: 'Festival drummer', blurb: 'You feel him two streets before you hear him.', basic: 'Heavy mallet blows', special: 'Downbeat', specialDesc: 'One huge drum hit that throws enemies back and stuns them.', passive: 'Sturdy: takes 28% less damage', color: '#8e3b8a', accent: '#ffb627', speed: 178, dmg: 16, cd: .58, range: 78, ranged: false, taken: .72, size: 1.1, bars: [5, 4, 1] },
  { id: 'patang', name: 'Patang', job: 'Kite flyer', blurb: 'Undefeated on every rooftop in the city.', basic: 'Throws a diving paper kite', special: 'Cutting Line', specialDesc: 'A glass-coated string slices everything in a long line.', passive: 'Tailwind: the fastest runner', color: '#12a5a0', accent: '#ff5d8f', speed: 250, dmg: 9.8, cd: .5, range: 430, ranged: true, taken: 1, size: .95, bars: [2, 3, 5] },
  { id: 'nectar', name: 'Nectar', job: 'Rooftop beekeeper', blurb: 'Never alone. There are forty thousand of them.', basic: 'Sends a bee that steers to its target', special: 'Swarm', specialDesc: 'Eight bees hunt nearby enemies, sting and slow them.', passive: 'Homing: bees curve toward enemies', color: '#f2a900', accent: '#4a2c17', speed: 200, dmg: 11.5, cd: .52, range: 400, ranged: true, taken: .9, size: 1, bars: [2, 3, 3] },
  { id: 'kanch', name: 'Kanch', job: 'Glassblower', blurb: 'Everything she makes has an edge.', basic: 'Throws glass shards that pierce', special: 'Shatterfan', specialDesc: 'A wide fan of nine shards. Brutal up close.', passive: 'Sharp eye: 1 in 5 shards hits double', color: '#3d7dd8', accent: '#a8f0e4', speed: 198, dmg: 8.3, cd: .56, range: 380, ranged: true, taken: .97, size: 1, bars: [2, 4, 3] },
  { id: 'tick', name: 'Tick', job: 'Clock mender', blurb: 'Has fixed every clock in town, and is still early.', basic: 'Very quick wrench jabs', special: 'Slow Hour', specialDesc: 'A clock-face zone that slows and grinds down enemies.', passive: 'Overwound: the fastest attacks', color: '#b0713a', accent: '#8ff0c4', speed: 212, dmg: 7.5, cd: .27, range: 72, ranged: false, taken: .92, size: .95, bars: [3, 3, 4] },
  { id: 'marigold', name: 'Marigold', job: 'Flower seller', blurb: 'Her garlands have never wilted. Nobody asks why.', basic: 'Flings bursting seed heads', special: 'Bloomburst', specialDesc: 'Thorny blooms hit enemies and give nearby friends 6 HP.', passive: 'Green thumb: revives twice as fast', color: '#4b9b4a', accent: '#ff9f1c', speed: 200, dmg: 8.5, cd: .52, range: 360, ranged: true, taken: .95, size: 1, bars: [3, 2, 3] },
  { id: 'brine', name: 'Brine', job: 'Harbour fishmonger', blurb: 'Hauls the dawn catch without a crew.', basic: 'Swings a long boat hook', special: 'Big Haul', specialDesc: 'Nets enemies from far around, drags them in and slams.', passive: 'Long reach: hook hits from further away', color: '#2b6777', accent: '#ff7f50', speed: 185, dmg: 14, cd: .55, range: 112, ranged: false, taken: .84, size: 1.08, bars: [4, 4, 2] },
  { id: 'pip', name: 'Pip', job: 'Puppeteer', blurb: 'Small enough to hide behind the scenery. Often does.', basic: 'Fast slaps with a wooden puppet', special: 'Understudy', specialDesc: 'Drops a puppet that enemies chase until it pops.', passive: 'Pocket-sized: enemy hits must land closer', color: '#d6336c', accent: '#fff3b0', speed: 222, dmg: 9, cd: .33, range: 70, ranged: false, taken: 1, size: .7, bars: [2, 3, 4] },
  { id: 'tuk', name: 'Tuk', job: 'Rickshaw racer', blurb: 'Knows every shortcut. Causes most of the traffic.', basic: 'Swings a spare wheel', special: 'Full Throttle', specialDesc: 'Charges straight through enemies, unhurt while moving.', passive: 'Momentum: hits 20% harder while moving', color: '#7bb32e', accent: '#111827', speed: 228, dmg: 10.5, cd: .42, range: 76, ranged: false, taken: .94, size: 1, bars: [3, 3, 4] },
];
export const heroOf = (id: string) => HEROES.find(h => h.id === id)!;

export type Brain = 'melee' | 'ranged' | 'heavy' | 'leaper';
export interface EnemyDef { name: string; brain: Brain; hp: number; dmg: number; speed: number; range: number; radius: number; h: number; hover?: number; cd: number; wind: number }
export const ENEMIES: Record<string, EnemyDef> = {
  crab: { name: 'Pinchling', brain: 'melee', hp: 34, dmg: 7, speed: 105, range: 56, radius: 26, h: 52, cd: 1.5, wind: .45 },
  puffer: { name: 'Spitpuff', brain: 'ranged', hp: 26, dmg: 7, speed: 85, range: 340, radius: 24, h: 62, cd: 2.3, wind: .55, hover: 14 },
  barnacle: { name: 'Barnacle Brute', brain: 'heavy', hp: 105, dmg: 14, speed: 62, range: 74, radius: 40, h: 112, cd: 2.4, wind: .85 },
  imp: { name: 'Coal Imp', brain: 'leaper', hp: 44, dmg: 9, speed: 135, range: 170, radius: 24, h: 60, cd: 1.9, wind: .4 },
  moth: { name: 'Ticket Moth', brain: 'ranged', hp: 34, dmg: 8, speed: 110, range: 360, radius: 24, h: 70, cd: 2.1, wind: .5, hover: 26 },
  trunk: { name: 'Trunk Hauler', brain: 'heavy', hp: 150, dmg: 17, speed: 70, range: 80, radius: 42, h: 118, cd: 2.2, wind: .8 },
  puppet: { name: 'Loose Thread', brain: 'melee', hp: 58, dmg: 10, speed: 130, range: 66, radius: 24, h: 88, cd: 1.3, wind: .38 },
  needler: { name: 'Needler', brain: 'ranged', hp: 48, dmg: 10, speed: 105, range: 400, radius: 24, h: 84, cd: 1.9, wind: .5 },
  bolt: { name: 'Bolt Golem', brain: 'heavy', hp: 210, dmg: 19, speed: 74, range: 86, radius: 44, h: 128, cd: 2.1, wind: .75 },
};

export type Move = 'beam' | 'ring' | 'burst' | 'dash' | 'rain' | 'volley' | 'summon' | 'shield' | 'blink';
export interface BossDef { id: string; name: string; title: string; hp: number; dmg: number; speed: number; radius: number; h: number; rest: number; moves: [Move, number][]; minions: string[] }
export interface LevelDef { name: string; place: string; boss: BossDef; waves: Record<string, number>[] }
export const LEVELS: LevelDef[] = [
  { name: 'Lantern Street', place: 'The night market floods, and something is living in the water.',
    waves: [{ crab: 4, puffer: 1 }, { crab: 4, puffer: 3 }, { crab: 5, puffer: 2, barnacle: 2 }],
    boss: { id: 'murk', name: 'Mother Murk', title: 'She came up through the drains', hp: 1050, dmg: 13, speed: 70, radius: 74, h: 210, rest: 1.7,
      moves: [['beam', 3], ['ring', 3], ['burst', 3], ['summon', 1.4]], minions: ['crab', 'crab', 'puffer'] } },
  { name: 'Midnight Terminus', place: 'The last train left years ago. It has just come back.',
    waves: [{ imp: 4, moth: 2 }, { imp: 5, moth: 3, trunk: 1 }, { imp: 5, moth: 3, trunk: 2 }],
    boss: { id: 'conductor', name: 'The Conductor', title: 'All passengers, final stop', hp: 1450, dmg: 16, speed: 100, radius: 62, h: 215, rest: 1.35,
      moves: [['burst', 2.4], ['ring', 2.4], ['dash', 3], ['rain', 2.6], ['summon', 1.2]], minions: ['imp', 'imp', 'moth'] } },
  { name: 'The Moonlit Loom', place: 'Above the clouds, somebody is unpicking the city thread by thread.',
    waves: [{ puppet: 5, needler: 2 }, { puppet: 5, needler: 3, bolt: 1 }, { puppet: 6, needler: 3, bolt: 2 }],
    boss: { id: 'weftmother', name: 'The Weftmother', title: 'Every ending is hers to cut', hp: 1800, dmg: 18, speed: 95, radius: 66, h: 235, rest: 1.15,
      moves: [['volley', 3], ['beam', 2.4], ['blink', 2], ['rain', 2.6], ['shield', 1.3], ['summon', 1.2], ['ring', 1.6]], minions: ['puppet', 'puppet', 'needler'] } },
];
