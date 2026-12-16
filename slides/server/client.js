// Injected into the app's page by the app server: keeps the app behind the service worker and, when
// embedded in the slides, takes the GPS position, the initial preferences, and resets from them,
// passes the keys that change the slide on to them, and brings the app to the view a slide asks for
// (VIEWS in config.js) until someone uses the app.
(() => {
	const BOOT_URL = '/__uw/boot.html';
	const RESET_URL = '/__uw/reset';
	const MESSAGE = {
		setup: 'uw-slides:setup',
		position: 'uw-slides:position',
		reset: 'uw-slides:reset',
		view: 'uw-slides:view',
		stopView: 'uw-slides:stop-view',
		navigate: 'uw-slides:navigate',
		ready: 'uw-slides:ready',
		manual: 'uw-slides:manual'
	};
	// Keys of keyboards and presentation remotes that change the slide
	const NAVIGATION_KEYS = {
		ArrowRight: 'next',
		PageDown: 'next',
		ArrowLeft: 'prev',
		PageUp: 'prev'
	};
	const TEXT_INPUTS = 'input, textarea, select, [contenteditable]';
	const POSITION_KEY = 'uw-slides-position';
	const SEEDED_KEY = 'uw-slides-seeded';
	const PREFERENCES_KEY = 'preferences';
	// Views: how long a step waits for its element, and what counts as someone using the app
	const STEP_TIMEOUT_MS = 90_000;
	const OPTIONAL_TIMEOUT_MS = 800;
	const TAP_MS = 450;
	const POLL_MS = 100;
	const MIN_SCROLL_MS = 350;
	const TAKEOVER_EVENTS = ['pointerdown', 'wheel', 'keydown', 'touchstart'];
	const TAPPABLE = 'button, a, [role="button"], [role="link"]';
	const MODAL = '[role="dialog"][aria-modal="true"]';
	const POPUP = '[role="dialog"]:not([aria-modal])';
	const LOCATED = '[data-testid="location-comment"]';
	// A stop of the walk this close to the position of a view counts as that position
	const AT_STOP_METERS = 60;
	const MAX_CLOSINGS = 6;

	if (!navigator.serviceWorker.controller) {
		window.stop();
		location.replace(BOOT_URL);
		return;
	}
	if (window.parent === window) {
		return;
	}

	// A scrollbar would narrow the app, which was recorded without one
	const style = document.createElement('style');
	style.textContent = 'html{scrollbar-width:none}::-webkit-scrollbar{display:none}';
	document.documentElement.append(style);

	let position = JSON.parse(sessionStorage.getItem(POSITION_KEY));
	let announcePosition;
	const positionKnown = new Promise((resolve) => {
		announcePosition = resolve;
	});
	if (position) {
		announcePosition();
	}
	const setPosition = ({ latitude, longitude }) => {
		position = { latitude, longitude };
		sessionStorage.setItem(POSITION_KEY, JSON.stringify(position));
		announcePosition();
	};

	const reset = async (preferences) => {
		stopView();
		localStorage.clear();
		localStorage.setItem(PREFERENCES_KEY, JSON.stringify(preferences));
		localStorage.setItem(SEEDED_KEY, '1');
		await fetch(RESET_URL, { method: 'POST' });
		location.replace('/');
	};

	const notify = (type, detail = {}) => window.parent.postMessage({ type, ...detail }, '*');

	window.addEventListener('message', ({ source, data }) => {
		if (source !== window.parent) {
			return;
		}
		if (data?.type === MESSAGE.setup) {
			if (!localStorage.getItem(SEEDED_KEY)) {
				reset(data.preferences);
			}
		} else if (data?.type === MESSAGE.position) {
			setPosition(data);
		} else if (data?.type === MESSAGE.reset) {
			reset(data.preferences);
		} else if (data?.type === MESSAGE.view) {
			setPosition(data.position);
			showView(data);
		} else if (data?.type === MESSAGE.stopView) {
			stopView();
		}
	});

	// Every view and every stop starts a new run, which ends the steps of the run before
	let viewRun = 0;
	let playing = null;
	function stopView() {
		viewRun += 1;
		playing = null;
	}
	for (const type of TAKEOVER_EVENTS) {
		window.addEventListener(
			type,
			(event) => {
				if (event.isTrusted && playing && !NAVIGATION_KEYS[event.key]) {
					const id = playing;
					stopView();
					notify(MESSAGE.manual, { id });
				}
			},
			{ capture: true, passive: true }
		);
	}

	const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
	const isShown = (element) => element.getClientRects().length > 0;
	const findShown = (selector, root = document) =>
		[...root.querySelectorAll(selector)].filter(isShown);
	// An element given as a selector or as { selector, text }
	const findTarget = (target) => {
		const { selector, text } = typeof target === 'string' ? { selector: target } : target;
		return findShown(selector).find((element) => !text || element.textContent.includes(text));
	};
	const findTappable = (name) =>
		findShown(TAPPABLE)
			.filter(
				(element) =>
					!element.disabled &&
					(element.getAttribute('aria-label') === name || element.textContent.trim() === name)
			)
			.at(-1);
	const topModal = () => findShown(MODAL).at(-1);
	// What the header of the open dialog says
	const modalTitle = () => {
		const closeButton = topModal() && findShown('[aria-label="Close modal"]', topModal())[0];
		return closeButton?.parentElement.textContent.trim() ?? '';
	};
	const isScrollable = (element) =>
		element.scrollHeight > element.clientHeight + 1 &&
		['auto', 'scroll'].includes(getComputedStyle(element).overflowY);
	// The scrolling part of the open dialog, or else the page
	const findScroller = () => {
		const dialog = topModal();
		return (
			(dialog && [dialog, ...dialog.querySelectorAll('*')].find(isScrollable)) ||
			document.scrollingElement
		);
	};
	const scrollerOf = (element) => {
		for (let parent = element.parentElement; parent; parent = parent.parentElement) {
			if (parent !== document.body && parent !== document.documentElement && isScrollable(parent)) {
				return parent;
			}
		}
		return document.scrollingElement;
	};
	const showTap = (element) => {
		const box = element.getBoundingClientRect();
		const ring = document.createElement('div');
		ring.style.cssText = `position:fixed;z-index:99999;left:${box.left + box.width / 2 - 22}px;top:${box.top + box.height / 2 - 22}px;width:44px;height:44px;border-radius:50%;background:rgba(31,41,55,.35);pointer-events:none`;
		document.body.append(ring);
		ring
			.animate(
				[
					{ transform: 'scale(.3)', opacity: 1 },
					{ transform: 'scale(1.3)', opacity: 0 }
				],
				{ duration: TAP_MS + 250, easing: 'ease-out' }
			)
			.finished.then(() => ring.remove());
	};

	const lastStop = (walkKey) => {
		try {
			return JSON.parse(localStorage.getItem(walkKey))?.stops?.at(-1) ?? null;
		} catch {
			return null;
		}
	};
	const metersBetween = (a, b) => {
		const toRadians = Math.PI / 180;
		const north = (a.latitude - b.latitude) * 111_320;
		const east =
			(a.longitude - b.longitude) * 111_320 * Math.cos(((a.latitude + b.latitude) / 2) * toRadians);
		return Math.hypot(north, east);
	};

	async function showView(view) {
		viewRun += 1;
		const run = viewRun;
		playing = view.id;
		const running = () => run === viewRun;
		const find = async (lookUp, timeout = STEP_TIMEOUT_MS) => {
			const deadline = Date.now() + timeout;
			while (running() && Date.now() < deadline) {
				const found = lookUp();
				if (found) {
					return found;
				}
				await pause(POLL_MS);
			}
			return null;
		};
		const tap = async (element) => {
			showTap(element);
			await pause(TAP_MS);
			if (running()) {
				element.click();
			}
		};
		const scrollBy = (scroller, distance, speed = view.scrollSpeed) =>
			new Promise((resolve) => {
				const from = scroller.scrollTop;
				const to = Math.max(
					0,
					Math.min(from + distance, scroller.scrollHeight - scroller.clientHeight)
				);
				const slow = speed < view.scrollSpeed;
				const duration = Math.max(MIN_SCROLL_MS, (Math.abs(to - from) / speed) * 1000);
				const startedAt = performance.now();
				const frame = (now) => {
					const progress = Math.min(1, (now - startedAt) / duration);
					// Reading scrolls at an even pace, moves ease in and out
					const eased =
						slow || progress >= 1
							? progress
							: progress < 0.5
								? 2 * progress * progress
								: 1 - (-2 * progress + 2) ** 2 / 2;
					if (!running() || to === from) {
						resolve();
						return;
					}
					scroller.scrollTop = from + (to - from) * eased;
					if (progress < 1) {
						requestAnimationFrame(frame);
					} else {
						resolve();
					}
				};
				requestAnimationFrame(frame);
			});

		const play = async (steps = []) => {
			for (const step of steps) {
				if (!running()) {
					return;
				}
				const timeout = step.optional ? OPTIONAL_TIMEOUT_MS : STEP_TIMEOUT_MS;
				if (step.wait) {
					await pause(step.wait);
				} else if (step.tap) {
					if (step.unless && findTappable(step.unless)) {
						continue;
					}
					const lookUp =
						typeof step.tap === 'string'
							? () => findTappable(step.tap)
							: () => findTarget(step.tap);
					const target = await find(lookUp, timeout);
					if (target) {
						await tap(target);
					}
				} else if (step.waitFor) {
					await find(() => findTarget(step.waitFor), timeout);
				} else if (step.waitGone) {
					await find(() => !findTarget(step.waitGone), timeout);
				} else if (step.scrollTo) {
					const target = await find(() => findTarget(step.scrollTo), timeout);
					if (target) {
						const scroller = scrollerOf(target);
						const top =
							scroller === document.scrollingElement ? 0 : scroller.getBoundingClientRect().top;
						await scrollBy(
							scroller,
							target.getBoundingClientRect().top - top - (step.offset ?? 0),
							step.speed
						);
					}
				} else if (step.scroll) {
					await scrollBy(findScroller(), step.scroll, step.speed);
				}
			}
		};

		const onStartPage = () => Boolean(findTappable('Start walk'));
		const closePopups = async () => {
			for (const popup of findShown(POPUP)) {
				findShown('[aria-label="Close"]', popup)[0]?.click();
			}
			await find(() => findShown(POPUP).length === 0, OPTIONAL_TIMEOUT_MS);
		};
		// Back to the page below all dialogs and the menu
		const closeAll = async () => {
			await closePopups();
			for (let closing = 0; closing < MAX_CLOSINGS && running() && topModal(); closing++) {
				const dialog = topModal();
				const closeButton = findShown('[aria-label="Close modal"]', dialog)[0];
				if (!closeButton) {
					break;
				}
				await tap(closeButton);
				await find(() => topModal() !== dialog, OPTIONAL_TIMEOUT_MS);
			}
			if (findShown('nav [role="link"]').length > 0 && findTappable('Open main menu')) {
				findTappable('Open main menu').click();
			}
		};
		const located = () => {
			const stop = lastStop(view.walkKey);
			return Boolean(stop) && metersBetween(stop, view.position) < AT_STOP_METERS;
		};
		// Starts the walk or updates the location; a walk left by a reload of the page is continued
		const goToStop = async () => {
			if (onStartPage()) {
				await tap(findTappable('Start walk'));
			} else {
				document.scrollingElement.scrollTop = 0;
				const update = await find(() => findTappable('Update location'));
				if (update) {
					await tap(update);
				}
			}
			let continued = false;
			await find(() => {
				const resume = findTappable('Continue walk');
				if (resume && !continued) {
					continued = true;
					resume.click();
				}
				return located() && findTarget(LOCATED);
			});
		};

		await pause(view.startDelay);
		// The app has loaded and is not busy locating
		await find(() => onStartPage() || findTappable('Update location'));
		if (!running()) {
			return;
		}
		if (view.needs === 'fresh') {
			if (lastStop(view.walkKey) || !onStartPage()) {
				reset(view.preferences);
				return;
			}
			await closeAll();
		} else {
			const there = view.needs === 'app' || (!onStartPage() && located());
			const inModal = () => Boolean(view.modal) && modalTitle().includes(view.modal);
			if (there && inModal()) {
				await closePopups();
			} else {
				await closeAll();
			}
			if (!there && running()) {
				await goToStop();
			}
			if (view.modal && !inModal()) {
				await play(view.open);
			}
			await play(view.steps);
		}
		if (running()) {
			notify(MESSAGE.ready, { id: view.id });
		}
	}

	// Before the app's own key handlers (an open dialog keeps key presses to itself)
	window.addEventListener(
		'keydown',
		(event) => {
			const direction = NAVIGATION_KEYS[event.key];
			if (direction && !event.target.closest?.(TEXT_INPUTS)) {
				event.preventDefault();
				notify(MESSAGE.navigate, { direction });
			}
		},
		true
	);

	const currentPosition = () => ({
		coords: {
			latitude: position.latitude,
			longitude: position.longitude,
			accuracy: 5,
			altitude: null,
			altitudeAccuracy: null,
			heading: null,
			speed: null
		},
		timestamp: Date.now()
	});
	const { geolocation } = navigator;
	geolocation.getCurrentPosition = (success) => {
		positionKnown.then(() => success(currentPosition()));
	};
	geolocation.watchPosition = (success) => {
		positionKnown.then(() => success(currentPosition()));
		return 0;
	};
	geolocation.clearWatch = () => {};
})();
