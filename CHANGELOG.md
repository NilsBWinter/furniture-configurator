# Changelog

All notable changes to this project are documented here. The project follows
[Semantic Versioning](https://semver.org/): every development phase is a minor
release, every feature within a phase a patch release.

## 2.5.2

### Changed
- Connector notches are only cut where a connector goes: a side panel gets
  the notch at the bottom and/or the top edge, and only the bottom or the top
  panel the T-shaped notch, depending on where the neighbour is connected.
  The cut list, downloads, sheets, guide and 3D view follow this; a
  compartment gets the same side panel twice only when both sides are notched
  alike.

### Added
- Option "Also cut notches for connectors that are not used yet" in the
  machine step (off by default): every side with a connection ticked gets
  both notches, so the compartments can be rearranged later. Saved with the
  project.

## 2.5.1

### Added
- The layout check warns when a compartment stands with a side panel on the
  middle of a long top panel, which can sag: when the panel spans more than
  50 × the material thickness (300 mm for 6 mm plywood, 150 mm for 3 mm). It
  suggests standing the side panels above side panels, a narrower compartment
  below, or thicker material. The factor is a rule of thumb for light loads.

## 2.5.0

### Changed
- Compartments are built like crates: the top and bottom panels lie at the very
  top and bottom of the side panels, joined with fingers at the corners and
  flush with the outside. Compartments stand panel on panel, so:
  - a stack of compartments ends exactly as high as a tall compartment beside
    it, and the top connector between them lines up (before, every stacked
    compartment sank 10 mm into the one below);
  - a wide compartment lies flat on the compartments below it, with no joints
    in the middle and no gap;
  - a compartment may stand anywhere on the ones below; the layout check only
    warns when it sticks out past them.
- Connectors lie in notches at the top and bottom edge of the touching side
  panels, flush with the panels. The guide says to push the bottom connector
  into the left compartment before placing it, and to drop the top connector
  in once both compartments stand.
- The back panel stands between the top and bottom panel, held by its tabs in
  the side panels; the top and bottom panels no longer have a slot for it.
- Top and bottom panel are separate parts (TOP, BOTTOM) with their engraved
  name nearer to the front.
- Parts cut with an earlier version do not fit parts of this version.

### Added
- Keys between stacked compartments: a stepped piece through a narrow slot in
  the lower compartment's top panel and a wide slot in the upper one's bottom
  panel. Its step rests on the lower panel, so it cannot fall through, and it
  ends flush with both panels. One key per compartment below, in the middle of
  where they touch; listed in the cut list, the downloads, the sheets, the 3D
  view and the build guide.

## 2.4.1

### Added
- The 3D view shows the joints: every part is drawn from the same outline as
  its cut file (at nominal size, without kerf), with its tabs, slots, the
  finger joints between stacked compartments, the T-notches and the
  connectors lying in them.
- A test lays all parts of the example shelves into place and checks that no
  two parts take up the same space, so every tab fits its slot.

### Fixed
- The 3D view sometimes opened zoomed in too far.

## 2.4.0

### Added
- Machine models next to the typical machine sizes: a preset can be a
  specific machine with its usable bed size, kerf, a note and the materials it
  cuts well. The material step then only offers those materials and warns when
  the chosen one does not suit the machine.
- SCULPFUN S30 (5/10/20 W diode laser): 385 × 380 mm usable bed (410 × 400 mm
  as sold, less with the limit switches), kerf 0.1 mm, plywood and MDF up to
  6 mm. Acrylic is not offered, since the blue light passes through clear and
  light acrylic.

## 2.3.4

### Added
- A second example, "Load small test shelf": 450 × 450 × 120 mm from 3 mm
  plywood on a small 600 × 400 mm laser cutter (three sheets). It uses every
  kind of joint in little material: stacked compartments, a wide compartment
  on two narrow ones, connectors at the bottom only, at the top only and at
  both, separate left and right sides, and back panels. Cut it first to try
  the machine settings before a full-size shelf.

## 2.3.3

### Added
- German translation (vue-i18n). Switch the language in the project bar; the
  choice is kept in the browser, the browser's language is used at first.
- Everything is translated: the page, help tips, layout checks, build guide,
  cut list, file names and the engraved part labels (e.g. `F3 SEITE`,
  compartments are `F` for Fach in German).

### Fixed
- The "Connect all neighbours" button was shown without button style.

## 2.3.2

### Added
- 3D view of the assembled shelf in the layout step ("Show 3D view"): drag to
  turn it, scroll to zoom; the selected compartment is shown in orange. It is
  drawn with three.js, which is only loaded when the view is opened.

## 2.3.1

### Changed
- All lengths are kept in millimeters inside the app; the chosen unit only
  decides how they are shown and entered. Switching the unit no longer leaves
  the numbers wrong: they are converted.
- The SVG files, file names and the cut list use the chosen unit.
- Project files are now format 2 (lengths in millimeters). Older files are
  converted when opened.

### Added
- Units are listed with their names and symbols (mm, cm, m, in, ft).

## 2.3.0

### Added
- Sheet nesting: all parts are packed onto sheets of the machine bed's size
  (MaxRects, parts may be turned by 90°, 5 mm between parts and to the edge).
  The cut step shows how many sheets are needed with a preview of each, and
  "Download sheets (ZIP)" gives one SVG per sheet plus the cut list. Parts
  larger than the bed are listed. The separate part files are still
  available.

## 2.2.2

### Added
- Part preview: the selected compartment shows drawings of all its parts at
  the same scale, with name, quantity and size; the cut list shows the shape
  of every part. The drawings are the same as in the download, including
  slots and engraved labels.

## 2.2.1

### Added
- Layout check below the grid, in plain words:
  - problems (red, block the next step): compartments with nothing below
    them, parts too big for the machine bed (including the kerf),
    compartments too low or too narrow for the material;
  - warnings (orange): side panels that do not stand on a side panel below,
    connections without a partner or without a shared panel height;
  - tips: neighbours that could be connected, with a "Connect all
    neighbours" button.
- Compartments with problems are outlined in the grid; clicking a message
  selects the compartment.

### Changed
- "Add compartment" puts the new compartment at the lowest free place, on the
  floor or on another compartment, instead of the top left corner.

## 2.2.0

### Added
- Guided steps: Machine → Material → Shelf → Layout → Cut → Build. Each step
  says what is still missing before you can go on; finished steps get a tick.
- Machine presets (small, medium and large laser cutter, CNC router) with bed
  size, kerf and tool radius; "Other machine" for your own values.
- Material presets per machine type (plywood, MDF, acrylic) and a reminder to
  measure the real thickness with a caliper.
- Help tips in plain words: bed size, kerf, dogbones, part labels, shelf size,
  basic compartment, connections and back panels.
- "Load example" loads a complete shelf for a medium laser cutter and 6 mm
  plywood.

### Changed
- The basic settings are split into the Machine and Material steps, the shelf
  system into the Shelf and Layout steps.
- The two "Fill with Example Data" / "Add Example compartments" buttons are
  replaced by "Load example".

## 2.1.4

### Added
- The project is saved in the browser as you work and restored on the next
  visit.
- Save the project as a file (`shelf 2000x3000x400.shelf.json`) and open it
  again later or on another computer; files that are not projects or come from
  a newer version are refused with a message.
- "New project" starts over (after asking, if there are compartments).

### Changed
- Changing the shelf keeps the basic compartment's size if it still fits.

## 2.1.3

### Added
- Test piece: a small strip with seven slots and a loose tab to cut before the
  shelf. Each slot has its joint play (-0.2 to +0.4 mm) engraved below it;
  the tab is pushed into the slots to find the best fit. Both parts are kerf
  compensated like the shelf parts.
- Joint play setting: enlarges (or with a negative value shrinks) every slot
  and the connector notches by that amount, so the joints can be made tighter
  or looser without changing the parts. Default 0, i.e. as before.

## 2.1.2

### Added
- Build guide: step-by-step instructions for the whole shelf, from cutting and
  sorting the parts to building every compartment in order, placing it on the
  floor or on the compartments below and putting in the connectors at the right
  moment. A small map shows where each compartment goes. It can be printed.
- The guide warns about compartments with nothing to stand on.

### Changed
- The example compartments form a shelf that can actually be built: standing
  on the floor, with stacked and connected compartments and a back panel.

## 2.1.1

### Added
- Every part has its name engraved on it, e.g. `C3 SIDE` or `C2 TOP/BOTTOM`,
  so the parts can be told apart after cutting. The text is drawn as single
  red lines (a built-in stroke font) on its own `engrave` layer: set the
  machine to engrave or score red lines. Upright text on side and back panels
  shows which way is up. It can be switched off in the basic settings.

## 2.1.0

### Added
- Cut list: every part with the quantity to cut and its size, per compartment,
  plus the connectors. It can be printed and is included in the downloads as
  `cut-list.txt`.
- Compartments are numbered in building order (C1 = bottom left); the number
  is shown in the grid, the compartment details and the downloads.
- Download files are named with how often to cut them, e.g.
  `side panel (cut 2x).svg`. Connectors are counted per connection: one where
  the bottom panels of two neighbours line up, one where the top panels do.

### Fixed
- A compartment with a connector on the left side only now gets its plain
  right side panel in the download.

### Changed
- The project settings, shelf and compartments live in one store.

## 2.0.1

### Fixed
- The parts of a compartment now actually fit together:
  - the tabs of the top/bottom panels line up with the slots in the side panels
    (they were 20 mm off at the front and back),
  - the back panel fits between the top and bottom panels and its tabs line up
    with the slots in the side and top/bottom panels,
  - the connector can be assembled: its slots in the side panels are twice as
    tall, so it can be pushed through above the panel and dropped into the
    T-shaped notches. The top panel sits one material thickness lower to keep
    that slot closed.
- Slots stay apart on shallow compartments (the distance to the front and back
  edge shrinks with the depth).

## 2.0.0

- Vite, Vue 3.5, TypeScript 6, Pinia, Oruga 0.14, gridstack 14, Bun.
- Vitest tests, GitHub Actions CI and GitHub Pages deployment.
- Kerf compensation, float-safe size checks, ZIP downloads.
