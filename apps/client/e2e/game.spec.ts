import { expect, test, type Page } from '@playwright/test';

let errors: string[] = [];
test.beforeEach(async ({ page }) => { errors = []; page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); }); await page.goto('/?seed=7'); });
test.afterEach(() => { expect(errors).toEqual([]); });
/** As far as your first pitch. */
const toMound = async (page: Page) => { await page.getByRole('button', { name: 'Play a game' }).click(); await page.getByRole('button', { name: 'Boston Red Sox' }).click(); await page.getByRole('button', { name: 'Play as BOS' }).click(); await page.getByRole('button', { name: 'Play ball' }).click(); };
/** Straight to your turn at bat. */
const begin = async (page: Page) => { await toMound(page); await page.evaluate(() => { const g = (window as any).ball.game; g.pause(); g.skip(); }); await page.getByRole('button', { name: 'Bat', exact: true }).click(); };
/** Has the computer bat until something is true. */
const playOn = (page: Page, where: string) => page.evaluate((test) => { const g = (window as any).ball.game, done = new Function('g', `return ${test}`); g.auto = true; for (let i = 0; i < 200000 && !done(g); i++) { if (g.mode === 'break') g.advance(); g.frame(1 / 60); } g.auto = false; return !!done(g); }, where);
/** Puts a line drive in play with a runner on first, by the real rules. */
const lineDrive = (page: Page) => page.evaluate(() => { const g = (window as any).ball.game; g.match.bases = [5, null, null]; g.mode = 'live'; const s = g.play; s.runners = [{ slot: 5, from: 1, s: 1, goal: 1, speed: 7, out: false, scored: false, back: false, wait: 0, wish: 0, held: false }]; s.swing = { off: 0, timing: 'perfect', quality: 1, contact: { vx: 0, vy: 36, vz: 7 } }; s.swungAt = 1; s.pitch.z = 0.8; while (s.phase !== 'live' || s.since < 0.5) g.frame(1 / 60); });
/** The rules took an order for the runner who was on first. (They may also run on unasked, so the base alone proves nothing.) */
const ordered = (page: Page) => page.waitForFunction(() => (window as any).ball.game.play.events.some((e: any) => e.kind === 'send' && e.id === 5), undefined, { timeout: 4000 });

test('left arrow swings at a pitch, and a pitch left alone is called', async ({ page }) => {
  await begin(page); await page.waitForFunction(() => { const p = (window as any).ball.game.play; return p.phase === 'pitch' && p.tick > 80; }); await page.keyboard.press('ArrowLeft');
  await expect.poll(() => page.evaluate(() => (window as any).ball.game.play.swing !== null || (window as any).ball.game.match.strikes > 0)).toBe(true);
});
test('after a hit, the arrows are the bases', async ({ page }) => {
  await begin(page); await lineDrive(page); await page.keyboard.press('ArrowLeft');
  await ordered(page);
});
test('on a phone, the base buttons do the same', async ({ page, hasTouch }) => {
  test.skip(!hasTouch); await begin(page); await lineDrive(page); const third = page.getByRole('button', { name: '3rd' }); await expect(third).toBeInViewport({ ratio: 1 }); await third.tap();
  await ordered(page);
});
test('a whole game, to the box score and a new game', async ({ page }) => {
  await begin(page); expect(await playOn(page, "g.mode === 'over'")).toBe(true); await expect(page.locator('#title')).toHaveText(/You (win!|lose)/); await expect(page.locator('#inning')).toHaveText('Final');
  const again = page.getByRole('button', { name: 'Play again' }); await expect(again).toBeInViewport({ ratio: 1 }); await again.click(); expect(await page.evaluate(() => (window as any).ball.game.mode)).toBe('aim'); await expect(page.locator('#home-score')).toHaveText('0');
});
test('pausing, settings and hiding the page all stop play', async ({ page }) => {
  await begin(page); const mode = () => page.evaluate(() => (window as any).ball.game.mode); await page.keyboard.press('p'); await expect(page.locator('#title')).toHaveText('Paused'); await page.keyboard.press('p'); expect(await mode()).toBe('live');
  await page.getByRole('button', { name: 'Settings' }).click(); expect(await mode()).toBe('paused'); await page.locator('#set-ring').uncheck(); await page.getByRole('button', { name: 'Done' }).click(); expect(await page.evaluate(() => (window as any).ball.view.showRing)).toBe(false);
  await page.getByRole('button', { name: 'Carry on' }).click(); await page.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }); expect(await mode()).toBe('paused');
});

const mode = (page: Page) => page.evaluate(() => (window as any).ball.game.mode);
/** A grounder to short from their batter, with you in the field and nobody to help. */
const grounder = (page: Page) => page.evaluate(() => { const g = (window as any).ball.game; g.throw(); const s = g.play; s.help = 99; s.pitch.z = 0.8; s.swing = { off: 0, timing: 'perfect', quality: 1, contact: { vx: -11, vy: 26, vz: -1 } }; s.swungAt = 1; while (s.phase !== 'live' || s.since < 0.3) g.frame(1 / 60); });
test('you pick a team, and it is remembered', async ({ page }) => {
  await toMound(page); await expect(page.locator('#home-code')).toHaveText('BOS'); await expect(page.locator('#away-code')).not.toHaveText('BOS'); await page.reload(); await page.getByRole('button', { name: 'Play a game' }).click(); await expect(page.getByRole('button', { name: 'Play as BOS' })).toBeInViewport({ ratio: 1 }); await expect(page.getByRole('button', { name: 'Boston Red Sox' })).toHaveAttribute('aria-pressed', 'true');
  await page.getByLabel('Play against').selectOption('NYY'); await page.getByRole('button', { name: 'Play as BOS' }).click(); await expect(page.locator('#away-code')).toHaveText('NYY');
});
test('pitching with the keys: pick, aim and throw', async ({ page, hasTouch }) => {
  test.skip(!!hasTouch); await toMound(page); await page.keyboard.press('3'); await expect(page.getByRole('button', { name: 'Slider' })).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.down('ArrowRight'); await page.waitForFunction(() => (window as any).ball.game.aim.x > 0.15); await page.keyboard.up('ArrowRight'); await page.keyboard.press(' ');
  expect(await page.evaluate(() => { const g = (window as any).ball.game; return [g.mode, g.play.pitch.kind]; })).toEqual(['live', 'slider']); await page.waitForFunction(() => (window as any).ball.game.match.pitches[0] === 1);
});
test('pitching by touch: tap to aim, then Throw', async ({ page, hasTouch }) => {
  test.skip(!hasTouch); await toMound(page); const size = page.viewportSize()!; await page.touchscreen.tap(size.width / 2 + 30, size.height * 0.5); expect(await mode(page)).toBe('aim'); expect(await page.evaluate(() => (window as any).ball.game.aim.x)).toBeGreaterThan(0.02);
  for (const n of ['Fastball', 'Curve', 'Slider', 'Changeup']) await expect(page.getByRole('button', { name: n })).toBeInViewport({ ratio: 1 }); await page.getByRole('button', { name: 'Curve' }).tap(); await page.getByRole('button', { name: 'Throw', exact: true }).tap(); expect(await page.evaluate(() => (window as any).ball.game.play.pitch.kind)).toBe('curveball'); expect(await mode(page)).toBe('live');
});
test('fielding: throwing to first gets the batter', async ({ page, hasTouch }) => {
  await toMound(page); await grounder(page); if (hasTouch) await page.getByRole('button', { name: '1st' }).tap(); else await page.keyboard.press('ArrowRight');
  await page.waitForFunction(() => (window as any).ball.game.play.outs.length === 1, undefined, { timeout: 8000 }); expect(await page.evaluate(() => (window as any).ball.game.play.outs[0].base)).toBe(1);
});
test('their half can be skipped', async ({ page }) => {
  await page.getByRole('button', { name: 'Play a game' }).click(); await page.getByRole('button', { name: /^Play as/ }).click(); const skip = page.getByRole('button', { name: 'Skip to batting' }); await expect(skip).toBeInViewport({ ratio: 1 }); await skip.click(); await page.getByRole('button', { name: 'Bat', exact: true }).click(); expect(await mode(page)).toBe('live'); expect(await page.evaluate(() => (window as any).ball.game.match.half)).toBe('bottom');
});
test('difficulty is kept and used by the next game', async ({ page }) => {
  await page.getByRole('button', { name: 'Settings' }).first().click(); await page.getByRole('button', { name: 'Hard' }).click(); await page.getByRole('button', { name: 'Done' }).click(); await page.reload(); await toMound(page); expect(await page.evaluate(() => (window as any).ball.game.match.level)).toBe('hard');
});
/** A runner on first, somebody quick, with the pitch about to come. */
const runnerOn = (page: Page) => page.evaluate(() => { const g = (window as any).ball.game; g.match.bases = [3, null, null]; g.newPitch(); g.mode = 'live'; const r = g.play.runners[0]; r.speed = 9; g.play.pitch = { kind: 'curveball', x: 0.8, z: 1.7, time: 1 }; });
test('stealing second', async ({ page, hasTouch }) => {
  await begin(page); await runnerOn(page); if (hasTouch) await page.getByRole('button', { name: 'Steal' }).tap(); else await page.keyboard.press('s');
  await page.waitForFunction(() => (window as any).ball.game.play.runners[0]?.steal); await page.waitForFunction(() => (window as any).ball.game.match.bases[1] === 3, undefined, { timeout: 9000 }); await expect(page.locator('#hint')).toContainText('Stolen base');
});
test('changing pitchers', async ({ page }) => {
  await toMound(page); await page.getByRole('button', { name: 'Change pitcher' }).click(); await expect(page.getByRole('button', { name: 'Keep pitching' })).toBeInViewport({ ratio: 1 }); const list = page.locator('#pen-list button'); await expect(list).toHaveCount(4); await expect(list.nth(0)).toBeDisabled();
  await list.nth(2).click(); await expect(page.locator('#hint')).toContainText('New pitcher'); expect(await page.evaluate(() => (window as any).ball.game.match.mound[0].at)).toBe(2); expect(await mode(page)).toBe('aim');
  await page.getByRole('button', { name: 'Change pitcher' }).click(); await expect(list.nth(0)).toBeDisabled(); await page.getByRole('button', { name: 'Keep pitching' }).click(); expect(await page.evaluate(() => (window as any).ball.game.match.mound[0].at)).toBe(2);
});
