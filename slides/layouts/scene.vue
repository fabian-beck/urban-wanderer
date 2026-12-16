<!-- Text below the skyline of the opening scene (global-bottom.vue) -->
<template>
	<div class="slidev-layout scene">
		<slot />
	</div>
</template>

<style scoped>
.scene {
	padding-top: 284px;
}
.scene :deep(h1) {
	font-size: 3.4rem;
	line-height: 1.12;
}
.scene.title :deep(h1) {
	font-size: 4rem;
}
.scene.title :deep(h1 + p) {
	margin-top: 0.25rem;
	font-size: 1.35rem;
	opacity: 0.6;
}
</style>
