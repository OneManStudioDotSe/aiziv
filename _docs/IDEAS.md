# VIZIA — Ideas & Future Directions

Bold, non-conformist feature ideas. All respect the zero-build, neo-brutalist, Zen Mode mandates.

## Built

| Idea | Where it ended up |
|------|-------------------|
| MilkDrop-style feedback visuals | The MILKDROP family: `MilkdropBase` plus 22 presets |
| Beat-synced preset rotation and morphing | AUTO toggle (R) and preset-to-preset morphing |
| Feedback in 3D | SHAPE selector (TUBE, GLOBE, RELIEF), Time Stack, Cube Flow |
| Remix button | REMIX → NEW (M) |
| Mic as paint | Voice Paint |
| Webcam as feedback seed | Mirror Me |
| Finger painting | Finger Paint |
| Preset breeding | Breeder |
| Neo-brutalist poster mode | Poster |
| Text and logo seeds | Type |
| "Ghost" echo of past frames (old idea 3) | Covered by the feedback engine and Time Stack |

## Open

### Make the music drive more
1. **Song memory.** Learn a track's structure (verse, build, drop) and switch presets on section changes instead of on a timer, saving the wildest ones for the drops.
2. **Stem split.** Run bass, mids and highs as three feedback layers with different presets and composite them.
3. **Chord colors.** Detect the key and map notes to hues, so the palette follows the harmony.
4. **Palette rebellion.** After 3+ seconds of sustained peak volume the palette briefly inverts or shifts hue, then snaps back. Never announced in the UI.
5. **Audio fingerprint.** Each track gets a unique glyph from its tempo, key and spectrum. The same song always produces the same glyph.

### Make the viewer part of it
6. **Two-player mode.** Two browsers share one canvas over WebRTC; each mic paints in its own color.
7. **Split-source mode.** Mic on one side, file on the other; a shape in the middle morphs with the difference between them.
8. **Gravity field.** The cursor attracts or repels particles in Plasma and Hyper Speed, scaled by volume.
9. **Poster and remix everywhere.** Poster is one visualizer today; as an engine-wide look it would apply to any MilkDrop preset. Breeder's genomes could likewise be saved as named presets.

### New kinds of visualizer
10. **Frequency-to-typography.** Audio types instead of drawing: frequency bands map to drifting monospaced characters.
11. **Seismic recorder.** A scrolling strip of the last 60 seconds of waveform, with SVG export.
12. **Cassette memory.** A heatmap of which frequencies were loudest over the session, revealed with a keypress.
13. **Visualizer alchemy.** Composite two visualizers at once with a hidden blend dial.
14. **Chaos mode.** A hidden shortcut that gradually corrupts the visualizer and resets when the track ends.

### Leave the browser tab
15. **Record a loop.** Capture 10 seconds of canvas plus audio as a video file.
16. **Projector mode.** A second window with only the canvas, corner-pinned for projection mapping.
17. **MIDI control.** Map a hardware controller's knobs and pads to speed, remix, shape and presets.
