---
name: animated-short
description: Make a ~20-second, Pixar-quality 3D animated short entirely from scratch (models, textures, rigs, lighting, animation, sound effects, orchestral score, final mix) for any story the person gives, held to a fixed feature-film quality bar and a 3-hour render budget. Use when asked to "make an animated short", "Pixar-style short film", "3D animated film about <story>", "render a short with music", or to run the animation brief with a new story. Not for UI/web motion (use animate) or HTML video (use hyperframes).
---

# Animated short

One fixed production brief, one variable story. The quality instructions in
`references/brief-template.md` are the contract. They never change between films; only the
story and characters do.

| Path | What |
|---|---|
| `references/brief-template.md` | The verbatim brief with `{{STORY}}` and `{{CHARACTERS}}` slots, plus the slot defaults. |
| `references/lessons.md` | Practical lessons from earlier films: design, rigging, animation checks, lighting, review, fixing after the render, grade. Read before building. |

## 1. Fill the brief

1. Take the story from the person's request or the skill arguments. If there is none, use the
   slot defaults (you choose the story and characters).
2. Copy `references/brief-template.md` into the project as `BRIEF.md` with the slots filled.
   Change nothing outside the two slots.
3. `BRIEF.md` is now the only source of truth. As the brief says: work only from it, and do not draw
   on memory or other conversations. That includes saved memories and earlier films made with this skill.

If the new story's emotional arc is not "tense to warm", keep that line anyway and find the tense
moment in the story. Every Pixar short has one beat of doubt or danger before the warmth.

**Cast only the characters the story gives you.** Do not add a bird, a pet or any other companion
creature the person did not ask for, whether to make the film cute or to supply the warm ending. Find the
turn toward warmth in the given characters, the light, the weather or the setting. When you choose the
cast yourself (slot defaults), pick it fresh for the story; a bird is never the default.

**The person's look wins over the brief's examples.** The brief's character traits (lovable, stylised)
are examples only. If the person gives a reference image or a tone (gritty, realistic, battle-worn,
painterly), design to that: match its proportions, materials, wear and mood, and check your clay renders
against it side by side before detailing.

## 2. Plan before building

Write `PLAN.md` before modelling anything:

- **Beat sheet** of about 20 s: setup, tension, turn, warm resolution, with times.
- **Shot list**: each shot's length, lens, framing, camera move and lighting mood.
- **Character sheet**: silhouette, proportions, how each emotion reads without dialogue.
- **Score cue sheet**: instrumentation and dynamics that follow the beats, with hit points on frames.
- **Render budget**: run a test frame of the hardest shot first. Then
  `per-frame budget = (3 h − margin for re-renders) ÷ total frames`. Choose resolution, samples,
  denoising and volumetric settings to fit that budget, and write the numbers down.

## 3. Build

Use any tools that fit. On this kind of machine a dependable stack is:

- **Blender** driven by Python scripts run headless (`blender -b -P script.py`), so every asset is
  reproducible: subdivision-surface modelling, procedural PBR materials with SSS, an armature with
  weight painting and corrective shape keys, keyframed animation with eased curves, Cycles path
  tracing with OIDN/OptiX denoising, volumetrics, motion blur and DOF.
- **Audio** synthesised or built from sampled instruments (SoundFonts via FluidSynth, or
  synthesis in Python/SuperCollider). Score, Foley and mix are all original. Master to about −14 LUFS
  with a true peak under −1 dBTP.
- **ffmpeg** to encode the frames (EXR/PNG) together with the mix into the final film (H.264 or
  ProRes, plus a high-bitrate MP4).

Keep each asset in its own script or `.blend` so a fix means re-running only that part.

## 4. Review a preview before the final render

The 3-hour cap pays for roughly one pass, so the film has to be right before that pass starts.

- Render every frame as a cheap preview (low samples, final cameras, motion blur on) and grade it. Previews and
  look tests are development and sit outside the 3-hour cap.
- Give each shot to a fresh reviewer agent (one per 40 to 60 frames) with a written guide: what the shot should
  show, what is intended, a defect checklist, a zoom tool and a report format with frame numbers and positions.
  Reviewers who did not build the film catch what the builder no longer sees.
- Fix what they find in animation, staging, models and lighting, and preview again, until the remaining findings
  are ones only a full-quality render can settle (noise, fireflies, fine shading).

## 5. Render, then review every frame

The brief requires reviewing every frame at full resolution. Do it for real:

- Render shot by shot in separate processes that skip finished frames, log time and memory, and can be held
  between shots. From the moment the final render starts, count every full-quality render process against the
  3 hours: test frames, discarded frames and re-renders as well as the film. Say in the report what was counted.
- Review the graded final frames the same way as the preview, starting as soon as the first shot is done: every
  frame opened at full resolution by a reviewer, plus automatic checks (fireflies, noise, temporal blips).
- Check each of the brief's sections in turn: clipping, contact, deformation, popping, foot-sliding,
  noise, fireflies, flicker (compare neighbouring frames), banding, aliasing, motion blur, DOF and
  camera smoothness.
- Check the mix for clipping, pops and loudness, and its cues against the final animation's events.
- Fix and re-render anything that falls short, within the 3-hour render budget. Re-render single frames or
  ranges where a re-render reproduces the rest of the picture; fix in the grade where that is honest (levels,
  glints, fireflies) and record every such fix.

## 6. Deliver

Hand over the final film with its sound mix, `BRIEF.md`, `PLAN.md` and a short report covering the
render time used, the issues you found and fixed, and anything that still falls short of the bar.
State those shortfalls plainly. Never claim a check you did not run.
