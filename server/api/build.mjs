// Production build. The game engine package ships TypeScript source, which
// Node cannot load from a dependency, so it is bundled into the output.
// Every other package stays external and is loaded from node_modules.
import { build } from "esbuild";

await build({
  entryPoints: ["src/server.ts"],
  outfile: "dist/server.js",
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node22",
  sourcemap: true,
  plugins: [
    {
      name: "bundle-only-game-engine",
      setup(build) {
        build.onResolve({ filter: /^[^./]/ }, (args) =>
          args.path.startsWith("@fourfold/game-engine")
            ? undefined
            : { path: args.path, external: true },
        );
      },
    },
  ],
});
