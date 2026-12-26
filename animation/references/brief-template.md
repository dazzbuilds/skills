# Production brief template

Fill the two slots, `{{STORY}}` and `{{CHARACTERS}}`, and leave every other line exactly as written.
These are the original quality instructions, kept word for word. Do not soften, shorten or reinterpret them.

---

Create an around 20-second animated short at Pixar-level cinema quality. Build every asset yourself from scratch: models, textures, rigs, lighting, animation, sound effects and music. You may use, install or download any tools, programs, plugins or software you need, along with any references(including visual), tutorials or guides. Sampled instruments, sound libraries for synthesis, and similar production tools are allowed, but do not use pre-made external assets such as downloaded models, textures, animations, finished sound effects or music. Work only from this prompt; do not draw on memory or other conversations.

Story: {{STORY}}

CHARACTER(S) {{CHARACTERS}}
- Character traits examples, (you can do anything though): instantly lovable, appealing design, Stylized rather than realistic, but believable in its world, Expressive enough that its emotions read clearly without any dialogue

You decide the the design, environment, camera, pacing and music, everything. Make it emotional, charming and visually stunning.

Quality standards (every one must be met):

MODELS(like all models you make should be the highest quality possible, if some don't apply then you don't have to follow them, just amazing quality, pixar level)
- Clean, high-resolution topology with smooth, appealing silhouettes from every angle 
- No faceting, pinching, stretched polygons or visible seams
- Fine detail where it matters

TEXTURES & MATERIALS
- Physically based, high-resolution, no blurriness, tiling or repetition
- Realistic surface response: subsurface scattering, etc
- Natural variation and small imperfections so nothing looks plastic or flat

RIGGING & ANIMATION
- Zero clipping or intersections:
- Contact is solid
- Smooth, deformation-free bending with no collapsing joints or candy-wrapper twisting
- Follows the 12 principles of animation: anticipation, squash and stretch, follow-through, arcs, easing, appeal
- No jitter, popping, foot-sliding or robotic motion

LIGHTING & RENDERING
- Path-traced global illumination with soft, physically accurate shadows
- Cinematic lighting with clear key, fill and rim; the mood shifts from tense to warm
- Atmospheric depth: volumetrics, haze, light shafts
- No noise, fireflies, flicker, banding or aliasing
- Correct motion blur and depth of field

CAMERA & COMPOSITION
- Purposeful, cinematic shots with strong framing
- Smooth camera moves with no unintentional shake or jerks

SOUND (You decide it all, this is example, do whatever)
- Original orchestral score that follows the emotional arc
- Balanced, professional mix with no clipping, pops or distortion

FINAL CHECK
- Review every frame at full resolution before finishing
- Fix and re-render anything that falls short of feature-film quality

Output: film with the final sound mix. It must be cinema level quality, comparable to or better than top real studios such as Pixar. Final render should take 3 hours MAX

---

## Slot defaults

When the person gives no story or characters, use the original wording:

- `{{STORY}}` → `You decide, it should be pixar level. Maybe Cute and short, can be anything though!`
- `{{CHARACTERS}}` → `You decide!`

When they give a story, put their story in `{{STORY}}` in their own words. Add only what the film needs to be
made: a clear beginning, turn and resolution that fits about 20 seconds. If they name characters, put them in
`{{CHARACTERS}}`; otherwise write `You decide!`.
