# app

The web app. See the [repository README](../README.md) for what it does, how to run it and where the rules come from.

```sh
npm install
npm run dev        # http://localhost:5173
npm test           # unit, property (fuzz) and regression tests
npm run build      # type-check + production build into dist/
npm run breakit    # headless-Chrome scenarios against a running dev server (default http://localhost:5180)
```

Working notes, decisions and known deviations: [NOTES.md](NOTES.md).
