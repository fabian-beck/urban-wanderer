<!-- The opening scene behind the first slides: Helsinki's skyline above the text, in the distance
  (`scene: far` in the frontmatter), closer (`scene: near`), or all around (`scene: city`, moved to
  the part of the city around the slide's stop), and footsteps that walk toward it on the first
  click of the near slide. On slides without `scene` it has moved out at the top, from where it
  comes back. -->
<script setup>
import { useNav } from '@slidev/client';
import { injectionSlidevContext } from '@slidev/client/constants.ts';
import { injectLocal } from '@vueuse/core';
import { computed, ref, watch } from 'vue';
import skyline from './assets/helsinki-skyline.svg?raw';
import { STOPS } from './config.js';

// In print, every slide has its own layer and navigation state
const { nav } = injectLocal(injectionSlidevContext);
const { isPrintMode } = useNav();

const frontmatter = computed(() => nav.currentSlideRoute.meta?.slide?.frontmatter ?? {});
const scene = computed(() => frontmatter.value.scene ?? 'gone');
// Stays on slides without a stop, so the skyline moves out and comes back in a straight line
const pan = ref(0);
watch(
	() => STOPS[frontmatter.value.stop]?.skylinePan,
	(skylinePan) => skylinePan !== undefined && (pan.value = skylinePan),
	{ immediate: true }
);
const walking = computed(() => scene.value === 'near' && (isPrintMode.value || nav.clicks >= 1));

// Footprints of a straight walk on the ground toward the city, seen in perspective from a camera
// that looks at the horizon: a point `ahead` meters in front of the camera and `aside` meters to
// its right appears at x = CAMERA.x + focal * aside / ahead, y = HORIZON_Y + focal * height / ahead.
// Equal strides therefore get shorter, smaller, and flatter toward the horizon.
const HORIZON_Y = 250;
const CAMERA = { x: 490, height: 1.2 };
// The walk: the first print `nearest` meters ahead at the slide position `from`, heading for the
// point `toward` on the horizon
const WALK = { nearest: 2, from: { x: 440, y: 522 }, toward: 545, steps: 17 };
// Meters: step length, distance of a foot from the walking line, and the size of the footprint
// drawing (20 by 41 units)
const STRIDE = 0.65;
const STANCE = 0.08;
const PRINT_UNIT = { across: 0.11 / 20, along: 0.3 / 41 };
const TOE_OUT = (7 * Math.PI) / 180;

const focal = ((WALK.from.y - HORIZON_Y) * WALK.nearest) / CAMERA.height;
const project = ({ aside, ahead }) => ({
	x: CAMERA.x + (focal * aside) / ahead,
	y: HORIZON_Y + (focal * CAMERA.height) / ahead
});
// How a small step on the ground (aside, ahead) moves the point on the slide
const projectOffset = ({ aside, ahead }, offset) => ({
	x: (focal / ahead) * offset.aside - ((focal * aside) / ahead ** 2) * offset.ahead,
	y: -((focal * CAMERA.height) / ahead ** 2) * offset.ahead
});
const headingAngle = Math.atan((WALK.toward - CAMERA.x) / focal);
const startAside = ((WALK.from.x - CAMERA.x) * WALK.nearest) / focal;

const STEPS = Array.from({ length: WALK.steps }, (_, index) => {
	const side = index % 2 ? 1 : -1;
	const walked = index * STRIDE;
	const foot = {
		aside: startAside + walked * Math.sin(headingAngle) + side * STANCE * Math.cos(headingAngle),
		ahead: WALK.nearest + walked * Math.cos(headingAngle) - side * STANCE * Math.sin(headingAngle)
	};
	const angle = headingAngle + side * TOE_OUT;
	const across = projectOffset(foot, {
		aside: Math.cos(angle) * PRINT_UNIT.across,
		ahead: -Math.sin(angle) * PRINT_UNIT.across
	});
	const along = projectOffset(foot, {
		aside: Math.sin(angle) * PRINT_UNIT.along,
		ahead: Math.cos(angle) * PRINT_UNIT.along
	});
	const { x, y } = project(foot);
	// The drawing's toe points up (negative y)
	return {
		transform: `matrix(${across.x} ${across.y} ${-along.x} ${-along.y} ${x} ${y})`,
		style: { '--step': index, '--ink': 0.2 + (0.4 * WALK.nearest) / foot.ahead }
	};
});
const placement = computed(() => ({
	'--horizon': `${552 - HORIZON_Y}px`,
	'--pan': `${pan.value}px`
}));
</script>

<template>
	<div class="uw-scene" :class="[scene, { walking, print: isPrintMode }]" :style="placement">
		<!-- Skyline and ground line leave and come back as one -->
		<div class="uw-horizon">
			<div class="uw-skyline" v-html="skyline" />
			<div class="uw-ground" />
		</div>
		<svg class="uw-steps" viewBox="0 0 980 552" aria-hidden="true">
			<defs>
				<g id="uw-footprint">
					<path
						d="M0,-20 C7,-20 10,-13 9.5,-5 C9,2 6,6 0,6 C-6,6 -9,2 -9.5,-5 C-10,-13 -7,-20 0,-20 Z M-6.5,10 H6.5 C7,17 4,21 0,21 C-4,21 -7,17 -6.5,10 Z"
					/>
					<path
						class="uw-tread"
						d="M-10,-12 H10 M-10,-5 H10 M-10,1 H10 M0,-20 V6 M-7,15 H7 M0,10 V21"
					/>
				</g>
			</defs>
			<g v-for="step in STEPS" :key="step.transform" :transform="step.transform">
				<use class="uw-step" href="#uw-footprint" :style="step.style" />
			</g>
		</svg>
	</div>
</template>

<style scoped>
.uw-scene {
	position: absolute;
	inset: 0;
	overflow: hidden;
	color: #334155;
	pointer-events: none;
}
.uw-horizon {
	position: absolute;
	right: 0;
	bottom: var(--horizon);
	left: 0;
	transition: transform 1.6s cubic-bezier(0.4, 0, 0.2, 1);
}
.uw-skyline,
.uw-ground {
	position: absolute;
	right: 0;
	bottom: 0;
	left: 0;
	transition:
		transform 1.6s cubic-bezier(0.4, 0, 0.2, 1),
		opacity 1.6s ease;
}
/* Wider than the slide: in the distance it spans the slide exactly, closer it runs off its sides */
.uw-skyline {
	right: -12.5%;
	left: -12.5%;
	transform-origin: 50% 100%;
}
.uw-skyline :deep(svg) {
	display: block;
	width: 100%;
}
/* Three layers: the closer a layer, the more it grows on the way to the city */
.uw-skyline :deep(#skyline-mid),
.uw-skyline :deep(#skyline-near) {
	transform-origin: 50% 100%;
	transform-box: view-box;
	transition: transform 1.6s cubic-bezier(0.4, 0, 0.2, 1);
}
.uw-ground {
	border-bottom: 1px solid currentColor;
}

.far .uw-skyline {
	transform: scale(0.8);
	opacity: 0.16;
}
.far .uw-ground {
	opacity: 0.16;
}
.near .uw-skyline {
	opacity: 0.3;
}
.near .uw-ground {
	opacity: 0.3;
}
.near .uw-skyline :deep(#skyline-mid) {
	transform: scale(1.05);
}
.near .uw-skyline :deep(#skyline-near) {
	transform: scale(1.12);
}
.city .uw-skyline,
.gone .uw-skyline {
	transform: translateX(var(--pan)) scale(1.4);
	opacity: 0.14;
}
.city .uw-ground,
.gone .uw-ground {
	opacity: 0.14;
}
.city .uw-skyline :deep(#skyline-mid),
.gone .uw-skyline :deep(#skyline-mid) {
	transform: scale(1.08);
}
.city .uw-skyline :deep(#skyline-near),
.gone .uw-skyline :deep(#skyline-near) {
	transform: scale(1.2);
}
/* Out at the top, as large as in the city */
.gone .uw-horizon {
	transform: translateY(-360px);
}

.uw-steps {
	position: absolute;
	inset: 0;
	transition: opacity 0.6s ease;
}
.city .uw-steps,
.gone .uw-steps {
	opacity: 0;
}
.uw-step {
	opacity: 0;
}
.uw-tread {
	fill: none;
	stroke: white;
	stroke-width: 1.5;
}
.walking .uw-step {
	animation: uw-step 0.45s ease-out both;
	animation-delay: calc(0.5s + var(--step) * 0.2s);
}
@keyframes uw-step {
	from {
		opacity: 0;
	}
	to {
		opacity: var(--ink);
	}
}

.print.gone {
	display: none;
}
.print * {
	transition: none;
}
.print.walking .uw-step {
	opacity: var(--ink);
	animation: none;
}
</style>
