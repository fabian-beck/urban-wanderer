# Urban Wanderer

## Project Overview

Urban Wanderer is a geo-location based mobile application that provides intelligent, AI-powered information about places near the user's location. Built with SvelteKit and packaged as a native Android app using Capacitor, it combines location services, Wikipedia data, and AI analysis to create personalized location-based experiences.

## Architecture

### Frontend Framework

- **SvelteKit**: Modern web framework for the main application
- **Capacitor**: Cross-platform native runtime for mobile deployment
- **Tailwind CSS + Flowbite**: UI styling and components
- **Vite**: Build tool and development server

### Key Features

- **Real-time Location Services**: Uses Capacitor Geolocation API
- **AI-Powered Place Analysis**: Integrates OpenAI API for intelligent content generation
- **Wikipedia Integration**: Fetches articles and metadata for nearby places
- **OpenStreetMap Integration**: POI data, map overlays, and caching
- **Wikidata Integration**: Structured data enrichment and image fallback
- **Multi-language Support**: German and English presentation languages (`LANGUAGES`) with AI translation; Wikipedia source languages (`SOURCE_LANGUAGES`: English, German, Czech) are selectable independently
- **Offline-first Architecture**: Multi-level caching (OSM, AI analysis, user preferences)
- **Walk Sessions**: Every location update belongs to a walk that records stops, visited places, and read stories; the story prompt receives the earlier stories verbatim so nothing is told twice within a walk (links back to earlier stops are allowed), and places already visited are marked. A walk may carry a user-written motto (free-text instruction, e.g. "explain in depth" or "tell me about the people behind the places") that steers the story, comment, and recap prompts
- **Responsive Design**: Works across mobile and desktop

## Core Components

### State Management (`src/stores.js`)

- **coordinates**: User location and address data
- **places**: Nearby places with Wikipedia and OSM data
- **preferences**: User settings (radius, interests, language)
- **walk**: Current walk (motto, stops, visited places, read stories, recap), persisted in localStorage; `recordStop()` runs after rating in `places.update()` and creates a walk if none is active (expiry: last stop older than `WALK_MAX_AGE_MS`). `beginWalk(motto)` is the front-page entry (GPS fix, then continue-or-new choice via `walkResumeCandidate` when the last stop is within `WALK_RESUME_DISTANCE`; a motto typed before continuing is applied to the continued walk); `startNewWalk(motto)` replaces the walk from the walk modal; `setMotto()` edits the motto mid-walk and discards the preloaded story part
- **heading**: Clockwise compass heading of the device (0° = north), converted from the counterclockwise `alpha` of `deviceorientationabsolute`; `PlaceDirection.svelte` emphasizes places in that direction (bearing via `placeBearing` in `map-excerpt.js`), `Map.svelte` rotates the heading marker by it
- **livePosition**: Latest GPS fix (`latitude`, `longitude`, `at`), refreshed by every GPS lookup and polled every `LIVE_POSITION_INTERVAL_MS` while `Map.svelte` is mounted and the document is visible (`startLivePositionTracking()`/`stopLivePositionTracking()`); never persisted and never recorded as a stop
- **story**: `storyTexts`/`storyResponseIds`, `storyLoading` (first part and continuations alike), `preloadedStory`/`preloadingStory`, `storyPartsShown` (parts already displayed in the modal, so autoplay reads each part once); `continueStory()` appends the next part, `resetStory()` clears everything on location change
- **mapExcerpt**: OpenStreetMap excerpt of the here area plus buffer around the exact position, loaded right behind the places request and awaited by the first story part
- **audioState**: `'paused' | 'loading' | 'playing'`, owned by `ai-speech.js` (`speak()`/`stopSpeech()`); `StoryModal` disables speech while a story part is generated and "Tell me more" while audio is loading or playing
- **Derived stores**: Categorized places (here, nearby, surrounding), `walkActive`, `visitedPlaceIdentities` (places that were "here" at an earlier stop)

### Place Classification (`src/constants/place-classes.js`)

Comprehensive classification system with 25+ place types:

- Buildings, landmarks, cultural sites
- Transportation hubs, parks, waterbodies
- Each class has emoji, description, radius, and properties

### Utility Modules (`src/util/`)

**AI Modules:**

- **ai-core.js**: OpenAI client configuration and model tier selection (`getAiModel`); model IDs (`AI_MODELS`), the TTS model (`AI_SPEECH_MODEL`) and per-task reasoning effort (`AI_REASONING_EFFORT`) are defined in `src/constants/ui-config.js`
- **ai-analysis.js**: Place classification, labeling, and importance rating
- **ai-translation.js**: Identity-first and name-similarity deduplication (local), plus batched AI title translation of visible places after rating
- **ai-story.js**: AI-powered location storytelling; paragraph budget from `STORY_LENGTH` in `src/constants/ui-config.js` (a guide character may override it via `storyLength`); the prompt lists here/nearby places with their distance and embeds the map excerpt with instructions to interpret the surroundings concretely, and asks for a story, not a navigation description (no compass or relative directions, distances, or routes)
- **ai-facts.js**: Structured fact extraction from articles with Wikidata enrichment (every class property is nullable in the schema; responses and cache hits pass through `normalizeFacts` in `fact-values.js`, which turns placeholder values such as `,null,`, non-positive or repeated-digit counts, and measurements without a positive number into `null`; `FACT_*` constants in `src/constants/core.js`, `YEAR_PROPERTIES`/`MEASUREMENT_PROPERTIES` in `src/constants/place-classes.js`); `summarizeArticle` returns a two-part place summary (`short`: always shown, `long`: expanded on demand, both empty without meaningful source data), lengths from `SUMMARY_LENGTH` in `src/constants/ui-config.js`
- **ai-history.js**: Historical content generation
- **ai-comment.js**: Place commentary generation
- **personalization.js**: Guide character and familiarity lookups for the prompts (`getGuideCharacter`, `getFamiliarity`, `getStoryLength`) and the German form of address (`buildAddressInstruction`, "du"/"Sie" per character via `germanAddress`); story, comment, and recap prompts use them
- **ai-speech.js**: Text-to-speech integration; a single utterance at a time, a newer `speak()` or `stopSpeech()` discards any request still loading (story and comment prompts receive the walk context from `walk.js`; `generateWalkRecap` sums up a finished walk)

**Data Integration:**

- **wikipedia.js**: Wikipedia API integration (plain-text articles via TextExtracts, intro extracts, images, metadata)
- **osm.js**: OpenStreetMap integration (POI data, map overlays, map excerpt for the story prompt via `loadOsmMapExcerpt`, 15-min caching; Overpass tag filters and cache limits in `src/constants/core.js`)
- **map-excerpt.js**: Positions the OSM excerpt relative to the exact user position (distance and containment, deliberately without directions) and formats it as the prompt section with the position marked ⌖ (`STORY_MAP_*` constants in `src/constants/core.js`)
- **wikidata.js**: Wikidata integration (structured data, image fallback)
- **text.js**: Place mentions in generated texts (`findPlaceMentions`/`markPlacesInText`): first mention of each visible place (here, surrounding, nearby; title and alternate titles, optional leading article, Unicode word boundaries, short inflection suffixes) becomes a markdown link with a `#place:` href; an inline bold place name is replaced by the link (an unambiguous bold run of the trailing words of a name counts too), while links and bold headlines on a line of their own stay untouched; limits in `src/constants/core.js` (`PLACE_MENTION_*`)
- **walk.js**: Pure walk-session helpers (stop merging, visited place snapshots with later enrichment, per-stop comment/events/passed-by places, stats, prompt/recap context); `buildWalkPromptContext(walk, { fullStories })` quotes read stories in full for the story prompt (newest first within `WALK_STORY_CONTEXT_MAX_CHARS`, older ones as excerpts) and as excerpts for the comment prompt; motto normalization limited to `WALK_MOTTO_MAX_LENGTH` and `buildWalkMottoPromptContext()` shared by story, comment, and recap prompts
- **place-identity.js**: Stable place identity (Wikidata ID → Wikipedia page ID → title) shared by walk and history code

### UI Components (`src/components/`)

- **Map.svelte**: Interactive map centered on the current stop; shows the stops of the active walk as green check markers and the live position marker (pinned to the map edge when out of range)
- **PlaceDetailsModal.svelte**: Detailed place information; summarizes the full article (`place.article`, else fetched via `loadWikipediaArticleText`, else the OSM description)
- **StoryModal.svelte**: AI-generated stories about places; a tapped place mention opens `PlacePopup` (thumbnail, rating, short description, "Details" button) instead of the place details so audio playback continues
- **PlaceMentions.svelte**: Renders a markdown text with clickable place mentions (emoji prefix, `onSelect(place, link)` callback), used by story and history
- **PlacePopup.svelte**: Compact place preview positioned below a mention
- **HistoryModal.svelte**: Historical information display (place mentions open the place details directly)
- **WalkModal.svelte**: Walk summary from the header menu (motto display and editing, stats, timeline of stops with visited places and read stories, structured AI recap with highlights/connections/timeline/missed places/open threads, start new walk with its own motto)
- **WalkMottoInput.svelte**: Textarea for the walk motto, used on the front page, in `WalkModal`, and for the new-walk confirmation
- **WalkResumeModal.svelte**: Continue-or-new decision shown after the front-page "Start walk" tap when a recent walk is nearby
- **UserPreferences.svelte**: Settings and customization

## Development Commands

```bash
# Development
npm run dev           # Start development server
npm run dev -- --open # Start server and open browser

# Production
npm run build         # Build for production
npm run preview       # Preview production build

# Code Quality
npm run lint          # Run ESLint
npm run format        # Format code with Prettier

# Mobile Development
npx cap sync          # Sync web code to native projects
# Use Android Studio to build/run the Android app

# Evaluation
npm run eval:stories -- (--lat <lat> --lon <lon> | --location <name=lat,lon> ...) [--vary ...] [--design random --sample n --seed n] [--retries n] [--segments n] [--dry-run]
npm run eval:judge -- [--run <dir>] [--unit segment|chain] [--with-context] [--report-only]

# Paper supplement
node scripts/supplement-materials.mjs [--study-run <dir> --rename key=label ...]   # regenerate paper/supplement/generated/

# Demo video (needs `npx playwright install chromium` once; ffmpeg with libx264 for the edited MP4)
npm run demo:video -- [--record] [--skip-build] [--url <base>] [--headed] [--no-fast-forward] [--out <dir>]

# Slides (needs `npm --prefix slides install` once)
npm run slides -- [--build] [--latency <factor>] [--no-open]   # present offline from the recording
npm run slides:record                                          # as above, new requests go to the network and are recorded
npm run slides:stills -- [--headed]                            # scripted run through the running slides: stills (and recording)
npm run slides:export                                          # PDF with the stills
```

## Headless Evaluation

`scripts/story-personalization-eval.mjs` generates stories for one or more locations under a full-factorial set of preference variations (guide character, familiarity, labels, language, model) and runs the app's own code in Node: `updateLocation(coords, { background: false })` (no map layers, walk stop, or content pregeneration) and `loadMetadata({ loadImages: false })` from `src/stores.js` build the place context, `generateStory` from `src/util/ai-story.js` produces the segments. A file-backed `localStorage` stand-in in `.eval-cache/` keeps the app caches across runs. Repeated `--location name=lat,lon` options run every configuration at each location and add `location` as a varied factor (`factors` in `run.json`). Each context stores the map excerpt (`waitForMapExcerpt()` in `src/stores.js`), which is passed to `generateStory` as in the app. A fetch wrapper sets an identifying User-Agent (Nominatim rejects Node's default) and retries failed Overpass/Nominatim requests, and the run aborts if they still fail rather than building a context without OSM data. The same wrapper keeps an HTTP cache without expiry in `.eval-cache/http/` (`--no-http-cache` bypasses it): source requests (Wikipedia, Wikidata, OSM) and the OpenAI calls of context building (analysis, translation, insights) are replayed on identical requests, which freezes the place contexts across runs, while story requests are never cached. To cut cost, OpenAI Responses requests use the flex service tier (`--no-flex` for standard), and `--prompt-cache auto|on|off` controls OpenAI's implicit prompt caching, which bills a cache write for every prompt and only pays off for repeated identical prompts: `auto` turns it off for one retry and one segment. Story chains run in retry rounds so repeated prompts can read the cache. The Decisions API used by the judge rejects `service_tier`. The script prints the number of configurations, story requests and pipeline runs before asking for confirmation, then generates story chains in parallel. Results go to `eval-results/stories/<timestamp>/` (`results.jsonl`, `stories.md`, `contexts/`, `run.json`). `--context <file>` reuses a saved place context to isolate the story prompt effect. `--design random --sample n --seed n` replaces the full factorial with a balanced random sample (each level equally often, level pairs spread evenly by seeded random swaps), a near-orthogonal design for main effects. Both output directories are gitignored.

`scripts/story-personalization-judge.mjs` rates the generated texts blind (the judge never sees preferences or configuration) with one OpenAI Decisions API request per text (`openai.decisions.create`, model `AI_EVAL_JUDGE_MODEL` from `src/constants/ui-config.js`): five score questions (language difficulty, language formality, depth and breadth of information, assumed prior knowledge of the area, five levels each) yield the expected level on a 1–5 scale plus the level probabilities, and one predicate question per preference label yields the probability that the text focuses on that topic. It aggregates means, SDs and mean topic probabilities per varied factor level and configuration, computes topic precision and recall of the topics with a focus probability of at least 50% against the preferred labels, and writes `judgments.jsonl`, `judgments-summary.json` and a self-contained `report.html` (inline SVG charts, light and dark theme, no external resources) into the run directory. With two or more varied factors it also fits an additive least-squares model and reports each level's adjusted (estimated marginal) mean and the model's R², which corrects the raw means for the other factors in sampled designs. Judge uncertainty comes from the returned probabilities (within-text SD of the level probabilities, confidence, topic certainty) instead of repeated judgments; `--report-only` rebuilds the report without new API calls; score questions missing from older judgments are left out of the report and of the LaTeX table (`scripts/story-personalization-table.mjs`).

`scripts/story-personalization-common.mjs` holds what the eval, judge, table, and supplement scripts share: the default value sets of the varied preferences, the judge questions (`DIMENSIONS`, `JUDGE_QUESTIONS`), the judge input (`buildJudgeInput`), and the focus gain (`computeFocusGains`). The paper's results table is `paper/tables/personalization-results.tex`, generated by the table script with `--rename station=Station --rename 'bridge=Obere Br\"ucke' --rename 'erba=ERBA island'`.

## Paper Supplement

`paper/supplement/supplement.tex` (LuaLaTeX: `latexmk -lualatex supplement.tex`) only adds what the paper does not say: matching and rating criteria with the place classes, the prompts of the place analysis and the story with the personalization instructions, and the personalization study. Its numbers, tables, and prompt texts come from `scripts/supplement-materials.mjs`, which calls the app's prompt builders with placeholder inputs («...») behind a stubbed `fetch` (no API requests) and captures the requests of all AI tasks for the task overview (text-to-speech gets a row from `AI_SPEECH_MODEL`); factor and level names follow the paper's results table (short level names without the parenthetical qualifier). For the tasks with `replacements` (place analysis, story) it writes the system prompt, with instance values such as the map excerpt or walk context replaced by placeholders and text that another listing already shows, such as the class list, by a reference. It also writes the map excerpt and walk context sections, the personalization instructions, the place classes, and the constants in `CITED_CONSTANTS` as LaTeX macros (`\c<ConstantName>`) to `paper/supplement/generated/`, the judge input and judge questions (as table rows), and with `--study-run <judged run dir>` (same `--rename` options as the table script) the run's macros (`\cStudy...`), positions, sampled configurations (two sorted blocks), and additional results to `generated/study/`, which is left untouched without the option. Rerun it after changing the listed prompts or cited constants. `buildFactsProperties(cls)` in `ai-facts.js` builds the facts schema for both the app and the script.

## Demo Video

`npm run demo:video` (`scripts/demo-video/record-demo.mjs`) records a narrated video: it builds and serves the app (`vite preview`), then drives the walk of the paper's application example (station → Obere Brücke → ERBA, Table 2 settings, no motto) in Playwright Chromium with an emulated phone and GPS (`context.setGeolocation` per stop, "Update location" button between stops). The page renders at the paper's screenshot size and density (400×900, DPR 3.5, `--force-device-scale-factor`) while the screencast is scaled down to `VIDEO_SIZE`; `still()` in `journey.mjs` captures lossless stills of the paper's views (Fig. 1 under its image names, visit-figure cut-outs `bamberg-visit-*` cropped to element boxes, fact cards for Table 3) into `demo-video/stills/` once the overlay is idle. They are plain CDP `Page.captureScreenshot` calls without clip, cropped on a page of a separate, unrecorded context (`cropPng`): Playwright's `page.screenshot` re-renders the page (at another scale for clips), which shows up as flashes in the video. `replay.mjs` makes recordings repeatable: a `context.route` handler replays every external response from `demo-video/replay/` (index plus content-addressed bodies) with its recorded latency, matching by method, URL, and body hash and else by token similarity of the body (`REPLAY_MIN_SIMILARITY`) to unreplayed entries of the same URL, since prompts contain walk times; misses are fetched by the browser itself (`route.continue()`, captured on `requestfinished`; Node-side `route.fetch()` gets HTTP 429 from Wikimedia), except requests to `NODE_FETCH_HOSTS` (`fetchInNode`): OpenAI, whose streamed speech bodies the browser-side capture returns empty, and Overpass, whose transient failures (5xx, 429) Node retries so that a recording is complete; only non-empty 2xx responses are recorded. The browser clock starts at `CLOCK_START` (`context.clock.install`), and each run starts from a fresh context with the seeded preferences; `--record` discards the data. `journey.mjs` holds the steps, structured by slides (`SLIDES` in `narration.mjs`, rendered in-page by `overlay.mjs` as neutral black cards, as are tap ripples and the fast-forward badge; a slide that follows another swaps its text in place, the title slide names the paper and the end slide credits data, photos, and the AI voice in a `note` line, and `slide(…, { behind })` runs preparations such as scrolling while the app is covered), and is paced by the narration: `NARRATION` cues are synthesized before recording by `tts.mjs` (`AI_SPEECH_MODEL`, `NARRATION_VOICE`, PCM clips cached by hash in `demo-video/narration/`); `say(key)` starts a cue with the interaction it describes and waits for the previous one to end on an edited-video clock (raw time minus `savedSeconds` of finished waits). Every wait for AI content goes through `waitFor`, which records the interval and, if a cue is running, its remaining duration as `targetSeconds`, so `fastForwardOf` in `edit-video.mjs` speeds the wait up to end with the cue. The read-aloud story plays with `--autoplay-policy=no-user-gesture-required`; its speech response (captured via the replay `onResponse` hook) is mixed in for the time it played. `edit-video.mjs` turns the waits into real-time and sped-up segments from the title slide on and renders the MP4 with an ffmpeg `trim`/`setpts`/`concat` graph, an `amix` of the narration track (assembled from the clips in Node by `writeNarrationTrack`) and the app audio, and an SRT subtitle track built from the cues (`buildSubtitles`), and lists narration pauses over `LONG_PAUSE_SECONDS` to spot pacing that drags; Playwright's bundled ffmpeg lacks these filters and libx264, so editing needs a full ffmpeg (`FFMPEG_PATH`), otherwise only the raw WebM is written. Selectors rely on accessible names (`aria-label` on the icon-only story, history, update-location, and read-aloud buttons) and the test ids `location-comment`, `place-summary`, `place-facts` (with `data-fact-key` per card), `place-rating`, `story-part`, and `map`; keep them when changing these components.

## Slides

`slides/` is the workshop talk as a Slidev deck with its own `package.json` (`slides.md`, light theme, fonts bundled, `transition: fade-out`). It embeds the built app as a live phone: `global-top.vue` keeps one iframe for the whole talk (the walk continues from slide to slide) and shows it on slides with `stop: <key>` in their frontmatter (`STOPS` in `slides/config.js`, the Helsinki walk station → Senate Square → Paasitorni), sliding it in from below; it also draws the slide number. On a slide with `phoneAt: <click>` the phone comes up at that click, and with `openAt: <click>` it first shows an abstract home screen (current time; Search, Maps, Wikipedia, Urban Wanderer) that zooms into the app at that click. `global-bottom.vue` is the scene behind slides with `scene: far|near|city`: the skyline (`assets/helsinki-skyline.svg`, three layers `skyline-far|mid|near` that grow at different rates), for `city` enlarged and moved to the part around the slide's stop (`skylinePan` in `STOPS`), and footprints projected onto the ground plane (camera model in the component) that appear on the first click of the near slide; on slides without `scene` the skyline has moved out at the top, from where it comes back. Layouts: `scene` (text below the skyline), `walk` (text below the skyline, left of the phone, headed by the title of the slide's view).

The talk is a scripted walkthrough of the app: a slide with `view: <key>` brings the app to that view by itself (`VIEWS` in `config.js`: `title`, optional `tab` label, `principles` comments, `needs`, `modal`, `open`, `steps`). `global-top.vue` posts the view with the stop's position to `server/client.js`, whose `showView` works from any state of the app: it resets the app for the start page (`needs: 'fresh'`, also whenever a walk is stored), closes dialogs that do not belong to the view, starts the walk or taps "Update location" if the last stop of the stored walk (`WALK_STORAGE_KEY`) is not at the view's position, opens the view's dialog, and plays its steps (tap, waitFor, waitGone, scrollTo, scroll, wait), then reports the view as ready. A trusted input event in the app ends the script (the app reports `manual`); the next slide or ▶ below the phone returns to it. A slide with `tour: [<view>, ...]` goes from view to view at one stop (`TOUR_DWELL_MS` after each is ready), with `components/ViewTabs.vue` as tabs that show a view and pause the tour. `state.js` holds what phone and slide components share (ready and reached views, tour index); a view is identified as `<stop>-<view>`, which also names its still (`public/stills/<stop>-<view>.png`, shown in print and presenter views; a tour shows its last view). `components/Principles.vue` lists the paper's three principles in fixed places: those with a comment in the view's `principles` are highlighted, the others dimmed, `shown` limits how many are visible, `appear` names one that waits until the app has reached the view, and `inline` gives the row of names on the tour slide.

`present.mjs` starts two servers: Slidev (`SLIDES_PORT`) and `server/app-server.mjs` (`APP_PORT`), which serves `build/` with `server/client.js` injected into the page. The app's source is unchanged: `server/sw.js` (service worker, registered via `boot.html` before the app loads) forwards every external request to the server, which answers from `slides/replay/` (format of the demo video's replay: index plus content-addressed bodies, helpers imported from `scripts/demo-video/replay.mjs`), so the talk runs without network. Requests match by method, URL, and body; otherwise the most similar recorded body of the same kind (`requestKind`: keys, model, schema name, `previous_response_id`) above `REPLAY_MIN_SIMILARITY` is served, since prompts contain walk times. Without a match the request fails with HTTP 504 (logged as `NOT RECORDED`). With `--record`, the service worker fetches unrecorded requests itself (as the app would, retrying transient failures; images with CORS so the body is readable) and hands the responses to the server. `client.js` also replaces `navigator.geolocation` by the position of the current stop, seeds `PREFERENCES` on first load and on reset (↺ below the phone: clears localStorage, new walk), and forwards arrow and page keys to the deck while the app has the focus. `capture.mjs` resets the app, goes through the running slides like the talk, waits for each view to be ready (on a tour slide for its last view), and saves the stills; in record mode this also fills the recording. Slidev moves every browser connected to the same server to the slide of the one that navigates, so close other views of the slides for a capture run or point it at a Slidev server of its own (`--port`). Recording and stills are gitignored and belong to the presenting machine: record in the deck (requests depend on `PHONE` size and preferences) and rerun the capture in record mode after changing views, stops, or the order of the slides; interactions beyond the script work offline only if they were rehearsed once in record mode.

## Mobile Deployment

The app is configured for Android deployment through Capacitor:

- **App ID**: com.fbeck.urbanwanderer
- **Build Directory**: `build/`
- **Android Project**: `android/` directory
- Native features: Geolocation, device orientation

## Data Sources

### Wikipedia API

- Nearby articles based on coordinates
- Article extracts and full content
- Image URLs and metadata
- Multi-language support

### OpenStreetMap (Nominatim & Overpass)

- Reverse geocoding for addresses
- POI data (amenities, tourism, historic, man-made, leisure)
- Map overlays (water, green spaces, commercial activity)
- Overpass API for detailed place information
- 15-minute localStorage caching with automatic cleanup

### Wikidata

- Structured entity data (45+ properties: architecture, events, physical characteristics)
- Image fallback for places without Wikipedia images
- Enhanced context for AI fact extraction
- Entity label resolution for human-readable data

### OpenAI Integration

- GPT-powered place analysis and storytelling
- Intelligent place classification (25+ categories)
- Multi-language translation and deduplication
- Content generation based on user preferences
- Structured fact extraction from articles

## User Personalization

### Preferences System

- **Interests**: Architecture, Culture, Geography, History, Religion, Sports, Transportation
- **Search Radius**: Configurable distance for place discovery
- **Guide Character**: Different AI personality styles (`GUIDE_CHARACTERS` in `src/constants/ui-config.js`: stored `value`, German form of address, optional story/comment instructions and length overrides, e.g., kid-friendly)
- **Familiarity Level**: Adjusts orientation and fact selection (`FAMILIARITY`: per-level story and comment instructions, from introducing the essentials to newcomers to lesser-known details for locals)
- **Language Settings**: Interface and content language

### Place Rating System

Star-based rating combining:

- Wikipedia article availability (+1 star)
- Place importance (+1-2 stars)
- User interest matching (+1-2 stars)

## File Structure

```
src/
├── components/          # Svelte UI components
├── constants/          # Application constants and configurations
├── routes/             # SvelteKit page routes
├── util/               # Utility modules (AI, geo, text)
├── app.html           # HTML template
├── app.css            # Global styles
└── stores.js          # Svelte stores for state management

android/               # Android native project
build/                # Production build output
static/               # Static assets
```

## Data Processing Pipeline

The application processes location data through 9 distinct stages:

1. **Location Acquisition**: GPS, random location, or search-based coordinates
2. **Parallel Data Fetching**: Concurrent Wikipedia, OSM, and map overlay requests
3. **Data Merging**: Combines Wikipedia and OSM data by matching place titles
4. **Deduplication**: Identity-first grouping using Wikidata/Wikipedia references with Levenshtein fallback on diacritic-free titles for records within `PLACE_NAME_MATCH_MAX_DISTANCE` (no AI)
5. **Content Enrichment**: Wikipedia extracts for all places
6. **AI Analysis**: Classification, labeling, and importance rating
7. **Rating & Translation**: Star-based rating, then batched AI translation of visible place titles only, and filtering into here/nearby/surrounding
8. **Metadata Loading**: Images (Wikipedia → Wikidata fallback), articles, AI insights
9. **Story Generation**: Background pregeneration with Wikidata-enhanced context and the OSM map excerpt of the immediate surroundings

## Performance Considerations

**Parallel Processing:**

- All API calls use `Promise.all()` for concurrent execution
- Map overlays load independently in background
- Image loading (thumbnails + full-size) happens asynchronously

**Multi-level Caching:**

- **OSM places & maps**: 15-minute localStorage cache with max 50 entries
- **AI analysis results**: Persistent localStorage with TTL-based cleanup, keyed by stable place identity (Wikidata ID → Wikipedia page ID → title plus rounded coordinates) and `ANALYSIS_CACHE_VERSION`
- **AI facts & insights**: Content-based cache keys for cross-session reuse; facts keys include `FACTS_CACHE_VERSION` (bump it with facts prompt or schema changes)
- **User preferences**: Persistent localStorage

**Progressive Loading:**

- Core place data loads first
- Images load progressively (Wikipedia first, Wikidata fallback)
- Articles and insights load in background
- Story segments pregenerated for instant continuation

**Smart Image Selection:**

- Relevance scoring algorithm for Wikipedia images
- Metadata extraction (license, artist, source)
- Thumbnail optimization (100px) and full-size (500px) variants

## Security & Privacy

- Location data processed locally
- No persistent server-side storage
- OpenAI API calls for content generation only
- User preferences stored in local storage

This application demonstrates modern web-to-mobile development patterns, AI integration, and location-based service architecture.

- avoid redundant comments that stated obvious things or unnecessary historical context.
- Don't start the development server (it is usually already running), use npm run build to test if everything compiles
- Constants should be defined in src/constants/

- use linter (npm run lint) after substantial code edits

- Avoid comments that comment on removed parts or old versions

- After bigger changes, check CLAUDE.md if it requires updates.
- when some request required considerable code search, consider updating CLAUDE.md to easier get the right context.
- Record bugs and defects discovered incidentally (outside the scope of the current task) as GitHub issues instead of fixing them inline.
