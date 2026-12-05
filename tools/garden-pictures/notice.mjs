/** The text of assets/images/garden/NOTICE.txt (docs/DECISIONS.md D22 and D35). */
export function noticeText() {
  return `Garden pictures (level 1): provenance and licences
=====================================================

What these files are
--------------------
assets/images/garden/level-1/ holds pictures of the level-1 garden: the app's own 3D garden
(assets/models/garden/level-1/garden.glb) at rest, drawn by the app's own scene in a headless
browser on 28 November 2026 (garden v2), with

    python3 -I tools/garden-3d/render.py set --level 1 --out <folder>
    node tools/garden-pictures/build.mjs --source <folder> --framed

They are what the app shows while the 3D garden loads, or where it cannot be drawn.

Models used (decision D22)
--------------------------
Plants (trees, flowers, bushes, grass, rocks)
  Quaternius, "Ultimate Stylized Nature Pack"
  Licence: CC0 1.0 (public domain dedication), as read by the project on the author's page,
  quaternius.com/packs/ultimatestylizednature.html, on 24 November 2026 (decision D35).
  Files used: the FBX models of a third-party GitHub mirror,
  walterpalladino/godot-quaternius-ultimate-stylized-nature, commit
  d36a06461359a8e60039e17b95d50bedc96c1edc. That repository states MIT for its own code only
  and says nothing about the assets: the licence above is the author's, not the mirror's.

Architecture and props (walls, gates, rugs, cushions, stepping stones, lilies, cascade rock)
  Kenney (www.kenney.nl): Nature Kit, Castle Kit, Furniture Kit, Fantasy Town Kit
  Licence: CC0 1.0 ("Creative Commons Zero"), as written in the kit's LICENSE.txt.
  Files used: a third-party GitHub mirror, shorepine/kenney, commit
  3694c6879e487c108f55677be7dd2ca75b07cc3b.

Fountain, pavilion and lanterns
  Generated with Higgsfield (higgsfield.ai) for the project, with the owner's account. Higgsfield
  Terms of Use Agreement ("Last updated: October 23, 2026"), section 4.4, read on 27 and
  28 November 2026: "Company does not claim ownership of any of your Inputs or Outputs, nor does
  it restrict your commercial use of Outputs." The details and the caveats are in
  assets/models/garden/NOTICE.txt ("Higgsfield objects").

Not from a pack
---------------
The earth block and its cut sides, its low border, the planting beds, the paving, the channels,
the basin, the water, the spring pools, the waterfall's water and pool, the ground cover and the
shade at the foot of things are shapes computed by the project's tool (tools/garden-3d); the
light, the wilt and the look are the app's shaders. They belong to the project. three.js (MIT)
draws the pictures, as it draws the garden in the app.

So does the real soil of the garden (decision D116): the grain of the earth, the earth of the
future beds raked into furrows, the clods, the stones and the kerb of laid stones are computed by
tools/garden-3d/lib/soil.mjs, written for the project, with no picture, model or texture from
anyone else.

To do before a store release (decision D35)
-------------------------------------------
Download both packs again from their authors' own pages, keep the proof of their licence, bake
the garden and draw the set again from those files. The mirrors above were used because the authors'
sites could not be reached from the machine that made the pictures.

Cut from these pictures
-----------------------
level-1/grow/eNN.webp (tools/garden-pictures/growth-sprites.py) and the first launch's rise
layers level-1/rise/new-hNN-f0.webp (tools/garden-pictures/rise-layers.py: what hNN-f0 adds to
the stage before it) are cut from the pictures above and carry the same provenance and licences.

CC0 asks for no credit; this notice is kept for provenance, not because it is required.
`;
}
