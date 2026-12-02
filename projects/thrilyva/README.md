# THRILYVA

**Web-based Three.js Animation Studio**  
An independent creative software project by **Tamasrazim**.

> Semi-realistic human characters. Keyframe-driven animation. Dimensional scenes. Educational storytelling.

THRILYVA is a planned browser-based studio for producing short educational videos with semi-realistic illustrated human characters in 2.5D environments. It combines a dedicated character-rigging and animation system with Three.js scene composition, camera movement, graphics, and a frame-accurate rendering pipeline.

**Project status:** Concept and architecture definition. The systems described here are the intended design, not a claim that the complete editor has already been implemented.

- Project page: https://tamasrazim.github.io/projects/thrilyva/
- Creator: Robiul Rumman Razim — Tamasrazim
- Runtime direction: Web browser
- Primary rendering technology: Three.js
- Initial target: Educational explainers and short-form documentary storytelling

---

## 1. Product vision

THRILYVA is intended to make character-led educational animation practical without requiring creators to draw every frame or build every human as a fully realistic 3D model.

A creator should be able to:

1. Import a reusable illustrated human character.
2. Prepare its body parts, pivots, facial controls, and skeletal rig.
3. Place the character in a layered environment.
4. Create a small number of meaningful key poses.
5. Animate gestures, facial expressions, props, diagrams, and camera movement.
6. Add narration, captions, and explanatory graphics.
7. Preview the sequence and render a finished video.

The focus is not on making a general-purpose 3D modelling package. It is a production environment for illustrated human performances and explanatory scenes.

## 2. Visual direction

The target is **semi-realistic illustrated human animation**.

It should sit between flat vector cartoons and photorealistic 3D humans.

### Character appearance

- Believable human anatomy and adult proportions.
- Recognizable facial structure and consistent facial identity.
- Detailed but controlled hair shapes.
- Clothing with readable folds, material variation, and lighting.
- Natural hands and clear gesture silhouettes.
- Subtle illustrated shading and texture.
- Clean edges without an overly plastic 3D finish.
- Consistent proportions, clothing, colors, and facial features across scenes.

Characters should look appropriate for science, history, technology, economics, health education, and documentary-style explainers.

### Animation style

Movement should be readable and intentional rather than exaggerated by default.

- Natural posture changes and weight shifts.
- Clear pointing, presenting, explaining, and conversational gestures.
- Subtle idle movement where useful.
- Controlled blinks and facial expressions.
- Mouth movement synchronized to narration where practical.
- Timing that supports the spoken explanation.
- Reusable poses and animation clips.

## 3. Core design principles

### 3.1 Keyframes instead of hand-drawn frame sequences

The authoring model is keyframe-driven.

Creators set important poses and property values at selected times. The animation system interpolates the values between them using configurable curves.

For example, a pointing gesture may use:

- A resting pose at the start.
- A preparation pose.
- A pointing pose.
- A short hold.
- A return to rest.

The creator does not manually draw every in-between frame.

The final export is still a sequence of output frames at the selected frame rate. Keyframe authoring reduces manual animation work; it does not remove the need to render the requested video frames.

### 3.2 Deterministic evaluation

A scene must be evaluable from its project data and an absolute frame or timestamp.

The result for a particular frame must not depend on which frame was played before it.

Avoid animation systems that rely on accumulated delta time as their source of truth. Playback can use a real-time clock for responsiveness, but timeline evaluation and final rendering must use absolute time.

### 3.3 Separate responsibilities

Character artwork, rigging, animation, scene composition, camera behavior, audio, and export should be independent systems with explicit interfaces.

The editor UI should orchestrate these systems rather than contain their core logic.

### 3.4 Local-first production

The initial product direction is browser-based and local-first where browser capabilities allow it.

Projects and imported assets should remain on the user's device by default. Any future remote feature must be explicit rather than silently required by the core workflow.

## 4. Proposed system architecture

The following is the intended logical architecture. It is not a list of already completed modules.

| System | Responsibility |
|---|---|
| Application | Editor lifecycle, project loading, commands, panels |
| Project model | Versioned project data, IDs, serialization, migration |
| Asset manager | Imported artwork, textures, audio, metadata |
| Character system | Character definitions, body-part hierarchy, appearance |
| Rigging system | Bones, pivots, weights, constraints, pins |
| Facial system | Eyes, brows, mouth shapes, expressions, blinks |
| Animation system | Clips, tracks, keyframes, interpolation, evaluation |
| Environment system | Backgrounds, props, depth layers, scene objects |
| Camera system | Projection, framing, camera paths, focus, parallax |
| Composition system | Text, diagrams, labels, charts, overlays |
| Audio system | Narration, music, timing, waveform and cue data |
| Render system | Three.js scene rendering and frame capture |
| Export system | Image sequences, video encoding, audio muxing |
| Diagnostics | Browser capability checks, render errors, export reports |

### Suggested module layout

A possible first implementation layout:

~~~text
thrilyva/
├── index.html
├── README.md
├── package.json
├── src/
│   ├── app/
│   │   ├── Application.js
│   │   ├── Editor.js
│   │   ├── CommandBus.js
│   │   └── ProjectManager.js
│   ├── core/
│   │   ├── Engine.js
│   │   ├── SceneManager.js
│   │   ├── FrameClock.js
│   │   ├── EventBus.js
│   │   └── Id.js
│   ├── project/
│   │   ├── ProjectSchema.js
│   │   ├── Serializer.js
│   │   └── Migrations.js
│   ├── assets/
│   │   ├── AssetManager.js
│   │   ├── SvgImporter.js
│   │   ├── ImageImporter.js
│   │   └── AssetRegistry.js
│   ├── character/
│   │   ├── Character.js
│   │   ├── CharacterDefinition.js
│   │   ├── PartHierarchy.js
│   │   ├── Skeleton.js
│   │   ├── Skinning.js
│   │   ├── Pose.js
│   │   └── CharacterInstance.js
│   ├── face/
│   │   ├── FaceController.js
│   │   ├── ExpressionSet.js
│   │   ├── Visemes.js
│   │   └── BlinkController.js
│   ├── animation/
│   │   ├── Timeline.js
│   │   ├── Track.js
│   │   ├── Keyframe.js
│   │   ├── Interpolation.js
│   │   ├── AnimationClip.js
│   │   └── Evaluator.js
│   ├── environment/
│   │   ├── World.js
│   │   ├── Layer.js
│   │   ├── Parallax.js
│   │   └── Props.js
│   ├── camera/
│   │   ├── CameraRig.js
│   │   ├── CameraTrack.js
│   │   └── FocusController.js
│   ├── composition/
│   │   ├── TextLayer.js
│   │   ├── Diagram.js
│   │   ├── Chart.js
│   │   └── Overlay.js
│   ├── audio/
│   │   ├── AudioTimeline.js
│   │   ├── AudioTrack.js
│   │   └── CueManager.js
│   ├── rendering/
│   │   ├── Renderer.js
│   │   ├── FrameRenderer.js
│   │   ├── RenderQueue.js
│   │   └── PostProcessing.js
│   ├── export/
│   │   ├── ExportManager.js
│   │   ├── ImageSequence.js
│   │   ├── VideoEncoder.js
│   │   └── ExportDiagnostics.js
│   └── ui/
│       ├── Viewport.js
│       ├── TimelinePanel.js
│       ├── SceneHierarchy.js
│       ├── AssetBrowser.js
│       └── Inspector.js
├── assets/
│   ├── characters/
│   ├── environments/
│   ├── props/
│   ├── textures/
│   ├── fonts/
│   └── audio/
└── examples/
    └── earth-rotation-explainer/
~~~

The layout should be introduced incrementally. Avoid creating empty modules before their responsibilities are understood.

## 5. Character asset pipeline

The first character workflow should support imported layered artwork instead of requiring an integrated drawing application.

### Initial supported source direction

- Layered SVG artwork with named groups.
- Raster artwork with transparent layers, where available.
- Separate body-part images for characters prepared outside the studio.
- Optional alternate sprites for hands, mouths, eyes, and difficult deformations.

The importer should preserve useful names and hierarchy rather than flattening all artwork into one image.

### Character hierarchy

A character definition may contain:

- Root / global transform.
- Pelvis and torso.
- Neck and head.
- Upper and lower arms.
- Hands and optional finger groups.
- Upper and lower legs.
- Feet.
- Hair and clothing layers.
- Facial features.
- Optional accessories.

Each part needs a local pivot, transform, draw order, and optional attachment point.

### Rigging direction

The rig should support a combination of:

1. Hierarchical transforms for rigid body parts.
2. Mesh deformation for flexible illustrated regions.
3. Joint constraints to reduce broken-looking bends.
4. Pin or control points for local adjustments.
5. Sprite swaps for complex details that are better replaced than deformed.

Do not force every character into one universal skeleton. Character definitions should be reusable, but their rigs must be adaptable to different artwork and anatomy.

## 6. Facial animation

Facial animation should be independent from the body rig.

Planned controls include:

- Eye direction.
- Blink timing.
- Eyebrow position and shape.
- Mouth openness.
- Mouth width and shape.
- Expression presets.
- Head tilt and turn.
- Optional phoneme or viseme timing.

A practical first version can use authored mouth-shape sets and timeline cues. Automatic speech recognition or fully automatic lip-sync is not a prerequisite for the first release.

## 7. Animation and timeline model

The timeline should contain tracks that target specific properties or controls.

### Track types

- Character transform.
- Bone transform.
- Mesh control / deformation.
- Facial control.
- Visibility and opacity.
- Prop transform.
- Camera transform and lens properties.
- Text and graphic properties.
- Effect parameters.
- Audio timing and cue markers.

### Interpolation

Initial interpolation modes should include:

- Step / hold.
- Linear.
- Cubic Bézier.
- Ease in and ease out.
- Smooth cubic interpolation.

Spring or physically inspired interpolation can be added later where it is useful and stable.

### Evaluation contract

A proposed engine contract:

~~~js
evaluateProjectAt({
  project,
  frame,
  fps
});
~~~

The evaluator should derive the complete scene state from project data and absolute time.

It should not mutate the source project or depend on the previously evaluated frame.

For a frame-based timeline:

~~~js
const time = frame / fps;
~~~

Use a consistent convention for frame numbering, clip boundaries, inclusive/exclusive ranges, and rounding. These rules belong in the project format and must be tested.

## 8. 2.5D environment and composition

Three.js is used for dimensional scene composition rather than forcing all character artwork to become fully modelled 3D geometry.

### Environment layers

A scene may contain:

1. Background artwork.
2. Distant environment.
3. Midground architecture and props.
4. Character planes or rigged character objects.
5. Foreground elements.
6. Overlay graphics and captions.

Each layer can have depth, transform, opacity, and optional animation.

### Camera

The camera system should support:

- Orthographic projection for graphic compositions.
- Perspective projection when depth is part of the visual design.
- Camera position and rotation tracks.
- Framing and target controls.
- Parallax movement.
- Optional focus and depth-of-field effects.

Parallax should be derived from actual layer depth and camera movement, not from arbitrary independent offsets alone.

### Educational graphics

The composition system should eventually provide:

- Titles and lower thirds.
- Labels and callouts.
- Arrows and connectors.
- Diagrams and annotated objects.
- Charts and simple data visualizations.
- Subtitles and highlighted phrases.
- Scene transition elements.

Graphics should be editable objects with timeline properties, not baked into the background by default.

## 9. Rendering and export

### Rendering foundation

- Three.js for scene rendering.
- WebGL2 as the initial compatibility baseline.
- GLSL for custom materials and illustration effects where needed.
- OffscreenCanvas and workers where browser support and architecture justify them.
- WebGPU as a possible future backend, not a required initial dependency.

### Preview and final export

Preview and export have different priorities.

**Preview**
- Responsive interaction.
- Interactive scrubbing.
- Lower-cost quality settings when needed.
- No requirement to render every intermediate preview update.

**Final export**
- Evaluate each requested output frame at its absolute timestamp.
- Render every frame required by the selected output FPS.
- Avoid skipped, duplicated, or blended frames caused by recording a lagging real-time preview.
- Keep frame rendering independent of playback order.
- Report failures and unsupported browser capabilities honestly.

The export pipeline should begin with image-sequence output because it is easier to inspect and validate. Browser video encoding and audio muxing can then be added using supported browser APIs.

### Quality controls

Planned quality controls may include:

- Output resolution.
- Frame rate.
- Antialiasing.
- Shadow quality.
- Texture quality.
- Post-processing.
- Depth of field.
- Motion blur.
- Color management.

High-quality options must be bounded by actual device memory, GPU capability, browser limits, and export format support. No universal 4K or high-FPS performance guarantee should be made.

## 10. Audio and narration

Educational explainers depend on timing.

The audio system should eventually support:

- Narration tracks.
- Music and sound-effect tracks.
- Clip trimming and offsets.
- Volume and fade keyframes.
- Timeline markers.
- Subtitle cues.
- Viseme or mouth-shape cue timing.
- Audio/video synchronization during export.

Audio should be represented in project data so the same project can be reopened and rendered consistently.

## 11. Project format and persistence

Projects should use a versioned, portable format.

The project document should store scene structure, asset references, character definitions, rig data, timeline tracks, audio cues, and export settings.

A simplified conceptual example:

~~~json
{
  "format": "thrilyva-project",
  "version": 1,
  "settings": {
    "width": 1080,
    "height": 1920,
    "fps": 30,
    "durationFrames": 450
  },
  "scene": {
    "id": "scene-main",
    "camera": {
      "projection": "orthographic"
    },
    "layers": [],
    "characters": [],
    "objects": []
  },
  "timeline": {
    "tracks": []
  },
  "audio": {
    "tracks": []
  },
  "assets": []
}
~~~

This is illustrative only. The final schema must define stable IDs, coordinate conventions, timing rules, validation, and migration behavior.

### Persistence requirements

- Local project save.
- Project reopen and recovery.
- Portable project package.
- Asset dependency manifest.
- Schema version and migration support.
- Clear handling of missing assets.
- Autosave only after a reliable recovery model exists.

IndexedDB is a candidate for local asset and project storage.

## 12. Studio interface

The intended editor is a full desktop-style web studio.

### Main areas

| Area | Purpose |
|---|---|
| Viewport | Preview and manipulate the active scene |
| Scene hierarchy | Inspect layers, characters, props, and graphics |
| Asset browser | Browse imported characters and media |
| Timeline | Arrange tracks, keyframes, clips, and audio |
| Inspector | Edit selected object and rig properties |
| Character tools | Pose, rig, facial controls, and gesture presets |
| Preview controls | Play, pause, scrub, and inspect frames |
| Export panel | Configure and validate final output |

The interface should remain usable on a desktop browser. Mobile viewing may be supported, but complex rigging and timeline editing should not be designed around a small touch screen first.

## 13. Development roadmap

### Phase 1 — Scene and rendering foundation

- Project bootstrap and module boundaries.
- Three.js initialization.
- Scene graph and camera.
- Depth-layer composition.
- Absolute frame clock.
- Deterministic scene evaluation tests.

**Exit condition:** A scene can be evaluated and rendered at arbitrary frame numbers in any order with matching output.

### Phase 2 — Character import and rigging

- Layered SVG and raster import.
- Part hierarchy and pivot editor.
- Basic skeleton and joint transforms.
- Mesh deformation prototype.
- Pose save and restore.
- Basic facial controls.

**Exit condition:** One illustrated character can be posed and reused across multiple scenes without losing its visual identity.

### Phase 3 — Animation timeline

- Track model.
- Keyframe editing.
- Interpolation curves.
- Timeline scrubbing.
- Animation clips.
- Reusable gesture and idle clips.

**Exit condition:** A character can perform a complete gesture using a small set of authored key poses.

### Phase 4 — Environments and storytelling

- Layered backgrounds.
- Props and attachments.
- Camera tracks.
- Parallax.
- Typography and diagrams.
- Scene transitions.

**Exit condition:** A complete educational scene can be composed from reusable assets.

### Phase 5 — Studio interface

- Viewport.
- Scene hierarchy.
- Asset browser.
- Timeline.
- Inspector.
- Character and camera controls.
- Project save and reopen.

**Exit condition:** A creator can build and edit a small project without manually editing project JSON.

### Phase 6 — Export and production workflow

- Deterministic image-sequence renderer.
- Export queue and progress reporting.
- Audio synchronization.
- Browser-supported video encoding.
- Diagnostics and project packaging.

**Exit condition:** A short explainer can be exported and verified against its requested frame count and timing.

## 14. First benchmark animation

The first benchmark should be a short educational explainer: **How does Earth rotate?**

Suggested sequence:

1. An illustrated presenter enters a simple classroom scene.
2. The camera settles into a medium composition.
3. A globe appears beside the presenter.
4. The presenter points toward the globe.
5. The Earth rotates around its axis.
6. Axis and direction annotations appear.
7. The presenter gestures while a short explanatory caption is shown.
8. The scene resolves into a clean closing composition.

Suggested benchmark settings:

| Setting | Initial target |
|---|---|
| Aspect ratio | 9:16 |
| Resolution | 1080 × 1920 |
| Frame rate | 30 fps |
| Duration | 15 seconds |
| Output frames | 450 |
| Characters | One presenter |
| Environment | One classroom |
| Animated elements | Character rig, globe, camera, labels |
| Static elements | Most background artwork |

These are benchmark settings, not guaranteed export capabilities.

## 15. Testing and quality requirements

The project should be tested at the system boundaries.

### Animation tests

- Evaluate frames in forward and reverse order.
- Compare repeated evaluation of the same frame.
- Verify keyframe interpolation at known timestamps.
- Verify clip boundaries and visibility changes.
- Verify that static objects remain unchanged.

### Character tests

- Verify rig hierarchy and pivot positions.
- Test joint limits and extreme poses.
- Check mesh deformation around shoulders, elbows, and knees.
- Verify face and body controls remain independent.
- Check character consistency between scenes.

### Rendering tests

- Confirm output dimensions.
- Confirm expected frame count.
- Detect missing or duplicate output frames.
- Verify alpha and color handling where supported.
- Test memory cleanup between render jobs.
- Verify export behavior on supported browsers.

### Project tests

- Save and reopen projects.
- Validate asset references.
- Test schema migrations.
- Detect missing or corrupted assets.
- Verify that project serialization is stable.

## 16. Non-goals for the first version

To keep the initial product focused, the first version should not attempt to become:

- A complete Blender replacement.
- A photorealistic human modelling suite.
- A full digital painting application.
- A physics-based 3D character simulator.
- An automatic AI video generator.
- A cloud-rendering service.
- A mobile-first professional rigging editor.

The first release should prove that imported semi-realistic character artwork can be rigged, animated with keyframes, placed in a dimensional scene, and exported reliably.

## 17. Relationship with TRILYVA

THRILYVA and TRILYVA are separate products.

| Product | Focus |
|---|---|
| TRILYVA | Procedural, frame-driven animation and rendering workspace |
| THRILYVA | Character-focused 2.5D animation and short-video production |

They may eventually share well-defined utilities such as frame evaluation, render diagnostics, project packaging, or export components. They should not be coupled through one large application or forced into the same editor architecture.

## 18. Naming and ownership

**THRILYVA**  
Web-based Three.js Animation Studio

An independent creative software project by **Robiul Rumman Razim — Tamasrazim**.

The name and project identity are established for this project. Product capabilities remain subject to implementation and testing.

---

## License and third-party components

No license grant is made by this planning document for third-party assets, fonts, libraries, or artwork.

Before implementation, record the license and version of each dependency. Imported character artwork, textures, fonts, audio, and other media must have appropriate usage rights.

A project-level software license should be selected before public source-code distribution.

## Development notes

Keep the implementation incremental. Prefer complete, testable systems over large collections of placeholders. Preserve the architecture's separation between character rigging, animation evaluation, Three.js composition, and export.

**The first meaningful deliverable is not a large editor. It is one convincing, reusable human character performing a short, deterministic educational scene.**
