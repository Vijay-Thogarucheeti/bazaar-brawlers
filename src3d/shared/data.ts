/** Devasura: every figure, power, enemy, boss, level and balance number. */
export const TICK = 30, DT = 1 / TICK, SNAP_EVERY = 2, MAX_PLAYERS = 10;
export const BAL = {
  hp: 100, kitHeal: 25, kitTtl: 10, kitEvery: [7, 12] as [number, number], reviveTime: 3, reviveRange: 3.2, reviveHp: 45, invuln: .7,
  stamina: 100, dodgeCost: 26, boostCost: 9, staminaRegen: 24, ultMax: 100,
  enemyCount: (n: number) => 1 + .24 * (n - 1), enemyHp: (n: number) => 1.12 + .13 * (n - 1), enemyDmg: (n: number) => Math.min(1.3, .68 + .085 * (n - 1)),
  bossHp: (n: number) => 1 + .95 * (n - 1), bossRest: (n: number) => Math.max(.75, 1.4 - .12 * (n - 1)), maxAlive: (n: number) => 4 + Math.round(.9 * n),
  /** However many players attack, a boss loses at most this share of its health per second. */
  bossMaxLoss: .028, gates: [.66, .33],
};

export type Shape = 'shot' | 'beam' | 'nova' | 'burst' | 'zone' | 'dash' | 'leap' | 'chain' | 'bounce';
/** how a power looks */
export type Look = 'fire' | 'light' | 'storm' | 'dark' | 'water' | 'earth' | 'cosmic' | 'net' | 'meteor' | 'lotus' | 'sound' | 'gold' | 'naga';
export interface Power {
  name: string; text: string; shape: Shape; cd: number; dmg: number;
  /** radius or beam width */ r: number; range: number; count?: number; spread?: number; speed?: number; home?: boolean; dur?: number; every?: number;
  kb?: number; stun?: number; slow?: number; burn?: number; pull?: number; heal?: number; cast?: number; move: string; lift?: number;
  look: Look; /** keeps flying through enemies */ pierce?: boolean; /** the zone moves with you */ follow?: boolean; /** the zone travels away from you at this speed */ glide?: number; /** seconds of shield for everyone near */ guard?: number; /** seconds of growing larger and hitting harder */ rage?: number;
}
export interface Hero { id: string; name: string; job: string; line: string; color: string; accent: string; speed: number; taken: number; punch: number; attack: string; bow?: boolean; bars: [number, number, number]; /** the name of the transformed body */ form: string; powers: Power[] }
export const ULT = 5;
/** Skills a player can press: 0-4 the first set, 5 the ultimate, 6-9 the second set. */
export const FIRST = [0, 1, 2, 3, 4], SECOND = [6, 7, 8, 9], POWERS = 11, /** the power of the transformed body */ FORM = 10, BOW = 14, SLAM = 15;
/** what a thrown thing is: hero and power in one number */
export const shotKind = (hero: number, k: number) => hero * 16 + k;
/** An ultimate makes its caster as big as a boss (GIANT = model scale) for GIANT_TIME seconds. */
/** The last blow on a boss: seconds until the ultimate starts, how slow time runs until it lands, then how long the boss takes to fall. */
/** Transforming: seconds it lasts, how much bigger, and how the meter fills (per point of damage, per second). */
export const FORM_TIME = 16, FORM_SIZE = 1.42, FORM_HIT = .05, FORM_SEC = .7;
export const FIN = { cast: 1.3, slow: .5, fall: 5.7, far: 15 };
export const GIANT = 4.4, GIANT_TIME = 8;
const P = (name: string, text: string, shape: Shape, look: Look, cd: number, dmg: number, r: number, range: number, move: string, o: Partial<Power> = {}): Power => ({ name, text, shape, look, cd, dmg, r, range, move, ...o });
/** powers[0..4] are skills; powers[5] is the ultimate, charged by dealing damage; powers[6..9] are the second set. */
export const HEROES: Hero[] = [
  { id: 'hanuman', name: 'Hanuman', form: 'Panchamukhi Hanuman', job: 'Strength and devotion', attack: 'Mace strike', line: 'The mighty son of the wind, who leapt across the ocean.', color: '#ff8a1a', accent: '#ffe08a', speed: 9.6, taken: .8, punch: 12, bars: [5, 5, 4], powers: [
    P('Special leap', 'Leaps high and brings the mace down on the enemy.', 'leap', 'gold', 2.5, 30, 6, 28, 'slam', { kb: 14, stun: .7 }), P('Shockwave', 'Strikes the ground. The wave throws enemies back.', 'nova', 'earth', 5, 30, 10, 0, 'stomp', { kb: 20, stun: .9, cast: .25 }),
    P('Fire aura', 'Sacred fire surrounds him and burns all who come near.', 'zone', 'fire', 9, 9, 6, 1, 'ult', { dur: 5, every: .5, burn: 1.5, follow: true }), P('Devotion heal', 'Prays with full devotion. Heals him and his friends.', 'nova', 'light', 12, 14, 12, 0, 'pray', { cast: .6, heal: 35 }),
    P('Mountain throw', 'Lifts the Dronagiri mountain and throws it.', 'burst', 'earth', 8, 48, 7, 36, 'throw', { cast: .7, kb: 16, stun: 1 }), P('Super strength', 'Grows to a giant and shakes the whole battlefield.', 'nova', 'gold', 0, 110, 22, 0, 'grow', { cast: .6, kb: 24, stun: 1.4, rage: 9 }),
    P('Tail of fire', 'His burning tail sweeps round and round, as it did in Lanka.', 'zone', 'fire', 8, 11, 6.5, 1, 'tandav', { dur: 2.6, every: .26, burn: 2, follow: true }), P('Giant palm', 'A hand as big as a temple comes down from the sky.', 'burst', 'gold', 8, 50, 7.5, 36, 'raise', { cast: .55, kb: 10, stun: 1.3 }),
    P("Vayu's storm", 'His father, the wind, sends a whirlwind that carries enemies away.', 'zone', 'storm', 9, 9, 5.5, 34, 'push', { dur: 2.8, every: .3, glide: 12, pull: .8, lift: 1 }), P('Fruit of the sun', 'He throws the sun that he once tried to eat.', 'shot', 'fire', 7, 46, 5.5, 44, 'throw', { speed: 25, burn: 3, kb: 14 }),
    P('Cosmic protection', 'Five faces guard the whole universe, and the enemy is thrown out of it.', 'nova', 'cosmic', 6, 62, 15, 0, 'raise', { cast: .6, kb: 24, stun: 1.6, heal: 20, guard: 5 })] },
  { id: 'ravana', name: 'Ravana', form: 'Dashamukha', job: 'Emperor of Lanka', attack: 'Chandrahas slash', line: 'Ten heads, twenty arms and a sword given by Shiva.', color: '#a45cff', accent: '#ffcf6a', speed: 8.4, taken: .78, punch: 12, bars: [5, 5, 2], powers: [
    P('Weapon barrage', 'All his arms throw weapons that hunt their targets.', 'shot', 'gold', 1.6, 6, 1, 40, 'throw', { count: 7, spread: .22, speed: 36, home: true }), P("Ravana's fury", 'A burning arrow that passes through everyone.', 'shot', 'fire', 3.5, 30, 1.8, 50, 'shoot', { speed: 48, pierce: true, burn: 3 }),
    P("Demon king's aura", 'A dark shield covers the team and hurts attackers.', 'zone', 'dark', 10, 8, 6.5, 1, 'ult', { dur: 5, every: .5, follow: true, guard: 5 }), P("Tapasvi's meditation", 'Years of penance restore his strength.', 'nova', 'light', 13, 14, 10, 0, 'pray', { cast: .6, heal: 40 }),
    P('Lord of Lanka', 'Purple flames burst out and stun everyone near.', 'nova', 'dark', 7, 36, 11, 0, 'ult', { cast: .35, stun: 1.6, kb: 8 }), P('Dashamukha cosmic form', 'All ten heads rise. Darkness pulls enemies in and destroys them.', 'zone', 'cosmic', 0, 20, 14, 28, 'grow', { dur: 5, every: .45, pull: .7, slow: .5, rage: 6 }),
    P('Pushpaka strike', 'His flying palace passes over the enemy and drops fire.', 'zone', 'fire', 9, 12, 6, 40, 'raise', { dur: 2.6, every: .28, glide: 15, burn: 2 }), P('Maya warriors', 'Shadow warriors step out of him and attack from every side.', 'zone', 'dark', 10, 10, 8, 1, 'ult', { dur: 4, every: .35, follow: true, slow: 1, stun: .15 }),
    P('Chandrahas crescents', 'Three moon blades that cut through everyone.', 'shot', 'dark', 4, 26, 2.2, 44, 'spin', { count: 3, spread: .2, speed: 40, pierce: true, kb: 6 }), P('Lifting of Kailash', 'He lifts a mountain peak and breaks it on the ground.', 'burst', 'earth', 10, 58, 9, 30, 'raise', { cast: .8, kb: 18, stun: 1.3, lift: 1 }),
    P('Dashamukha Mahabala', 'Twenty arms strike with twenty weapons.', 'zone', 'fire', 6, 15, 10, 1, 'tandav', { dur: 3.2, every: .24, follow: true, kb: 3, burn: 1 })] },
  { id: 'karna', name: 'Karna', form: 'Surya Kavacha', job: 'Son of the Sun', attack: 'Vijaya bow', line: 'Born with golden armour. He never refused a gift.', color: '#ff9a2a', accent: '#fff0b0', speed: 9, taken: .84, punch: 10, bow: true, bars: [4, 5, 3], powers: [
    P('Sun-fire barrage', 'Six burning arrows in one shot.', 'shot', 'fire', 1.5, 6.5, 1, 42, 'shoot', { count: 6, spread: .13, speed: 44, burn: 1 }), P("Surya's fury", 'Dashes forward as a blazing spear of sunlight.', 'dash', 'fire', 4, 34, 3.2, 20, 'push', { dur: .32, burn: 2, stun: .5 }),
    P('Kavacha aegis', 'His divine armour protects him and all friends near.', 'nova', 'light', 11, 16, 9, 0, 'ult', { cast: .25, guard: 5, kb: 12 }), P("Surya's blessing", 'The Sun heals the team and burns the enemy.', 'zone', 'light', 12, 7, 8, 1, 'pray', { dur: 4, every: .5, heal: 5, burn: 1 }),
    P('Unstoppable archer', 'A stream of arrows that nothing can block.', 'beam', 'gold', 6, 9, 1.4, 46, 'aim', { dur: 1, every: .12 }), P('Vasavi Shakti', "Indra's weapon. It can be used only once, and it never misses.", 'burst', 'light', 0, 165, 13, 60, 'throw', { cast: .7, kb: 20, stun: 1.6 }),
    P('Nagastra', 'The serpent arrow. It follows its enemy and never lets go.', 'shot', 'naga', 5, 40, 3.2, 52, 'shoot', { speed: 34, home: true, slow: 3, burn: 3 }), P('Chariot charge', 'His golden war chariot runs through the enemy army.', 'dash', 'gold', 6, 42, 4, 28, 'push', { dur: .6, kb: 20, stun: .9 }),
    P('Bhargavastra', 'The sky fills with burning arrows.', 'zone', 'fire', 9, 12, 9, 40, 'shoot', { dur: 3.4, every: .3, burn: 1 }), P('Eye of Surya', 'A ray from the heart of the sun.', 'beam', 'light', 8, 12, 2.4, 50, 'aim', { dur: 1, every: .11, burn: 2, slow: 1 }),
    P('Aditya Vajra', 'The armour opens, and the sun itself shines out.', 'nova', 'light', 6, 72, 16, 0, 'ult', { cast: .6, kb: 16, burn: 4, stun: .8 })] },
  { id: 'indra', name: 'Indra', form: 'Sahasraksha', job: 'King of the devas', attack: 'Vajra strike', line: 'Lord of storms. Rider of the white elephant Airavata.', color: '#ffd23a', accent: '#a8e4ff', speed: 9.4, taken: .86, punch: 10.5, bars: [4, 4, 4], powers: [
    P('Lightning volley', 'Lightning that jumps from enemy to enemy.', 'chain', 'storm', 1.5, 16, 10, 36, 'push', { count: 5 }), P('Divine leap', 'Crosses the sky and lands with thunder.', 'leap', 'storm', 3, 30, 6, 30, 'slam', { stun: .8, kb: 10 }),
    P('Thunderstorm strike', 'Calls lightning from the clouds.', 'burst', 'storm', 5, 44, 6.5, 42, 'raise', { cast: .3, stun: 1.2 }), P('Airavata call', 'The spirit of his elephant shields the whole team.', 'nova', 'gold', 11, 20, 10, 0, 'ult', { cast: .25, guard: 5, kb: 14 }),
    P('Divine focus', 'Heals himself and everyone near him.', 'nova', 'light', 12, 14, 12, 0, 'pray', { cast: .6, heal: 35 }), P("Indra's net", 'A net of stars holds every enemy and strikes them again and again.', 'zone', 'net', 0, 17, 17, 30, 'grow', { dur: 5, every: .42, stun: .5 }),
    P('Vajra throw', 'The diamond thunderbolt strikes one enemy after another.', 'bounce', 'storm', 4, 24, 1.8, 42, 'throw', { count: 7, speed: 46, kb: 8 }), P('Storm giant', 'A tornado full of lightning walks across the field.', 'zone', 'storm', 9, 10, 6.5, 36, 'raise', { dur: 3.4, every: .3, glide: 9, pull: .8, lift: 1 }),
    P('Ring of thunder', 'Lightning falls in a wide circle around him.', 'nova', 'storm', 7, 42, 13, 0, 'ult', { cast: .35, stun: 1.4, kb: 8 }), P('Rainbow bow', 'Seven arrows from Indradhanush, one of each colour.', 'shot', 'net', 5, 14, 1.4, 48, 'shoot', { count: 7, spread: .1, speed: 50, pierce: true, slow: 1.5 }),
    P('Vajra Pralaya', 'A thousand eyes see, and a thousand bolts fall.', 'zone', 'storm', 6, 15, 13, 42, 'raise', { dur: 3, every: .26, stun: .35 })] },
  { id: 'ram', name: 'Ram', form: 'Vishnu with Shesha', job: 'Prince of Ayodhya', attack: 'Kodanda bow', line: 'His arrow, once released, never misses its aim.', color: '#4f9aff', accent: '#ffd27a', speed: 9.4, taken: .88, punch: 10.5, bow: true, bars: [3, 5, 4], powers: [
    P('Arrow barrage', 'Seven golden arrows that find their own targets.', 'shot', 'gold', 1.6, 6, .9, 44, 'shoot', { count: 7, spread: .16, speed: 44, home: true }), P('Divine leap', 'Leaps through the air with a shining sword.', 'leap', 'gold', 3, 30, 5.5, 28, 'slam', { stun: .6 }),
    P('Earth shatter', 'Drives the sword into the ground and breaks it open.', 'burst', 'earth', 5, 40, 7, 18, 'stomp', { cast: .35, kb: 14, stun: 1 }), P('Vanara call', 'The spirits of the vanara army guard the team.', 'zone', 'gold', 11, 9, 8, 1, 'ult', { dur: 5, every: .5, follow: true, guard: 5 }),
    P('Meditation', 'Peace returns, and wounds close.', 'nova', 'light', 12, 14, 12, 0, 'pray', { cast: .6, heal: 35 }), P('Brahmastra', 'The most powerful arrow in creation.', 'beam', 'light', 0, 28, 5, 70, 'aim', { dur: 1.3, every: .15, cast: .5, stun: .4 }),
    P('Varunastra', 'The arrow of the sea. A giant wave washes the enemy away.', 'zone', 'water', 9, 12, 7, 42, 'shoot', { dur: 2.4, every: .28, glide: 17, slow: 2, kb: 9 }), P('Seven sal trees', 'One arrow that goes through seven trees and everything behind them.', 'shot', 'gold', 5, 46, 2.4, 70, 'aim', { speed: 72, pierce: true, kb: 12 }),
    P('Vayavyastra', 'The arrow of the wind throws enemies into the sky.', 'burst', 'storm', 8, 44, 8.5, 42, 'shoot', { cast: .35, kb: 8, stun: 1.2, lift: 1 }), P('Agneyastra', 'The arrow of fire. The ground burns where it falls.', 'burst', 'fire', 9, 54, 9, 46, 'shoot', { cast: .6, kb: 12, burn: 4, stun: .6 }),
    P('Cosmic restoration', 'The galaxy turns in his hand and falls on the enemy.', 'burst', 'cosmic', 6, 74, 13, 46, 'raise', { cast: .7, kb: 16, stun: 1.6, heal: 22 })] },
  { id: 'agni', name: 'Agni', form: 'Seven-tongued Agni', job: 'Agni Dev, god of fire', attack: 'Firestorm slash', line: 'The flame that carries every offering to the gods.', color: '#ff5a1a', accent: '#ffd23a', speed: 9.6, taken: .92, punch: 10, bars: [3, 5, 4], powers: [
    P('Flame spear', 'Throws a spear of fire straight through the enemy line.', 'shot', 'fire', 1.6, 22, 1.8, 46, 'throw', { speed: 46, pierce: true, burn: 2 }), P('Fireball volley', 'Three fireballs that explode.', 'shot', 'fire', 3, 14, 3, 38, 'push', { count: 3, spread: .24, speed: 32, burn: 2 }),
    P('Ram charge', 'Charges on his ram and leaves fire behind.', 'dash', 'fire', 4, 34, 3.4, 22, 'push', { dur: .5, kb: 16, burn: 2 }), P('Molten meteors', 'Burning rocks rain from the sky.', 'zone', 'meteor', 8, 13, 9, 34, 'raise', { dur: 4, every: .45, burn: 2 }),
    P('Cosmic blessing', 'The pure sacred fire heals the team.', 'nova', 'light', 12, 16, 12, 0, 'pray', { cast: .6, heal: 35 }), P('Cosmic world fire', 'He breathes the fire that ends an age.', 'beam', 'fire', 0, 27, 5, 60, 'aim', { dur: 1.5, every: .15, cast: .4, burn: 4 }),
    P('Fire tornado', 'A pillar of turning fire moves through the enemy.', 'zone', 'fire', 9, 11, 5.5, 34, 'raise', { dur: 3.2, every: .28, glide: 10, pull: .7, burn: 3 }), P('Phoenix flight', 'He becomes a bird of flame.', 'dash', 'fire', 5, 40, 4.2, 30, 'push', { dur: .6, burn: 3, kb: 12, stun: .5 }),
    P('Seven tongues', 'His seven flames find seven enemies.', 'shot', 'fire', 5, 11, 2.6, 42, 'spin', { count: 7, spread: .34, speed: 30, home: true, burn: 2 }), P('Burning earth', 'The ground melts and throws up fire.', 'zone', 'meteor', 10, 11, 9, 32, 'stomp', { dur: 4, every: .4, burn: 2, slow: 1 }),
    P('Agni Tejas', 'Seven tongues of flame lick the whole battlefield.', 'zone', 'fire', 6, 15, 12, 1, 'ult', { dur: 3.4, every: .26, follow: true, burn: 3 })] },
  { id: 'ganesha', name: 'Ganesha', form: 'Heramba Ganapati', job: 'Remover of obstacles', attack: 'Axe cleave', line: 'Remember him first, and every path opens.', color: '#ff6f61', accent: '#ffe7a0', speed: 8.4, taken: .72, punch: 11.5, bars: [5, 4, 2], powers: [
    P('Tusk throw', 'His broken tusk flies and jumps between enemies.', 'bounce', 'light', 1.5, 17, 1.4, 38, 'throw', { count: 5, speed: 38 }), P('Modak barrage', 'Golden modaks fall from the sky and burst.', 'zone', 'gold', 6, 12, 8, 30, 'raise', { dur: 3, every: .4, stun: .2 }),
    P('Mouse charge', 'Rides Mushika through the crowd.', 'dash', 'gold', 4, 32, 3.4, 20, 'push', { dur: .5, kb: 16, stun: .8 }), P('Divine shield', 'No obstacle can touch the team for a while.', 'nova', 'water', 11, 16, 12, 0, 'ult', { cast: .25, guard: 6, kb: 14 }),
    P('Deep meditation', 'A lotus opens and heals all who stand near.', 'zone', 'lotus', 12, 6, 8, 1, 'pray', { dur: 4, every: .5, heal: 6, slow: .5 }), P('Cosmic intellect', 'The whole universe turns around him.', 'zone', 'cosmic', 0, 19, 16, 1, 'grow', { dur: 5, every: .45, heal: 4, slow: .4, follow: true, guard: 5 }),
    P('Trunk slam', 'A giant trunk comes down like a falling tree.', 'burst', 'earth', 6, 48, 7.5, 18, 'slam', { cast: .45, kb: 16, stun: 1.2 }), P('Ankusha pull', 'The golden hook drags every enemy to one place.', 'zone', 'gold', 9, 9, 11, 34, 'raise', { dur: 2.6, every: .3, pull: 1, slow: .6 }),
    P('Elephant march', 'A herd of heavenly elephants runs over the enemy.', 'zone', 'earth', 10, 13, 7, 42, 'raise', { dur: 2.5, every: .28, glide: 16, kb: 12, stun: .3 }), P('Pasha noose', 'His divine rope ties the enemy to the ground.', 'burst', 'light', 8, 36, 9, 38, 'throw', { cast: .35, stun: 2.8, slow: 4 }),
    P('Cosmic dominion', 'The words of creation circle him, and every enemy bows.', 'nova', 'gold', 6, 60, 16, 0, 'raise', { cast: .6, stun: 2.6, heal: 24, kb: 8 })] },
  { id: 'durga', name: 'Durga', form: 'Mahakali', job: 'The invincible goddess', attack: 'Sword arc', line: 'All the gods gave her their weapons. She needed only one battle.', color: '#ff3a4a', accent: '#ffd27a', speed: 9.6, taken: .82, punch: 11, bars: [4, 5, 4], powers: [
    P('Trishul thrust', 'A thrust of the trident, wrapped in lightning.', 'beam', 'storm', 2.2, 9, 1.4, 26, 'push', { dur: .35, every: .11, stun: .3 }), P('Chakra slash', 'The disc cuts one enemy after another.', 'bounce', 'fire', 2.5, 18, 1.5, 38, 'throw', { count: 6, speed: 42 }),
    P('Lion charge', 'Her lion breaks through the enemy army.', 'dash', 'gold', 4, 38, 3.8, 24, 'push', { dur: .5, kb: 18, stun: .9 }), P('Lotus barrier', 'A giant lotus shields and heals the team.', 'zone', 'lotus', 11, 7, 8, 1, 'pray', { dur: 4.5, every: .5, heal: 5, guard: 5 }),
    P('Agni wave', 'A ring of flame rolls out in every direction.', 'nova', 'fire', 6, 36, 12, 0, 'spin', { cast: .25, burn: 3, kb: 10 }), P('Mahishasura Mardini', 'The cosmic Durga strikes with every weapon at once.', 'nova', 'gold', 0, 140, 22, 0, 'grow', { cast: .7, kb: 18, stun: 1.8, rage: 8 }),
    P('Storm of eight arms', 'All her weapons turn around her at the same time.', 'zone', 'gold', 8, 12, 6.8, 1, 'tandav', { dur: 2.8, every: .26, follow: true, kb: 3 }), P("Kali's roar", 'The dark goddess opens her eyes, and armies fall silent.', 'nova', 'dark', 9, 44, 14, 0, 'ult', { cast: .4, stun: 2.2, kb: 6 }),
    P('Rain of trishuls', 'Tridents fall from the sky with lightning.', 'zone', 'storm', 9, 13, 9, 38, 'raise', { dur: 3.4, every: .32, stun: .2 }), P('Bow of Vayu', 'Nine shining arrows that find their own way.', 'shot', 'light', 4, 9, 1, 48, 'shoot', { count: 9, spread: .16, speed: 46, home: true }),
    P('Cosmic dissolution', 'Time itself is swallowed in a red galaxy.', 'zone', 'dark', 6, 15, 13, 1, 'tandav', { dur: 3.2, every: .26, follow: true, pull: 1, slow: 1 })] },
  { id: 'shiva', name: 'Shiva', form: 'Veerabhadra', job: 'Mahadev', attack: 'Trishul strike', line: 'He drank the poison so that the world could live.', color: '#4fb8ff', accent: '#ffb54a', speed: 9.4, taken: .78, punch: 12, bars: [5, 5, 4], powers: [
    P('Damru resonance', 'The beat of the drum shakes everything around.', 'nova', 'sound', 3, 24, 10, 0, 'raise', { cast: .15, stun: .9, kb: 8 }), P('Trishul avesh', 'Lightning runs out from the trident.', 'chain', 'storm', 1.8, 17, 10, 38, 'push', { count: 5 }),
    P('Trishul tandav', 'The great dance. Fire circles all around him.', 'zone', 'fire', 8, 13, 7, 1, 'tandav', { dur: 4, every: .4, burn: 1, follow: true }), P('Trinetra', 'The third eye opens, and its fire burns all in line.', 'beam', 'fire', 6, 10, 1.6, 48, 'aim', { dur: 1.1, every: .12, burn: 3 }),
    P('Mahayogi', 'Deep meditation. The Ganga flows and heals the team.', 'zone', 'water', 12, 6, 9, 1, 'pray', { dur: 4, every: .5, heal: 6, slow: .5 }), P('Pashupatastra', 'The weapon that can end creation.', 'burst', 'fire', 0, 160, 17, 45, 'grow', { cast: .9, kb: 22, stun: 1.8, burn: 4 }),
    P('Ganga flood', 'The river falls from his hair and rushes over the enemy.', 'zone', 'water', 9, 12, 7.5, 40, 'raise', { dur: 2.6, every: .28, glide: 15, slow: 2, kb: 9 }), P('Vasuki bind', 'The king of snakes rises and holds everyone in his coils.', 'zone', 'naga', 9, 10, 8, 36, 'throw', { dur: 3, every: .34, stun: .45, burn: 1 }),
    P('Nandi charge', 'His great bull runs, and nothing can stop him.', 'dash', 'earth', 5, 44, 4.2, 26, 'push', { dur: .55, kb: 22, stun: 1 }), P('Ice of Kailash', 'The cold of his mountain bursts from the ground.', 'nova', 'net', 8, 42, 13, 0, 'stomp', { cast: .3, slow: 4, stun: 1.5 }),
    P('Rudra Tandava', 'He dances, and the ground breaks and burns.', 'zone', 'fire', 6, 16, 12, 1, 'tandav', { dur: 3.2, every: .26, follow: true, burn: 2, stun: .25 })] },
  { id: 'vishnu', name: 'Vishnu', form: 'Narasimha', job: 'The preserver', attack: 'Kaumodaki mace', line: 'Whenever dharma falls, he returns.', color: '#5a7dff', accent: '#ffe08a', speed: 9.4, taken: .8, punch: 11.5, bars: [5, 5, 4], powers: [
    P('Chakra throw', 'The Sudarshana chakra cuts through and jumps on.', 'bounce', 'water', 1.6, 17, 1.5, 42, 'throw', { count: 6, speed: 44 }), P('Conch blast', 'The sound of Panchajanya sweeps the enemy away.', 'beam', 'sound', 4, 8, 2.6, 30, 'aim', { dur: .7, every: .12, slow: .6, stun: .2 }),
    P('Gada smash', 'Leaps and breaks the ground with his mace.', 'leap', 'earth', 4, 36, 6.5, 26, 'slam', { kb: 14, stun: .8 }), P('Avatar protection', 'His avatars stand around the team as a shield.', 'zone', 'gold', 11, 9, 8, 1, 'ult', { dur: 5, every: .5, follow: true, guard: 5 }),
    P('Ananta Shayana', 'Rests on the cosmic ocean. The waters heal friends.', 'zone', 'water', 12, 6, 9, 1, 'pray', { dur: 4, every: .5, heal: 6, slow: .4 }), P('Vishwaroop', 'He shows the form that holds the whole universe.', 'nova', 'cosmic', 0, 130, 24, 0, 'grow', { cast: .7, kb: 16, stun: 2, heal: 30 }),
    P('Garuda dive', 'He falls from the sky on the king of birds.', 'leap', 'gold', 5, 44, 7.5, 40, 'slam', { kb: 16, stun: 1 }), P('Matsya wave', 'The great fish brings the ocean with him.', 'zone', 'water', 9, 12, 7.5, 42, 'raise', { dur: 2.5, every: .28, glide: 17, slow: 2, kb: 10 }),
    P('Narasimha claws', 'The man-lion leaps out and tears through the enemy.', 'dash', 'fire', 6, 46, 4.4, 24, 'spin', { dur: .5, kb: 10, stun: 1 }), P('Chakra storm', 'Many Sudarshana chakras circle him and cut everything.', 'zone', 'water', 9, 12, 7.5, 1, 'ult', { dur: 4, every: .3, follow: true, slow: .5 }),
    P('Divine rend', 'Claws that no weapon and no armour can stop.', 'burst', 'gold', 5, 84, 8, 26, 'hit3', { cast: .35, kb: 6, stun: 2, burn: 3 })] },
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
/** The order of the story: the sky kingdom comes first. */
export const STORY = [3, 0, 1, 2];
export interface Level { name: string; text: string; seed: number; foeHp: number; foeDmg: number; waves: Record<string, number>[]; boss: BossDef }
export const LEVELS: Level[] = [
  { name: 'Gates of Swarga', text: 'The asura army has reached the city of the gods.', seed: 11, foeHp: 1, foeDmg: 1, waves: [{ asura: 3 }, { asura: 3, garut: 1 }, { asura: 2, garut: 1, raksha: 1 }],
    boss: { id: 'mahisha', name: 'Mahishasura', title: 'The buffalo demon who drove the gods from heaven', hp: 1350, dmg: 14, speed: 4.2, r: 3.6, y: 4.2, rest: 1.8, moves: [['charge', 2.6, 'Demonic Charge'], ['smash', 3, 'Titan Smash'], ['gore', 2.6, 'Horn Gore'], ['trident', 2.2, 'Avatar of Creation'], ['guard', 1.2, 'Buffalo Hide Barrier'], ['horde', .8, 'Demon Horde'], ['pralaya', 1.6, 'Pralaya Cosmic Form']], adds: ['asura', 'asura', 'garut'] } },
  { name: 'Kurukshetra', text: 'A storm covers the great battlefield.', seed: 29, foeHp: 1.35, foeDmg: 1.2, waves: [{ asura: 3, garut: 1 }, { asura: 3, garut: 2 }, { asura: 3, garut: 1, raksha: 1 }],
    boss: { id: 'vritra', name: 'Vritra', title: 'The serpent who swallowed all the waters', hp: 1750, dmg: 16, speed: 9, r: 3.4, y: 7, rest: 1.5, moves: [['breath', 3, 'Cosmic Breath'], ['claw', 2.8, 'Void Claw'], ['roar', 2.4, 'Dread Roar'], ['stars', 2.4, 'Primal Dominion'], ['guard', 1.2, 'Cosmic Scale Shield'], ['horde', .8, 'Spawn of Chaos'], ['pralaya', 1.6, 'Pralaya Cosmic Void']], adds: ['garut', 'garut', 'asura'] } },
  { name: 'Golden Lanka', text: 'Midnight in the city of gold. The phantom prince is waiting.', seed: 53, foeHp: 1.75, foeDmg: 1.4, waves: [{ asura: 4, garut: 1 }, { asura: 3, garut: 2, raksha: 1 }, { asura: 3, garut: 2, raksha: 2 }],
    boss: { id: 'indrajit', name: 'Indrajit', title: 'The phantom prince who defeated Indra himself', hp: 2200, dmg: 18, speed: 5, r: 3.2, y: 5.5, rest: 1.25, moves: [['barrage', 3, 'Phantom Barrage'], ['maya', 2, 'Maya Shield'], ['bind', 2.4, 'Serpentine Bind'], ['illusion', 2, "Brahma's Illusion"], ['fury', 2.6, "Indra's Fury"], ['guard', 1.2, 'Phantom Veil Barrier'], ['horde', .7, 'Phantom Army'], ['pralaya', 1.6, 'Pralaya Cosmic Illusion']], adds: ['asura', 'garut', 'raksha'] } },
  { name: 'Sky Kingdom', text: 'A storm turns above the floating city. The shadow king has come.', seed: 77, foeHp: .9, foeDmg: .9, waves: [{ asura: 3 }, { asura: 2, garut: 2 }, { asura: 2, garut: 1, raksha: 1 }],
    boss: { id: 'dasha', name: 'Shadow Ravana', title: 'A dark twin of the ten-headed king', hp: 1200, dmg: 13, speed: 4.6, r: 3.4, y: 4.4, rest: 1.8, moves: [['smash', 3, 'Mountain Breaker'], ['barrage', 2.6, 'Twenty Weapons'], ['stars', 2, 'Falling Fire'], ['charge', 2, 'Shadow Charge'], ['guard', 1.2, 'Shield of Lanka'], ['horde', .8, 'Rakshasa Army'], ['pralaya', 1.5, 'Rage of Ten Heads']], adds: ['asura', 'asura', 'garut'] } },
];

/** Fights between players: a duel (first to two rounds) or two teams (most knockouts). */
export type GameMode = 'story' | 'duel' | 'team';
export const PVP = { hit: .24, giant: .7, form: .8, respawn: 5, rounds: 2, duelTime: 99, teamTime: 240, goal: (n: number) => 3 + 2 * n, start: 3.4 };
export const CPU_LEVELS = ['Easy', 'Normal', 'Hard'];
