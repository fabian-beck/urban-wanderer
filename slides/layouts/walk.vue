<!-- A stop of the walk: text below the skyline (global-bottom.vue), left of the embedded app
  (global-top.vue) -->
<template>
	<div class="slidev-layout walk">
		<div class="walk-text">
			<slot />
		</div>
	</div>
</template>

<style scoped>
.walk {
	padding-top: 268px;
}
.walk-text {
	width: 610px;
}
.walk :deep(h1) {
	font-size: 2.6rem;
	line-height: 1.15;
}
</style>
