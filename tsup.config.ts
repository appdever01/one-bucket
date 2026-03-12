import { defineConfig } from "tsup";

export default defineConfig([
  {
    entry: {
      index: "src/index.ts",
    },
    format: ["cjs", "esm"],
    dts: true,
    sourcemap: true,
    clean: true,
    treeshake: true,
    splitting: false,
    outExtension({ format }) {
      return {
        js: format === "cjs" ? ".cjs" : ".mjs",
      };
    },
  },
  {
    entry: {
      nestjs: "src/nestjs/index.ts",
    },
    format: ["cjs", "esm"],
    dts: true,
    sourcemap: true,
    treeshake: true,
    splitting: false,
    external: ["@nestjs/common", "@nestjs/core", "reflect-metadata"],
    esbuildOptions(options) {
      options.supported = {
        ...options.supported,
        decorators: false,
      };
    },
    outExtension({ format }) {
      return {
        js: format === "cjs" ? ".cjs" : ".mjs",
      };
    },
  },
]);
