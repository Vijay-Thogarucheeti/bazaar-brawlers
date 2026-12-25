import { LEVELS } from '../shared/config';
import type { ServerMsg } from '../shared/protocol';
import { AudioManager } from './AudioManager';
import { GameScene } from './GameScene';
import { InputController } from './InputController';
import { MultiplayerManager } from './MultiplayerManager';
import { $, UIManager } from './UIManager';

declare const PREVIEW: boolean; // true only in the single-file solo build
const store = {
  get: (k: string) => { try { return localStorage.getItem('bb-' + k); } catch { return null; } },
  set: (k: string, v: string) => { try { localStorage.setItem('bb-' + k, v); } catch { /* storage blocked */ } },
};
const ui = new UIManager(), audio = new AudioManager(), input = new InputController(), scene = new GameScene($<HTMLCanvasElement>('#game'), input, audio);
let room: Extract<ServerMsg, { t: 'room' }> | null = null, me = -1, sent = '', sentAt = 0;
const net = new MultiplayerManager(onMsg, s => { $('#net').hidden = s !== 'retry'; });
scene.rtt = () => net.rtt;
if (matchMedia('(pointer: coarse)').matches) document.body.classList.add('touch');
addEventListener('touchstart', () => document.body.classList.add('touch'), { once: true, passive: true });
const myHero = () => room?.seats.find(s => s.s === me)?.hero;

function onMsg(m: ServerMsg) {
  switch (m.t) {
    case 'welcome': me = ui.me = scene.me = m.you; $('#code').textContent = m.code; return;
    case 'note': return ui.toast(m.msg);
    case 'err': home(); if (m.code !== 'replaced') { codeBox.value = ''; history.replaceState(null, '', '/'); openJoin(); } ui.error(m.msg); return;
    case 'room': return onRoom(m);
    case 'end':
      input.enabled = scene.running = false; if (!myHero()) return;
      audio.sound(m.kind === 'defeat' ? 'lose' : 'win'); ui.banner(m.kind === 'defeat' ? 'Knocked out' : 'Boss beaten!', '', 1600);
      setTimeout(() => { if (room?.phase === m.kind) ui.result(m); }, 1700); return;
    case 's': scene.push(m); if (room && myHero()) ui.hud(m, room);
  }
}
function onRoom(m: NonNullable<typeof room>) {
  const was = room?.phase, on = document.body.dataset.screen; room = m; scene.seats = m.seats; ui.lobby(m);
  if (m.phase === 'lobby') { ui.stopCountdown(); input.enabled = scene.running = false; scene.menu = true; audio.play(0); ui.screen('lobby'); }
  else if (!myHero()) { input.enabled = false; ui.screen('lobby'); } // arrived mid-fight: choose a free hero and drop in
  else if (m.phase === 'playing' && (was !== 'playing' || on !== 'play')) { ui.stopCountdown(); ui.modal(null); scene.begin(); input.reset(); input.enabled = true; sent = ''; ui.screen('play'); }
}
scene.onEvent = e => {
  if (!myHero()) return; const lv = LEVELS[scene.latest!.lv];
  if (e[0] === 'level') { audio.play(Number(e[1])); ui.banner(lv.name, lv.place, 2600); }
  else if (e[0] === 'wave' && Number(e[1]) > 1) ui.banner(`Wave ${e[1]}`, '', 1300);
  else if (e[0] === 'boss') { audio.play(scene.latest!.lv, true); ui.banner(lv.boss.name, lv.boss.title, 3000, 'boss'); }
  else if (e[0] === 'roar') ui.banner(Number(e[2]) > 1 ? 'Furious!' : 'Angry!', `${lv.boss.name} calls for help`, 1500);
};
// Send input only when it changes, plus a slow repeat in case one was lost during a reconnect.
setInterval(() => {
  if (!input.enabled) return;
  const m = { t: 'i' as const, x: input.x, y: input.y, a: input.attack ? 1 as const : 0 as const, r: input.revive ? 1 as const : 0 as const }, k = JSON.stringify(m), now = performance.now();
  if (k !== sent || now - sentAt > 1500) { sent = k; sentAt = now; net.send(m); }
}, 33);
input.onJump = () => { if (input.enabled) { scene.tryJump(); net.send({ t: 'j' }); } };
input.onSpecial = () => { if (input.enabled) net.send({ t: 'k' }); };

// ---- menus ----
const nameBox = $<HTMLInputElement>('#nick'), codeBox = $<HTMLInputElement>('#codeIn'); nameBox.value = store.get('name') ?? '';
const nick = () => { const n = nameBox.value.trim() || 'Player ' + Math.floor(10 + Math.random() * 90); nameBox.value = n; store.set('name', n); return n; };
const invited = location.pathname.match(/^\/r\/([A-Za-z0-9]{5})\/?$/)?.[1].toUpperCase();
function openJoin() { ui.error(''); $('#createBox').hidden = !!invited && codeBox.value === invited; if ($('#createBox').hidden === false) $('#joinTitle').textContent = 'Play with friends'; ui.screen('join'); }
function home() { room = null; me = -1; input.enabled = scene.running = false; scene.menu = true; ui.stopCountdown(); ui.modal(null); ui.screen('menu'); }
function leave() { net.leave(); if (!PREVIEW) history.replaceState(null, '', '/'); codeBox.value = ''; home(); }
function enter(code: string) { $('#lobby').classList.remove('solo'); history.replaceState(null, '', '/r/' + code); net.join(code, nick()); }
async function busy(b: HTMLButtonElement, f: () => Promise<void>) { b.disabled = true; ui.error(''); try { await f(); } catch (e) { ui.error(e instanceof TypeError ? 'No connection. Check your internet and try again.' : (e as Error).message); } b.disabled = false; }
const on = (id: string, f: (b: HTMLButtonElement) => void) => { const b = $<HTMLButtonElement>(id); b.addEventListener('click', () => { audio.unlock(); audio.sound('click'); f(b); }); };
const solo = () => { $('#lobby').classList.add('solo'); net.practice(nick()); };
const join = (b: HTMLButtonElement) => void busy(b, async () => { const c = codeBox.value.trim().toUpperCase(); if (!/^[A-Z0-9]{5}$/.test(c)) throw new Error('Room codes have 5 letters or numbers.'); if (!(await MultiplayerManager.exists(c))) throw new Error('No room has that code. Check it, or create a new room.'); enter(c); });
on('#playBtn', PREVIEW ? solo : openJoin); on('#create', b => void busy(b, async () => enter(await MultiplayerManager.create()))); on('#joinBtn', join); on('#solo', solo); on('#joinBack', leave);
codeBox.addEventListener('keydown', e => { if (e.key === 'Enter') join($<HTMLButtonElement>('#joinBtn')); });
on('#start', () => net.send({ t: 'start' })); on('#next', () => net.send({ t: 'next' })); on('#again', () => net.send({ t: 'again' })); for (const b of ['#resLeave', '#lobbyLeave', '#quit']) on(b, leave);
on('#howBtn', () => ui.modal('how')); on('#guideBtn', () => ui.modal('guide')); on('#setBtn', () => ui.modal('settings')); on('#pause', () => ui.modal('settings'));
document.querySelectorAll<HTMLElement>('.modal .close').forEach(b => b.addEventListener('click', () => ui.modal(null))); addEventListener('keydown', e => { if (e.key === 'Escape') ui.modal(null); });
$('#dup').addEventListener('change', e => net.send({ t: 'dup', v: (e.target as HTMLInputElement).checked })); ui.pick = h => { audio.unlock(); audio.sound('a_' + h); net.send({ t: 'hero', h }); };
on('#copy', () => {
  const url = `${location.origin}/r/${net.code}`;
  if (navigator.share && document.body.classList.contains('touch')) void navigator.share({ title: 'Bazaar Brawlers', text: 'Join my Bazaar Brawlers room', url }).catch(() => {});
  else void navigator.clipboard.writeText(url).then(() => ui.toast('Invite link copied'), () => ui.toast(url));
});
const mVol = $<HTMLInputElement>('#mVol'), sVol = $<HTMLInputElement>('#sVol'), shake = $<HTMLInputElement>('#shake');
const applySettings = () => { audio.volume(+mVol.value / 100, +sVol.value / 100); scene.fx.allowShake = shake.checked; store.set('set', JSON.stringify([mVol.value, sVol.value, shake.checked])); };
if (matchMedia('(prefers-reduced-motion: reduce)').matches) shake.checked = false;
try { const v = JSON.parse(store.get('set') ?? 'null'); if (v) [mVol.value, sVol.value, shake.checked] = v; } catch { /* use defaults */ }
for (const i of [mVol, sVol, shake]) i.addEventListener('input', applySettings); applySettings();
addEventListener('pointerdown', () => audio.unlock()); addEventListener('keydown', () => audio.unlock()); audio.play(0);
if (PREVIEW) { document.body.classList.add('preview'); $('#playBtn').textContent = 'Play solo'; }
ui.screen('menu'); if (invited && !PREVIEW) { codeBox.value = invited; $('#joinTitle').textContent = `You are invited to room ${invited}`; openJoin(); }
