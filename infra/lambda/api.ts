// Thin entry point inside infra/ so CDK's bundler (esbuild from infra/node_modules) can run.
// The real code lives in ../../backend/src; esbuild follows the import and bundles it.
export { handler } from "../../backend/src/index";
