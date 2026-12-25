# Bazaar Brawlers

A co-op side-scrolling brawler for 1 to 10 players, in the browser. One player creates a room, shares the link, and everyone fights the same enemies and the same bosses. All characters, art, music and sound are original and made in code, so there are no asset files to license.

## Put it online

You need a free Cloudflare account and Node.js 22 or newer.

```
npm install
npx wrangler login
npm run deploy
```

The last command prints your public address, like `https://bazaar-brawlers.<your-name>.workers.dev`. Open it, press Play, create a room, and share the invite link.

There are no environment variables or secrets to set. `wrangler.jsonc` already holds the Durable Object binding (`ROOMS`) and its migration.

### Or deploy from GitHub (works from a phone browser too)

1. Create a GitHub repository and put these files in it, with `package.json` at the top level.
2. In the Cloudflare dashboard open **Workers & Pages**, choose **Create**, then import the repository.
3. Leave the build command empty and set the deploy command to `npx wrangler deploy`. Keep the project name `bazaar-brawlers` (it must match `name` in `wrangler.jsonc`).
4. Deploy. Every later push to the main branch deploys again.

Deploying while people are playing disconnects them for a moment. They rejoin by themselves and the current level starts over.

## Run it on your computer

```
npm install
npm run dev        # http://localhost:8787
```

To try it from phones on the same Wi-Fi: `npm run dev -- --ip 0.0.0.0`, then open your computer's local address.

## Tests

```
npm test                                          # rules, and bots finishing the game with 1, 2, 5 and 10 players
npm run balance                                   # how hard each hero and team size finds each level
npm run online -- http://localhost:8787 10        # 10 real WebSocket players, first level
npm run online -- http://localhost:8787 10 full   # the same, all three levels
```

You can point `npm run online` at your public address too. That is the best check after deploying.

Last run: all 15 rule checks passed. Live runs with 1, 2 and 5 players cleared level 1, and 10 players finished the whole game in 8 min 46 s with the same boss health on every connection in all 5,291 updates.

## How it fits together

```
src/shared/   config.ts (every balance number), movement.ts, protocol.ts
src/server/   worker.ts        web address routing and room creation
              GameRoom.ts      the Durable Object: sockets, 30 Hz clock, saved copy
              RoomManager.ts   seats, host, hero picks, game phases
              sim/             Simulation, LevelManager, PlayerController, EnemyController,
                               BossController, CombatSystem, AbilitySystem, HealthSystem
src/client/   GameScene, MultiplayerManager, InputController, UIManager, AudioManager, Effects
              art/             all drawing. Replace these files to change the artwork
test/         bots and checks
```

- **One room is one Durable Object.** It runs the only real copy of the fight. Browsers send button presses and never damage, health or pickups.
- **Updates** go out 15 times a second. Other players are blended between updates. Your own hero is predicted, then corrected gently.
- **Dropped players** reconnect by themselves. Their seat and hero are held for 3 minutes in a fight and 45 seconds in the lobby. If the host drops, someone else becomes host.
- **Late joiners** can open the link mid-fight, pick a free hero and drop in.

## Difficulty by team size

Edit `BAL` in `src/shared/config.ts`. `n` is the number of connected players.

| | 1 player | 5 players | 10 players |
|---|---|---|---|
| Mother Murk health | 1,050 | 5,040 | 10,027 |
| The Conductor health | 1,450 | 6,960 | 13,847 |
| The Weftmother health | 1,800 | 8,640 | 17,190 |
| First wave | 5 enemies | 14 | 24 |

Bosses also cannot lose more than about 3% of their health per second, and they always stop at 66% and 33% to roar and call helpers. If players join or leave mid-fight, the boss's health resizes and keeps its percentage.

## Choices that differ from the original brief

- Original characters and setting in place of an existing franchise.
- Plain Canvas in place of Phaser 3: the whole game is under 100 KB compressed, so invite links open fast on phones.
- One Worker serves both the page and the multiplayer server, in place of Pages plus a Worker. That gives one address and one deploy.

## Done

Ten heroes with their own attack, special and passive; three levels of three waves and a boss; nine enemy types; knockouts and revives; health kits; scaling from 1 to 10 players; private rooms, invite links, host handover, reconnecting and late joining; keyboard and touch controls; menus, hero guide, settings, results; original music and sounds.

## Known limits

- Tested with 10 connections to a local Cloudflare server, not yet over the real internet or on 10 physical phones.
- A room lives in one Cloudflare data centre, usually near whoever created it. Friends on another continent will feel more delay on hits.
- Closing the tab (not just losing signal) gives up your seat key. Reopening the link gives you a new seat, and your old hero frees up when its hold ends.
- If the server restarts mid-fight, the current level restarts and its damage totals so far are lost.
- iPhones on silent mode may mute the sound.
- Free Cloudflare accounts have daily limits. Heavy all-day use needs a paid plan.

## Devasura (3D), at `/3d/` and the main link

A 3D co-op game of the war between gods and asuras, for 1 to 10 players. Hanuman, Ravana, Karna, Indra, Ram, Agni, Ganesha, Durga, Shiva and Vishnu, each with six powers, flying, three open lands with four battle sites each, and three asura kings (Mahishasura, Vritra, Indrajit).
It shares this Worker with the first game (now at `/classic`) and has its own rooms (`ArenaRoom` Durable Object).

- `src3d/shared` rules, power and level data, movement; `src3d/server` the fight and the rooms; `src3d/client` graphics, controls, sound
- `src3d/client/Powers.ts` one separate visual for each of the sixty powers; `Vfx.ts` the fire, spark, lightning and light shaders
- `public3d/heroes` the models (`.bin.gz`) and their painted textures; `public3d/art` portraits and power pictures
- `tools3d` the Blender (bpy) scripts that build the models: `python3 gods.py OUT [name...]`. They wrap the owner's character sheets onto 3D bodies, and need those sheets plus the MakeHuman base files
- `npm test` runs both games' tests; `npm run online3d -- http://localhost:8787 10 full` plays a full online game with ten bots

Figures: painted from character sheets supplied by the project owner, on the MakeHuman base mesh (CC0). World, effects, music and sounds are made in code. Rendering uses three.js (MIT). Fonts: Teko and Hind (OFL).
