# Runway image generation: natural left-facing tail-up cat

Generate a **still image first** in Runway Tool mode > Image > Gen-4 Image with References enabled. Gen-4 Image supports up to three image references; this pass uses two with separate roles. Choose 1080p and a 4:3 frame. The output is a candidate illustration, not a video frame until its anatomy, colors, scale and background have been checked and normalized.

| Reference tag | File | Role |
| --- | --- | --- |
| `@cat_master` | [`../../../calico_cat_tail_up.png`](../../../../calico_cat_tail_up.png) | Approved character identity, facial colors, proportions, watercolor and outline |
| `@left_pose` | [calico_tail_up_left.png](../../day/tail_up/images/calico_tail_up_left.png) | Approved left-facing pose; this archived prompt predates the user's manual correction |

Upload and save/tag the two references with these names, then insert both tags using Runway's `@` reference picker. The exact mirror is a pose guide, not an approved character image. Do not add the previous locally recolored face experiment as a third reference.

## Paste into Runway (889 characters)

```text
Use @cat_master for identity, color and style; use @left_pose only for left-facing pose, size and placement. Paint the SAME calico kitten as a natural three-quarter left-facing full-body view, mid-step with four distinct legs and its tail raised and curved. Keep the approved head/body proportions, warm brown eyes, white blaze and cream muzzle. Seen on screen, the LEFT face and left outer ear stay chocolate brown; the RIGHT forehead and right outer ear stay warm orange. Make the visible flank and legs a coherent opposite-side view, with patches wrapping naturally around the body. Do not simply mirror the original or swap flat colors. Match the master's fine watercolor texture and soft broken warm-brown outlines. Keep all ears, whiskers, paws and tail inside frame, with the paws on one baseline. Flat uniform green #00FF00 background. No floor, shadow, props, text or extra limbs.
```

Review the result against the approved master and pose guide at the actual cat display size. Reject changed face proportions, missing/extra legs, patch drift, cut ears/paws/tail, uneven green, or green fringes. A 4:3 Runway result will need its cat positioned on the existing 1598 x 1298 55% green canvas with the same paw baseline before use as a Last Video Frame. Keep the generated source unchanged and create a separate normalized input.

Runway references: [Gen-4 Image References](https://help.runwayml.com/hc/en-us/articles/40042718905875-Creating-with-Gen-4-Image-References), [Gen-4 Image settings](https://help.runwayml.com/hc/en-us/articles/37053594806419-Creating-with-Gen-4-Image).
