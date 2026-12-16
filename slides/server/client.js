// Injected into the app's page by the app server: keeps the app behind the service worker and, when
// embedded in the slides, takes the GPS position, the initial preferences, and resets from them,
// passes the keys that change the slide on to them, and plays the steps they send by itself.
(() => {
	const BOOT_URL = '/__uw/boot.html';
	const RESET_URL = '/__uw/reset';
	const MESSAGE = {
		position: 'uw-slides:position',
		reset: 'uw-slides:reset',
		navigate: 'uw-slides:navigate',
		autoplay: 'uw-slides:autoplay',
		stopAutoplay: 'uw-slides:stop-autoplay'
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
	const PREFERENCES_KEY = 'preferences';
	// Autoplay: how long a step waits for its element, and what counts as the user taking over
	const AUTOPLAY_TIMEOUT_MS = 60_000;
	const AUTOPLAY_OPTIONAL_TIMEOUT_MS = 800;
	const AUTOPLAY_TAP_MS = 450;
	const TAKEOVER_EVENTS = ['pointerdown', 'wheel', 'keydown', 'touchstart'];
	const TAPPABLE = 'button, a, [role="button"], [role="link"]';
	const MODAL = '[role="dialog"][aria-modal="true"]';

	if (!navigator.serviceWorker.controller) {
		window.stop();
		location.replace(BOOT_URL);
		return;
	}
	if (window.parent === window) {
		return;
	}

	let position = JSON.parse(sessionStorage.getItem(POSITION_KEY));
	let announcePosition;
	const positionKnown = new Promise((resolve) => {
		announcePosition = resolve;
	});
	if (position) {
		announcePosition();
	}

	const reset = async (preferences) => {
		localStorage.clear();
		localStorage.setItem(PREFERENCES_KEY, JSON.stringify(preferences));
		await fetch(RESET_URL, { method: 'POST' });
		location.replace('/');
	};

	window.addEventListener('message', ({ source, data }) => {
		if (source !== window.parent) {
			return;
		}
		if (data?.type === MESSAGE.position) {
			position = { latitude: data.latitude, longitude: data.longitude };
			sessionStorage.setItem(POSITION_KEY, JSON.stringify(position));
			announcePosition();
			if (!localStorage.getItem(PREFERENCES_KEY)) {
				reset(data.preferences);
			}
		} else if (data?.type === MESSAGE.reset) {
			reset(data.preferences);
		} else if (data?.type === MESSAGE.autoplay) {
			autoplay(data);
		} else if (data?.type === MESSAGE.stopAutoplay) {
			stopAutoplay();
		}
	});

	// Every autoplay and every stop starts a new run, which ends the steps of the run before
	let autoplayRun = 0;
	const stopAutoplay = () => {
		autoplayRun += 1;
	};
	for (const type of TAKEOVER_EVENTS) {
		window.addEventListener(type, (event) => event.isTrusted && stopAutoplay(), {
			capture: true,
			passive: true
		});
	}

	const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
	const isShown = (element) => element.getClientRects().length > 0;
	const findTappable = (name) =>
		[...document.querySelectorAll(TAPPABLE)]
			.filter(
				(element) =>
					isShown(element) &&
					(element.getAttribute('aria-label') === name || element.textContent.trim() === name)
			)
			.at(-1);
	// The scrolling part of the open dialog, or else the page
	const findScroller = () => {
		const dialog = [...document.querySelectorAll(MODAL)].filter(isShown).at(-1);
		const scrollable = (element) =>
			element.scrollHeight > element.clientHeight + 1 &&
			['auto', 'scroll'].includes(getComputedStyle(element).overflowY);
		return (
			(dialog && [dialog, ...dialog.querySelectorAll('*')].find(scrollable)) ||
			document.scrollingElement
		);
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
				{ duration: AUTOPLAY_TAP_MS + 250, easing: 'ease-out' }
			)
			.finished.then(() => ring.remove());
	};

	async function autoplay({ steps, scrollSpeed }) {
		autoplayRun += 1;
		const run = autoplayRun;
		const running = () => run === autoplayRun;
		const find = async (lookUp, timeout) => {
			const deadline = Date.now() + timeout;
			while (running() && Date.now() < deadline) {
				const found = lookUp();
				if (found) {
					return found;
				}
				await pause(100);
			}
			return null;
		};
		const scroll = (distance) =>
			new Promise((resolve) => {
				const scroller = findScroller();
				const from = scroller.scrollTop;
				const duration = (Math.abs(distance) / scrollSpeed) * 1000;
				const startedAt = performance.now();
				const frame = (now) => {
					const progress = Math.min(1, (now - startedAt) / duration);
					if (!running()) {
						resolve();
						return;
					}
					scroller.scrollTop = from + distance * progress;
					if (progress < 1) {
						requestAnimationFrame(frame);
					} else {
						resolve();
					}
				};
				requestAnimationFrame(frame);
			});

		for (const step of steps) {
			if (!running()) {
				return;
			}
			if (step.wait) {
				await pause(step.wait);
			} else if (step.tap) {
				const timeout = step.optional ? AUTOPLAY_OPTIONAL_TIMEOUT_MS : AUTOPLAY_TIMEOUT_MS;
				const target = await find(() => findTappable(step.tap), timeout);
				if (!target && !step.optional) {
					return;
				}
				if (target) {
					showTap(target);
					await pause(AUTOPLAY_TAP_MS);
					if (running()) {
						target.click();
					}
				}
			} else if (step.waitFor) {
				if (!(await find(() => document.querySelector(step.waitFor), AUTOPLAY_TIMEOUT_MS))) {
					return;
				}
			} else if (step.scroll) {
				await scroll(step.scroll);
			}
		}
	}

	// Before the app's own key handlers (an open dialog keeps key presses to itself)
	window.addEventListener(
		'keydown',
		(event) => {
			const direction = NAVIGATION_KEYS[event.key];
			if (direction && !event.target.closest?.(TEXT_INPUTS)) {
				event.preventDefault();
				window.parent.postMessage({ type: MESSAGE.navigate, direction }, '*');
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
