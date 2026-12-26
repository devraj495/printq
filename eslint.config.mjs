import js from "@eslint/js";
import globals from "globals";
import reactHooks from "eslint-plugin-react-hooks";

// "npm run lint" finds mistakes such as unused variables, without running the app
export default [
  { ignores: ["**/node_modules", "**/dist"] },
  js.configs.recommended,
  { files: ["server/**/*.js"], languageOptions: { sourceType: "commonjs", globals: globals.node } },
  {
    files: ["client/**/*.{js,jsx}"],
    languageOptions: { globals: globals.browser, parserOptions: { ecmaFeatures: { jsx: true } } },
    plugins: { "react-hooks": reactHooks },
    rules: { "react-hooks/rules-of-hooks": "error", "react-hooks/exhaustive-deps": "warn" },
  },
];
