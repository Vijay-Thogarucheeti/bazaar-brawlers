/** Messages between browser and server. */
export const A = { idle: 0, walk: 1, run: 2, jump: 3, attack: 4, special: 5, hurt: 6, ko: 7, cheer: 8, wind: 9, cast: 10, intro: 11, dead: 12, stun: 13 } as const;
export type Phase = 'lobby' | 'playing' | 'clear' | 'defeat' | 'victory';
export interface SeatInfo { s: number; name: string; hero: string | null; on: boolean }
export interface StatRow { s: number; name: string; hero: string; dmg: number; kills: number; kos: number; revives: number; kits: number; up: boolean }
export type ErrCode = 'full' | 'missing' | 'replaced' | 'bad' | 'kicked';
/** [slot,x,y,z,face,anim,hp,specialCooldown*10,flags(1=blink,2=stunned),reviveProgress%] */
export type PSnap = [number, number, number, number, number, number, number, number, number, number];
/** [id,type,x,y,z,face,anim,hp%,flags(1=slow,2=burn,4=stun)] */
export type ESnap = [number, string, number, number, number, number, number, number, number];
/** [id,kind,x,y,z,direction] */
export type QSnap = [number, string, number, number, number, number];
/** [id,kind,x,y,a,b,secondsUntilActive*100,activeProgress%] */
export type HSnap = [number, string, number, number, number, number, number, number];
export interface BossSnap { id: number; k: string; x: number; y: number; z: number; f: number; a: number; hp: number; max: number; sh: number; inv: number }
export type GameEvent = (string | number)[];
export interface Snap {
  t: 's'; k: number; lv: number; b: [number, number]; go: number; left: number; wave: number;
  p: PSnap[]; e: ESnap[]; q: QSnap[]; h: HSnap[]; kits: [number, number, number, number][];
  boss: BossSnap | null; ev: GameEvent[];
}
export type ServerMsg =
  | { t: 'welcome'; you: number; code: string }
  | { t: 'room'; phase: Phase; level: number; host: number; seats: SeatInfo[]; dup: boolean }
  | { t: 'note'; msg: string }
  | { t: 'err'; code: ErrCode; msg: string }
  | { t: 'end'; kind: 'clear' | 'defeat' | 'victory'; level: number; stats: StatRow[]; kills: number; dmg: number; secs: number; auto: number }
  | Snap;
export type ClientMsg =
  | { t: 'hero'; h: string } | { t: 'start' } | { t: 'dup'; v: boolean } | { t: 'next' } | { t: 'again' } | { t: 'leave' }
  | { t: 'i'; x: number; y: number; a: 0 | 1; r: 0 | 1 } | { t: 'j' } | { t: 'k' };
