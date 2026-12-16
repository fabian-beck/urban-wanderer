// Shared by the slides (browser) and the app server (Node).

export const SLIDES_PORT = 3030;
export const APP_PORT = 4174;
export const APP_URL = `http://localhost:${APP_PORT}`;

// The walk of the talk: the emulated GPS position per stop. A slide shows the app at a stop with
// `stop: <key>` in its frontmatter. With `phoneAt: <click>` the phone only comes out at that click,
// with `openAt: <click>` it shows a home screen until the app is opened at that click.
// `skylinePan` moves the skyline behind the slide (px, `scene: city`) to the part of the city
// around the stop, `place` is the place whose details the view `place` opens.
export const STOPS = {
	station: {
		name: 'Central Station',
		latitude: 60.1712,
		longitude: 24.9415,
		skylinePan: 176,
		place: 'Helsinki Central Station'
	},
	square: {
		name: 'Senate Square',
		latitude: 60.1695,
		longitude: 24.9523,
		skylinePan: -150,
		place: 'Helsinki Cathedral'
	},
	venue: {
		name: 'Paasitorni',
		latitude: 60.179,
		longitude: 24.9473,
		skylinePan: -367,
		place: 'Paasitorni'
	}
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

const MODAL = '[role="dialog"][aria-modal="true"]';
const PLACE_ENTRY = { selector: 'main li button', text: '$place' };
const heading = (text) => ({ selector: 'main h2', text });
const testId = (id) => `[data-testid="${id}"]`;

// The scripted walkthrough. A slide with `view: <key>` (and `stop`) in its frontmatter brings the
// app to that view by itself, from whatever state it is in: it goes to the stop if the app is
// elsewhere, opens the dialog whose header contains `modal` with the steps `open` unless it is open,
// and plays `steps`. `needs` says what a view requires instead of a location at the stop: 'fresh'
// (the start page of an app without a walk, which resets the app if there is one) or 'app' (any
// state). Input in the app ends the script and hands the app over until the next slide.
//
// Steps: `tap` a button or link by its accessible name or text (`optional`: skipped if it is not
// there, `unless`: skipped if a button of that name is there), `waitFor` an element or `waitGone`
// until it has gone, `scrollTo` an element (`offset` px below the top of what scrolls), `scroll`
// the open dialog or else the page by pixels (`speed` in px/s for a slow scroll), `wait`
// milliseconds. Elements are a CSS selector or `{ selector, text }` (the first shown one that
// contains the text); `$place` stands for the stop's `place`.
//
// `title` heads the slide and labels the view's tab (unless `tab` gives a shorter label),
// `principles` are the comments shown below the design principles the view stands for.
export const VIEWS = {
	start: {
		title: '',
		needs: 'fresh',
		principles: {
			contextualize: 'Enrich the place with relevant context and reference data.',
			personalize: 'Tailor the place presentation and description to individual interests.'
		}
	},
	preferences: {
		title: 'Preferences',
		needs: 'app',
		modal: 'Preferences',
		open: [{ tap: 'Open main menu', unless: 'Preferences' }, { tap: 'Preferences' }],
		steps: [
			{ wait: 2500 },
			{ scrollTo: { selector: `${MODAL} label`, text: 'Familiarity with the area' }, offset: 150 }
		],
		principles: {
			personalize: 'Interests, familiarity with the area, and the character of the guide.'
		}
	},
	map: {
		title: 'Location map',
		tab: 'Map',
		steps: [
			{ scrollTo: heading('Map'), offset: 80 },
			{ waitGone: '[aria-label="Loading map layers"]' }
		],
		principles: {
			contextualize: 'Rated places, water, green spaces, and activity around the position.',
			invite: 'Allow spatial exploration while keeping distractions minimal.'
		}
	},
	places: {
		title: 'Comment and places',
		tab: 'Places',
		steps: [
			{ scrollTo: heading('Comment'), offset: 80 },
			{ wait: 3000 },
			{ scrollTo: heading('Here'), offset: 80 }
		],
		principles: {
			contextualize: 'From this spot to the district and the city.',
			personalize: 'The guide sets the tone, the interests set the stars.',
			invite: 'Nearby places come with distance and direction, not with a route.'
		}
	},
	place: {
		title: 'Place details',
		tab: 'Details',
		modal: '$place',
		open: [{ scrollTo: PLACE_ENTRY, offset: 240 }, { wait: 600 }, { tap: PLACE_ENTRY }],
		steps: [
			{ waitFor: testId('place-summary') },
			{ wait: 3500 },
			{ scrollTo: testId('place-rating'), offset: 140, optional: true },
			{ wait: 2500 },
			{ scrollTo: testId('place-facts'), offset: 120, optional: true }
		],
		principles: {
			contextualize: 'A summary and facts from Wikipedia and Wikidata, with their sources.',
			personalize: 'The rating shows which interests the place matches.'
		}
	},
	story: {
		title: 'Story',
		modal: 'Story',
		open: [{ wait: 2000 }, { tap: 'Story' }],
		steps: [
			{ waitFor: testId('story-part') },
			{ wait: 4000 },
			{ tap: { selector: `${MODAL} a[href^="#place:"]` }, optional: true }
		],
		principles: {
			contextualize: 'Told from the places around, the map, and the walk so far.',
			personalize: 'Interests, familiarity, and guide shape what is told and how.',
			invite: 'Read or listen, then look around: place names lead further.'
		}
	},
	history: {
		title: 'History',
		modal: 'History',
		open: [{ tap: 'History' }],
		steps: [{ waitFor: `${MODAL} .timeline li` }, { wait: 3000 }, { scroll: 450, speed: 60 }],
		principles: {
			contextualize: 'The events of the places around on one timeline.',
			invite: 'Place names lead to the details and their sources.'
		}
	},
	walk: {
		title: 'Walk',
		modal: 'Walk',
		open: [{ wait: 3000 }, { tap: 'Open main menu', unless: 'Walk' }, { tap: 'Walk' }],
		steps: [{ wait: 2500 }, { scroll: 260, speed: 60 }],
		principles: {
			contextualize: 'Stops, places, and stories so far: nothing is told twice.',
			personalize: 'A motto can steer the guide for the whole walk.'
		}
	},
	recap: {
		title: 'Recap',
		modal: 'Walk',
		open: [{ tap: 'Open main menu', unless: 'Walk' }, { tap: 'Walk' }],
		steps: [
			{ wait: 1500 },
			{ tap: 'Summarize', optional: true },
			{ scrollTo: `${MODAL} h3`, offset: 90 },
			{ wait: 2500 },
			{ scroll: 700, speed: 45 }
		],
		principles: {
			contextualize: 'What connects the stops of the walk.',
			personalize: 'Highlights by interest, and what is left to see.'
		}
	}
};

// How the views play: the pause before a view starts (the slide change is animated), the scroll
// speed (px/s), and how long a slide with `tour: [<view>, ...]` in its frontmatter stays on a view
// that has played before it goes on to the next
export const VIEW_START_DELAY_MS = 900;
export const VIEW_SCROLL_SPEED = 500;
export const TOUR_DWELL_MS = 6000;

// Messages between the slides and the embedded app (server/client.js): setup, position, reset, and
// view go to the app; navigation keys pressed in the app, the view it has reached, and that
// someone uses it come back
export const MESSAGE = {
	setup: 'uw-slides:setup',
	position: 'uw-slides:position',
	reset: 'uw-slides:reset',
	view: 'uw-slides:view',
	stopView: 'uw-slides:stop-view',
	navigate: 'uw-slides:navigate',
	ready: 'uw-slides:ready',
	manual: 'uw-slides:manual'
};

// Recorded responses of the app's external requests (see server/app-server.mjs) and how similar a
// request body must be to a recorded one to get its response when they differ (share of common
// tokens). Prompts of the same task at the same stop share about 0.85 or more, depending on the
// walk so far, those of different stops less than 0.8.
export const REPLAY_DIR = 'replay';
export const REPLAY_MIN_SIMILARITY = 0.8;
