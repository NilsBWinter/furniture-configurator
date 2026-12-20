# shelf-configurator

Built with Vue 3, Vite, TypeScript and Pinia. Requires Node.js 20.19 or newer (see `.nvmrc`).

## Project setup
```
npm install
```

`npm install` also applies the patches in [`patches/`](patches/) via `patch-package`
(currently a Vue 3.5 compatibility fix for `@oruga-ui/oruga-next@0.4.8`, which can be
removed once Oruga is upgraded to 0.5.11 or newer).

### Start the dev server with hot reload
```
npm run dev
```

### Type-check and build for production
```
npm run build
```

### Preview the production build locally
```
npm run preview
```

### Lint (and fix) files
```
npm run lint
npm run lint:fix
```

### Format source files
```
npm run format
```

### Deploy to GitHub Pages
```
./deployGithub.sh
```

### Customize configuration
See the [Vite configuration reference](https://vite.dev/config/).
