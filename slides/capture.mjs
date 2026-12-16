// Goes through the running slides (npm run dev or npm run record) as in the talk, waits on every
// slide with a view until the app has reached it by itself, and saves a still of the app to
// public/stills/, shown in the exported PDF and in presenter mode. With the servers in record mode,
// this also records the responses of the walk. Slidev moves all browsers on the same server to the
// slide of the one that navigates, so close other views of the slides or run it against a Slidev
// server of its own (--port).
//
//   node capture.mjs [--headed] [--port <slidev port>]
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-chromium';
import { SLIDES_PORT } from './config.js';

const STILLS_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), 'public', 'stills');
const VIEWPORT = { width: 1960, height: 1104 };
// A tour passes through all its views before the one of its still is reached
const TIMEOUT_MS = 600_000;
const QUIET_MS = 5000;
// Slide changes are animated
const SLIDE_CHANGE_MS = 2500;
const RESET_MS = 4000;
const MAX_SLIDES = 80;
// A frame that is not painted yet gives a blank still of a few kilobytes
const MIN_STILL_BYTES = 50_000;
const STILL_ATTEMPTS = 5;

const portIndex = process.argv.indexOf('--port');
const port = portIndex >= 0 ? Number(process.argv[portIndex + 1]) : SLIDES_PORT;

mkdirSync(STILLS_DIR, { recursive: true });
const browser = await chromium.launch({ headless: !process.argv.includes('--headed') });
const page = await browser.newPage({ viewport: VIEWPORT, deviceScaleFactor: 2 });

let pending = 0;
let lastActivity = Date.now();
const track = (change) => () => {
	pending += change;
	lastActivity = Date.now();
};
page.on('request', track(1));
page.on('requestfinished', track(-1));
page.on('requestfailed', track(-1));
// Background work of the app (images, insights, the next story part) has finished
const quiet = async () => {
	while (pending > 0 || Date.now() - lastActivity < QUIET_MS) {
		await page.waitForTimeout(500);
	}
};

const phone = page.locator('.uw-phone');

const saveStill = async (name) => {
	for (let attempt = 1; attempt <= STILL_ATTEMPTS; attempt++) {
		const still = await page.locator('.uw-phone-screen').screenshot();
		if (still.length >= MIN_STILL_BYTES) {
			writeFileSync(path.join(STILLS_DIR, `${name}.png`), still);
			return;
		}
		await page.waitForTimeout(1000);
	}
	throw new Error(`The still "${name}" stays blank`);
};

await page.goto(`http://localhost:${port}/1`);
await page.waitForTimeout(SLIDE_CHANGE_MS);
// A recording is complete only if the app starts without its caches
await phone.locator('[data-action="reset"]').dispatchEvent('click');
await page.waitForTimeout(RESET_MS);

const saved = new Set();
for (let slide = 0; slide < MAX_SLIDES; slide++) {
	// Not while the phone is away or still shows its home screen
	const shown = await phone.evaluate((element) =>
		element.classList.contains('away') || element.dataset.home ? null : { ...element.dataset }
	);
	if (shown?.view && !saved.has(shown.still)) {
		console.log(`${shown.still} ...`);
		await page
			.locator(`.uw-phone[data-ready="${shown.still}"]`)
			.waitFor({ state: 'attached', timeout: TIMEOUT_MS });
		if ('tour' in shown) {
			await page.locator('.view-tabs [data-action="toggle"]').click();
		}
		await quiet();
		await saveStill(shown.still);
		saved.add(shown.still);
	}
	const url = page.url();
	await page.keyboard.press('ArrowRight');
	await page.waitForTimeout(SLIDE_CHANGE_MS);
	if (page.url() === url) {
		break;
	}
}
await browser.close();
console.log(`Stills saved to ${STILLS_DIR}`);
