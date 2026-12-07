# Cat walking reference: frame analysis

Source: Bishop, Pai & Schmitt (2008), [Whole Body Mechanics of Stealthy Walking in Cats](https://journals.plos.org/plosone/article?id=10.1371/journal.pone.0003808), PLOS ONE 3(11): e3808, CC BY. The paper's supplementary [Video S2](https://journals.plos.org/plosone/article/file?id=10.1371/journal.pone.0003808.s002&type=supplementary) shows an extended, relatively upright walk; [Video S1](https://journals.plos.org/plosone/article/file?id=10.1371/journal.pone.0003808.s001&type=supplementary) shows a crouched walk at the same speed. Local source files are `extended.mp4` and `crouched.mp4`.

Both videos were split at playback times 4.00–6.75 s, every 0.25 s (12 frames each). Frames are in `extended_stride/` and `crouched_stride/`; the review sheets are `extended_stride_contact.jpg` and `crouched_stride_contact.jpg`. The filmed cats travel left, so reverse the horizontal direction when applying the gait to the right-facing calico. The 352×288 source resolution supports qualitative timing and posture analysis, not precise joint-angle measurement.

## Frame-by-frame reading

| Playback frames | Extended walk (Video S2) | Motion implication |
| --- | --- | --- |
| 01–03, 4.00–4.50 s | A leading forepaw reaches and accepts weight. The shoulder moves toward and then over that paw while the rump follows. | Keep the planted paw in one ground position as the torso advances; do not swap the entire drawing in place. |
| 04–06, 4.75–5.25 s | The opposite limbs pass beneath the torso. The back stays broadly level, but shoulder and hip height and their angle change slightly. | Let the torso translate and make a small, smooth pitch/height adjustment. Avoid a large bounce. |
| 07–09, 5.50–6.00 s | The next reaching paw comes down and the hindquarters advance; the body passes over a new support point. | Let the pelvis and tail base follow the torso, with the rear legs completing a separate step. |
| 10–12, 6.25–6.75 s | The same contact/pass/weight-transfer pattern continues with the other visible limbs. | Loop only after torso position, paw contacts, and body angle match the first phase. |

In the crouched clip, the trunk is lower and the legs remain more bent. The paper identifies these as distinct postures at similar speed; use the extended clip for the approved, upright `calico_cat_tail_up.png` design rather than copying the crouched silhouette. The paper also shows that footfall timing varies with posture, so a single rigid four-paw timing template is not enough.

## Implication for the current asset

`walk_v4` holds the approved upper body in the same screen position for every frame. It makes the coat stable but removes the forward weight transfer visible in the reference. Its generated paws also change position without maintaining a fixed ground contact during stance. Additional still frames alone will not fix that relationship.

The next walking asset should use one continuous body path and four coordinated paw paths: a paw stays planted in world coordinates during stance, then lifts and swings during its shorter recovery. The torso advances past the planted paws with a small phase-dependent rise and pitch; the head and tail base follow that motion without changing their size, coat pattern, or outline. Compare the resulting loop at 205 px before promotion.

## Second reference: clear side view

[Care Animal Clinic's%20slow-motion%20rightward%20walk%5D%28https%3A/www.youtube.com/watch%3Fv%3DK0rJoGVY2rQ%29%20shows%20a%20black%20cat%20against%20a%20light%20wall%20and%20tiled%20floor.%20The%20local%20360p%20review%20video%20is%20%60clinic_right_360p.mp4%60.%20Its%20edited%20sequence%20has%20cuts%2C%20so%20use%20only%20the%20clean%203.58%E2%80%934.41%20s%20segment.%20%60clinic_stride/%60%20contains%2011%20frames%20at%2012%20frames/s%2C%20and%20%60clinic_stride_contact.jpg%60%20is%20the%20comparison%20sheet.%20The%20clinic's description identifies the footfall order as left rear, left front, right rear, right front, with a hind paw stepping into a forepaw print. The side view gives clearer limb silhouettes than the earlier 352×288 PLOS clips, though the far-side paws can still be occluded.

| Frames | Visible change |
| --- | --- |
| 01–03, 3.58–3.75 s | A visible foreleg reaches forward and contacts the floor. Its paw is ahead of the shoulder while a rear leg trails. |
| 04–06, 3.83–4.00 s | The torso advances over the supporting paw. The foreleg changes from a forward diagonal toward vertical; the belly and back contour shift slightly with the weight transfer. |
| 07–09, 4.08–4.25 s | Another foreleg swings through and extends. The hindquarters follow the shoulders instead of moving as a fixed cutout. |
| 10–11, 4.33–4.41 s | The extended paw lands and the body continues forward; the limb immediately starts its next stance arc relative to the moving trunk. |

The new footage exposes the remaining `walk_v5` problem: translating whole images does not hold a supporting paw at a fixed floor location. The shoulder, pelvis and spine also need coordinated deformation during that stance, not merely a one-pixel bob. The next implementation should key body and paw paths together and place the rear paw near the prior forepaw contact. Do not promote v5.

[Dzkouslavia's outdoor black-cat video](https://commons.wikimedia.org/wiki/File:Black_Cat_walking.webm) was also reviewed at 480p (`black_cat_480p.webm`). Its raised tail is useful as a pose reference, but most of the movement is toward the camera or at a three-quarter angle, so it was not used to time the individual paw contacts.

## Continuous 36-frame comparison

`clinic_stride_36/` contains 36 consecutive frames from the [Care Animal Clinic video](https://www.youtube.com/watch?v=K0rJoGVY2rQ), starting at 3.58 s and ending around 4.75 s. The source is approximately 29.97 fps; `clinic_stride_36/all_36.jpg` shows every frame and `clinic_stride_36/every_third.jpg` gives a compact overview. These are observation references, not animation assets. `clinic_36/` and `clinic_later_36/` are timing checks used to find a continuous segment; the first has an edited dissolve near its start and the latter ends with the cat leaving frame.

The side view shows a forepaw reaching ahead while the other remains under the shoulder, then the two visible forelegs overlap and exchange front-to-back order. A rear paw follows through beneath the pelvis and advances toward a prior front-paw track. The overlap recurs later in the 36-frame run. Black fur and self-occlusion prevent reliable labeling of near versus far paws in every individual frame; the side labels used for the animation are an inference from the video and the measured lateral footfall order in [Frigon et al. (2014)](https://journals.physiology.org/doi/full/10.1152/jn.00524.2013): hind, same-side fore, opposite hind, opposite fore. That study reports the same-side order across measured speeds; the 36-frame clip supplies the visible crossover, not a precise four-paw contact record.

`walk_v10` cannot produce that crossover: at 205px the original forepaws start about 61px apart and the animated stride is only 45px. The hindpaws start about 65px apart. A trailing paw therefore never passes its partner. `walk_v11` narrows both initial displayed paw gaps to about 40px and uses a 60px stride. Its planned contact order per 18-frame cycle is far hind at frame 1, far fore at frame 7, near hind at frame 10, and near fore at frame 16; the forepaws exchange order near frame 7 and the hindpaws near frame 10. Opposite-side limbs contact nine frames apart, and each paw is planted for 11 of 18 frames. The 61% stance fraction is consistent with the 59–63% reported for healthy cats in [Weißig et al. (2025)](https://www.frontiersin.org/journals/veterinary-science/articles/10.3389/fvets.2025.1707477/full). This timing corrects the crossing path, but the current one-texture mesh still compresses paw and joint shapes at the overlap; it needs distinct limb artwork or a more detailed rig before promotion.
