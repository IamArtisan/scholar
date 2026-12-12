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
