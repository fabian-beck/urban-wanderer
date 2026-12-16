<!-- The three design principles, each in its place on every slide. Those the slide's view stands for
  (`principles` of the view in config.js) are highlighted and carry the view's comment, the others
  are dimmed. Only the first `shown` are visible, and `appear` names one that waits until the app
  has reached the view. `inline` gives the names in a row without comments; on a slide with a tour
  they follow the view the tour shows. -->
<script setup>
import { useNav, useSlideContext } from '@slidev/client';
import { computed } from 'vue';
import { VIEWS } from '../config.js';
import { app, viewId } from '../state.js';

const props = defineProps({
	shown: { type: Number, default: 3 },
	appear: { type: String, default: undefined },
	inline: Boolean
});

const NAMES = ['contextualize', 'personalize', 'invite'];

const { $frontmatter } = useSlideContext();
const { isPrintMode, isPresenter } = useNav();
const live = computed(() => !isPrintMode.value && !isPresenter.value);
const viewKey = computed(() => {
	const { tour, view } = $frontmatter;
	if (!tour) {
		return view;
	}
	return live.value ? tour[app.tourIndex % tour.length] : tour.at(-1);
});
const reached = computed(
	() => !live.value || app.reached.has(viewId($frontmatter.stop, viewKey.value))
);
const principles = computed(() =>
	NAMES.map((name, index) => {
		const comment = VIEWS[viewKey.value]?.principles?.[name];
		return {
			name,
			comment,
			state:
				index >= props.shown || (name === props.appear && !reached.value)
					? 'waiting'
					: comment
						? 'active'
						: 'dimmed'
		};
	})
);
</script>

<template>
	<div v-if="inline" class="principles-inline">
		<template v-for="(principle, index) in principles" :key="principle.name">
			<span v-if="index > 0" class="dot"> · </span>
			<strong :class="[principle.name, principle.state]">{{ principle.name }}</strong>
		</template>
	</div>
	<ul v-else class="principles">
		<li v-for="principle in principles" :key="principle.name" :class="principle.state">
			<strong :class="principle.name">{{ principle.name }}</strong>
			<span>{{ principle.comment }}</span>
		</li>
	</ul>
</template>

<style scoped>
.principles {
	margin: 0;
	padding: 0;
}
.principles li {
	height: 3.7rem;
	margin: 0;
	padding: 0;
	list-style: none;
	transition: opacity 0.9s ease;
}
.principles li.waiting,
.principles-inline .waiting {
	opacity: 0;
}
.principles li.dimmed,
.principles-inline .dimmed {
	opacity: 0.28;
}
.principles strong {
	display: block;
	font-size: 1.45rem;
	line-height: 1.25;
}
.principles span {
	display: block;
	color: #6b7280;
	font-size: 0.95rem;
	line-height: 1.35;
}
.principles-inline {
	margin: 0;
	font-size: 1.45rem;
	line-height: 1.3;
}
.principles-inline strong {
	transition: opacity 0.9s ease;
}
.principles-inline .dot {
	color: #9ca3af;
}
</style>
