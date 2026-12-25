/** Every number that shapes how the game feels. Metres, seconds, metres per second. Ratings run from 1 to 10. */
export const TICK = 1 / 60;
export const GRAVITY = 9.8;
export const TUNE = {
  // Pitching
  windup: 1.15,
  /** Seconds from hand to plate for an average pitcher; slower than life, so there is time to read it. */
  flight: { fastball: 0.74, slider: 0.84, curveball: 0.98, changeup: 0.94 },
  /** Taken off for each point of pitching speed over 5. */
  flightPer: 0.014,

  // Batting. A swing is timed from the button press.
  /** The bat takes this long to come round, so the best press is this long before the ball arrives. */
  swingLead: 0.1,
  /** Within this of the best moment is "perfect". */
  perfect: 0.034,
  /** Beyond this the bat misses. */
  window: 0.082, windowPer: 0.004,
  /** Harder to touch a pitch outside the zone, or one that moves a lot. */
  chase: 0.6, movementPer: 0.002,
  /** This early or late sends the ball right at a foul line. */
  foulAt: 0.078,
  spray: 0.27,
  exitBase: 12, exitPower: 33.4, exitPer: 1.05, exitSpread: 2.2,
  /** How steeply the ball leaves: average, spread when struck well, and extra spread when not. */
  slope: 0.35, slopeSpread: 0.19, slopeWild: 0.6,

  // The ball
  drag: 0.0047, bounce: 0.42, bounceKeep: 0.86, roll: 3.4,

  // Fielders
  run: 5.3, runPer: 0.14, react: 0.36, reachOut: 0.8, reachUp: 2.6,
  /** Getting the ball out of the glove. */
  transfer: 0.62, arm: 25.5, armPer: 0.9,
  /** Longer throws need somebody in between. */
  relayFrom: 72, relay: 0.7,
  error: 0.05, errorPer: 0.0045,

  // Runners
  legs: 6.55, legsPer: 0.14, batterStart: 0.3,
  /** Runners take an extra base when they expect to beat the ball by this much. */
  margin: 0.6,
  /** They take more of a chance when it means a run. */
  marginHome: 0.2,
  hardStop: 22,
  /** Presses this soon after contact are a second go at swinging, not an order to a runner. */
  orderAfter: 0.3,
} as const;
