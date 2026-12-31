# Midnight Baseball

A retro baseball game that runs in the browser. Sister game to Midnight Hoops, Top Shelf Hockey and Goalaso FC. Pick a team, pitch and field the top of each inning, then bat in the bottom. Not connected with or approved by Major League Baseball; the players are invented.

## Run it
You need [Node](https://nodejs.org) 24 or newer. In this folder:

```sh
npm install
npm run dev
```

Then open http://127.0.0.1:5202.

## Controls
**Pitching:** 1 to 4 pick a pitch, the arrows or mouse aim, and Space or a click throws. Throw as the ring closes. C changes the pitcher.

**Fielding:** the arrows throw to a base (right 1st, up 2nd, left 3rd, down home). Space dives, once per play.

**Batting:**
- Left arrow, Space or a click: swing
- After you hit it, the arrows are the bases: right 1st, up 2nd, left 3rd, down home. Press one to send a runner there or stop them there
- S: steal, just as the pitcher lifts a leg
- P or Esc: pause

## Check it
```sh
npm run typecheck
npm test
npm run e2e    # needs Google Chrome
```
