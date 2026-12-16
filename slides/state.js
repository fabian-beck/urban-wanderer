// What the slides know about the embedded app, shared by the phone (global-top.vue) and the
// components on the slides. A view is identified as `<stop>-<view>`.
import { reactive } from 'vue';

export const app = reactive({
	// The view the app has reached by itself since the slide or the view last changed
	ready: null,
	// All views reached since the walk started
	reached: new Set(),
	// Someone uses the app, so the script of the view has ended
	manual: false,
	// On a slide with a tour: the view shown and whether it goes on to the next by itself
	tourIndex: 0,
	tourPlaying: true,
	// Counts the requests to play the current view again
	replays: 0
});

export const viewId = (stop, view) => `${stop}-${view}`;

export function replayView() {
	app.replays += 1;
}

export function selectTourView(index) {
	app.tourIndex = index;
	app.tourPlaying = false;
	replayView();
}

// Going on with a paused tour starts with the next view
export function toggleTour(length) {
	app.tourPlaying = !app.tourPlaying;
	if (app.tourPlaying) {
		app.tourIndex = (app.tourIndex + 1) % length;
	}
}
