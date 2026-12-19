# CURVEWISE

**Can a vehicle reach the curve advisory before the bend starts?**

[Open the simulator](https://jenin-john3.github.io/RoadSafety_2027/) · [Watch the demo](https://jenin-john3.github.io/RoadSafety_2027/#demo) · [Submission files](https://github.com/Jenin-John3/RoadSafety_2027/releases/tag/v1.0.0)

Team Heisenet · Road Safety Hackathon 2027 · Theme 1

The opening example simulates a car at **70 km/h**, **100 m** from a mapped hairpin. The model gives a **15 km/h** target. It needs **48.6 m** for the driver to respond and **90.2 m** to slow down. The car is already **38.8 m short**. Even an immediate warning leaves a projected entry speed of **47.3 km/h**.

> Research simulator only. The example deliberately exceeds the road's mapped speed tag. Never use these numbers to drive, set a speed limit or place a sign. The app has no live vehicle connection, brake control or field validation.

## 1. Theme and problem

**Safer Speeds on Rural Roads and Highways.** Drivers approaching a sharp rural bend may have too little road to reach an appropriate entry speed, especially when visibility or available deceleration is limited. Passengers and people approaching in the opposite lane also face the consequences of a loss of control.

India recorded 56,797 crashes and 20,703 deaths on roads classified as curved in 2024. The classification describes location. It cannot establish how many crashes involved excessive entry speed or could have been prevented. [MoRTH, *Road Accidents in India 2024*, Table 3.5, printed p. 46](https://morth.gov.in/backend/documents/uploaded/Road%20Accidents%20in%20India%20-%202024.pdf#page=79)

## 2. Solution overview

A road engineer or fleet trainer can replay a single approach, compare two alert policies under the same driver assumptions, and flag bends that require earlier speed management. The driver display, sound and roadside sign are simulations.

Dynamic speed feedback signs have already been studied. [FHWA national demonstration](https://www.fhwa.dot.gov/publications/research/safety/14020/001.cfm) CURVEWISE joins an entry-speed estimate to a separate calculation of whether the vehicle can reach it. It shows the distance shortfall, the projected entry speed and whether the previous bend leaves room to act.

## 3. How it works

All calculations run in the browser. The local map supplies distance **along the centreline**, including turns. Speeds come from a scenario, a recorded CSV speed column or a trailing fit to time-stamped positions.

| Step | Computation |
| --- | --- |
| Find the bend | Project WGS84 coordinates into local metres, sample every 4 m, smooth positions and group signed curvature. Compare local radii across two windows and check a fitted circle. |
| Set the entry target | Take the lowest of the lateral, stopping-sight and speed-cap bounds. Round down to a multiple of 5 km/h. Reject invalid inputs or a result below 5 km/h. |
| Test reachability | When above target, add response travel and the distance to slow to the target. Subtract this need from the metres remaining. A negative margin means the assumed response cannot reach the target. |
| Decide when to warn | Add the chosen distance reserve and time lead to the physical need. Trigger immediately if already inside that distance. A shortfall remains visible even when an alert can no longer resolve it. |
| Review a corridor | Screen each gap from the previous detected bend. Export separate deficits for response and braking, plus a slower-response stress case. No trajectory through a previous turn is assumed. |

<details>
<summary>Equations, conventions and scenario settings</summary>

Let `v` be current speed and `u` the rounded entry target, both in m/s. `R` is the estimated radius in metres, `e` is inward bank as a fraction, `G` is positive uphill grade as a fraction, `S` is assumed stopping sight distance in metres, and `τ` is response time in seconds. Gravity `g = 9.81 m/s²`.

```text
Net deceleration a          = level-road deceleration + gG
Lateral bound (km/h)        = 3.6 √[g R (f + e)]
Sight bound (km/h)          = 3.6 (√[(aτ)² + 2aS] − aτ)
Response travel (m)         = vτ
Braking to u (m)            = (v² − u²) / (2a)
Required distance (m)       = response travel + braking to u
Physical margin (m)         = available distance D − required distance
Dynamic trigger (m)         = required distance + reserve + v × lead time
Projected entry (m/s)       = √max(u², v² − 2a × max(0, D − vτ))
```

The last six expressions apply above target. At or below target the model holds speed and requires no braking. During replay only the **remaining** response time counts. The sight bound assumes a full stop within sight distance. The approach calculation ends at a **nonzero** target. Reserve and lead affect the alert point only.

| Assumed car profile | Lateral demand factor `f` | Level-road deceleration |
| --- | ---: | ---: |
| Dry | 0.170 | 2.6 m/s² |
| Wet | 0.120 | 2.0 m/s² |
| Low grip | 0.085 | 1.5 m/s² |

These are independent, editable scenario inputs. Neither comes from measured tyre friction. The illustrative bus profile multiplies both by 0.8. Defaults use 2.5 s response, 150 m sight, zero grade and bank, 80 km/h scenario cap, a 10 m reserve and 2 s extra lead. The lower of a numeric map tag and the scenario cap applies. Tags may be incomplete or outdated.

The model treats grade and bank as small angles. It withholds numbers for stale speed, weak geometry, non-positive lateral support, or net deceleration below 0.5 m/s². It omits brake fade, load transfer, simultaneous turning and braking, traffic and driver variability beyond the chosen cases.

Engineering background includes [NPTEL on response time](https://archive.nptel.ac.in/content/storage2/courses/105101087/13-Ltexhtml/p3/p.html), [NPTEL on stopping distance and grade](https://archive.nptel.ac.in/content/storage2/courses/105101087/13-Ltexhtml/p4/p.html) and [FHWA on horizontal curves and speed](https://highways.dot.gov/safety/speed-management/speed-concepts-informational-guide/chapter-4-engineering-and-technical). The parameter choices and test thresholds are prototype assumptions.

</details>

## 4. Setup and run

1. Download the [complete project ZIP](https://github.com/Jenin-John3/RoadSafety_2027/archive/refs/tags/v1.0.0.zip) and extract it. Keep the folders together.
2. Open **`index.html`** in an up-to-date desktop Chrome or Edge browser. No installation, server, account, API key or connection is required. Driver view uses WebGL 2. The map and calculations work without it.
3. Select **Play** on the opening approach. Open [Calculation](https://jenin-john3.github.io/RoadSafety_2027/#calculation) to check the two distance components. Reset and open [Compare alerts](https://jenin-john3.github.io/RoadSafety_2027/#compare). The comparison starts 500 m upstream on C06 so both warning points can be observed.
4. Try **Roadside sign** and **Low grip**. Under **Model inputs**, simulate a stale speed feed. The numeric advisory disappears. Reset the scenario to restore it.
5. Open **Corridor**. Use [Benchmark](https://jenin-john3.github.io/RoadSafety_2027/#benchmark) for the paired trials, [Approach audit](https://jenin-john3.github.io/RoadSafety_2027/#audit) for the previous-bend constraint, [GPS trace](https://jenin-john3.github.io/RoadSafety_2027/#trace) for a synthetic run, or [screen another road](https://jenin-john3.github.io/RoadSafety_2027/#survey) for an external centreline. Each can export results.

<details>
<summary>Optional developer checks and camera retraining</summary>

Run in the project root with Node.js 20 or newer. No npm installation is needed.

```sh
node --test
node scripts/benchmark.js
node scripts/benchmark.js --csv > trials.csv
```

The browser already includes the camera model and four examples. To rebuild `data/camera.js`, use a separate Python environment. The tested versions are Python 3.13, Pillow 12.3.0, NumPy 2.4.6 and scikit-learn 1.9.0.

```sh
python -m pip install Pillow==12.3.0 numpy==2.4.6 scikit-learn==1.9.0
python scripts/train_camera.py
```

Only the optional retraining command downloads the research dataset, about 61 MB. For offline retraining, pass a path to the downloaded `NYSDOT_quantitative_content_analysis.zip` as the first argument.

</details>

## 5. Data and components

- **Road.** [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). `data/nh181.js` and `data/context.js` contain the road and surrounding features from a 19 December 2026 Overpass snapshot. The 23.91 km extract follows 15 ways and 996 vertices from Mettupalayam towards Coonoor, Tamil Nadu. Bend IDs, local names and distances refer to this extract. C06 lies on [way 452137451](https://www.openstreetmap.org/way/452137451), tagged 30 km/h.
- **Terrain.** [Mapzen Terrain Tiles](https://registry.opendata.aws/terrain-tiles/), tile N11E076, cropped and delta encoded in `data/terrain.js`. Global GMTED2010 and SRTM terrain data courtesy of the U.S. Geological Survey. Terrain is visual only. The 3D scenery is illustrative.
- **Camera.** Sutter et al. (2023), [NYSDOT camera images and human labels](https://doi.org/10.5281/zenodo.8370665), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). `data/camera.js` includes fitted parameters and four archive frames. The app crops the images for display and feature extraction.
- **Type.** Manrope and IBM Plex Mono use the SIL Open Font License. Both notices are in `assets/`.

<details>
<summary>Geometry gates, external files and privacy</summary>

`src/geometry.js` applies Gaussian smoothing over 11 samples. Signed curvature uses three points 16 m apart on each side, with a 24 m cross-check. Group at least seven same-direction samples at or above 1/320 m⁻¹ and at least 18° accumulated turn. Use the 20th percentile local radius, replacing it with a coherent trimmed circle fit only when its RMS residual is at most max(0.35 m, 5% of fitted radius) and the fit is at most 1.25 times the local estimate.

Require four mapped vertices, no gap above 55 m within the bend, at most 210° turn, an overlapping cross-check within 25%, no conflicting broad circular fit and at least 20 m since the previous candidate. These gates catch some defects and still require independent survey.

- **Recorded traces** use 2–5,000 numerical rows under 1 MB, with the header `time_s,lat,lon,speed_kmh,accuracy_m`. Times must increase. With `time_s,lat,lon,accuracy_m` the system estimates speed from the slope of matched distance over the last 2–3 seconds, with at least three fixes. Small movements within the endpoint accuracy radii are withheld. This trailing estimate lags rapid changes.
- **Trace checks** reject or withhold poor accuracy above 15 m, offsets above 20 m, ambiguous parallel sections, gaps above 3 s, reverse travel, large jumps, unsupported bends and positions already inside a bend. Each scored row asks what happens if response starts then. The provided trace is generated from map coordinates at 54 km/h.
- **Other roads** accept one continuous GeoJSON LineString, optionally wrapped in one Feature or a single-feature FeatureCollection. Use WGS84 longitude then latitude, in travel order, 250 m–30 km, 4–6,000 points, at most 300 m per segment, latitudes within ±70°, file under 2 MB. Only horizontal coordinates are read. This screening mode applies the chosen scenario to the whole alignment, ignores properties and has no imported speed tags.
- **Privacy.** Files stay in the browser. No location request, telemetry or remote inference occurs. Exported files may identify locations. Use authorised, de-identified records and protect the exports.

</details>

## 6. Results and limitations

**Opening case.** At C06, the estimated radius is 16.6 m. From 500 m upstream, the dynamic alert triggers at 187.7 m, about 4.5 s before the hypothetical 100 m alert at 70 km/h. Predicted entries are 15.0 and 47.3 km/h respectively. If observation only starts at 100 m, both policies alert immediately and both miss.

**Timing test.** We screened 167 candidate bends. Of these, 143 need review and 24 pass the map checks. We tried six initial speeds from 30 to 80 km/h in steps of 10, three surface profiles and grades of −4%, 0% and +4% for the car. This gives 1,296 runs, including 48 already within target. Each remaining run uses both policies with the same driver model. The 100 m baseline is illustrative.

| Available approach | Bends | Paired trials | Fixed misses | Dynamic misses |
| --- | ---: | ---: | ---: | ---: |
| Over 100 m | 4 | 210 | 96 | 36 |
| Up to 100 m | 20 | 1,038 | 840 | 840 |
| **All** | **24** | **1,248** | **936** | **876** |

A miss means entering more than 0.01 km/h above the **model** target. Starting points are capped at 500 m or the previous bend's exit, whichever is closer. All 60 fewer misses occur on the four longer approaches. On short gaps the driver may already need a lower speed leaving the preceding bend. For example, C25 has 64 m available and a 74.8 m response deficit in the opening scenario.

With an additional 0.5 s response delay and 20% less net deceleration, the unchanged alerts produced 1,015 fixed and 947 dynamic misses. A separate 0.01 s time-step integration agrees with the analytical replay to under 0.000001 km/h. This checks the implementation. The grid includes deliberate overspeed and gives each case equal weight. It cannot estimate real traffic risk or lives saved.

<details>
<summary>Geometry and camera error analysis</summary>

Synthetic arcs use radii of 15–180 m and turns of 45°, 90° and 150° in both directions. A match has the same turn direction and starts within 40 m of the known entry. Below are pre-filter detections. Mean absolute errors use matched arcs only.

| Spacing / position noise SD | Matched | Extra detections | Radius error | Entry error |
| --- | ---: | ---: | ---: | ---: |
| 4 m / 0 m | 48 of 48 | 0 | 0.20 m | 9.50 m |
| 12 m / 0.5 m | 468 of 480 | 53 | 8.22 m | 12.77 m |
| 20 m / 1.5 m | 429 of 480 | 230 | 17.55 m | 14.02 m |

Sparse or noisy data can move the alert point or create a spurious bend. The synthetic cases informed development. Field accuracy remains unmeasured. The 10 m reserve is a test setting and cannot cover every observed error.

The camera trial takes 69 frames with at least four of six raters agreeing on wet or dry. A balanced logistic regression uses 96 brightness, colour and texture features. We fit the scaler and model on three cameras and score the fourth, repeating for each camera.

| Human label | Predicted dry | Predicted wet |
| --- | ---: | ---: |
| Dry | 25 | 6 |
| Wet | 10 | 28 |

Wet precision is 82.4%, recall 73.7% and F1 0.778. We explored feature choices on this small US dataset. Performance in India is unknown. The four examples illustrate each outcome and are deliberately selected. New images use a model fitted to all 69 frames. Wet appearance does not measure grip. Only a person can change the surface preset.

</details>

**Proposed pilot.** A road agency and a fleet training centre would survey three bends, set independent targets and recruit 20 consenting drivers for 120 counterbalanced simulator runs. Compare the share of entries exceeding the independent target by more than 5 km/h, alongside peak deceleration, hard braking, missed cues and nuisance alerts. The design goal is at least a 20% relative reduction in excess entries with no increase in hard braking or nuisance alerts. Pause if a cue causes confusion or unsafe behaviour. Road trials would require separate approvals and begin with silent logging.

The provisional four-week cash budget is ₹25,000 for survey and engineering review (₹10,000), logger and mounts (₹5,000), travel and sessions (₹6,000) and contingency (₹4,000). It assumes borrowed computers, simulator access and donated staff time. It excludes live signage and public-road deployment.

## 7. Demo and pitch links

[Run CURVEWISE](https://jenin-john3.github.io/RoadSafety_2027/) · [Demo video](https://github.com/Jenin-John3/RoadSafety_2027/releases/download/v1.0.0/CURVEWISE-Demo.mp4) · [Pitch deck](https://github.com/Jenin-John3/RoadSafety_2027/releases/download/v1.0.0/CURVEWISE-Pitch.pdf) · [Idea brief](https://github.com/Jenin-John3/RoadSafety_2027/releases/download/v1.0.0/CURVEWISE-Idea.pdf)

The recording shows the running application with synthetic narration and captions. All vehicle runs are simulated on mapped geometry. The [online player](https://jenin-john3.github.io/RoadSafety_2027/#demo) streams the MP4 from this release only when opened. The simulator itself works offline.

## 8. Team Heisenet

| Member | Assigned responsibility |
| --- | --- |
| Jenin John S | Project lead, entry-speed and braking models, system integration |
| Monish R | Road geometry, map processing and survey checks |
| Jeethesh M | Camera classification, evaluation and failure analysis |
| Madhanraj S P | Driver replay, roadside display and pilot testing plan |
