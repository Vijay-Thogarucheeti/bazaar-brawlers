import { BAL, HEROES, heroOf, LEVELS, MAX_PLAYERS } from '../shared/config';
import { A, ServerMsg, Snap } from '../shared/protocol';
import { portrait } from './SpriteCache';
export const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector<T>(s)!;
const el = (tag: string, cls = '', text = '') => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
const num = (n: number) => n.toLocaleString('en-IN');
type Room = Extract<ServerMsg, { t: 'room' }>; type End = Extract<ServerMsg, { t: 'end' }>;
interface Chip { root: HTMLElement; hp: HTMLElement; note: HTMLElement; cd: HTMLElement }

/** Every menu, the lobby and the on-screen display. Player names are only ever set as text. */
export class UIManager {
  me = -1; room: Room | null = null; pick: (h: string) => void = () => {};
  private viewed = HEROES[0].id; private countdown = 0; private bannerT = 0; private teamKey = ''; private chips = new Map<number, Chip>();
  constructor() {
    $('#heroGrid').append(...HEROES.map(h => { const b = el('button', 'hero'); b.dataset.h = h.id; b.append(this.pic(h.id, 96, 92), el('span', '', h.name), el('em')); b.onclick = () => { this.viewed = h.id; this.pick(h.id); this.detail(); }; return b; }));
    $('#guideList').append(...HEROES.map(h => { const r = el('article'), d = el('div'); d.append(el('h3', '', h.name), el('p', 'job', h.job), el('p', '', `${h.basic}. ${h.special}: ${h.specialDesc}`), el('p', 'pass', h.passive)); r.append(this.pic(h.id, 80, 92), d); return r; }));
  }
  private pic(id: string, w: number, h: number) { const cv = document.createElement('canvas'); cv.width = w * 2; cv.height = h * 2; portrait(cv, id, heroOf(id).color); cv.setAttribute('aria-hidden', 'true'); return cv; }
  screen(name: string) { document.querySelectorAll<HTMLElement>('.screen').forEach(s => (s.hidden = s.id !== name)); document.body.dataset.screen = name; }
  modal(id: string | null) { document.querySelectorAll<HTMLElement>('.modal').forEach(m => (m.hidden = m.id !== id)); if (id) $(`#${id} .close`).focus({ preventScroll: true }); }
  toast(t: string) { const e = el('div', '', t), box = $('#toasts'); box.append(e); while (box.children.length > 3) box.firstChild!.remove(); setTimeout(() => e.remove(), 3200); }
  error(t: string) { $('#joinErr').textContent = t; }

  // ---- lobby ----
  private detail() {
    const h = heroOf(this.viewed), left = el('div'), right = el('div', 'bars'), sp = el('p'); sp.append(el('b', '', h.special + ': '), h.specialDesc); left.append(el('h3', '', h.name), el('p', 'job', h.job), el('p', '', h.basic + '.'), sp, el('p', 'pass', h.passive)); right.append(el('p', 'hp', `${BAL.playerHp} HP`));
    ['Toughness', 'Attack', 'Speed'].forEach((n, i) => { const r = el('div'), m = el('i'); m.style.setProperty('--v', String(h.bars[i])); m.setAttribute('aria-label', `${h.bars[i]} of 5`); r.append(el('span', '', n), m); right.append(r); }); $('#heroInfo').replaceChildren(left, right);
  }
  lobby(r: Room) {
    this.room = r; const mine = r.seats.find(s => s.s === this.me), host = r.host === this.me, playing = r.phase !== 'lobby'; if (mine?.hero) this.viewed = mine.hero; this.detail();
    document.querySelectorAll<HTMLButtonElement>('.hero').forEach(b => { const by = r.seats.filter(s => s.hero === b.dataset.h); b.disabled = !r.dup && by.some(s => s.s !== this.me); b.classList.toggle('mine', mine?.hero === b.dataset.h); b.setAttribute('aria-pressed', String(mine?.hero === b.dataset.h)); b.querySelector('em')!.textContent = by.map(s => 'P' + (s.s + 1)).join(' '); });
    $('#count').textContent = `${r.seats.length}/${MAX_PLAYERS}`;
    $('#seats').replaceChildren(...r.seats.map(s => { const li = el('li', s.on ? '' : 'off'), d = el('div'); d.append(el('b', '', `P${s.s + 1} ${s.name}${s.s === this.me ? ' (you)' : ''}`), el('span', '', !s.on ? 'Reconnecting…' : s.hero ? heroOf(s.hero).name : 'Choosing…')); li.append(s.hero ? this.pic(s.hero, 34, 36) : el('i', 'none', '?'), d); if (s.s === r.host) li.append(el('em', '', 'Host')); return li; }));
    const go = $<HTMLButtonElement>('#start'); go.hidden = playing; go.disabled = !host || !r.seats.some(s => s.on && s.hero); go.textContent = host ? (go.disabled ? 'Pick a hero' : 'Start game') : 'Waiting for the host'; $('#dupRow').hidden = !host || playing || $('#lobby').classList.contains('solo'); $<HTMLInputElement>('#dup').checked = r.dup; $('#joinNow').hidden = !playing;
  }

  // ---- during the fight ----
  private buildTeam(r: Room) {
    this.chips.clear(); const all = r.seats.filter(q => q.hero).sort((a, b) => +(b.s === this.me) - +(a.s === this.me));
    $('#team').replaceChildren(...all.map(q => {
      const me = q.s === this.me, root = el('div', 'chip' + (me ? ' me' : '') + (q.on ? '' : ' off')), d = el('div'), bar = el('span', 'bar'), hp = el('i'), cdBox = el('span', 'cd'), cd = el('u'), note = el('small'); bar.append(hp); cdBox.append(cd);
      d.append(el('b', '', `P${q.s + 1} ${q.name}`), bar); if (me) d.append(cdBox, note); root.append(this.pic(q.hero!, me ? 46 : 24, me ? 50 : 26), d); this.chips.set(q.s, { root, hp, note, cd }); return root;
    }));
  }
  hud(s: Snap, r: Room) {
    const lv = LEVELS[s.lv], key = r.seats.map(q => [q.s, q.hero, q.on, q.name].join()).join('|'); if (key !== this.teamKey) { this.teamKey = key; this.buildTeam(r); }
    $('#lvl').textContent = `Level ${s.lv + 1}: ${lv.name}`; $('#left').textContent = s.boss ? (s.left ? `${s.left} helpers left` : 'Boss fight') : s.go ? 'Move right' : `Wave ${s.wave + 1}/3, ${s.left} left`;
    const mine = s.p.find(p => p[0] === this.me);
    for (const p of s.p) { const c = this.chips.get(p[0]); if (!c) continue; c.hp.style.width = p[6] + '%'; c.hp.dataset.l = p[6] > 50 ? '' : p[6] > 25 ? 'mid' : 'low'; c.root.classList.toggle('ko', p[5] === A.ko); }
    if (mine) {
      const c = this.chips.get(this.me), wait = mine[7] / (BAL.specialCd * 10), hero = r.seats.find(q => q.s === this.me)?.hero; if (c && hero) { c.cd.style.width = (1 - wait) * 100 + '%'; c.cd.dataset.r = wait ? '' : '1'; c.note.textContent = `${mine[6]} HP, ${wait ? 'special in ' + (mine[7] / 10).toFixed(1) : heroOf(hero).special + ' ready'}`; }
      const b = $('#bS'); b.style.setProperty('--cd', String(wait)); b.querySelector('span')!.textContent = wait ? String(Math.ceil(mine[7] / 10)) : 'Special'; $('#bR').classList.toggle('call', s.p.some(q => q[5] === A.ko && q[0] !== this.me && Math.hypot(q[1] - mine[1], (q[2] - mine[2]) * 1.5) < BAL.reviveRange));
    }
    const b = s.boss; $('#boss').hidden = !b; if (b) { $('#bossName').textContent = lv.boss.name; $('#bossHp').textContent = `${num(b.hp)} / ${num(b.max)}`; $('#bossFill').style.width = (b.hp / b.max) * 100 + '%'; }
  }
  banner(big: string, small = '', ms = 2200, cls = '') { const b = $('#banner'); b.className = cls; b.replaceChildren(el('strong', '', big), el('span', '', small)); b.hidden = false; clearTimeout(this.bannerT); this.bannerT = window.setTimeout(() => (b.hidden = true), ms); }

  // ---- level complete, defeat and victory ----
  result(e: End) {
    const won = e.kind === 'victory', win = e.kind !== 'defeat', boss = LEVELS[e.level].boss.name; $('#result').className = 'screen ' + e.kind; $('#resTitle').textContent = won ? 'The city wakes up safe' : win ? `Level ${e.level + 1} complete` : 'Everyone is down';
    $('#resSub').textContent = won ? `${boss} is beaten. That was the last of them.` : win ? `${boss} is beaten. Next: ${LEVELS[e.level + 1].name}.` : `${LEVELS[e.level].name} starts again with full health.`;
    const up = e.stats.filter(s => s.up); $('#resHeroes').replaceChildren(...(won && up.length ? up : e.stats).map(s => { const f = el('figure'); f.append(this.pic(s.hero, 74, 80), el('figcaption', '', s.name)); return f; }));
    $('#resTotals').textContent = `${num(e.kills)} enemies defeated, ${num(e.dmg)} damage dealt, ${Math.floor(e.secs / 60)} min ${e.secs % 60} s`;
    $('#resRows').replaceChildren(...[...e.stats].sort((a, b) => b.dmg - a.dmg).map(s => { const tr = el('tr'); [`P${s.s + 1} ${s.name}`, num(s.dmg), num(s.kills), num(s.revives), num(s.kos)].forEach(v => tr.append(el('td', '', v))); return tr; }));
    const until = Date.now() + e.auto * 1000, next = $<HTMLButtonElement>('#next'), again = $<HTMLButtonElement>('#again');
    const tick = () => { const n = Math.max(0, Math.ceil((until - Date.now()) / 1000)), host = this.room?.host === this.me; next.hidden = won; next.disabled = !host; next.textContent = host ? `${win ? 'Continue' : 'Try again'} (${n})` : `${win ? 'Next level' : 'Restarting'} in ${n}`; again.hidden = !host && !won; again.disabled = !host; again.textContent = !won ? 'Back to lobby' : host ? 'Play again' : 'Waiting for the host'; };
    this.stopCountdown(); tick(); this.countdown = window.setInterval(tick, 300); this.screen('result');
  }
  stopCountdown() { clearInterval(this.countdown); }
}
