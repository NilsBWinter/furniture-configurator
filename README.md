# shelf-configurator

Built with Vue 3, Vite, TypeScript and Pinia. Uses [Bun](https://bun.sh) as package manager;
the build tools also need Node.js 20.19 or newer (see `.nvmrc`).

## Project setup
```
bun install
```

`bun install` also applies the patches in [`patches/`](patches/), listed under
`patchedDependencies` in `package.json`. Currently that is a Vue 3.5 compatibility fix
for `@oruga-ui/oruga-next@0.4.8`, which can be removed once Oruga is upgraded.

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
bun run format
```

### Deploy to GitHub Pages
```
./deployGithub.sh
```

### Customize configuration
See the [Vite configuration reference](https://vite.dev/config/).
