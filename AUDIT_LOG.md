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
