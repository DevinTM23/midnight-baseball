# Midnight Baseball

Browser baseball game in TypeScript with Vite. Sister to `~/games/midnight-hoops`, `midnight-hockey` and `midnight-fc`, which must not be changed from here.

## Commands
- `npm run dev`: the game at http://127.0.0.1:5202
- `npm run typecheck`, `npm test`, `npm run e2e` (Playwright, uses installed Chrome). Run all three before a pull request.
- `node tools/balance.mjs` plays computer games and prints averages; `node tools/timing.mjs` shows what early and late swings lead to. `node tools/pitching.mjs [innings] [level]` shows runs allowed by good and bad pitching. `node tools/steals.mjs` shows how often steals work. `node tools/variety.mjs` shows what balls in play turn into for a person, and can try numbers: `node tools/variety.mjs 60 slope=0.25`. Run all three after changing `tuning.ts`.

## Layout
- `packages/sim/src`: the rules, with no browser code. Everything random goes through `rng.ts`, so the same seed gives the same result. No built-in trig. Numbers that shape the feel are in `tuning.ts`.
  - `play.ts` one pitch and whatever follows; `flight.ts` where a hit ball goes; `swing.ts` timing; `pitch.ts` pitches and the zone; `runners.ts`; `field.ts` distances; `bot.ts` the computer; `match.ts` count, innings and box score; `teams.ts` invented teams until the real ones are built.
- `apps/client/src`: `main.ts` joins it together; `game.ts` runs a game; `render.ts` both views; `figure.ts` the big moving people; `sprites.ts` the small ones; `ground.ts` paints the field for both views.

## Decisions
- Batting is timing only, one button. Early pulls the ball, late pushes it.
- Once the ball is hit, the arrows are bases, at the owner's request: right 1st, up 2nd, left 3rd, down home. Pressing one sends the nearest runner there, or stops one there. Throwing in the field must use the same layout.
- The ring closes on the ball, not on where the pitch will end, so telling balls from strikes stays up to the player.
- The player is at home and bats last. Three innings by default. Extra innings start with a runner on second.
- Balls in play must be varied, at the owner's request: grounders, liners and flies, with homers near 5 to 8% and catches under a third.
- Good timing must clearly beat bad timing, and swinging at everything must do badly.
- The player pitches and fields the top half, then bats. Pitching: pick a kind, aim, and press as the ring closes. Corners and mixing pitches must clearly beat the middle and repeating; mashing buttons must do worst.
- In the field the fielders chase by themselves. The player throws with the base arrows and has one dive per play. If they do nothing, the computer throws for them after `help` seconds, which is longer on harder levels.
- Stealing: S or the Steal button, best as the pitcher lifts a leg; sooner gives a slow start. Speed, jump and pitch must all matter. Nobody steals home. An unhit pitch with a runner going continues as a live play (`pitched` in `play.ts`).
- Pitchers tire after `limitOf` pitches, which grows with the length of the game, and lose speed and control. Each side has a starter and three relievers, and nobody comes back. The computer changes only its own, or both when the player skips the half.
- Easy, Normal and Hard are `LEVELS` in `match.ts`. The level is fixed when a game starts.
- Real MLB teams at the owner's request: names and colors as text only, no logos, and invented players. Ratings come from runs scored and allowed in 2026. Team codes are saved, so never change them.

## Next
The plan, in order: full game polish; then 3D, seasons, career, packs. Not in yet: bunts, pickoff throws, pinch hitters.
