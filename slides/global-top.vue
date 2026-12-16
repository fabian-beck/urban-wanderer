<!-- The embedded app: one frame for the whole talk, shown on slides with `stop` in their frontmatter,
  so the walk continues from slide to slide. It comes up from below like a phone taken out of the
  pocket (at the click `phoneAt`, if the slide sets it), first with a home screen if the slide sets
  `openAt`, the click that opens the app. With `view` in the frontmatter, the app goes to that view
  by itself (VIEWS in config.js) until someone uses it; the next slide or ▶ below the phone returns
  to the script. With `tour: [<view>, ...]`, it goes from view to view (tabs: ViewTabs.vue). Print
  and presenter views show a still instead. -->
<script setup>
import { useNav } from '@slidev/client';
import { injectionSlidevContext } from '@slidev/client/constants.ts';
import { injectLocal, useNow } from '@vueuse/core';
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { WALK_STORAGE_KEY } from '../src/constants/cache-config.js';
import {
	APP_URL,
	MESSAGE,
	PHONE,
	PREFERENCES,
	STOPS,
	TOUR_DWELL_MS,
	VIEWS,
	VIEW_SCROLL_SPEED,
	VIEW_START_DELAY_MS
} from './config.js';
import { app, replayView, viewId } from './state.js';

// In print, every slide has its own layer and navigation state
const { nav } = injectLocal(injectionSlidevContext);
const { isPrintMode, isPresenter } = useNav();
const frame = ref(null);

const frontmatter = computed(() => nav.currentSlideRoute.meta?.slide?.frontmatter ?? {});
const stopKey = computed(() => frontmatter.value.stop);
const stop = computed(() => STOPS[stopKey.value]);
// Stays while the phone slides out on a slide without a stop
const shownStopKey = ref(stopKey.value);
watch(stopKey, (key) => key && (shownStopKey.value = key));
const shownStop = computed(() => STOPS[shownStopKey.value]);
const live = computed(() => !isPrintMode.value && !isPresenter.value);
// Print shows the state after the last click
const out = computed(
	() => Boolean(stop.value) && (isPrintMode.value || nav.clicks >= (frontmatter.value.phoneAt ?? 0))
);
const home = computed(
	() =>
		!isPrintMode.value &&
		frontmatter.value.openAt !== undefined &&
		nav.clicks < frontmatter.value.openAt
);
const APPS = [
	{ name: 'Search', icon: 'search' },
	{ name: 'Maps', icon: 'maps' },
	{ name: 'Wikipedia', icon: 'wikipedia' },
	{ name: 'Urban Wanderer', icon: 'uw' }
];
const appIcon = `${import.meta.env.BASE_URL}urban-wanderer-icon.png`;
const now = useNow({ interval: 10_000 });
const time = computed(() =>
	now.value.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false })
);

const tour = computed(() => (stop.value ? frontmatter.value.tour : undefined));
const viewKey = computed(() =>
	tour.value ? tour.value[app.tourIndex % tour.value.length] : frontmatter.value.view
);
const view = computed(() => (stop.value ? VIEWS[viewKey.value] : undefined));
const currentId = computed(() => view.value && viewId(stopKey.value, viewKey.value));
// The still of a tour shows its last view
const stillId = computed(() =>
	viewId(shownStopKey.value, tour.value ? tour.value.at(-1) : frontmatter.value.view)
);
const still = computed(() => `${import.meta.env.BASE_URL}stills/${stillId.value}.png`);

const post = (message) => frame.value?.contentWindow?.postMessage(message, APP_URL);
// A page of the app that was loaded before the app server stopped fails on its next request, so
// the app is loaded again once the server is back
const unreachable = ref(false);
const checkServer = async () => {
	const wasUnreachable = unreachable.value;
	unreachable.value = await fetch(APP_URL, { mode: 'no-cors', cache: 'no-store' }).then(
		() => false,
		() => true
	);
	if (wasUnreachable && !unreachable.value && frame.value) {
		frame.value.src = APP_URL;
	}
};
const sendView = () => {
	app.ready = null;
	app.manual = false;
	if (live.value) {
		checkServer();
	}
	if (!view.value) {
		post({ type: MESSAGE.stopView });
		return;
	}
	if (view.value.needs === 'fresh') {
		app.reached.clear();
	}
	const { latitude, longitude, place } = stop.value;
	const { needs = 'stop', modal, open, steps } = view.value;
	post({
		type: MESSAGE.view,
		id: currentId.value,
		position: { latitude, longitude },
		preferences: PREFERENCES,
		walkKey: WALK_STORAGE_KEY,
		scrollSpeed: VIEW_SCROLL_SPEED,
		startDelay: VIEW_START_DELAY_MS,
		...JSON.parse(JSON.stringify({ needs, modal, open, steps }).replaceAll('$place', place))
	});
};
const setUp = () => {
	post({ type: MESSAGE.setup, preferences: PREFERENCES });
	sendView();
};
const reset = () => post({ type: MESSAGE.reset, preferences: PREFERENCES });

watch(
	() => [nav.currentSlideRoute.no, Boolean(tour.value)],
	() => {
		if (tour.value) {
			app.tourIndex = 0;
			app.tourPlaying = true;
		}
	},
	{ immediate: true }
);
watch(() => [nav.currentSlideRoute.no, currentId.value, app.replays], sendView);

let tourTimer;
watch(
	() => [app.ready, app.tourPlaying, currentId.value],
	() => {
		clearTimeout(tourTimer);
		if (live.value && tour.value && app.tourPlaying && app.ready === currentId.value) {
			tourTimer = setTimeout(() => {
				app.tourIndex = (app.tourIndex + 1) % tour.value.length;
			}, TOUR_DWELL_MS);
		}
	}
);

// From the app: keys pressed while it has the focus still change the slide, and it reports the
// view it has reached and that someone uses it
const onMessage = ({ source, data }) => {
	if (source !== frame.value?.contentWindow) {
		return;
	}
	if (data?.type === MESSAGE.navigate) {
		data.direction === 'next' ? nav.next() : nav.prev();
	} else if (data?.type === MESSAGE.ready && data.id === currentId.value) {
		app.ready = data.id;
		app.reached.add(data.id);
	} else if (data?.type === MESSAGE.manual && data.id === currentId.value) {
		app.manual = true;
		app.tourPlaying = false;
	}
};
onMounted(() => window.addEventListener('message', onMessage));
onBeforeUnmount(() => {
	window.removeEventListener('message', onMessage);
	clearTimeout(tourTimer);
});

const frameStyle = {
	width: `${PHONE.width}px`,
	height: `${PHONE.height}px`,
	transform: `scale(${PHONE.scale})`
};
const screenStyle = {
	width: `${PHONE.width * PHONE.scale}px`,
	height: `${PHONE.height * PHONE.scale}px`
};
</script>

<template>
	<div
		class="uw-phone"
		:class="{ away: !out, print: isPrintMode }"
		:data-view="currentId"
		:data-ready="app.ready || undefined"
		:data-still="stillId"
		:data-tour="tour ? '' : undefined"
		:data-home="home || undefined"
	>
		<div class="uw-phone-screen" :style="screenStyle">
			<iframe
				v-if="live"
				ref="frame"
				:src="APP_URL"
				:style="frameStyle"
				title="Urban Wanderer"
				allow="autoplay"
				@load="setUp"
			/>
			<img
				v-else-if="shownStop"
				:src="still"
				:alt="`Urban Wanderer at ${shownStop.name}`"
				loading="eager"
				decoding="sync"
			/>
			<!-- An abstract home screen; opening the app zooms into its icon -->
			<div v-if="live" class="uw-home" :class="{ opened: !home }" aria-hidden="true">
				<div class="uw-home-status">
					<span>{{ time }}</span
					><span>● ● ●</span>
				</div>
				<div class="uw-home-apps">
					<div v-for="item in APPS" :key="item.name" class="uw-home-app" :class="item.icon">
						<div class="uw-home-icon">
							<svg v-if="item.icon === 'search'" viewBox="0 0 56 56">
								<circle cx="25" cy="25" r="11" />
								<path d="M33.5,33.5 L43,43" />
							</svg>
							<svg v-else-if="item.icon === 'maps'" viewBox="0 0 56 56">
								<path d="M28,45 C20,34 16,29 16,23 a12,12 0 0 1 24,0 C40,29 36,34 28,45 Z" />
								<circle cx="28" cy="23" r="4.5" />
							</svg>
							<span v-else-if="item.icon === 'wikipedia'">W</span>
							<img v-else :src="appIcon" alt="" />
						</div>
						<span>{{ item.name }}</span>
					</div>
				</div>
			</div>
		</div>
		<div v-if="live" class="uw-phone-bar">
			<span v-if="unreachable" class="uw-phone-alert">App server not running (npm run slides)</span>
			<span v-else>⌖ {{ shownStop?.name }}</span>
			<span>
				<button
					v-if="view"
					:class="{ offered: app.manual }"
					title="Back to the script: play this view again"
					data-action="replay"
					@click="replayView"
				>
					&#9654;&#xFE0E;
				</button>
				<button
					title="Reset the app: new walk, default preferences"
					data-action="reset"
					@click="reset"
				>
					↺
				</button>
			</span>
		</div>
	</div>
	<div v-if="nav.currentSlideRoute.no > 1" class="uw-slide-number">
		{{ nav.currentSlideRoute.no }}
	</div>
</template>

<style scoped>
.uw-phone {
	position: absolute;
	top: 12px;
	right: 36px;
	transition: transform 0.9s cubic-bezier(0.2, 0.8, 0.3, 1.04) 0.5s;
}
.uw-phone.away {
	visibility: hidden;
	transform: translateY(620px) rotate(10deg);
	transition:
		transform 0.6s ease-in,
		visibility 0s 0.6s;
}
.uw-phone.print {
	transition: none;
}
.uw-phone-screen {
	position: relative;
	overflow: hidden;
	border: 3px solid #1f2937;
	border-radius: 14px;
	box-sizing: content-box;
	background: white;
}
.uw-phone-screen iframe {
	border: 0;
	transform-origin: top left;
}
.uw-phone-screen img {
	width: 100%;
	height: 100%;
	object-fit: cover;
	object-position: top;
}
.uw-home {
	position: absolute;
	inset: 0;
	background: linear-gradient(165deg, #e2e8f0, #cbd5e1 55%, #b6c2d1);
	color: #334155;
	/* The icon of Urban Wanderer */
	transform-origin: 70% 49%;
	transition:
		opacity 0.45s ease 0.3s,
		transform 0.6s ease-in 0.3s;
}
.uw-home.opened {
	transform: scale(3.5);
	opacity: 0;
	pointer-events: none;
}
.uw-phone.print .uw-home {
	display: none;
}
.uw-home-status {
	display: flex;
	justify-content: space-between;
	padding: 8px 14px;
	font-size: 8px;
	font-weight: 600;
	letter-spacing: 0.04em;
}
.uw-home-apps {
	display: grid;
	grid-template-columns: repeat(2, 56px);
	gap: 26px 40px;
	justify-content: center;
	margin-top: 84px;
	font-size: 8.5px;
	text-align: center;
}
.uw-home-app span {
	display: block;
	margin: 5px -20px 0;
	white-space: nowrap;
}
.uw-home-icon {
	display: grid;
	width: 56px;
	height: 56px;
	overflow: hidden;
	border-radius: 14px;
	background: white;
	box-shadow: 0 1px 4px rgb(15 23 42 / 0.18);
	place-items: center;
}
.uw-home-icon svg {
	width: 100%;
	fill: none;
	stroke: #475569;
	stroke-width: 4;
	stroke-linecap: round;
}
.maps .uw-home-icon {
	background: #d1fae5;
}
.maps .uw-home-icon svg {
	fill: #10b981;
	stroke: none;
}
.maps .uw-home-icon circle {
	fill: #d1fae5;
}
.uw-home-icon > span {
	margin: 0;
	font-family: Georgia, 'Times New Roman', serif;
	font-size: 34px;
	line-height: 1;
}
.uw-phone-screen .uw-home-icon img {
	width: 46px;
	height: 46px;
	object-fit: contain;
	object-position: center;
}
.uw-home.opened .uw .uw-home-icon {
	animation: uw-press 0.3s ease;
}
@keyframes uw-press {
	50% {
		transform: scale(0.86);
	}
}

.uw-slide-number {
	position: absolute;
	right: 12px;
	bottom: 8px;
	color: #6b7280;
	font-size: 0.7rem;
	font-variant-numeric: tabular-nums;
}

.uw-phone-bar {
	display: flex;
	justify-content: space-between;
	padding: 0 6px;
	font-size: 9px;
	color: #9ca3af;
}
.uw-phone-alert {
	color: #b91c1c;
}
.uw-phone-bar button {
	margin-left: 8px;
}
.uw-phone-bar button:hover,
.uw-phone-bar button.offered {
	color: #1f2937;
}
</style>
