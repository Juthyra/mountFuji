// 3D prototype build: one self-contained file in prototype3d/dist/ (not committed). The main app has its own config at the root.
import { defineConfig } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";

export default defineConfig({
  root: __dirname,
  base: "./",
  plugins: [viteSingleFile()],
  build: { outDir: "dist", emptyOutDir: true, target: "es2019" }
});
