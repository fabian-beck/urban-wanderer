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
Before the talk: go to the first stop and press ↺ below the phone to start with a fresh walk.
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
clicks: 3
phoneAt: 2
openAt: 3
---

# Arriving

<Principles :shown="$clicks >= 3 ? 2 : $clicks >= 1 ? 1 : 0" />

<!--
Clicks: contextualize, then the phone with its apps, then personalize while Urban Wanderer opens.
Phone: Start walk. Comment, map, places here and nearby. Open a place for summary and facts.
-->

---
layout: walk
scene: city
stop: square
---

# Wandering

<Principles :shown="2" />

<!--
Phone: Update location (round button at the bottom). Star ratings follow the interests. Open the story.
-->

---
layout: walk
scene: city
stop: venue
clicks: 1
---

# Getting here

<Principles :shown="$clicks >= 1 ? 3 : 2" />

<!--
Phone: Update location. No route: the map and nearby places only point to what else is there.
Click: invite.
Menu → Walk for the summary of the walk.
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
still: summary
autoplay: true
---

<h1 class="app-title">Urban Wanderer</h1>

<p class="lead">
  <span class="contextualize">contextualize</span> ·
  <span class="personalize">personalize</span> ·
  <span class="invite">invite</span>
</p>

<p class="mt-8 text-sm opacity-60">
  github.com/fabian-beck/urban-wanderer<br />doi.org/10.5281/zenodo.23555033
</p>

<!--
The app plays the summary of the walk by itself. A click into the app stops it and hands over.
-->
