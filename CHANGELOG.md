# Changelog

All notable changes to this project are documented here. The project follows
[Semantic Versioning](https://semver.org/): every development phase is a minor
release, every feature within a phase a patch release.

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
