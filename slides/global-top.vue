<!-- The embedded app: one frame for the whole talk, shown on slides with `stop` in their frontmatter,
  so the walk continues from slide to slide. It comes up from below like a phone taken out of the
  pocket (at the click `phoneAt`, if the slide sets it), first with a home screen if the slide sets
  `openAt`, the click that opens the app. On a slide with `autoplay` in its frontmatter, the app
  plays the steps of AUTOPLAY until someone uses it. Print and presenter views show a still
  instead. -->
<script setup>
import { useNav } from '@slidev/client';
import { injectionSlidevContext } from '@slidev/client/constants.ts';
import { injectLocal } from '@vueuse/core';
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { APP_URL, AUTOPLAY, MESSAGE, PHONE, PREFERENCES, STOPS } from './config.js';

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
const stillName = computed(() => frontmatter.value.still ?? shownStopKey.value);
const still = computed(() => `${import.meta.env.BASE_URL}stills/${stillName.value}.png`);

const post = (message) => frame.value?.contentWindow?.postMessage(message, APP_URL);
const sendPosition = () => {
	if (stop.value) {
		const { latitude, longitude } = stop.value;
		post({ type: MESSAGE.position, latitude, longitude, preferences: PREFERENCES });
	}
};
const reset = () => post({ type: MESSAGE.reset, preferences: PREFERENCES });

watch(stop, sendPosition);

const autoplay = computed(() => Boolean(stop.value && frontmatter.value.autoplay));
watch(
	() => [nav.currentSlideRoute.no, autoplay.value],
	() =>
		post(autoplay.value ? { type: MESSAGE.autoplay, ...AUTOPLAY } : { type: MESSAGE.stopAutoplay })
);

// Keys pressed while the app has the focus still change the slide
const navigate = ({ source, data }) => {
	if (source === frame.value?.contentWindow && data?.type === MESSAGE.navigate) {
		data.direction === 'next' ? nav.next() : nav.prev();
	}
};
onMounted(() => window.addEventListener('message', navigate));
onBeforeUnmount(() => window.removeEventListener('message', navigate));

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
		:data-stop="shownStopKey"
		:data-still="stillName"
		:data-autoplay="autoplay || undefined"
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
				@load="sendPosition"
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
				<div class="uw-home-status"><span>9:41</span><span>● ● ●</span></div>
				<div class="uw-home-apps">
					<div v-for="app in APPS" :key="app.name" class="uw-home-app" :class="app.icon">
						<div class="uw-home-icon">
							<svg v-if="app.icon === 'search'" viewBox="0 0 56 56">
								<circle cx="25" cy="25" r="11" />
								<path d="M33.5,33.5 L43,43" />
							</svg>
							<svg v-else-if="app.icon === 'maps'" viewBox="0 0 56 56">
								<path d="M28,45 C20,34 16,29 16,23 a12,12 0 0 1 24,0 C40,29 36,34 28,45 Z" />
								<circle cx="28" cy="23" r="4.5" />
							</svg>
							<span v-else-if="app.icon === 'wikipedia'">W</span>
							<img v-else :src="appIcon" alt="" />
						</div>
						<span>{{ app.name }}</span>
					</div>
				</div>
			</div>
		</div>
		<div v-if="live" class="uw-phone-bar">
			<span>⌖ {{ shownStop?.name }}</span>
			<button title="Reset the app: new walk, default preferences" @click="reset">↺</button>
		</div>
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
.uw-home-icon img {
	width: 100%;
	height: 100%;
	object-fit: contain;
	padding: 5px;
}
.uw-home.opened .uw .uw-home-icon {
	animation: uw-press 0.3s ease;
}
@keyframes uw-press {
	50% {
		transform: scale(0.86);
	}
}

.uw-phone-bar {
	display: flex;
	justify-content: space-between;
	padding: 0 6px;
	font-size: 9px;
	color: #9ca3af;
}
.uw-phone-bar button:hover {
	color: #1f2937;
}
</style>
