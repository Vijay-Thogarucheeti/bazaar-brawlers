import type { GameMode } from './data';
export type Phase = 'lobby' | 'playing' | 'clear' | 'defeat' | 'victory' | 'over';
export interface SeatInfo { s: number; name: string; hero: string | null; on: boolean; /** side in a duel or team battle: 0 or 1 */ team: number; /** played by the computer */ bot?: boolean }
export interface Setup { mode: GameMode; /** players on each side */ size: number; world: number; cpu: number }
export interface StatRow { s: number; name: string; hero: string; dmg: number; kills: number; kos: number; revives: number; kits: number; up: boolean }
export type ErrCode = 'full' | 'missing' | 'replaced' | 'bad';
/** Positions are sent as whole numbers, 20 to a metre. */
export const Q = 20;
/** [slot,x,y,z,yaw*100,moveId,moveAge*30,hp,flags,revive%,stamina,ultimate,cooldown of each power (11), transform meter %, seconds left transformed*10, side] flags: 1 blink 2 forced 4 fly 8 down 16 shielded 32 giant 128 transformed */
export type PSnap = number[];
/** [id,type,x,y,z,yaw*100,state,hp%,flags] state: 0 move 1 warning 2 attack 3 stunned; flags: 1 slow 2 burn 4 lifted */
export type ESnap = [number, string, number, number, number, number, number, number, number];
/** [id,kind,x,y,z,yaw*100] kind: shotKind(hero, power), BOW for the bow, or 200+ for enemy shots */
export type QSnap = [number, number, number, number, number, number];
/** [id,kind,x,y,z,a,b,time to active*30,progress%] kind: 0 circle 1 beam 2 ring 3 dash lane 4+ hero zone (4 + hero number) */
export type HSnap = number[];
export interface BossSnap { id: number; k: string; x: number; y: number; z: number; w: number; a: number; hp: number; max: number; sh: number; inv: number }
export type Ev = (string | number)[];
export interface Snap { t: 's'; k: number; lv: number; left: number; wave: number; mode: string; /** where the fight is */ st: [number, number]; p: PSnap[]; e: ESnap[]; q: QSnap[]; h: HSnap[]; kits: [number, number, number, number, number][]; /** broken buildings: [number, storeys left], sent when it changes and once a second */ wr?: number[]; /** player against player: score, seconds left, round */ pv?: { a: number; b: number; t: number; r: number; goal: number; duel: boolean }; boss: BossSnap | null; ev: Ev[] }
export type ServerMsg = { t: 'welcome'; you: number; code: string } | { t: 'room'; phase: Phase; level: number; host: number; seats: SeatInfo[]; dup: boolean; set: Setup } | { t: 'note'; msg: string } | { t: 'say'; s: number; m: string; /** ready-made shout; 0 is a call for help */ q?: number } | { t: 'err'; code: ErrCode; msg: string }
  | { t: 'end'; kind: 'clear' | 'defeat' | 'victory' | 'over'; level: number; /** the level that comes next */ next?: number; /** which side won, and the score */ win?: number; score?: [number, number]; stats: StatRow[]; kills: number; dmg: number; secs: number; auto: number } | Snap;
/** 'i' is held input: move x/z, vertical, buttons (1 attack 2 boost 4 revive), aim yaw and pitch. 'b' is a single press: jump, dodge, land, or power 0-5. */
export type ClientMsg = { t: 'hero'; h: string } | { t: 'start' } | { t: 'setup'; m?: string; n?: number; w?: number; c?: number } | { t: 'side' } | { t: 'dup'; v: boolean } | { t: 'next' } | { t: 'again' } | { t: 'leave' } | { t: 'say'; m: string } | { t: 'shout'; q: number } | { t: 'i'; x: number; z: number; v: number; b: number; y: number; p: number } | { t: 'b'; k: 'j' | 'd' | 'f' | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 't'; y: number; p: number };
export const MOVES = ['', 'air', 'hit1', 'hit2', 'hit3', 'slam', 'dodge', 'hurt', 'push', 'raise', 'spin', 'stomp', 'throw', 'hold', 'ult', 'ko', 'revive', 'cheer', 'shoot', 'pray', 'grow', 'aim', 'tandav'];

/** Ready-made shouts. The first is the Help button. */
export const SHOUTS = ['Help me!', 'Attack the boss!', 'Come here', 'Heal me', 'Run!', 'Wait for me', 'Well done!', 'Thank you'];
