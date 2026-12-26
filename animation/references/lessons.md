# Lessons from earlier films

Practical notes from running this brief end to end on a 4 GB laptop GPU. They don't change the brief; they
save hours.

Most examples below come from an earlier film about a peacock. They are lessons about technique (rigging,
review, lighting, render budget), not a suggestion for the next film's subject, cast or style: don't add a
bird because these notes mention one.

## Character design
- **Check the silhouette against real reference before detailing.** The first peacock was blocked in as a
  generic cartoon bird (ball head, egg body) and had to be re-sculpted. A knight built from clean tubes and
  ball joints read as a soft toy next to the person's battle-worn reference and had to be redesigned. Pull
  a few reference photos, compare proportions (head-to-body ratio, neck length, posture), and show a clay
  render before texturing.
- For a stylised character, enlarge the eyes, not the head. Expression reads from eyes, lids, neck and posture.
- Sculpting with signed-distance functions in numpy (smooth unions of ellipsoids and swept tubes), then
  marching cubes and a voxel remesh, gives exact proportions and clean quads. Blender metaballs do not.

## Rigging
- Automatic weights leak. Check every bone's influence region: a tail bone that also moved the belly pushed
  the body through the ground whenever the fan lifted. Strip weights that don't belong.
- Store rest positions as a mesh attribute and drive procedural textures from that, or textures swim when the
  mesh deforms. Object-space coordinates slide on anything rigged.
- Layer overlapping parts (fan feathers) in parallel planes so they can move without intersecting.
- For big poses (sitting), search for a ground-safe path numerically rather than interpolating two poses.

## Animation
- Sample every control per frame and bake densely. Add follow-through with springs, wind with layered sines.
- Validate numerically before rendering: foot slide while planted, IK reach error, lowest vertex per frame,
  mesh-to-mesh surface crossings (BVH overlap), and acceleration spikes. Each caught a real bug.
- Shiver and other fast jitter turns into blur at 180° shutter. Keep amplitudes small in close-ups.

## Lighting and atmosphere
- Render a top-down, fog-free "sun's view" early. Canopy and trunks were silently blocking all direct light.
- Side or three-quarter back sun gives visible shafts and modelling; straight backlight gives neither.
- Every overlapping volume object costs render time even when empty. Use one uniform mist volume, a few
  uniform shaft tubes, and hide the tubes when unlit.
- Light-link a soft key and rim to the characters so faces read without flattening the set.

## Pipeline
- Flatpak Blender cannot read the session scratchpad under /tmp; keep scripts inside the project.
- Preview with low-sample Cycles, not EEVEE: on a heavy scene EEVEE took about a minute per frame here.
- Time one full-quality frame per shot before committing. Budget = (3 h minus a reserve) / frames.
- Hair particle settings: set the hair length after the direction factors, or the length is silently reset.
- Hand the score and sound effects to a parallel agent as soon as the frame timings are fixed. When the animation
  is locked, check its event list (every footfall, flap, landing) against the Foley cues: three footsteps were
  missing here because the walk gained steps after the cue sheet was written.

## Review before you spend the render budget
The most expensive lesson of the first film. The independent frame review happened on final frames, so most of
what it found (staging, acting, a fan that folded inside-out for four frames, a beak with no mouth inside) could
only be fixed by re-rendering, and the 3-hour cap allowed about a quarter of it.
- **Render the whole film as a cheap preview first** (low samples, same cameras and motion blur) and put that
  through the full review. The final render should confirm, not discover.
- **Give each shot to a fresh reviewer** with a written guide: what the shot should show, what is intended, a
  defect checklist, a zoom tool, and a report format with frame numbers and pixel positions. Reviewers who did not
  build the film see what the builder has stopped seeing. One reviewer per 40–60 frames; they open every frame.
- Review **graded** frames, since that is what the audience sees, and start as soon as the first shot exists.
  Findings that are systematic (a shader, a material, a light) can then be fixed in the shots not yet rendered
  at no cost.
- Reviewers measure; believe the numbers. "The character gets 18 % brighter while the forest halves" was right.

## Fixing after the render
- **Check that a re-render reproduces a frame** (same file, same frame, compare pixels). If it does, single frames
  and frame ranges can be re-rendered and dropped in. Fur close-ups do not reproduce exactly; everything else did.
- **Check that a rebuilt scene is identical where it should be.** Dump every object, bone, camera, light and
  animated node value at sample frames from the old and new scene files and diff them. A fix confined to one shot
  must leave zero difference in all the others before its frames are mixed with theirs.
- Make fixes fade out before a cut, so the next shot starts from exactly the pose it had.
- Keep a record of every paint-out and temporal fix in the grade script itself, with the reason.
- Cheap, effective post fixes: a shadow lift for a sequence that rendered too dark, a hue-keyed dim for a character
  that looks self-lit, threshold paint-outs for specular glints, a registered temporal average for something near
  the lens that strobes, neighbour-frame replacement for a firefly.

## Things that looked fine in stills and failed in motion
- **Follow-through springs must be driven by the motion that actually reaches the rig** (after guards and
  smoothing), not by the raw key. Driven by the raw key, the fan rose stiff, hitched for a frame, then whipped.
  Limit forward overshoot separately from trailing lag.
- **Flat things want flat normals.** Louvered barbs with their own normals, a glossy lobe and thin-film
  interference made each eye-spot split into two tones and flash dark and milky as the fan settled. Test hero
  props across consecutive frames in the real (back)lighting.
- **A character with its own key light looks self-lit when the set goes dark.** Tie the key to the set's light
  level, or plan the grade for it.
- **Wet, glossy ground mirrors area lights** as hard white blobs. Look in the corners of every shot.
- **Debris near the lens is a one-frame smudge.** Compute each wind-blown object's distance to the camera per
  frame and keep a clear zone, or hide the offenders. Foliage close to the lens strobes in gusty wind.
- **Anything that opens needs an inside.** A beak made of two solid shells showed skin between them.
- **To show a standing character and its reflection**, the image of a point at height H lies D·H/(h+H) from the
  character toward a camera at distance D and height h. If that is beyond the water's edge there is no
  reflection, whatever the lens. Work it out before choosing the camera.
- Closed white eyelids on a white eye patch read as blank eyes. Give lids their own tone.

## Machine and budget
- **Measure the renderer's memory on the real scene before leaving it unattended.** Blender held 7.3 GB for a
  scene whose own data was under 2 GB, on a 15 GB laptop that was also doing other work; nothing tried
  (allocator limits, skipping the viewport evaluation) reduced it.
- Render shot by shot in separate processes, skip frames that exist, log memory, refuse to start a batch when
  memory is short, and stop cleanly if it runs out. A hold flag checked between batches lets you pause to test a
  fix without wasting a frame.
- Count every render process against the cap: tests, discarded frames and re-renders as well as the film.
- Extra motion-blur steps on one object cost a full scene evaluation each (+8 s a frame here). Time any render
  setting change on one frame before queueing it.

## Grade and encode
- **Do the grade in floating point and dither once at the end.** ffmpeg's `eq` and `vignette` filters silently
  convert to 8-bit (and `eq` to BT.601) in the middle of a filter chain; `-loglevel verbose` shows the
  auto-inserted scalers. Decode to 16-bit RGB, grade in numpy, pipe raw frames to the encoder, convert with
  `zscale` error-diffusion dither.
- Pillow reads 16-bit RGB PNGs as 8-bit. Read them through ffmpeg (`-pix_fmt rgb48le`).
