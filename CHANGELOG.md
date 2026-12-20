# Changelog

All notable changes to this project are documented here. The project follows
[Semantic Versioning](https://semver.org/): every development phase is a minor
release, every feature within a phase a patch release.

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
