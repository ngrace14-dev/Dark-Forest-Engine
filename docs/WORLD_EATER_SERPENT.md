# World-eater serpent (noted for later)

Nicholas's concept (2026-12-24): a world-eater snake that lives in the redwood canopy,
coiling around the old-growth world trees.

## Parts (Meshy image-to-3d, saved in desktop/models/incoming/serpent/, not committed)

| Folder (`serpent_...`) | Part | Triangles |
|---|---|---|
| Head_1 | head, mouth open | 4.3 M |
| HeadHalfClosed_1 | head, mouth half closed | 3.7 M |
| HeadFullyClosed_1 | head, mouth closed | 2.6 M |
| MidSegment_1 | body segment | 7.4 M |
| MidBMossy_1 | body segment, mossy | 7.7 M |
| MidCRibbed_1 | body segment, ribbed | 6.3 M |
| MidDTapered_1 | body segment, tapered | 4.1 M |
| Tail_1 | tail | 1.4 M |

Folders ending in `_2` are untextured grey versions of the same shapes. None are rigged.
Meshy's download links expire 2026-12-28.

## Before it can go in the game
- Cut each part to a game budget (tens of thousands of triangles, not millions) and shrink textures.
- Keep the originals untouched; work on copies.

## Movement idea (not built)
- No skeleton needed: place the segments one after another along a curve that winds around the
  trunks, each following where the one ahead has been. Head leads, tapered segment and tail close it.
- Swap the three heads (closed, half, open) for the bite, or blend them later with a rig.
- Low-end devices: fewer, longer segments and a lower-detail copy at distance.

## Under-skin (added 2026-12-24)
`desktop/models/incoming/serpent/underskin.png`, 1024 x 1024, tiles with no visible seam.

Plan: one flexible tube runs inside the whole chain, along the same curve, slightly narrower than the
segments. Wrap this texture so the folds circle the body, like a concertina; where segments part on a
bend, the folds show instead of a hole. Fold spacing can open and close with the bend.

## Other concepts seen the same evening (not yet discussed)
Crystal colossus, stone colossus, shadow horror: `desktop/models/incoming/concepts/`.
