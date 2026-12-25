/** Neon Monsoon: every hero, power, enemy, boss, level and balance number. */
export const TICK = 30, DT = 1 / TICK, SNAP_EVERY = 2, MAX_PLAYERS = 10;
export const BAL = {
  hp: 100, kitHeal: 25, kitTtl: 10, kitEvery: [7, 12] as [number, number], reviveTime: 3, reviveRange: 3.2, reviveHp: 45, invuln: .7,
  stamina: 100, dodgeCost: 26, boostCost: 9, staminaRegen: 24, ultMax: 100,
  enemyCount: (n: number) => 1 + .42 * (n - 1), enemyHp: (n: number) => 1 + .13 * (n - 1), enemyDmg: (n: number) => Math.min(1.12, .56 + .075 * (n - 1)),
  bossHp: (n: number) => 1 + .95 * (n - 1), bossRest: (n: number) => Math.max(.75, 1.4 - .12 * (n - 1)), maxAlive: (n: number) => 5 + Math.round(1.7 * n),
  /** However many players attack, a boss loses at most this share of its health per second. */
  bossMaxLoss: .028, gates: [.66, .33],
};

export type Shape = 'shot' | 'beam' | 'nova' | 'burst' | 'zone' | 'dash' | 'leap' | 'chain' | 'bounce';
export interface Power {
  name: string; text: string; shape: Shape; cd: number; dmg: number;
  /** radius or beam width */ r: number; range: number; count?: number; spread?: number; speed?: number; home?: boolean; dur?: number; every?: number;
  kb?: number; stun?: number; slow?: number; burn?: number; pull?: number; heal?: number; cast?: number; move: string; lift?: number;
}
export interface Hero { id: string; name: string; job: string; line: string; color: string; accent: string; speed: number; taken: number; punch: number; bars: [number, number, number]; powers: [Power, Power, Power, Power] }
const P = (name: string, text: string, shape: Shape, cd: number, dmg: number, r: number, range: number, move: string, o: Partial<Power> = {}): Power => ({ name, text, shape, cd, dmg, r, range, move, ...o });
/** powers[0..2] are skills; powers[3] is the ultimate, charged by dealing damage. */
export const HEROES: Hero[] = [
  { id: 'siren', name: 'Siren', job: 'Sound', line: 'Her voice emptied stadiums. Now it empties streets.', color: '#ff2f8e', accent: '#ffb3d9', speed: 9.4, taken: .98, punch: 8, bars: [2, 4, 4], powers: [
    P('Pulse', 'Three quick rings of sound that steer to enemies.', 'shot', .8, 7, 1.2, 38, 'push', { count: 3, spread: .16, speed: 38, home: true }), P('Feedback', 'A long beam of noise that hits everything in line.', 'beam', 3, 7.5, 1.3, 34, 'hold', { dur: .8, every: .13, slow: .6 }),
    P('Bass wall', 'A shockwave all around that throws enemies back.', 'nova', 5, 30, 9, 0, 'ult', { kb: 20, stun: .9, cast: .25 }), P('Final encore', 'Eight giant sound rings roll out across the whole arena.', 'nova', 0, 95, 24, 0, 'ult', { kb: 26, stun: 1.6, cast: .6 })] },
  { id: 'rivet', name: 'Rivet', job: 'Magnetism', line: 'The scrapyard follows him around. Literally.', color: '#ff7a1a', accent: '#5fe3ff', speed: 8.4, taken: .82, punch: 11, bars: [4, 4, 2], powers: [
    P('Bolt throw', 'Hurls a wheel of scrap that jumps between enemies.', 'bounce', .9, 13, 1.4, 34, 'throw', { count: 4, speed: 34 }), P('Magnet', 'Drags every enemy near the target into one pile.', 'burst', 3, 20, 9, 30, 'raise', { pull: 1, stun: 1, cast: .35 }),
    P('Car crash', 'Drops a whole wreck from the sky.', 'burst', 5, 44, 5.5, 34, 'slam', { cast: .7, kb: 14, stun: .8 }), P('Junk cyclone', 'A spinning storm of metal grinds everything inside.', 'zone', 0, 17, 11, 26, 'ult', { dur: 5, every: .5, pull: .6, slow: .6 })] },
  { id: 'slag', name: 'Slag', job: 'Molten metal', line: 'He fell in the furnace. The furnace lost.', color: '#ff6a12', accent: '#ffc04a', speed: 7.8, taken: .70, punch: 13, bars: [5, 4, 1], powers: [
    P('Hot hands', 'A short splash of molten metal that keeps burning.', 'burst', .9, 14, 3, 7, 'push', { burn: 3, cast: .12 }), P('Meltdown leap', 'Jumps on a target and splits the ground.', 'leap', 3, 32, 6, 24, 'slam', { kb: 14, stun: .7, burn: 2 }),
    P('Lava pool', 'Melts the street. Enemies inside burn and slow down.', 'zone', 5, 9, 6.5, 24, 'stomp', { dur: 4, every: .5, slow: .5, burn: 1.5 }), P('Foundry', 'The ground erupts in every direction.', 'nova', 0, 120, 19, 0, 'stomp', { cast: .55, kb: 18, burn: 5, stun: 1 })] },
  { id: 'mycel', name: 'Mycel', job: 'Fungus', line: 'Everything ends up in her garden.', color: '#3fd6b0', accent: '#b98cff', speed: 8.8, taken: .92, punch: 8, bars: [3, 3, 3], powers: [
    P('Spore burst', 'A puff that pops on impact and heals friends nearby.', 'shot', .9, 13, 3, 34, 'throw', { speed: 30, heal: 3 }), P('Root net', 'Threads hold every enemy in the area still.', 'burst', 3, 16, 7, 30, 'raise', { stun: 2.2, cast: .25 }),
    P('Rest here', 'A glowing ring that heals the team and slows enemies.', 'zone', 6, 5, 7, 12, 'stomp', { dur: 5, every: .5, heal: 3, slow: .5 }), P('Overgrowth', 'Giant caps burst out everywhere, healing everyone you know.', 'nova', 0, 80, 22, 0, 'ult', { cast: .6, heal: 45, stun: 2 })] },
  { id: 'static', name: 'Static', job: 'Lightning', line: 'Power cuts? Never heard of them.', color: '#ffc815', accent: '#fff6b0', speed: 10, taken: 1, punch: 8, bars: [2, 4, 5], powers: [
    P('Arc', 'Lightning that jumps from enemy to enemy.', 'chain', .8, 12, 9, 32, 'push', { count: 4 }), P('Live wire', 'Shoots forward as a bolt, hitting all in the way.', 'dash', 3, 30, 3, 18, 'dodge', { dur: .28, stun: .6 }),
    P('Blackout', 'A strike from the clouds on your target.', 'burst', 4.5, 42, 5, 40, 'raise', { cast: .3, stun: 1 }), P('Grid failure', 'Lightning hits everywhere at once for five seconds.', 'zone', 0, 17, 16, 28, 'ult', { dur: 5, every: .42, stun: .3 })] },
  { id: 'ori', name: 'Ori', job: 'Living paper', line: 'Every fold is a decision.', color: '#ff4a5a', accent: '#fff6ea', speed: 9.8, taken: 1, punch: 8.5, bars: [2, 4, 4], powers: [
    P('Paper planes', 'Five sharp planes that hunt their own targets.', 'shot', .9, 5.6, .9, 40, 'throw', { count: 5, spread: .3, speed: 36, home: true }), P('Thousand cuts', 'Folds away and slices through the crowd.', 'dash', 3, 32, 3.4, 16, 'spin', { dur: .32 }),
    P('Origami tiger', 'A great paper beast pounces on your target.', 'burst', 5, 45, 5, 34, 'push', { cast: .45, stun: 1, kb: 8 }), P('Senbazuru', 'A thousand cranes pour from the sky.', 'zone', 0, 18, 13, 30, 'ult', { dur: 5, every: .45, slow: .7 })] },
  { id: 'kohl', name: 'Kohl', job: 'Ink', line: 'He writes the ending first.', color: '#d8a336', accent: '#8c1f3a', speed: 9.2, taken: .95, punch: 9.5, bars: [3, 4, 3], powers: [
    P('Brushstroke', 'A wide slash of ink that keeps flying.', 'shot', .8, 14, 2, 26, 'hit2', { speed: 34 }), P('Blot', 'Sinks into the ground and rises on top of the enemy.', 'leap', 3, 30, 5, 28, 'slam', { slow: 2 }),
    P('Redacted', 'A black circle that drags enemies in and eats them.', 'zone', 5.5, 11, 6, 28, 'raise', { dur: 3, every: .4, pull: 1, slow: .6 }), P('Last page', 'One stroke across the whole street.', 'beam', 0, 26, 4.5, 60, 'ult', { dur: 1.3, every: .16, cast: .5, stun: .4 })] },
  { id: 'orbit', name: 'Orbit', job: 'Gravity', line: 'Down is only a suggestion.', color: '#4f6bff', accent: '#9fd8ff', speed: 9, taken: .95, punch: 8.5, bars: [3, 4, 3], powers: [
    P('Moons', 'Three heavy stones that swing into the target.', 'shot', .9, 8.5, 1.4, 34, 'throw', { count: 3, spread: .22, speed: 27, home: true, kb: 6 }), P('Zero G', 'Lifts enemies off the ground, then drops them hard.', 'burst', 3, 26, 7, 32, 'raise', { cast: .3, stun: 1.6, lift: 1 }),
    P('Heavy sky', 'Triple gravity crushes everyone in the ring.', 'zone', 5, 10, 7, 30, 'push', { dur: 3.5, every: .45, slow: .3 }), P('Moonfall', 'She pulls down something very large.', 'burst', 0, 150, 15, 36, 'ult', { cast: 1.1, kb: 24, stun: 1.8 })] },
  { id: 'lumen', name: 'Lumen', job: 'Lantern moths', line: 'They come to the light. So do the monsters.', color: '#ffb13a', accent: '#fff0c0', speed: 9.6, taken: 1, punch: 8, bars: [2, 3, 5], powers: [
    P('Moths', 'Four glowing moths that never miss.', 'shot', .8, 6.5, 1, 42, 'throw', { count: 4, spread: .4, speed: 26, home: true }), P('Lamplight', 'A burning beam of light from the lantern.', 'beam', 3, 8, 1.2, 40, 'hold', { dur: .85, every: .13, burn: 1 }),
    P('Porch light', 'A lantern on the ground. Enemies burn, friends heal.', 'zone', 5.5, 8, 6.5, 24, 'stomp', { dur: 4.5, every: .5, heal: 2, burn: 1 }), P('Dawn chorus', 'Every moth in the city arrives at once.', 'nova', 0, 100, 22, 0, 'ult', { cast: .6, burn: 4, heal: 20 })] },
  { id: 'kiln', name: 'Kiln', job: 'Porcelain', line: 'Broken twice. Stronger three times.', color: '#3f7ae0', accent: '#ffd27a', speed: 8.2, taken: .74, punch: 11.5, bars: [5, 3, 2], powers: [
    P('Shards', 'A fan of razor porcelain. Deadly up close.', 'shot', .9, 5, .9, 20, 'push', { count: 7, spread: .75, speed: 34 }), P('Bull charge', 'Runs straight through anything.', 'dash', 3, 34, 3.2, 17, 'push', { dur: .5, kb: 16, stun: .8 }),
    P('Great vase', 'A giant pot drops and shatters.', 'burst', 5, 40, 6.5, 26, 'slam', { cast: .5, kb: 12, stun: .8 }), P('Golden repair', 'Everything broken comes back together. Friends too.', 'nova', 0, 85, 20, 0, 'ult', { cast: .6, heal: 60, kb: 20, stun: 1.2 })] },
];
export const heroOf = (id: string) => HEROES.find(h => h.id === id)!;

export type Brain = 'melee' | 'flyer' | 'heavy';
export interface Foe { name: string; brain: Brain; hp: number; dmg: number; speed: number; range: number; r: number; h: number; cd: number; wind: number; hover?: number }
/** The Dredge: salvage machines that took the city apart. */
export const FOES: Record<string, Foe> = {
  skitter: { name: 'Skitter', brain: 'melee', hp: 36, dmg: 8, speed: 7, range: 2.3, r: .9, h: 1.3, cd: 1.5, wind: .42 },
  kite: { name: 'Kite', brain: 'flyer', hp: 28, dmg: 7, speed: 7.5, range: 22, r: .9, h: 1, cd: 2.3, wind: .55, hover: 6 },
  hauler: { name: 'Hauler', brain: 'heavy', hp: 120, dmg: 16, speed: 4, range: 3.6, r: 1.7, h: 3.4, cd: 2.4, wind: .85 },
};
export type Move = 'beam' | 'ring' | 'rain' | 'dash' | 'volley' | 'summon' | 'shield' | 'blink';
export interface BossDef { id: string; name: string; title: string; hp: number; dmg: number; speed: number; r: number; /** centre height */ y: number; rest: number; moves: [Move, number][]; adds: string[] }
export interface Level { name: string; text: string; seed: number; foeHp: number; foeDmg: number; waves: Record<string, number>[]; boss: BossDef }
export const LEVELS: Level[] = [
  { name: 'Harbour Gate', text: 'Sunrise. The sea is already in the streets.', seed: 11, foeHp: 1, foeDmg: 1, waves: [{ skitter: 5, kite: 1 }, { skitter: 5, kite: 3 }, { skitter: 5, kite: 2, hauler: 2 }],
    boss: { id: 'harrow', name: 'Harrow', title: 'It was built to demolish one building', hp: 1150, dmg: 14, speed: 4.2, r: 3.6, y: 4.2, rest: 1.8, moves: [['ring', 3], ['beam', 2.6], ['rain', 2.2], ['summon', 1.2]], adds: ['skitter', 'skitter', 'kite'] } },
  { name: 'Signal District', text: 'Noon, and the storm has arrived.', seed: 29, foeHp: 1.35, foeDmg: 1.2, waves: [{ skitter: 5, kite: 3 }, { skitter: 6, kite: 4, hauler: 1 }, { skitter: 5, kite: 4, hauler: 3 }],
    boss: { id: 'undertow', name: 'Undertow', title: 'The flood learned how to fly', hp: 1500, dmg: 16, speed: 9, r: 3.4, y: 7, rest: 1.5, moves: [['dash', 3], ['volley', 3], ['rain', 2.4], ['beam', 1.8], ['summon', 1.1]], adds: ['kite', 'kite', 'skitter'] } },
  { name: 'The Crown', text: 'Midnight. Every light in the city belongs to it.', seed: 53, foeHp: 1.75, foeDmg: 1.4, waves: [{ skitter: 7, kite: 3 }, { skitter: 6, kite: 5, hauler: 2 }, { skitter: 7, kite: 4, hauler: 4 }],
    boss: { id: 'regent', name: 'The Regent', title: 'It crowned itself when nobody was left to object', hp: 1900, dmg: 18, speed: 5, r: 3.2, y: 5.5, rest: 1.25, moves: [['volley', 3], ['beam', 2.6], ['blink', 2], ['rain', 2.6], ['ring', 2], ['shield', 1.4], ['summon', 1.2]], adds: ['skitter', 'kite', 'hauler'] } },
];
