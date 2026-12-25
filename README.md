# Midnight Baseball

A retro baseball game that runs in the browser. Sister game to Midnight Hoops, Top Shelf Hockey and Goalaso FC. So far you bat, and the computer plays the other half of each inning.

## Run it
You need [Node](https://nodejs.org) 24 or newer. In this folder:

```sh
npm install
npm run dev
```

Then open http://127.0.0.1:5202.

## Controls
- Left arrow, Space or a click: swing
- After you hit it, the arrows are the bases: right 1st, up 2nd, left 3rd, down home. Press one to send a runner there or stop them there
- P or Esc: pause

## Check it
```sh
npm run typecheck
npm test
npm run e2e    # needs Google Chrome
```
