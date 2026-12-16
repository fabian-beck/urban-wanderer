// Shared by the slides (browser) and the app server (Node).

export const SLIDES_PORT = 3030;
export const APP_PORT = 4174;
export const APP_URL = `http://localhost:${APP_PORT}`;

// The walk of the talk: the emulated GPS position per stop. A slide shows the app at a stop with
// `stop: <key>` in its frontmatter (and `still: <name>` to use another still than the stop's in
// print). With `phoneAt: <click>` the phone only comes out at that click, with `openAt: <click>` it
// shows a home screen until the app is opened at that click.
// `skylinePan` moves the skyline behind the slide (px, `scene: city`) to the part of the city
// around the stop.
export const STOPS = {
	station: { name: 'Central Station', latitude: 60.1712, longitude: 24.9415, skylinePan: 176 },
	square: { name: 'Senate Square', latitude: 60.1695, longitude: 24.9523, skylinePan: -150 },
	venue: { name: 'Paasitorni', latitude: 60.179, longitude: 24.9473, skylinePan: -367 }
};

// The app renders at this size (CSS px) and is scaled to fit the slide. Recorded requests depend
// on the size (e.g., image sizes), so record again after changing it.
export const PHONE = { width: 400, height: 860, scale: 0.6 };

// Preferences the app starts with, initially and after a reset (↺ below the phone)
export const PREFERENCES = {
	radius: 500,
	labels: [
		'ACTIVITIES',
		'ARCHITECTURE',
		'EDUCATION',
		'GEOGRAPHY',
		'HISTORY',
		'NATURE',
		'TRANSPORTATION'
	],
	guideCharacter: 'friendly and helpful',
	familiarity: 'unfamiliar',
	lang: 'en',
	sourceLanguages: ['de', 'en'],
	audio: false,
	debug: false
};

// What the app plays by itself on a slide with `autoplay: true` in its frontmatter: the summary of
// the walk. Steps: `tap` a button or link by its accessible name or text (`optional`: skipped if it
// is not there), `waitFor` a CSS selector, `scroll` the open dialog or else the page by pixels,
// `wait` milliseconds. Any input in the app ends it.
const MODAL = '[role="dialog"][aria-modal="true"]';
export const AUTOPLAY = {
	steps: [
		{ wait: 2000 },
		{ tap: 'Close modal', optional: true },
		{ tap: 'Open main menu' },
		{ wait: 700 },
		{ tap: 'Walk' },
		{ waitFor: MODAL },
		{ wait: 1500 },
		{ tap: 'Summarize', optional: true },
		{ waitFor: `${MODAL} h3` },
		{ wait: 2500 },
		{ scroll: 1600 }
	],
	// Pixels per second
	scrollSpeed: 45
};
// Shown when the autoplay has reached the end of the summary (used for the stills)
export const AUTOPLAY_READY_SELECTOR = `${MODAL} h3`;

// Messages between the slides and the embedded app (server/client.js): position, reset, and
// autoplay go to the app, navigation keys pressed in the app come back
export const MESSAGE = {
	position: 'uw-slides:position',
	reset: 'uw-slides:reset',
	navigate: 'uw-slides:navigate',
	autoplay: 'uw-slides:autoplay',
	stopAutoplay: 'uw-slides:stop-autoplay'
};

// Recorded responses of the app's external requests (see server/app-server.mjs) and how similar a
// request body must be to a recorded one to get its response when they differ (share of common
// tokens). Prompts of the same task at the same stop share about 0.85 or more, depending on the
// walk so far, those of different stops less than 0.8.
export const REPLAY_DIR = 'replay';
export const REPLAY_MIN_SIMILARITY = 0.8;
