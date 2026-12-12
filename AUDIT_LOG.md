# Scholar content audit log

Every module published without a human review is logged here under the week it went live (weeks start on Monday).
For the weekly review, add a line starting with `Review:` under an entry, or open a GitHub issue labelled `review`.
The next content run fixes every open review note first, reruns the gates, and marks the note `fixed (YYYY-MM-DD)`.
Once a module is approved, change its catalog status from `auto-published` to `verified`. Only the maintainer does that.

## Week of 2026-12-07

### গতিবিদ্যা (Dynamics), HSC Physics 1st Paper, Chapter 3
- **Date and route:** 2026-12-12 · [/hsc/physics/1st-paper/dynamics/](https://scholar.iamartisan.dev/hsc/physics/1st-paper/dynamics/)
- **Track and topic:** HSC · Physics 1st Paper · Chapter 3, all of it in 13 sections: frame of reference, distance/displacement/speed/velocity, acceleration, motion graphs, equations of uniformly accelerated motion, free fall, projectile motion, circular motion, relative velocity, formula sheet, 5 CQs, 22 MCQs.
- **Status:** `auto-published`, `publishedAt: 2026-12-12`
- **Interactive visuals added:**
  - Motion-graph lab (in the hero, as the visual hook): a car on a road with live v–t and x–t graphs. Initial velocity u from −10 to 20 m/s, acceleration a from −4 to 4 m/s², time t from 0 to 10 s. Has a play button and a "brake" preset (u = 20, a = −4). Shows displacement, path length (counted separately once the car turns around) and average velocity.
  - Projectile simulator: launch speed 5 to 40 m/s, angle 0° to 90°, launch height 0 to 40 m. Toggles a ghost path at the complementary angle, has a 45° preset and an animated throw, and shows the velocity components on the ball.
  - Circular-motion lab: radius 0.5 to 3 m, rate 5 to 120 rpm. Animates the v (tangent) and a (centripetal) arrows and shows ω, v, a, T and f.
  - Sort game: inertial or non-inertial frame, with 7 items.
- **Formulas and worked examples:** v = u + at, s = ut + ½at², v² = u² + 2as, s = (u+v)t/2, sₜ = u + a(2t−1)/2, v̄ = 2v₁v₂/(v₁+v₂), free fall (v = gt, h = ½gt²), T = 2u sinθ/g, H = u²sin²θ/2g, R = u²sin2θ/g, trajectory y = x tanθ − gx²/(2u²cos²θ), ω = 2πn/60, v = ωr, a = v²/r = ω²r, angular equations, v_AB = v_A − v_B. There are 20 worked examples and 5 CQs, and every printed number is checked in `tests/kinematics.test.mjs`.
- **Review notes and edge cases to spot-check:**
  - Terms to check against the NCTB book: জড়/অজড় প্রসঙ্গ কাঠামো, মন্দন, উড্ডয়ন কাল, পাল্লা, কেন্দ্রমুখী ত্বরণ, পর্যায়কাল, আপেক্ষিক বেগ. Section numbers 3.1 to 3.9 are this page's own numbering, not the textbook's.
  - g = 9.8 m/s² and no air resistance throughout.
  - The projectile lab with launch height above 0 goes beyond the HSC syllabus (it's a generalisation). The "complementary angle gives the same range" note is shown only when h = 0.
  - The motion lab treats a direction reversal correctly: when u and a have opposite signs, distance and displacement differ.
  - CQs are original board-style questions, not copied from a specific board paper, so the board year tags are left out.
  - Without MathJax (offline), formulas show as raw TeX. That's the same behaviour as the Vector chapter.

### চক্রবৃদ্ধি সুদ (Compound interest), Explore · Money, Topic 1
- **Date and route:** 2026-12-12 · [/explore/money/compound-interest/](https://scholar.iamartisan.dev/explore/money/compound-interest/)
- **Track and topic:** জেনে রাখো (general knowledge) · Money. This is the first explore module, written for any reader. It has 9 sections: simple interest, the compound interest formula, a simple-vs-compound lab, compounding frequency and effective rate, the rule of 72, monthly deposits (DPS), loans and inflation, a formula sheet and 16 MCQs.
- **Status:** `auto-published`, `publishedAt: 2026-12-12`
- **Interactive visuals added:**
  - Snowball hook comparing simple and compound interest: rate 0 to 20%, years 1 to 30.
  - Growth-curve lab: principal ৳1,000 to ৳10,00,000, rate 0 to 20%, years 0 to 40, compounding yearly, quarterly, monthly or daily. It has a live work panel and a year-by-year table.
  - DPS lab: monthly deposit ৳500 to ৳20,000, rate 0 to 15%, years 0 to 20.
- **Formulas and worked examples:** I = Prt; A = P(1 + r/n)^(nt); effective rate (1 + r/n)^n − 1; doubling time ln2 / ln(1 + r/n) (n years) against 72/r; years and rate needed for a target; present value; real rate (1 + r)/(1 + i) − 1; monthly-deposit future value. Every function is checked in `tests/compound-interest.test.mjs`, which has 15 tests including rate 0, years 0 and very large n.
- **Review notes and edge cases to spot-check:**
  - Bank DPS and FDR rates in Bangladesh change often. The examples use round rates (about 6 to 10%), not any bank's real rate. Check that they read as illustrations.
  - Taka amounts use Indian-style grouping (১০,০০,০০০). Check it reads naturally.
  - Terms to check: সরল সুদ, চক্রবৃদ্ধি সুদ, আসল, মুনাফা, কার্যকর হার, মূল্যস্ফীতি.
  - Tax and excise duty on interest are left out on purpose. The page says so.

### ভৌত জগৎ ও পরিমাপ (Physical World and Measurement), HSC Physics 1st paper, Chapter 1
- **Date and route:** 2026-12-13 · [/hsc/physics/1st-paper/physical-world-and-measurement/](https://scholar.iamartisan.dev/hsc/physics/1st-paper/physical-world-and-measurement/)
- **Track and topic:** এইচএসসি পদার্থবিজ্ঞান প্রথম পত্র, অধ্যায় ১. Fills the Chapter 1 gap. 12 sections: physics and the physical world, fundamental and derived quantities, SI units and prefixes, dimensions, dimensional analysis (checking equations, deriving relations, unit-system conversion), significant figures, errors (absolute, relative, percentage, propagation, accuracy vs precision), vernier calipers, screw gauge, formula sheet, 4 board-style CQs and 21 MCQs with explanations. Formulas live in `public/assets/js/lib/measurement.js` (UMD `Measurement`), tested by `tests/measurement.test.mjs` (31 tests).
- **Status:** `auto-published`, `publishedAt: 2026-12-13`
- **Interactive visuals added:**
  - Hero: draggable vernier calipers lab with a magnified main/vernier scale view. Object length 0.5 to 4.5 cm, zero error −5 to +5 divisions, 10 or 20 vernier divisions, drag or arrow keys move the jaw (0 to 5.5 cm), buttons for closing jaws, removing the object and a new (seeded) object; live work panel with VC, MSR, coinciding division, zero error and corrected reading.
  - Prefix conversion lab: any value, every SI prefix from exa to atto as from/to, units m, m², m³, g, s, Hz (power 1 to 3), with a powers-of-ten number line.
  - Dimension checker lab: left side chosen from 32 quantities, up to three right-side factors with exponents −3 to 3 (including ±½), balance graphic and per-base exponent bars.
  - Significant-figure lab: typed number (Bengali digits, scientific notation and negatives accepted), each digit coloured as significant / not / ambiguous, rounding to 1 to 6 figures.
  - Repeated-measurement lab: systematic bias −0.3 to 0.3, random spread 0 to 0.3, 3 to 12 readings of a 15 cm true value, seeded new set button; dot plot with true value and mean, mean, mean absolute error, percentage error and an accuracy/precision verdict.
  - Draggable screw gauge lab: wire diameter 0.3 to 4.5 mm, zero error −5 to +5 divisions, pitch 1 mm (100 divisions) or 0.5 mm (50 divisions), linear and circular scales magnified, live work panel.
- **Formulas and worked examples:** n₁u₁ = n₂u₂; prefixed square/cube units; unit-system conversion n₂ = n₁(M₁/M₂)ᵃ(L₁/L₂)ᵇ(T₁/T₂)ᶜ (1 N = 10⁵ dyn, 1 J = 10⁷ erg); dimensions of G and h; principle of homogeneity; T = k√(l/g) and f = (k/l)√(F/μ) by dimensional analysis; significant-figure counting and + − / × ÷ rules; mean, mean absolute error, relative and percentage error; error in sums and in products/powers; VC = MSD/n; L = M + V × VC; zero error +k·LC or −(n−k)·LC; corrected = reading − (±e); pitch and LC = pitch/N. 20 worked examples (72 km h⁻¹, mercury density, 5 nm, G, h, s = ut + ½at², pendulum, N→dyn, v = at + b/(t+c), sig-fig counting and arithmetic, plate area, pendulum timings, sphere volume error, g error, VC, positive and negative vernier zero error, screw gauge pitch and negative zero error) and 4 CQs (cylinder with vernier and error comparison; wire with screw gauge vs metre scale; string frequency by dimensions; g from a pendulum with error analysis). Every printed answer is asserted in the test file.
- **Review notes and edge cases to spot-check:**
  - Bengali terms: ভার্নিয়ার ধ্রুবক / লঘিষ্ঠ গণন (both used; VC and LC), প্রধান স্কেল পাঠ, সমপাতিত দাগ, নেহাই ও টাকু, থিম্বল, প্রসঙ্গ রেখা, রৈখিক স্কেল পাঠ / বৃত্তাকার স্কেল পাঠ, গড় পরম ত্রুটি, যথার্থতা (accuracy) vs সূক্ষ্মতা (precision), তাৎপর্যপূর্ণ অঙ্ক, মাত্রার সমতার নীতি. Please confirm these match the NCTB textbook wording.
  - Zero-error sign convention: vernier zero right of main zero (screw gauge circular zero below the reference line) is positive; left/above is negative, e = −(n − k)·LC. The lab shows negative zero error with closed jaws as a negative main-scale reading (e.g. −0.03 cm = −0.1 + 7 × 0.01).
  - Readings are rounded to the nearest whole least count (the lab states the difference ≤ ½ LC); CQ 1 and CQ 4 treat a single instrument reading's error as one VC, and the mean absolute error of timings as the error, which are common but not the only textbook conventions.
  - 2500-type numbers are shown as ambiguous (2 sure, up to 4) rather than a single count.
  - Beyond strict syllabus: the 2019 SI redefinition via fixed constants is mentioned briefly; prefixes table goes from exa to atto.
  - Pioneers and examples (e.g. ~5 nm chip features) use round approximate values.

### নিউটনিয়ান বলবিদ্যা (Newtonian Mechanics), HSC Physics 1st paper, Chapter 4
- **Date and route:** 2026-12-13 · [/hsc/physics/1st-paper/newtonian-mechanics/](https://scholar.iamartisan.dev/hsc/physics/1st-paper/newtonian-mechanics/)
- **Track and topic:** HSC · Physics 1st paper · Newton's laws and inertia, apparent weight, momentum and impulse (F–t area), conservation of momentum (recoil, explosion, rocket thrust), collisions and coefficient of restitution, friction and angle of repose, centripetal force, banking of roads, torque and couple, moment of inertia (ring/disc/rod/spheres table, parallel and perpendicular axes, radius of gyration), angular momentum, rotational KE, rolling down an incline. 15 sections.
- **Status:** `auto-published`, `publishedAt: 2026-12-13`
- **Interactive visuals added:** (1) Hero collision-cart lab: m₁, m₂ 0–10 kg (m = 0 rejected with a message), u₁, u₂ −10…10 m/s, e 0–1; animated carts, momentum and KE bars before and after (lost KE shaded red), "never meet" case when u₁ ≤ u₂, presets for equal-mass elastic and e = 0. (2) Impulse F–t lab: triangle / half-sine / rectangle pulse, Fmax 0–1000 N, Δt 0.01–0.2 s, ball mass 0.1–1 kg; shaded area = impulse, average-force line. (3) Banked-curve lab: r 10–200 m, v 0–40 m/s, θ 0–90° (90° shows a "wall" message), μ 0–1; cross-section with mg, R, friction (direction flips about v₀) and required centripetal arrow, safe-speed band with v₀ marker. (4) Rolling race lab: shape picker (ring, hollow sphere, disc, solid sphere, frictionless block), θ 0–90°, h 0–5 m; animated roll plus five-lane race, min μ for pure rolling (∞ at 90°). Every lab has a live step-by-step work panel.
- **Formulas and worked examples:** All in `public/assets/js/lib/newtonian.js` (UMD; also loads `kinematics.js` for race positions). 20 worked examples (lift, cricket-bat force, triangular kick pulse, recoil, explosion, elastic/perfectly inelastic collision, bounce heights, push with μs/μk, incline slide, braking distance, flat curve, vertical circle, bank angle, banked v₀/vmax, wrench torque, τ = Iα, rod about centre/end, radius of gyration, skater, flywheel, rolling KE, rolling race), 4 board-style CQs (trolley collision with e = 0.5, banked highway at 72 km/h, sphere vs ring race, two-disc coupling), 20-item formula sheet, 20 MCQs. `tests/newtonian.test.mjs`: 16 tests covering every function, every printed answer, and finite-value sweeps over all four labs' slider ranges.
- **Review notes and edge cases to spot-check:** Bengali terms to confirm against NCTB: প্রত্যয়নী গুণাঙ্ক (coefficient of restitution; some books use প্রত্যাবস্থান গুণাঙ্ক), গতীয় (বিসর্প) ঘর্ষণ, সীমাস্থ ঘর্ষণ, আবর্ত ঘর্ষণ, স্থিতি কোণ, ঘর্ষণ কোণ, দ্বন্দ্ব, চক্রগতির ব্যাসার্ধ, পশ্চাৎবেগ, ঘাত বল, ব্যাংকিং. g = 9.8 m/s² throughout. The banking vmin/vmax with friction and the μmin = k tanθ/(1+k) for pure rolling may go slightly beyond the syllabus. The banked lab treats μ ≥ cotθ as "no top speed" and notes the rollover risk. The rolling lab at θ = 90° still shows a = g/(1+k) but flags pure rolling as impossible. Spot-check e = 0 / e = 1, m = 0, θ = 0 / 90°, μ = 0 and h = 0 in the labs.

### কাজ, শক্তি ও ক্ষমতা (Work, Energy and Power), HSC Physics 1st paper, Chapter 5
- **Date and route:** 2026-12-13 · [/hsc/physics/1st-paper/work-energy-power/](https://scholar.iamartisan.dev/hsc/physics/1st-paper/work-energy-power/)
- **Track and topic:** এইচএসসি পদার্থবিজ্ঞান প্রথম পত্র, অধ্যায় ৫. 14 sections: before you start, work by a constant force (positive, negative and zero work, dot product), work by a variable force (area under F–x), spring force and ½kx², kinetic energy, potential energy (gravitational and elastic), work–energy theorem, conservative vs non-conservative forces (with a sort game), conservation of energy (free fall table, pendulum, slide with friction), power (W/t, Fv, hp, kWh), efficiency, 4 board-style CQs, formula sheet (15 entries) and 21 MCQs with explanations. Formulas live in `public/assets/js/lib/work-energy.js` (UMD `WorkEnergy`), tested by `tests/work-energy.test.mjs` (13 tests).
- **Status:** `auto-published`, `publishedAt: 2026-12-13`
- **Interactive visuals added:**
  - Roller-coaster energy lab (hero, the visual hook): start height H 10 to 40 m, middle hill H₂ 0 to 45 m, start speed v₀ 0 to 10 m/s, mass 100 to 1000 kg, friction toggle with μ 0 to 0.3. Animated car on a fixed track (drop, hill, valley, tall end wall), a dashed "starting energy limit" line, live PE / KE / heat bars plus a stacked total bar, and a work panel that predicts whether the car will clear the middle hill on its first pass. Energy is computed from position (heat = μmg × horizontal path), so it never drifts.
  - Force-angle lab: F 0 to 100 N, s 0 to 10 m, θ 0° to 180°. Box, force and displacement arrows, component along s, sign of work; explicit messages for zero displacement, θ = 90° and negative work.
  - F–x area lab: F = F₀ + bx with F₀ −20 to 20 N, b −10 to 10 N/m, x₁ and x₂ 0 to 10 m. Shades positive work green and negative work pink, splits at the zero crossing, handles x₂ < x₁ (sign flips) and x₁ = x₂ (zero work). Presets: spring (F = kx), constant force, sign change.
  - Motor efficiency lab: m 0 to 500 kg, h 0 to 30 m, t 0 to 60 s, P_in 0 to 5000 W. Crane drawing, input / useful / waste power bars. Efficiency is capped at 100%: faster-than-possible lifts show "η > 100%: অসম্ভব" and the minimum possible time; t = 0 and P_in = 0 show messages instead of numbers.
  - Sort game: conservative or non-conservative force, 6 items.
- **Formulas and worked examples:** W = Fs cosθ, W = F·s (components), W = ∫F dx, F = −kx, W = ½k(x₂² − x₁²), E_k = ½mv² = p²/2m, E_p = mgh, E_p = ½kx², W_net = ΔE_k, s = u²/2μg, conservation of mechanical energy with and without friction (v = √(2g(h − μd)) on a rough slope), pendulum v = √(2gL(1 − cosθ)), P = W/t = Fv cosθ, 1 hp = 746 W, 1 kWh = 3.6 × 10⁶ J, η = P_out/P_in. 22 worked examples and 4 CQs; every printed number is checked in `tests/work-energy.test.mjs`.
- **Review notes and edge cases to spot-check:**
  - Terms to check against the NCTB book: কর্মদক্ষতা, লভ্য কার্যকর শক্তি, সংরক্ষণশীল ও অসংরক্ষণশীল বল, শক্তির সংরক্ষণশীলতা নীতি, প্রত্যয়নী বল, স্থিতিস্থাপক বিভবশক্তি, প্রসঙ্গ তল, অশ্বক্ষমতা. Section numbers 5.1 to 5.10 are this page's own numbering.
  - g = 9.8 m/s², 1 hp = 746 W (approximate), no air resistance unless stated.
  - The electricity bill example uses a round "about 8 taka per unit"; real tariffs are slab-based and change, so it is labelled approximate.
  - The coaster's friction model (heat = μmg × horizontal distance) is exact for straight slopes and ignores the extra normal force from track curvature; it's a teaching model. The station end acts as an elastic buffer.
  - Integrating a polynomial force (F = 2 + 3x²) needs basic calculus, which matches the HSC syllabus but may be a stretch for some students.
  - CQs are original board-style questions, so no board or year tags.
  - Without MathJax (offline), formulas show as raw TeX, like the other chapters.

### মহাকর্ষ ও অভিকর্ষ (Gravitation), HSC Physics 1st paper, Chapter 6
- **Date and route:** 2026-12-13 · [/hsc/physics/1st-paper/gravitation/](https://scholar.iamartisan.dev/hsc/physics/1st-paper/gravitation/)
- **Track and topic:** HSC পদার্থবিজ্ঞান প্রথম পত্র, অধ্যায় ৬: কেপলারের সূত্র, নিউটনের মহাকর্ষ সূত্র ও G, g ও G এর সম্পর্ক (পৃথিবীর ভর ও ঘনত্ব), উচ্চতা/গভীরতা/অক্ষাংশে g এর তারতম্য, মহাকর্ষীয় প্রাবল্য ও বিভব, মুক্তিবেগ, কৃত্রিম উপগ্রহের কক্ষীয় বেগ-পর্যায়কাল-শক্তি, ভূস্থির উপগ্রহ, ওজনহীনতা। 12 sections, 4 CQs, 18-item formula sheet, 17 MCQs with explanations.
- **Status:** `auto-published`, `publishedAt: 2026-12-13`
- **Interactive visuals added:**
  - Hero "নিউটনের কামান": horizontal launch speed v 0–12 km/s (step 0.1), launch height h 0–3000 km (step 50); presets for circular-orbit speed and escape speed at that height; classifies drop / crash / circular / elliptical / escape from the exact conic (`Gravitation.launch`), animates along the path with dθ/dt = r₀v/r² (Kepler's 2nd law), live readout of v_c, v_e, period, farthest height and a step-by-step work panel.
  - Kepler lab: eccentricity e 0–0.8 (step 0.05); ellipse with 8 equal-time sectors (each T/8), animated planet via Kepler's equation, readouts of r_p:r_a, v_p/v_a, sector area, current speed (vis-viva).
  - g map lab: r/R 0–5 (step 0.05) with buttons for centre, surface and h = R; latitude 0–90°; g vs r graph (linear inside, inverse-square outside), weight of 60 kg, effect of rotation g − ω²R cos²λ; work panel picks the depth or height formula and flags when g(1 − 2h/R) is no longer valid.
  - Field/potential plot (static): normalised E and V against r/R, inside and outside a uniform Earth.
  - Satellite lab: height 0–40,000 km (step 100), mass 100–5000 kg; geostationary (35,900 km) and surface-grazing presets; rotating Earth with a ground marker and satellite animated with the same time scaling, so the geostationary satellite stays over the marker; T vs h graph with the 24 h line; readouts of v, T, local g, K, U, E.
- **Formulas and worked examples:** F = Gm₁m₂/r², null point, g = GM/R² = (4/3)πGρR, g_h (exact and approx), g_d, g_λ, E = GM/r², V = −GM/r, E = −dV/dr, W = GMm(1/r₁ − 1/r₂), v_e = √(2gR), h = v²R/(2gR − v²), v_c = √(GM/r), T = 2π√(r³/GM), K/U/E of a satellite, geostationary radius, Kepler's 3rd law, v_p r_p = v_a r_a. Worked examples: Mars period (1.874 yr), comet aphelion speed (6 km/s), force between two students (1.67 × 10⁻⁷ N), Earth–Moon null point (3.46 × 10⁸ m), Earth's mass and density (6.02 × 10²⁴ kg, 5481 kg m⁻³), g on the Moon (1.63 m s⁻²), height/depth for g/2 (2651 km / 3200 km), height for 1% drop (32.24 km), weightless-equator spin (1.41 h day), surface potential and lift work (−6.25 × 10⁷ J kg⁻¹, 3.13 × 10⁹ J), Moon escape speed (2.38 km s⁻¹), vertical launch at 8 km/s (6667 km), satellite at 600 km (7.56 km s⁻¹, 97 min, −2.86 × 10¹⁰ J), 4r → 8T. CQs: planet 8M/2R (19.6 m s⁻², jump 0.4 m), mine vs platform 1600 km (441 N vs 376.3 N), satellite at 3600 km (6.33 km s⁻¹, T 2.76 h, not geostationary), probe at 8 vs 12 km/s (6667 km; escapes). All checked in tests/gravitation.test.mjs.
- **Review notes and edge cases to spot-check:**
  - Constants: G = 6.67 × 10⁻¹¹, M = 6 × 10²⁴ kg, R = 6400 km, g = 9.8. GM/R² from these is 9.77, so GM-based labs show v_e = 11.18 km/s while the text's √(2gR) gives 11.2 km/s; noted implicitly, worth a glance.
  - Geostationary height uses T = 86400 s, giving ≈ 35,900 km; the textbook/real value with the sidereal day is ≈ 35,800 km (r ≈ 42,164 km). Consider a footnote if reviewers prefer.
  - Approximate facts: GPS ≈ 20,000 km and ≈ 12 h, ISS ≈ 400 km and ≈ 1.5 h, real pole–equator g difference ≈ 0.05 m s⁻², Bangladesh's communication satellite is geostationary (not named, no launch details).
  - Uniform-density Earth assumed for g_d and inside-field/potential; the inside potential −GM(3R² − r²)/2R³ and E = −dV/dr are slightly beyond the minimum syllabus.
  - Newton's cannon ignores air and Earth's rotation; launching from h = 0 below v_c ends immediately (shown as a crash at the launch point).
  - Bengali terms to check: অনুসূর/অপসূর (perihelion/aphelion), উৎকেন্দ্রিকতা, অর্ধ-পরাক্ষ, প্রাবল্য, বিভব, মুক্তিবেগ, কক্ষীয় বেগ, ভূস্থির উপগ্রহ, প্রথম মহাজাগতিক বেগ, নিরপেক্ষ বিন্দু, মোচড় দাঁড়িপাল্লা।
