<!-- The three design principles as a list in which the first `shown` are visible; the others keep
  their place and blend in later -->
<script setup>
defineProps({ shown: { type: Number, default: 3 } });

const PRINCIPLES = [
	{ name: 'contextualize', text: 'Enrich the place with relevant context and reference data.' },
	{
		name: 'personalize',
		text: 'Tailor the place presentation and description to individual interests.'
	},
	{ name: 'invite', text: 'Allow spatial exploration while keeping distractions minimal.' }
];
</script>

<template>
	<ul class="principles">
		<li
			v-for="(principle, index) in PRINCIPLES"
			:key="principle.name"
			:class="{ waiting: index >= shown }"
		>
			<strong :class="principle.name">{{ principle.name }}</strong>
			<span>{{ principle.text }}</span>
		</li>
	</ul>
</template>

<style scoped>
.principles {
	margin: 0.75rem 0 0;
	padding: 0;
}
.principles li {
	margin: 0 0 0.6rem;
	padding: 0;
	list-style: none;
	transition: opacity 0.9s ease;
}
.principles li.waiting {
	opacity: 0;
}
.principles strong {
	display: block;
	font-size: 1.45rem;
	line-height: 1.25;
}
.principles span {
	color: #6b7280;
	font-size: 0.95rem;
}
</style>
