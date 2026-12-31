import { expect, test, type Page } from '@playwright/test';

let errors: string[] = [];
test.beforeEach(async ({ page }) => { errors = []; page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); }); await page.goto('/?seed=7'); });
test.afterEach(() => { expect(errors).toEqual([]); });
const begin = async (page: Page) => { await page.getByRole('button', { name: 'Play a game' }).click(); await page.getByRole('button', { name: 'Play ball' }).click(); };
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
  const again = page.getByRole('button', { name: 'Play again' }); await expect(again).toBeInViewport({ ratio: 1 }); await again.click(); expect(await page.evaluate(() => (window as any).ball.game.mode)).toBe('live'); await expect(page.locator('#home-score')).toHaveText('0');
});
test('pausing, settings and hiding the page all stop play', async ({ page }) => {
  await begin(page); const mode = () => page.evaluate(() => (window as any).ball.game.mode); await page.keyboard.press('p'); await expect(page.locator('#title')).toHaveText('Paused'); await page.keyboard.press('p'); expect(await mode()).toBe('live');
  await page.getByRole('button', { name: 'Settings' }).click(); expect(await mode()).toBe('paused'); await page.locator('#set-ring').uncheck(); await page.getByRole('button', { name: 'Done' }).click(); expect(await page.evaluate(() => (window as any).ball.view.showRing)).toBe(false);
  await page.getByRole('button', { name: 'Carry on' }).click(); await page.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }); expect(await mode()).toBe('paused');
});
