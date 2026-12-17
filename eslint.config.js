import js from "@eslint/js";
import eslintConfigPrettier from "eslint-config-prettier";
import simpleImportSort from "eslint-plugin-simple-import-sort";
import unusedImports from "eslint-plugin-unused-imports";
import globals from "globals";

export default [
	// Ignoriert Abhängigkeiten und Build-Ordner
	{
		ignores: ["node_modules/**", "dist/**"],
	},
	// Offizielle ESLint-Standardregeln
	js.configs.recommended,
	{
		files: ["**/*.js", "**/*.mjs", "**/*.cjs"],
		languageOptions: {
			sourceType: "module",
			ecmaVersion: "latest",
			globals: {
				...globals.browser,
				...globals.node,
			},
		},
		plugins: {
			"simple-import-sort": simpleImportSort,
			"unused-imports": unusedImports,
		},
		rules: {
			"no-unused-expressions": "error",
			// Standard-Regel deaktivieren (wird unten durch unused-imports ersetzt)
			"no-unused-vars": "off",
			"simple-import-sort/imports": "error",
			"simple-import-sort/exports": "error",
			// Findet ungenutzte Imports & löscht sie bei --fix automatisch
			"unused-imports/no-unused-imports": "error",
			// Findet ungenutzte lokale Variablen & nicht exportierte Methoden
			"unused-imports/no-unused-vars": [
				"error",
				{
					vars: "all",
					varsIgnorePattern: "^_",
					args: "after-used",
					argsIgnorePattern: "^_",
				},
			],
		},
	},
	// Browser-Skripte in examples dürfen globale Funktionen definieren, die direkt im HTML aufgerufen werden
	{
		files: ["examples/js/**/*.js"],
		rules: {
			"unused-imports/no-unused-vars": "off",
		},
	},
	// Deaktiviert ESLint-Regeln, die mit Prettier kollidieren (immer als Letztes!)
	eslintConfigPrettier,
];
