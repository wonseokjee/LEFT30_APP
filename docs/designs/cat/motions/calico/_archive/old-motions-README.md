# Calico motion assets

Keep `../../calico_cat_tail_up.png` at the cat root as the visual and display-scale reference. Keep `../../calico_cat_tail_up_dark_v3.png` as its dark appearance variant.

`sit_to_yawn/frames_v4_tail_fixed_color_v1/` is the current 16-frame sit-to-yawn candidate. Its curled tail stays in the frame-01 pose, while the torso and head retain their natural frame-by-frame motion. The orange, chocolate, and cream torso colors match frame 01. The pale diagonal marking under the left eye stays visible; the light-brown eyelid appears as the eyes close.

Open `sit_to_yawn/preview.html` for the 205px phone-size animation. `sit_to_yawn/sit_to_yawn_preview_v4_tail_color_v1.png` is the transparent APNG, `sit_to_yawn/sit_to_yawn_chat_preview_v4_tail_color_v1.gif` is the compact chat preview, and `sit_to_yawn/preview_v4_tail_color_contact.png` shows all 16 frames at display size. Keep the source frames until this candidate is reviewed for promotion.

`walk_reference_analysis/` contains extracted cat-walking video frames and gait notes used to review stance, swing, and paw contact.

`walk_v21/` supplies the hind-leg passing and opposite-contact studies used by v29.

`walk_v22/` supplies the first-half front-leg passing and opposite-contact drawings used by v29.

`walk_v23/` supplies the return-half front-leg drawings used by v29.

`walk_v26/` supplies the early- and late-stance front-leg drawings used by v29.

`walk_v29/` provides the base walking keyframes. It keeps the approved upper body and the v26 front-leg sequence, adds hind-leg lift and swing drawings, and exports seven transparent WebP frames with timing metadata. Review `walk_v29/walk_v29_full_body_8_phases.png` for the complete poses and `walk_v29/calico_tail_up_walk_full_pass.gif` for the full crossing at phone size.

`walk_v30/` adds seven painted in-between frames while retaining the v29 keyframes. Its 14 transparent WebP frames and timing metadata play without the long duplicate-pose pause at the loop boundary. Review `walk_v30/walk_v30_full_body_14_frames.png` and `walk_v30/walk_v30_phone_preview.gif`.

`walk_v31/` adds subtle torso rise, pitch, and tail sway to the v30 sequence while keeping the grounded paw pixels fixed. Review `walk_v31/walk_v31_before_after.gif` against v30 and `walk_v31/walk_v31_phone_preview.gif` at actual phone size.

`walk_v32/` is the current 14-frame walking candidate after the gait-reference analysis. It retains the v30 legs while phasing trunk rise, head motion, and restrained tail sway to the visible foreleg steps. See `walk_v32/GAIT_ANALYSIS.md` for the evidence and `walk_v32/walk_v32_phone_preview.gif` for the actual-size result.

## Character consistency before display calibration

Use `../../calico_cat_tail_up.png` as the anatomy master. Compare the face
shape, skull-to-torso ratio, eye spacing, muzzle, leg length and thickness,
paw size, tail thickness, and coat-patch placement at a comparable viewing
angle. A pose may hide or foreshorten a body part, but must still read as the
same cat. If those proportions differ, redraw that pose from the master as a
new version. Do not use a display transform to disguise a different anatomy.
Build transition frames only after both endpoint poses pass this check.

## Display calibration

Do not resize or pad the approved PNGs to make their canvas dimensions match.
The cat drawings occupy different portions of those canvases. For each pose:

1. After the anatomy check passes, overlay the pose with the master in an
   actual-size phone preview.
2. Set one uniform scale so the skull width (excluding ears and whiskers)
   appears consistent. Check the torso and paws too; this step only corrects
   overall display size and transparent canvas padding.
3. Set a pose-specific anchor at the paw contact point. For jumps and peeks, use
   the intended takeoff, landing, or edge contact point. Align the anchor to the
   room coordinate where the action takes place.
4. Save the scale and anchor as pose metadata in the app or preview. Reuse them
   for every frame of that motion and for light/dark versions. Keep the image
   aspect ratio fixed. Review the whole transition at phone size for jumps.

If matching head size makes the torso or legs clearly wrong, return to the
anatomy check and redraw the source in a new version.


