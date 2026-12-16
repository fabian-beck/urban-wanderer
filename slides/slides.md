---
theme: default
title: 'Urban Wanderer: Contextual and Personal Assistance for Exploring Urban Spaces'
author: Fabian Beck
colorSchema: light
aspectRatio: 16/9
canvasWidth: 980
fonts:
  provider: none
  sans: Inter Variable
transition: fade-out
drawings:
  enabled: false
layout: scene
scene: far
class: title
---

<h1 class="app-title">Urban Wanderer</h1>

Contextual and Personal Assistance for Exploring Urban Spaces

<p class="mt-6">Fabian Beck · University of Bamberg</p>

<p class="text-sm opacity-60">HUMANE-LLM · ACM IUI 2027 · Helsinki</p>

<!--
Present in the browser tab with the slides (not in presenter mode): the app is live there.
The walk starts fresh on the third slide.
-->

---
layout: scene
scene: near
---

# First time<br />in Helsinki.

<p v-click class="lead">So let's take a walk …</p>

---
layout: walk
scene: city
stop: station
view: start
clicks: 3
phoneAt: 2
openAt: 3
---

<Principles :shown="$clicks >= 3 ? 2 : $clicks >= 1 ? 1 : 0" />

<!--
Clicks: contextualize, then the phone with its apps, then personalize while Urban Wanderer opens.
From here on, every slide brings the app to its view by itself. Use the app at any time: the script
stops, and the next slide (or ▶ below the phone) returns to it.
-->

---
layout: walk
scene: city
stop: station
view: preferences
---

<Principles :shown="2" />

<!--
Interests, familiarity with the area, guide character. Table 2 of the paper.
-->

---
layout: walk
scene: city
stop: station
view: map
---

<Principles appear="invite" />

<!--
The walk starts. The map cannot be panned or zoomed: a direction to explore, not a route.
invite appears when the location is loaded.
-->

---
layout: walk
scene: city
stop: station
view: places
---

<Principles />

<!--
Comment in the tone of the guide. Places here, around, nearby, with stars from the interests.
-->

---
layout: walk
scene: city
stop: station
view: place
---

<Principles />

<!--
Summary, rating with matching interests, fact cards.
-->

---
layout: walk
scene: city
stop: square
view: story
---

<Principles />

<!--
Next stop: Senate Square. The story is pregenerated; a place name opens a preview.
-->

---
layout: walk
scene: city
stop: square
view: history
---

<Principles />

<!--
Events of the places around on one timeline, with gaps made visible.
-->

---
layout: walk
scene: city
stop: venue
view: walk
---

<Principles />

<!--
Last stop: here, at Paasitorni. Earlier stops are marked on the map; the walk view lists them.
-->

---

# Behind the screen

<div class="flow">
  <div class="contextualize">Retrieve place entries<small>Wikipedia · OpenStreetMap</small></div>
  <span>→</span>
  <div class="personalize">Interpret and select<small>entity resolution · AI: class, topics, importance · ranking</small></div>
  <span>→</span>
  <div class="invite">Generate content<small>Wikidata · AI: facts, events, stories · walk and map context</small></div>
</div>

<p class="mt-10 opacity-60">Open data for any location. No curated tours.</p>

---

# Does personalization reach the stories?

<div class="figures">
  <div><strong>1.5 – 3.6</strong><span>formality, by guide character</span></div>
  <div><strong>1.4 → 2.6</strong><span>assumed prior knowledge, unfamiliar to familiar</span></div>
  <div><strong>+0.52</strong><span>focus gain for the preferred interest</span></div>
</div>

<p class="mt-10 opacity-60">252 stories, rated blind by an AI judge on scales from 1 to 5.</p>

---
layout: walk
scene: city
stop: venue
tour: [preferences, map, places, place, history, story, recap]
---

<h1 class="app-title">Urban Wanderer</h1>

<Principles inline />

<ViewTabs />

<p class="contact">
  Fabian Beck · University of Bamberg · fabian.beck@uni-bamberg.de<br />
  github.com/fabian-beck/urban-wanderer · doi.org/10.5281/zenodo.23555033
</p>

<!--
The app goes from view to view by itself. A tab shows its view and stops the tour, and every view
is the live app: use it for questions.
-->
