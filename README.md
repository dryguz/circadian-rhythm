# Body Clock — the human circadian rhythm

An interactive website (GitHub Pages) about the circadian rhythm: how the body clock works and how long it takes to fall asleep, how people differ (chronotypes, social jetlag), how the clock changes with age, what sets it and what disrupts it, how daylight saving time changes work, and how to plan a flight across time zones.

Every claim on the site has a citation to a peer-reviewed paper (PubMed: PMID + DOI). Schematics and simulations are labelled as such on the charts.

The **Your clock** panel (button in the header) asks once for your sleep times, MCTQ-style: for workdays and free days, when you are ready to fall asleep (lights out), how many minutes it takes, and when you wake up. Every chart then starts from these times. The answers are kept only in the browser (`localStorage`, key `bodyclock.profile.v1`).

## Running

The site is static, with no build step.

- **GitHub Pages:** Settings → Pages → Source: *Deploy from a branch* → branch `main`, folder `/ (root)`.
- **Locally:** ES modules require an HTTP server (not `file://`):

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000.

## Structure

| File | Contents |
|---|---|
| `index.html` | text and layout: one tab per topic (main chart, key points, then details in collapsible sections); citations as `<sup class="cite" data-ref="key">` |
| `assets/js/main.js` | theme, tabs (the URL hash selects the tab; old one-page anchors still work), module start-up |
| `assets/js/refs.js` | bibliography (key → authors, year, title, journal, DOI, PMID, evidence type) |
| `assets/js/profile.js` | “Your clock”: the shared sleep profile (MCTQ formulas, weekly averages, `localStorage`) and its panel; modules subscribe with `onProfile()` |
| `assets/js/util.js` | SVG, time formatting, tooltips, citation numbering, source popovers and bibliography |
| `assets/js/clock.js` | 24-hour dial: DLMO, core body temperature minimum, cortisol, wake maintenance zone |
| `assets/js/twoprocess.js` | two-process model (sleep pressure S and circadian clock C) |
| `assets/js/chronotype.js` | chronotype result (MSF, MSFsc, social jetlag) against the population, and the 100-person simulation |
| `assets/js/age.js` | chronotype by age and sex (Fischer et al. 2017), with your own point |
| `assets/js/light.js` | schematic phase response curve (light, melatonin) and light intensities |
| `assets/js/sun.js` | sunrise/sunset in Polish and world cities under three time policies (time zone rules from the browser's IANA database) |
| `assets/js/jetlag.js` | flight planner (rules from Eastman & Burgess 2009 and others) |
| `assets/js/latency.js` | time to fall asleep: measured values, the research insomnia criterion and your own estimate |

To add a claim: add the source to `refs.js`, and in the text insert `<sup class="cite" data-ref="key"></sup>`. Numbering and the bibliography are generated automatically in order of first use.
