import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Never lint vendored public assets (Matterport SDK bundle etc.)
    "public/**",
  ]),
  {
    rules: {
      // Matterport, LiveKit, and Ably SDKs expose untyped APIs — `any` is intentional.
      "@typescript-eslint/no-explicit-any": "off",
      // We intentionally use ref-mutation and impure-call patterns for performance
      // (zero re-renders on every camera-pose event). We are NOT using the React
      // Compiler, so these rules produce false positives.
      "react-compiler/react-compiler": "off",
      // react-hooks v5 strict rules — intentionally disabled:
      // refs: we assign ref.current in render body as a stale-closure escape hatch
      // purity: Date.now() in render is intentional for reaction timestamps
      // immutability: iterating avatarsRef.current inside useCallback is safe
      "react-hooks/refs": "off",
      "react-hooks/purity": "off",
      "react-hooks/immutability": "off",
    },
  },
]);

export default eslintConfig;
