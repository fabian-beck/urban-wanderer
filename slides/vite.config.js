import { defineConfig } from 'vite';

export default defineConfig({
	// Keeps Vite from picking up the app's PostCSS (Tailwind) configuration in the parent directory
	css: { postcss: { plugins: [] } },
	// The slides import constants of the app
	server: { fs: { allow: ['..'] } }
});
