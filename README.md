# shelf-configurator

Built with Vue 3, Vite, TypeScript and Pinia. Uses [Bun](https://bun.sh) as package manager;
the build tools also need Node.js 20.19 or newer (see `.nvmrc`).

## Project setup
```
bun install
```

### Start the dev server with hot reload
```
bun run dev
```

### Type-check and build for production
```
bun run build
```

### Preview the production build locally
```
bun run preview
```

### Lint (and fix) files
```
bun run lint
bun run lint:fix
```

### Format source files
```
bun run format        # rewrite files
bun run format:check  # only check (runs in CI)
```

### Run the tests
```
bun run test        # once
bun run test:watch  # re-run on changes
```
Use `bun run test`, not `bun test` (that starts Bun's own test runner instead of Vitest).

The SVG tests compare the generated cutting geometry with snapshots in
`src/logic/__snapshots__/`. If you change the geometry on purpose, check the new
output and update the snapshots with `bun run test -u`.

### Continuous integration and deployment
- **CI** (`.github/workflows/ci.yml`): lint, tests, type-check and build on every pull
  request and on pushes to `master` and `2.0`.
- **Deploy** (`.github/workflows/deploy.yml`): every push to `master` is built and
  published to GitHub Pages. It can also be started by hand under *Actions → Deploy to
  GitHub Pages → Run workflow*. Requires *Settings → Pages → Source* to be set to
  **GitHub Actions**.

### Customize configuration
See the [Vite configuration reference](https://vite.dev/config/).
