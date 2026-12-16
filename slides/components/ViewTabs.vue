<!-- The tabs of a slide with `tour` in its frontmatter: the views the app goes through by itself. A
  tab shows its view and stops the tour, the button at the end pauses it or goes on. -->
<script setup>
import { useNav, useSlideContext } from '@slidev/client';
import { computed } from 'vue';
import { VIEWS } from '../config.js';
import { app, selectTourView, toggleTour } from '../state.js';

const { $frontmatter } = useSlideContext();
const { isPrintMode, isPresenter } = useNav();
const tour = computed(() => $frontmatter.tour ?? []);
const live = computed(() => !isPrintMode.value && !isPresenter.value);
const current = computed(() =>
	live.value ? app.tourIndex % tour.value.length : tour.value.length - 1
);
</script>

<template>
	<div class="view-tabs">
		<button
			v-for="(key, index) in tour"
			:key="key"
			:class="{ current: index === current }"
			@click="selectTourView(index)"
		>
			{{ VIEWS[key].tab ?? VIEWS[key].title }}
		</button>
		<button
			v-if="live"
			class="toggle"
			:title="app.tourPlaying ? 'Pause' : 'Go on with the next view'"
			data-action="toggle"
			@click="toggleTour(tour.length)"
		>
			{{ app.tourPlaying ? '❚❚' : '▶\uFE0E' }}
		</button>
	</div>
</template>

<style scoped>
.view-tabs {
	display: flex;
	flex-wrap: wrap;
	gap: 0.3rem;
	margin-top: 1.1rem;
}
.view-tabs button {
	padding: 0.15rem 0.6rem;
	border: 1px solid #d1d5db;
	border-radius: 999px;
	color: #6b7280;
	font-size: 0.78rem;
	line-height: 1.5;
	transition:
		color 0.4s ease,
		background-color 0.4s ease,
		border-color 0.4s ease;
}
.view-tabs button:hover {
	border-color: #6b7280;
}
.view-tabs button.current {
	border-color: #cc4522;
	background: #cc4522;
	color: white;
}
.view-tabs .toggle {
	border-color: transparent;
	font-size: 0.65rem;
}
</style>
