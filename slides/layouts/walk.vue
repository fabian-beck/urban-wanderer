<!-- A view of the app: text below the skyline (global-bottom.vue), left of the embedded app
  (global-top.vue). The heading is the title of the slide's view (config.js), unless the slide
  brings its own; its place stays free without one, so the text below keeps its position. -->
<script setup>
import { computed } from 'vue';
import { VIEWS } from '../config.js';

const props = defineProps({ view: { type: String, default: undefined } });
const title = computed(() => VIEWS[props.view]?.title);
</script>

<template>
	<div class="slidev-layout walk">
		<div class="walk-text">
			<h1 v-if="title">{{ title }}</h1>
			<slot />
		</div>
	</div>
</template>

<style scoped>
.walk {
	padding-top: 268px;
}
.walk-text {
	position: relative;
	width: 610px;
	padding-top: 4.1rem;
}
.walk :deep(h1) {
	position: absolute;
	top: 0;
	margin: 0;
	font-size: 2.6rem;
	line-height: 1.15;
	white-space: nowrap;
}
</style>
