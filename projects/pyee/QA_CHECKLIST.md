# PYEE release-candidate QA checklist

## Gameplay
- [ ] Fresh install starts at room 1 with four shots.
- [ ] Drag aiming, sliders and fire button produce the same angle/power values.
- [ ] Aiming preview, rendered stream and collision simulation use the same fixed-step physics contract.
- [ ] A valid descending landing clears the room; passing over or outside the bowl does not.
- [ ] All four misses trigger the failure state.
- [ ] Each room can be retried without carrying over projectile or timer state.
- [ ] All ten rooms are reachable in order and the final room completes the campaign.
- [ ] Moving targets, moving barriers and wind zones match their preview at fixed simulation time.
- [ ] One-, two- and three-star thresholds and scores are correct.
- [ ] Pause/resume does not advance physics while paused.

## Persistence
- [ ] Progress survives reload and app process death.
- [ ] Continue resumes at the last unlocked checkpoint.
- [ ] New campaign starts from room 1, resets campaign progress and preserves lifetime records.
- [ ] Corrupt or future-version saves fall back safely.
- [ ] Clearing app data resets progress.
- [ ] Sound preference survives restart.

## Devices and accessibility
- [ ] Pointer, touchscreen and keyboard controls work.
- [ ] Narrow phone, large phone, tablet and foldable layouts are usable.
- [ ] System back pauses rather than dropping an active round.
- [ ] App backgrounding pauses the game.
- [ ] No text is clipped by camera cut-outs, system bars or gesture navigation.
- [ ] Sound can be disabled and no sound plays before the first user gesture.
- [ ] Reduced-motion preference disables decorative character bob, stream wobble, fan streak motion and splash particles while preserving gameplay.

## Stability and release
- [ ] No uncaught exceptions during menu, gameplay, pause, failure or completion.
- [ ] Fixed-step simulation remains stable at 60, 90 and 120 Hz display refresh.
- [ ] Trajectory preview and liquid ribbon match the fixed-step physics used for collisions.
- [ ] Malformed local-save values are clamped or rejected without skipping campaign locks.
- [ ] No game-critical requests are made to remote services.
- [ ] Privacy policy and Data safety declarations match the final binary.
- [ ] Store screenshots show the actual shipped build.
- [ ] Android App Bundle is signed and passes Play Console pre-launch checks.
- [ ] Complete the required closed test, where applicable.
