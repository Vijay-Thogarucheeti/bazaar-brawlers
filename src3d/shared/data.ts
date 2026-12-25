/** Devasura: every figure, power, enemy, boss, level and balance number. */
export const TICK = 30, DT = 1 / TICK, SNAP_EVERY = 2, MAX_PLAYERS = 10;
export const BAL = {
  hp: 100, kitHeal: 25, kitTtl: 10, kitEvery: [7, 12] as [number, number], reviveTime: 3, reviveRange: 3.2, reviveHp: 45, invuln: .7,
  stamina: 100, dodgeCost: 26, boostCost: 9, staminaRegen: 24, ultMax: 100,
  enemyCount: (n: number) => 1 + .24 * (n - 1), enemyHp: (n: number) => 1 + .13 * (n - 1), enemyDmg: (n: number) => Math.min(1.3, .68 + .085 * (n - 1)),
  bossHp: (n: number) => 1 + .95 * (n - 1), bossRest: (n: number) => Math.max(.75, 1.4 - .12 * (n - 1)), maxAlive: (n: number) => 4 + Math.round(.9 * n),
  /** However many players attack, a boss loses at most this share of its health per second. */
  bossMaxLoss: .028, gates: [.66, .33],
};

export type Shape = 'shot' | 'beam' | 'nova' | 'burst' | 'zone' | 'dash' | 'leap' | 'chain' | 'bounce';
/** how a power looks */
export type Look = 'fire' | 'light' | 'storm' | 'dark' | 'water' | 'earth' | 'cosmic' | 'net' | 'meteor' | 'lotus' | 'sound' | 'gold';
export interface Power {
  name: string; text: string; shape: Shape; cd: number; dmg: number;
  /** radius or beam width */ r: number; range: number; count?: number; spread?: number; speed?: number; home?: boolean; dur?: number; every?: number;
  kb?: number; stun?: number; slow?: number; burn?: number; pull?: number; heal?: number; cast?: number; move: string; lift?: number;
  look: Look; /** keeps flying through enemies */ pierce?: boolean; /** the zone moves with you */ follow?: boolean; /** seconds of shield for everyone near */ guard?: number; /** seconds of growing larger and hitting harder */ rage?: number;
}
export interface Hero { id: string; name: string; job: string; line: string; color: string; accent: string; speed: number; taken: number; punch: number; attack: string; bow?: boolean; bars: [number, number, number]; powers: Power[] }
export const ULT = 5;
/** An ultimate makes its caster as big as a boss (GIANT = model scale) for GIANT_TIME seconds. */
export const GIANT = 4.4, GIANT_TIME = 8;
const P = (name: string, text: string, shape: Shape, look: Look, cd: number, dmg: number, r: number, range: number, move: string, o: Partial<Power> = {}): Power => ({ name, text, shape, look, cd, dmg, r, range, move, ...o });
/** powers[0..4] are skills; powers[5] is the ultimate, charged by dealing damage. */
export const HEROES: Hero[] = [
  { id: 'hanuman', name: 'Hanuman', job: 'Strength and devotion', attack: 'Mace strike', line: 'The mighty son of the wind, who leapt across the ocean.', color: '#ff8a1a', accent: '#ffe08a', speed: 9.6, taken: .8, punch: 12, bars: [5, 5, 4], powers: [
    P('Special leap', 'Leaps high and brings the mace down on the enemy.', 'leap', 'gold', 2.5, 30, 6, 28, 'slam', { kb: 14, stun: .7 }), P('Shockwave', 'Strikes the ground. The wave throws enemies back.', 'nova', 'earth', 5, 30, 10, 0, 'stomp', { kb: 20, stun: .9, cast: .25 }),
    P('Fire aura', 'Sacred fire surrounds him and burns all who come near.', 'zone', 'fire', 9, 9, 6, 1, 'ult', { dur: 5, every: .5, burn: 1.5, follow: true }), P('Devotion heal', 'Prays with full devotion. Heals him and his friends.', 'nova', 'light', 12, 14, 12, 0, 'pray', { cast: .6, heal: 35 }),
    P('Mountain throw', 'Lifts the Dronagiri mountain and throws it.', 'burst', 'earth', 8, 48, 7, 36, 'throw', { cast: .7, kb: 16, stun: 1 }), P('Super strength', 'Grows to a giant and shakes the whole battlefield.', 'nova', 'gold', 0, 110, 22, 0, 'grow', { cast: .6, kb: 24, stun: 1.4, rage: 9 })] },
  { id: 'ravana', name: 'Ravana', job: 'Emperor of Lanka', attack: 'Chandrahas slash', line: 'Ten heads, twenty arms and a sword given by Shiva.', color: '#a45cff', accent: '#ffcf6a', speed: 8.4, taken: .78, punch: 12, bars: [5, 5, 2], powers: [
    P('Weapon barrage', 'All his arms throw weapons that hunt their targets.', 'shot', 'gold', 1.6, 6, 1, 40, 'throw', { count: 7, spread: .22, speed: 36, home: true }), P("Ravana's fury", 'A burning arrow that passes through everyone.', 'shot', 'fire', 3.5, 30, 1.8, 50, 'shoot', { speed: 48, pierce: true, burn: 3 }),
    P("Demon king's aura", 'A dark shield covers the team and hurts attackers.', 'zone', 'dark', 10, 8, 6.5, 1, 'ult', { dur: 5, every: .5, follow: true, guard: 5 }), P("Tapasvi's meditation", 'Years of penance restore his strength.', 'nova', 'light', 13, 14, 10, 0, 'pray', { cast: .6, heal: 40 }),
    P('Lord of Lanka', 'Purple flames burst out and stun everyone near.', 'nova', 'dark', 7, 36, 11, 0, 'ult', { cast: .35, stun: 1.6, kb: 8 }), P('Dashamukha cosmic form', 'All ten heads rise. Darkness pulls enemies in and destroys them.', 'zone', 'cosmic', 0, 20, 14, 28, 'grow', { dur: 5, every: .45, pull: .7, slow: .5, rage: 6 })] },
  { id: 'karna', name: 'Karna', job: 'Son of the Sun', attack: 'Vijaya bow', line: 'Born with golden armour. He never refused a gift.', color: '#ff9a2a', accent: '#fff0b0', speed: 9, taken: .84, punch: 10, bow: true, bars: [4, 5, 3], powers: [
    P('Sun-fire barrage', 'Six burning arrows in one shot.', 'shot', 'fire', 1.5, 6.5, 1, 42, 'shoot', { count: 6, spread: .13, speed: 44, burn: 1 }), P("Surya's fury", 'Dashes forward as a blazing spear of sunlight.', 'dash', 'fire', 4, 34, 3.2, 20, 'push', { dur: .32, burn: 2, stun: .5 }),
    P('Kavacha aegis', 'His divine armour protects him and all friends near.', 'nova', 'light', 11, 16, 9, 0, 'ult', { cast: .25, guard: 5, kb: 12 }), P("Surya's blessing", 'The Sun heals the team and burns the enemy.', 'zone', 'light', 12, 7, 8, 1, 'pray', { dur: 4, every: .5, heal: 5, burn: 1 }),
    P('Unstoppable archer', 'A stream of arrows that nothing can block.', 'beam', 'gold', 6, 9, 1.4, 46, 'aim', { dur: 1, every: .12 }), P('Vasavi Shakti', "Indra's weapon. It can be used only once, and it never misses.", 'burst', 'light', 0, 165, 13, 60, 'throw', { cast: .7, kb: 20, stun: 1.6 })] },
  { id: 'indra', name: 'Indra', job: 'King of the devas', attack: 'Vajra strike', line: 'Lord of storms. Rider of the white elephant Airavata.', color: '#ffd23a', accent: '#a8e4ff', speed: 9.4, taken: .86, punch: 10.5, bars: [4, 4, 4], powers: [
    P('Lightning volley', 'Lightning that jumps from enemy to enemy.', 'chain', 'storm', 1.5, 16, 10, 36, 'push', { count: 5 }), P('Divine leap', 'Crosses the sky and lands with thunder.', 'leap', 'storm', 3, 30, 6, 30, 'slam', { stun: .8, kb: 10 }),
    P('Thunderstorm strike', 'Calls lightning from the clouds.', 'burst', 'storm', 5, 44, 6.5, 42, 'raise', { cast: .3, stun: 1.2 }), P('Airavata call', 'The spirit of his elephant shields the whole team.', 'nova', 'gold', 11, 20, 10, 0, 'ult', { cast: .25, guard: 5, kb: 14 }),
    P('Divine focus', 'Heals himself and everyone near him.', 'nova', 'light', 12, 14, 12, 0, 'pray', { cast: .6, heal: 35 }), P("Indra's net", 'A net of stars holds every enemy and strikes them again and again.', 'zone', 'net', 0, 17, 17, 30, 'grow', { dur: 5, every: .42, stun: .5 })] },
  { id: 'ram', name: 'Ram', job: 'Prince of Ayodhya', attack: 'Kodanda bow', line: 'His arrow, once released, never misses its aim.', color: '#4f9aff', accent: '#ffd27a', speed: 9.4, taken: .88, punch: 10.5, bow: true, bars: [3, 5, 4], powers: [
    P('Arrow barrage', 'Seven golden arrows that find their own targets.', 'shot', 'gold', 1.6, 6, .9, 44, 'shoot', { count: 7, spread: .16, speed: 44, home: true }), P('Divine leap', 'Leaps through the air with a shining sword.', 'leap', 'gold', 3, 30, 5.5, 28, 'slam', { stun: .6 }),
    P('Earth shatter', 'Drives the sword into the ground and breaks it open.', 'burst', 'earth', 5, 40, 7, 18, 'stomp', { cast: .35, kb: 14, stun: 1 }), P('Vanara call', 'The spirits of the vanara army guard the team.', 'zone', 'gold', 11, 9, 8, 1, 'ult', { dur: 5, every: .5, follow: true, guard: 5 }),
    P('Meditation', 'Peace returns, and wounds close.', 'nova', 'light', 12, 14, 12, 0, 'pray', { cast: .6, heal: 35 }), P('Brahmastra', 'The most powerful arrow in creation.', 'beam', 'light', 0, 28, 5, 70, 'aim', { dur: 1.3, every: .15, cast: .5, stun: .4 })] },
  { id: 'agni', name: 'Agni', job: 'Agni Dev, god of fire', attack: 'Firestorm slash', line: 'The flame that carries every offering to the gods.', color: '#ff5a1a', accent: '#ffd23a', speed: 9.6, taken: .92, punch: 10, bars: [3, 5, 4], powers: [
    P('Flame spear', 'Throws a spear of fire straight through the enemy line.', 'shot', 'fire', 1.6, 22, 1.8, 46, 'throw', { speed: 46, pierce: true, burn: 2 }), P('Fireball volley', 'Three fireballs that explode.', 'shot', 'fire', 3, 14, 3, 38, 'push', { count: 3, spread: .24, speed: 32, burn: 2 }),
    P('Ram charge', 'Charges on his ram and leaves fire behind.', 'dash', 'fire', 4, 34, 3.4, 22, 'push', { dur: .5, kb: 16, burn: 2 }), P('Molten meteors', 'Burning rocks rain from the sky.', 'zone', 'meteor', 8, 13, 9, 34, 'raise', { dur: 4, every: .45, burn: 2 }),
    P('Cosmic blessing', 'The pure sacred fire heals the team.', 'nova', 'light', 12, 16, 12, 0, 'pray', { cast: .6, heal: 35 }), P('Cosmic world fire', 'He breathes the fire that ends an age.', 'beam', 'fire', 0, 27, 5, 60, 'aim', { dur: 1.5, every: .15, cast: .4, burn: 4 })] },
  { id: 'ganesha', name: 'Ganesha', job: 'Remover of obstacles', attack: 'Axe cleave', line: 'Remember him first, and every path opens.', color: '#ff6f61', accent: '#ffe7a0', speed: 8.4, taken: .72, punch: 11.5, bars: [5, 4, 2], powers: [
    P('Tusk throw', 'His broken tusk flies and jumps between enemies.', 'bounce', 'light', 1.5, 17, 1.4, 38, 'throw', { count: 5, speed: 38 }), P('Modak barrage', 'Golden modaks fall from the sky and burst.', 'zone', 'gold', 6, 12, 8, 30, 'raise', { dur: 3, every: .4, stun: .2 }),
    P('Mouse charge', 'Rides Mushika through the crowd.', 'dash', 'gold', 4, 32, 3.4, 20, 'push', { dur: .5, kb: 16, stun: .8 }), P('Divine shield', 'No obstacle can touch the team for a while.', 'nova', 'water', 11, 16, 12, 0, 'ult', { cast: .25, guard: 6, kb: 14 }),
    P('Deep meditation', 'A lotus opens and heals all who stand near.', 'zone', 'lotus', 12, 6, 8, 1, 'pray', { dur: 4, every: .5, heal: 6, slow: .5 }), P('Cosmic intellect', 'The whole universe turns around him.', 'zone', 'cosmic', 0, 19, 16, 1, 'grow', { dur: 5, every: .45, heal: 4, slow: .4, follow: true, guard: 5 })] },
  { id: 'durga', name: 'Durga', job: 'The invincible goddess', attack: 'Sword arc', line: 'All the gods gave her their weapons. She needed only one battle.', color: '#ff3a4a', accent: '#ffd27a', speed: 9.6, taken: .82, punch: 11, bars: [4, 5, 4], powers: [
    P('Trishul thrust', 'A thrust of the trident, wrapped in lightning.', 'beam', 'storm', 2.2, 9, 1.4, 26, 'push', { dur: .35, every: .11, stun: .3 }), P('Chakra slash', 'The disc cuts one enemy after another.', 'bounce', 'fire', 2.5, 18, 1.5, 38, 'throw', { count: 6, speed: 42 }),
    P('Lion charge', 'Her lion breaks through the enemy army.', 'dash', 'gold', 4, 38, 3.8, 24, 'push', { dur: .5, kb: 18, stun: .9 }), P('Lotus barrier', 'A giant lotus shields and heals the team.', 'zone', 'lotus', 11, 7, 8, 1, 'pray', { dur: 4.5, every: .5, heal: 5, guard: 5 }),
    P('Agni wave', 'A ring of flame rolls out in every direction.', 'nova', 'fire', 6, 36, 12, 0, 'spin', { cast: .25, burn: 3, kb: 10 }), P('Mahishasura Mardini', 'The cosmic Durga strikes with every weapon at once.', 'nova', 'gold', 0, 140, 22, 0, 'grow', { cast: .7, kb: 18, stun: 1.8, rage: 8 })] },
  { id: 'shiva', name: 'Shiva', job: 'Mahadev', attack: 'Trishul strike', line: 'He drank the poison so that the world could live.', color: '#4fb8ff', accent: '#ffb54a', speed: 9.4, taken: .78, punch: 12, bars: [5, 5, 4], powers: [
    P('Damru resonance', 'The beat of the drum shakes everything around.', 'nova', 'sound', 3, 24, 10, 0, 'raise', { cast: .15, stun: .9, kb: 8 }), P('Trishul avesh', 'Lightning runs out from the trident.', 'chain', 'storm', 1.8, 17, 10, 38, 'push', { count: 5 }),
    P('Trishul tandav', 'The great dance. Fire circles all around him.', 'zone', 'fire', 8, 13, 7, 1, 'tandav', { dur: 4, every: .4, burn: 1, follow: true }), P('Trinetra', 'The third eye opens, and its fire burns all in line.', 'beam', 'fire', 6, 10, 1.6, 48, 'aim', { dur: 1.1, every: .12, burn: 3 }),
    P('Mahayogi', 'Deep meditation. The Ganga flows and heals the team.', 'zone', 'water', 12, 6, 9, 1, 'pray', { dur: 4, every: .5, heal: 6, slow: .5 }), P('Pashupatastra', 'The weapon that can end creation.', 'burst', 'fire', 0, 160, 17, 45, 'grow', { cast: .9, kb: 22, stun: 1.8, burn: 4 })] },
  { id: 'vishnu', name: 'Vishnu', job: 'The preserver', attack: 'Kaumodaki mace', line: 'Whenever dharma falls, he returns.', color: '#5a7dff', accent: '#ffe08a', speed: 9.4, taken: .8, punch: 11.5, bars: [5, 5, 4], powers: [
    P('Chakra throw', 'The Sudarshana chakra cuts through and jumps on.', 'bounce', 'water', 1.6, 17, 1.5, 42, 'throw', { count: 6, speed: 44 }), P('Conch blast', 'The sound of Panchajanya sweeps the enemy away.', 'beam', 'sound', 4, 8, 2.6, 30, 'aim', { dur: .7, every: .12, slow: .6, stun: .2 }),
    P('Gada smash', 'Leaps and breaks the ground with his mace.', 'leap', 'earth', 4, 36, 6.5, 26, 'slam', { kb: 14, stun: .8 }), P('Avatar protection', 'His avatars stand around the team as a shield.', 'zone', 'gold', 11, 9, 8, 1, 'ult', { dur: 5, every: .5, follow: true, guard: 5 }),
    P('Ananta Shayana', 'Rests on the cosmic ocean. The waters heal friends.', 'zone', 'water', 12, 6, 9, 1, 'pray', { dur: 4, every: .5, heal: 6, slow: .4 }), P('Vishwaroop', 'He shows the form that holds the whole universe.', 'nova', 'cosmic', 0, 130, 24, 0, 'grow', { cast: .7, kb: 16, stun: 2, heal: 30 })] },
];
export const heroOf = (id: string) => HEROES.find(h => h.id === id)!;

export type Brain = 'melee' | 'flyer' | 'heavy';
export interface Foe { name: string; brain: Brain; hp: number; dmg: number; speed: number; range: number; r: number; h: number; cd: number; wind: number; hover?: number }
/** The asura army. */
export const FOES: Record<string, Foe> = {
  asura: { name: 'Rakshasa soldier', brain: 'melee', hp: 46, dmg: 8, speed: 5.4, range: 2.5, r: .8, h: 1.9, cd: 1.5, wind: .42 },
  garut: { name: 'Winged rakshasa', brain: 'flyer', hp: 34, dmg: 7, speed: 6, range: 22, r: .9, h: 1.9, cd: 2.3, wind: .55, hover: 6 },
  raksha: { name: 'Rakshasa berserker', brain: 'heavy', hp: 150, dmg: 16, speed: 4, range: 3.6, r: 1.5, h: 3.6, cd: 2.4, wind: .85 },
};
/** Boss powers, from the picture sheets. */
export type Move = 'charge' | 'smash' | 'gore' | 'guard' | 'trident' | 'horde' | 'pralaya' | 'breath' | 'claw' | 'roar' | 'stars' | 'barrage' | 'maya' | 'bind' | 'illusion' | 'fury';
/** How an enemy hazard looks. */
export const STYLE = { plain: 0, smash: 1, gore: 2, stars: 3, trident: 4, fury: 5, claw: 6, pralaya: 7, illusion: 8, bind: 9, breath: 10, roar: 11, charge: 12, maya: 13, blade: 14 } as const;
export interface BossDef { id: string; name: string; title: string; hp: number; dmg: number; speed: number; r: number; /** centre height */ y: number; rest: number; moves: [Move, number, string][]; adds: string[] }
export interface Level { name: string; text: string; seed: number; foeHp: number; foeDmg: number; waves: Record<string, number>[]; boss: BossDef }
export const LEVELS: Level[] = [
  { name: 'Gates of Swarga', text: 'The asura army has reached the city of the gods.', seed: 11, foeHp: 1, foeDmg: 1, waves: [{ asura: 3 }, { asura: 3, garut: 1 }, { asura: 2, garut: 1, raksha: 1 }],
    boss: { id: 'mahisha', name: 'Mahishasura', title: 'The buffalo demon who drove the gods from heaven', hp: 1150, dmg: 14, speed: 4.2, r: 3.6, y: 4.2, rest: 1.8, moves: [['charge', 2.6, 'Demonic Charge'], ['smash', 3, 'Titan Smash'], ['gore', 2.6, 'Horn Gore'], ['trident', 2.2, 'Avatar of Creation'], ['guard', 1.2, 'Buffalo Hide Barrier'], ['horde', .8, 'Demon Horde'], ['pralaya', 1.6, 'Pralaya Cosmic Form']], adds: ['asura', 'asura', 'garut'] } },
  { name: 'Kurukshetra', text: 'A storm covers the great battlefield.', seed: 29, foeHp: 1.35, foeDmg: 1.2, waves: [{ asura: 3, garut: 1 }, { asura: 3, garut: 2 }, { asura: 3, garut: 1, raksha: 1 }],
    boss: { id: 'vritra', name: 'Vritra', title: 'The serpent who swallowed all the waters', hp: 1500, dmg: 16, speed: 9, r: 3.4, y: 7, rest: 1.5, moves: [['breath', 3, 'Cosmic Breath'], ['claw', 2.8, 'Void Claw'], ['roar', 2.4, 'Dread Roar'], ['stars', 2.4, 'Primal Dominion'], ['guard', 1.2, 'Cosmic Scale Shield'], ['horde', .8, 'Spawn of Chaos'], ['pralaya', 1.6, 'Pralaya Cosmic Void']], adds: ['garut', 'garut', 'asura'] } },
  { name: 'Golden Lanka', text: 'Midnight in the city of gold. The phantom prince is waiting.', seed: 53, foeHp: 1.75, foeDmg: 1.4, waves: [{ asura: 4, garut: 1 }, { asura: 3, garut: 2, raksha: 1 }, { asura: 3, garut: 2, raksha: 2 }],
    boss: { id: 'indrajit', name: 'Indrajit', title: 'The phantom prince who defeated Indra himself', hp: 1900, dmg: 18, speed: 5, r: 3.2, y: 5.5, rest: 1.25, moves: [['barrage', 3, 'Phantom Barrage'], ['maya', 2, 'Maya Shield'], ['bind', 2.4, 'Serpentine Bind'], ['illusion', 2, "Brahma's Illusion"], ['fury', 2.6, "Indra's Fury"], ['guard', 1.2, 'Phantom Veil Barrier'], ['horde', .7, 'Phantom Army'], ['pralaya', 1.6, 'Pralaya Cosmic Illusion']], adds: ['asura', 'garut', 'raksha'] } },
];
