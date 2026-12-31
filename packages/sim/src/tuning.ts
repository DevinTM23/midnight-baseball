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
  foulAt: 0.074,
  spray: 0.38,
  exitBase: 12, exitPower: 33.4, exitPer: 1.05, exitSpread: 3.5,
  /** How steeply the ball leaves: average, spread when struck well, and extra spread when not. */
  slope: 0.2, slopeSpread: 0.23, slopeWild: 0.6,

  // The ball
  drag: 0.0047, bounce: 0.42, bounceKeep: 0.86, roll: 3.4,

  // Fielders
  run: 4.9, runPer: 0.14, react: 0.46, reachOut: 0.8, reachUp: 2.6,
  /** Getting the ball out of the glove. */
  transfer: 0.62, arm: 25.5, armPer: 0.9,
  /** Longer throws need somebody in between. */
  relayFrom: 72, relay: 0.7,
  error: 0.05, errorPer: 0.0045,

  // Runners
  legs: 6.55, legsPer: 0.14, batterStart: 0.3,
  /** Runners take an extra base when they expect to beat the ball by this much. */
  margin: 0.75,
  /** They take more of a chance when it means a run. */
  marginHome: 0.2,
  hardStop: 22,

  // The player in the field
  /** A dive gets to a ball this far away, and holds on to it this often. */
  diveReach: 2.7, diveHold: 0.85, diveUp: 1.9,
  /** Seconds on the ground after a miss, and after a catch. */
  diveMiss: 1, diveGet: 0.35,

  // The player pitching. How far a pitch strays: at best, and extra when the ring is wide open
  strayBest: 0.035, strayRing: 0.27,
  /** Pitches before an arm tires, in a three-inning game: a base, and more for each point of stamina. Longer games allow more. After that each one strays a little more. */
  tiredFrom: 8, tiredPer: 4, tired: 0.004,
  /** What each pitch past the limit takes off speed and control. */
  tiredSpeed: 0.05, tiredControl: 0.1,

  // Stealing
  /** The pitcher lifts a leg this long before letting go. Leaving then is best; asking sooner gives a slow start. */
  legLift: 0.62, slowJump: 0.24, jump: 0.05,
  /** How far off first and second a runner stands, as part of the way to the next base. */
  lead: [0, 0.12, 0.19, 0],
  /** The catcher's throw: getting it away, and how much that varies. */
  peg: 0.66, pegSpread: 0.26,
  /** Hitters time a pitch better each time in a row they see the same kind, and worse in the corners. */
  seen: 0.13, corner: 0.45,
  /** And worse for each point of pitching speed over 5. */
  heat: 0.05,
  /** Presses this soon after contact are a second go at swinging, not an order to a runner. */
  orderAfter: 0.3,
} as const;
