// Goes through the running slides (npm run dev or npm run record) as in the talk, walks from stop
// to stop in the app, and saves a still of the app per slide that shows it to public/stills/,
// shown in the exported PDF and in presenter mode. With the servers in record mode, this also
// records the responses of the walk. Slidev moves all browsers on the same server to the slide of
// the one that navigates, so close other views of the slides or run it against a Slidev server of
// its own (--port).
//
//   node capture.mjs [--headed] [--port <slidev port>]
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-chromium';
import { AUTOPLAY_READY_SELECTOR, SLIDES_PORT } from './config.js';

const STILLS_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), 'public', 'stills');
const VIEWPORT = { width: 1960, height: 1104 };
const TIMEOUT_MS = 300_000;
const QUIET_MS = 5000;
// Slide changes are animated
const SLIDE_CHANGE_MS = 2500;
const MAX_SLIDES = 50;
// A frame that is not painted yet gives a blank still of a few kilobytes
const MIN_STILL_BYTES = 50_000;
const STILL_ATTEMPTS = 5;

// What the still of a stop shows, beyond the main view
const AFTER_ARRIVAL = {
	square: async (app) => {
		await app.getByRole('button', { name: 'Story', exact: true }).click();
		await app.getByTestId('story-part').first().waitFor({ timeout: TIMEOUT_MS });
	}
};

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
const app = page.frameLocator('.uw-phone iframe');
const here = app.getByRole('heading', { name: 'Here', exact: true });

const arrive = async (first) => {
	if (first) {
		await page.locator('.uw-phone-bar').getByRole('button').click();
		await app.getByRole('button', { name: 'Start walk' }).click({ timeout: TIMEOUT_MS });
	} else {
		await app.getByRole('button', { name: 'Update location' }).click();
		await here.waitFor({ state: 'hidden' });
	}
	await here.waitFor({ timeout: TIMEOUT_MS });
	await app.getByTestId('location-comment').waitFor({ timeout: TIMEOUT_MS });
	await quiet();
};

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
let currentStop = null;
const saved = new Set();
for (let slide = 0; slide < MAX_SLIDES; slide++) {
	// Not while the phone is away or still shows its home screen
	const shown = await phone.evaluate((element) =>
		element.classList.contains('away') || element.dataset.home ? null : { ...element.dataset }
	);
	if (shown && !saved.has(shown.still)) {
		console.log(`${shown.still} ...`);
		if (shown.stop !== currentStop) {
			await arrive(currentStop === null);
			currentStop = shown.stop;
			await AFTER_ARRIVAL[shown.stop]?.(app);
		}
		if (shown.autoplay) {
			await app.locator(AUTOPLAY_READY_SELECTOR).first().waitFor({ timeout: TIMEOUT_MS });
		}
		await quiet();
		await saveStill(shown.still);
		saved.add(shown.still);
		const close = app.getByRole('button', { name: 'Close modal' });
		if (!shown.autoplay && (await close.isVisible())) {
			await close.click();
			await close.waitFor({ state: 'hidden' });
		}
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
