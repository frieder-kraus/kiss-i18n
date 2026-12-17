# kiss-i18n CLI & Runtime Translator

[![Run Tests](https://github.com/frieder-kraus/kiss-i18n/actions/workflows/test.yml/badge.svg)](https://github.com/frieder-kraus/kiss-i18n/actions/workflows/test.yml)
![Node.js >= 22.5.0](https://shields.io)

A lightweight, zero-config, zero-bloat internationalization (i18n) toolkit for Node.js that combines a **CLI translation pipeline** (supporting JSON files or native `node:sqlite`) with a **lazy-loaded, in-memory cached runtime engine**, **multi-tenant support**, and **HTTP middleware**.

## Requirements & Installation

- **Node.js `>= 22.5.0`** (uses native ESM, `node:sqlite`, `import.meta.filename`, and built-in `--env-file` support)
- **Minimal external runtime dependencies**

```bash
npm install kiss-i18n
```

---

## Features

- **Dual & Multi-Tenant Storage Backends:** Store translations as nested JSON files (`<localesDir>/<namespace>/<locale>.json`) or in a single SQLite database (`<localesDir>/translations.db`) with built-in `tenant` isolation.
- **Fail-Fast Initialization:** Validates at startup (`await createTranslator()`) that the configured `fallbackLocale` exists and is non-empty inside `defaultNamespace`.
- **Smart CLI Sync:** Supports `languages` discovery and incremental `translate` runs with process locking, rate-limit throttling, and customizable interpolation delimiters.
- **Lazy Runtime Loading:** Loads `(namespace, locale)` pairs on demand and caches them in an app-wide singleton store with Promise deduplication.
- **4-Step Fallback Cascade:** Resolves keys deterministically across target/default namespaces and target/fallback locales.
- **Built-in Security:** Opens SQLite in `readOnly` mode at runtime and validates namespace/locale identifiers against directory traversal.
- **HTTP Middleware Ready:** Includes Express/Connect middleware with BCP-47 locale matching (`Intl.Locale`), cookie/session scoping (`scope`), and `req.t` / `req.setLocale` helpers.

---

## CLI Usage

Run the CLI via `npx kiss-i18n` or directly as `kiss-i18n` if installed globally.

### Commands

| Command     | Description                                                                                    |
| :---------- | :--------------------------------------------------------------------------------------------- |
| `languages` | Fetches and caches supported language codes from the configured translation provider.          |
| `translate` | Translates missing or updated keys from the source language into one or more target languages. |

### CLI Options & Flags

| Flag                      | Short | Description                                                                      | Default                        |
| :------------------------ | :---- | :------------------------------------------------------------------------------- | :----------------------------- |
| `--command`               | `-c`  | Command to execute (`languages` or `translate`).                                 | _(required)_                   |
| `--provider`              | `-p`  | Translation provider (e.g., DeepL, AWS Translate, LibreTranslate).               | _(required)_                   |
| `--source-lang`           | `-s`  | Source language ISO code (e.g., `de`, `en`).                                     | _(required for `translate`)_   |
| `--target-langs`          | `-t`  | Space-separated list of target ISO codes (e.g., `-t en fr es`).                  | _(required for `translate`)_   |
| `--namespace`             | `-n`  | Translation namespace to process.                                                | `DEFAULT_NAMESPACE`            |
| `--tenant`                | —     | Tenant identifier for multi-tenant storage isolation.                            | —                              |
| `--storage-mode`          | `-m`  | Storage backend (`file` or `db` / SQLite).                                       | `DEFAULT_STORAGE_MODE`         |
| `--locales-directory`     | `-d`  | Base directory for translation files and SQLite database.                        | `DEFAULT_LOCALES_DIRECTORY`    |
| `--force`                 | `-f`  | Forces language cache refresh (`languages`) or full retranslation (`translate`). | `false`                        |
| `--prefix`                | `-P`  | Interpolation placeholder prefix to preserve during translation.                 | `DEFAULT_INTERPOLATION_PREFIX` |
| `--suffix`                | `-S`  | Interpolation placeholder suffix to preserve during translation.                 | `DEFAULT_INTERPOLATION_SUFFIX` |
| `--api-key`               | `-k`  | API key for the selected translation provider.                                   | —                              |
| `--api-throttle-delay`    | `-D`  | Delay in milliseconds between provider API requests.                             | `100` (AWS) / `0` (others)     |
| `--libre-url`             | `-u`  | Custom endpoint URL for LibreTranslate instances.                                | —                              |
| `--aws-access-key-id`     | `-A`  | AWS Access Key ID (for AWS Translate).                                           | —                              |
| `--aws-secret-access-key` | `-X`  | AWS Secret Access Key (for AWS Translate).                                       | —                              |
| `--aws-region`            | `-r`  | AWS Region (for AWS Translate).                                                  | —                              |
| `--aws-session-token`     | `-T`  | Optional AWS Session Token.                                                      | —                              |

> **Rate-Limit Protection (AWS Translate):** To avoid hitting AWS API burst limits, the AWS provider defaults to an automatic `100ms` delay between requests (`--api-throttle-delay`). You can override this value or explicitly disable it with `-D 0`.

### CLI Examples

**1. List all supported provider languages (omit `-s` and `-t`):**

```bash
npx kiss-i18n -c languages -p google -k YOUR_API_KEY
```

**2. Validate specific source & target languages:**

```bash
npx kiss-i18n -c languages -p deepl -s de -t en-US fr -k YOUR_API_KEY
```

**3. Translate a namespace into multiple target languages (JSON file storage):**

```bash
npx kiss-i18n -c translate -p deepl -s de -t en-US fr es -n auth -m file -d ./locales -k YOUR_API_KEY
```

**4. Translate into SQLite database (`./locales/translations.db`) with throttling:**

```bash
npx kiss-i18n -c translate -p libretranslate -s de -t en es -n common -m db -d ./locales -u http://localhost:5000 -D 200
```

**5. Force complete retranslation of all keys:**

```bash
npx kiss-i18n -c translate -p deepl -s de -t en -n common -f -k YOUR_API_KEY
```

### API Keys & Environment Variables (`.env`)

Instead of passing credentials via CLI flags on every run, you can store them in a `.env` file (loaded natively via Node.js `>= 20.5.0` `--env-file`) or standard environment variables.

The CLI resolves provider credentials in the following priority order (highest to lowest):

1. **CLI flag** (e.g., `-k`, `-u`, `-A`, `-X`, `-r`, `-T`)
2. **Scope-specific environment variable** (`_<SCOPE_ID>` in uppercase):
   - **Single-app mode** (`tenant` omitted or `"default"`): `_<NAMESPACE>` (e.g., `DEEPL_API_KEY_AUTH` when running with `-n auth`)
   - **Multi-tenant mode** (`--tenant` specified): `_<TENANT>_<NAMESPACE>` (e.g., `DEEPL_API_KEY_PORTAL_AUTH` when running with `--tenant portal -n auth`)
3. **Global provider environment variable** (e.g., `DEEPL_API_KEY`, `AWS_REGION`)
4. **Provider-specific fallback** (`DEEPL_AUTHKEY`, `GOOGLE_AUTHKEY`, `AWS_DEFAULT_REGION`)

| Provider           | CLI Flag                         | Scope-Specific Variable (`<SCOPE_ID>` uppercase) | Global Variable          | Fallback Variable    |
| :----------------- | :------------------------------- | :----------------------------------------------- | :----------------------- | :------------------- |
| **DeepL**          | `-k` / `--api-key`               | `DEEPL_API_KEY_<SCOPE_ID>`                       | `DEEPL_API_KEY`          | `DEEPL_AUTHKEY`      |
| **Google**         | `-k` / `--api-key`               | `GOOGLE_API_KEY_<SCOPE_ID>`                      | `GOOGLE_API_KEY`         | `GOOGLE_AUTHKEY`     |
| **LibreTranslate** | `-k` / `--api-key`               | `LIBRETRANSLATE_API_KEY_<SCOPE_ID>`              | `LIBRETRANSLATE_API_KEY` | —                    |
|                    | `-u` / `--libre-url`             | `LIBRETRANSLATE_URL_<SCOPE_ID>`                  | `LIBRETRANSLATE_URL`     | —                    |
| **AWS Translate**  | `-A` / `--aws-access-key-id`     | `AWS_ACCESS_KEY_ID_<SCOPE_ID>`                   | `AWS_ACCESS_KEY_ID`      | —                    |
|                    | `-X` / `--aws-secret-access-key` | `AWS_SECRET_ACCESS_KEY_<SCOPE_ID>`               | `AWS_SECRET_ACCESS_KEY`  | —                    |
|                    | `-r` / `--aws-region`            | `AWS_REGION_<SCOPE_ID>`                          | `AWS_REGION`             | `AWS_DEFAULT_REGION` |
|                    | `-T` / `--aws-session-token`     | `AWS_SESSION_TOKEN_<SCOPE_ID>`                   | `AWS_SESSION_TOKEN`      | —                    |

> **Note:** AWS Translate requires a valid region (e.g., `eu-central-1`, `us-east-1`). The CLI validates its syntax (`^[a-z]{2,4}-[a-z]{4,10}-\d$`) before making API requests.

```bash
# Single-app example (resolves *_AUTH variables)
node --env-file=.env ./cli/index.mjs -c translate -p deepl -n auth -s de -t en fr

# Multi-tenant example (resolves *_PORTAL_AUTH variables)
node --env-file=.env ./cli/index.mjs -c translate -p deepl --tenant portal -n auth -m db -s de -t en fr
```

### Example CLI Output (Google Translate v2)

Running `languages` or `translate` prints a structured summary report to the console:

#### 1. Validate specific target languages (`languages` with `-t`)

```text
=== VALIDATION REPORT (GOOGLE) ===
[Source] de    ➔  de     (✅ OK)
[Target] en    ➔  en     (✅ OK)
[Target] fr    ➔  fr     (✅ OK)
==================================
```

#### 2. List all supported provider languages (`languages` without `-s` and `-t`, output shortened)

```text
============== SUPPORTED LANGUAGES (GOOGLE) ==============
[ab      ] ➔  Abkhaz                 [✅ Src]  [✅ Tgt]
[ace     ] ➔  Acehnese               [✅ Src]  [✅ Tgt]
[ach     ] ➔  Acholi                 [✅ Src]  [✅ Tgt]
[af      ] ➔  Afrikaans              [✅ Src]  [✅ Tgt]
...
[yo      ] ➔  Yoruba                 [✅ Src]  [✅ Tgt]
[yua     ] ➔  Yucatec Maya           [✅ Src]  [✅ Tgt]
[zu      ] ➔  Zulu                   [✅ Src]  [✅ Tgt]
[he      ] ➔  Hebrew                 [✅ Src]  [✅ Tgt]
[jv      ] ➔  Javanese               [✅ Src]  [✅ Tgt]
[zh-CN   ] ➔  Chinese (Simplified)   [✅ Src]  [✅ Tgt]
============================================= (Total: 195)
```

#### 3. Translate and sync keys (`translate`)

```text
=== VALIDATION REPORT (GOOGLE) ===
[Source] de    ➔  de     (✅ OK)
[Target] en    ➔  en     (✅ OK)
[Target] fr    ➔  fr     (✅ OK)
==================================

2026-12-01T10:49:48.504Z [INFO] [common] [[commands :: write-translations.mjs]] Syncing translations (storage: json -> locales/common)
2026-12-01T10:49:48.543Z [INFO] [common] [[commands :: write-translations.mjs]] [common] de -> en: Translating 8 key(s)...
2026-12-01T10:49:49.106Z [INFO] [common] [[commands :: write-translations.mjs]] [common] de -> en: Saved successfully.
2026-12-01T10:49:49.107Z [INFO] [common] [[commands :: write-translations.mjs]] [common] de -> fr: Translating 8 key(s)...
2026-12-01T10:49:49.433Z [INFO] [common] [[commands :: write-translations.mjs]] [common] de -> fr: Saved successfully.
2026-12-01T10:49:49.435Z [INFO] [common] [[utils :: processLockManager.mjs]] Process lock successfully released.
```

---

## Runtime Usage

At application startup (before opening your HTTP server port), initialize one of the cached stores (`getDbStore` or `getFileStore`) and `await createTranslator(...)`.

- **Fail-Fast Validation:** `await createTranslator()` verifies that `fallbackLocale` exists and is non-empty in `defaultNamespace`, pre-warming the fallback cache immediately.
- **App-wide RAM Cache:** Calling `getDbStore()` or `getFileStore()` with the same path (and `tenant`) across modules always returns the same shared instance and cache.

### 1. Initialize Store & Translator

```javascript
import { getDbStore, createTranslator } from "kiss-i18n";
// Or for JSON file storage:
// import { getFileStore, createTranslator } from "kiss-i18n";

const store = getDbStore("./locales/translations.db");

export const translator = await createTranslator({
	store,
	fallbackLocale: "en",
	defaultNamespace: "common",
});
```

### 2. Resolve Translations & Fallback Cascade

When resolving a key via `t(namespace, locale, key, params)`, `kiss-i18n` follows a deterministic 4-step fallback cascade before returning the raw `key`:

1. `namespace` + `locale` _(target namespace & target locale)_
2. `namespace` + `fallbackLocale` _(target namespace & fallback locale)_
3. `defaultNamespace` + `locale` _(default namespace & target locale)_
4. `defaultNamespace` + `fallbackLocale` _(guaranteed safety net)_

```javascript
// Direct lookup (loads & caches "auth" + "de" on first call)
const greeting = await translator.t("auth", "de", "login.welcome", {
	name: "Anna",
});

// Scoped helper for components or services (avoids repeating locale & namespace)
const t = translator.createScopedT("de", "auth");

const submitLabel = await t("login.submit");
const errorMessage = await t("login.error.invalid");
```

### 3. Express / Connect Middleware

Designed for **Express (v4 & v5)** and compatible with any `(req, res, next)`-based router (such as **Connect**, **Polka**, or **Restify**). It performs BCP-47 language matching (e.g., matching `de-AT` → `de` and `en` → `en-GB` via `Intl.Locale`), falls back deterministically to `translator.fallbackLocale`, and attaches `req.t`, `req.locale`, `req.setLocale`, `res.locals.t`, and `res.locals.locale`.

> **Important:** Both `t()` and `req.t()` are **asynchronous** (`Promise<string>`) to support lazy-loading on first access. Always `await` translation calls.

```javascript
import express from "express";
import cookieParser from "cookie-parser";
import session from "express-session";
import { getDbStore, createTranslator } from "kiss-i18n";
import { createI18nMiddleware } from "kiss-i18n/middleware";

const app = express();
const store = getDbStore("./locales/translations.db");
const translator = await createTranslator({
	store,
	defaultNamespace: "common",
	fallbackLocale: "en",
});

// Optional: register cookie-parser / express-session before the i18n middleware
// (Note: raw Cookie headers are also parsed automatically if cookie-parser is omitted)
app.use(cookieParser());
app.use(
	session({ secret: "your-secret", resave: false, saveUninitialized: true })
);

app.use(
	createI18nMiddleware(translator, {
		// order: ["query", "path", "session", "cookie", "header"], // optional custom detection priority
		cookieName: "kiss_i18n", // default: "kiss_i18n"
		sessionKey: "kiss_i18n", // default: "kiss_i18n"
		queryParam: "lang", // default: "lang"
		namespace: "common", // defaults to translator.defaultNamespace
		// tenant: "portal", // optional tenant prefix for cookieName & sessionKey
		// cookieOptions: { maxAge: 365 * 24 * 60 * 60 * 1000, httpOnly: true, sameSite: "lax" },
	})
);

app.get("/welcome", async (req, res, next) => {
	try {
		const message = await req.t("welcome.message", { name: "Max" });
		res.json({ locale: req.locale, message });
	} catch (err) {
		next(err);
	}
});
```

#### Switching Languages (`req.setLocale`)

The middleware attaches a `req.setLocale(locale, options)` helper to every incoming request. Calling it resolves and validates the requested locale, immediately updates `req.locale`, `req.t`, and `res.locals` for the current request, and keeps both **session** and **cookie** in sync automatically:

```javascript
app.get("/set-locale/:lang", (req, res) => {
	const changed = req.setLocale(req.params.lang);

	if (!changed) {
		return res.status(400).send("Unsupported locale");
	}

	res.redirect("/");
});
```

To temporarily switch the language for the current request cycle only—without overwriting the user's stored session or cookie (e.g., when rendering an email in a recipient's language)—pass `{ persist: false }`:

```javascript
req.setLocale("fr", { persist: false });
const subject = await req.t("emails.welcome_subject");
```

#### Middleware Options

| Option          | Type                | Default                       | Description                                                                     |
| :-------------- | :------------------ | :---------------------------- | :------------------------------------------------------------------------------ |
| `order`         | `string[]`          | `DEFAULT_ORDER`               | Detection priority (`"query"`, `"path"`, `"session"`, `"cookie"`, `"header"`).  |
| `cookieName`    | `string`            | `"kiss_i18n"`                 | Cookie name used for locale detection and persistence.                          |
| `sessionKey`    | `string`            | `"kiss_i18n"`                 | Property key on `req.session` used for locale detection and persistence.        |
| `queryParam`    | `string`            | `"lang"`                      | Query parameter name used when `"query"` is in `order`.                         |
| `namespace`     | `string`            | `translator.defaultNamespace` | Namespace bound to `req.t` and used to scope supported locales.                 |
| `tenant`        | `string`            | —                             | Optional tenant prefix (`<tenant>_`) automatically prepended to cookie/session. |
| `cookieOptions` | `I18nCookieOptions` | `{}`                          | Custom cookie attributes (`maxAge`, `httpOnly`, `sameSite`, `secure`, `path`).  |

> **View Engines (EJS, Pug, Handlebars):** `t` and `locale` are exposed on `res.locals`. Because `t()` returns a Promise, enable async rendering in your template engine (e.g., `res.render("index", { async: true })` in EJS) or resolve strings in your route handler first.

```html
<h1><%= await t("welcome.title") %></h1>
```

### 4. Auto-Discover Available Languages & Namespaces

Use `discover()` to inspect available translations or dynamically populate a language switcher dropdown without loading full translation payloads. Combine it with Node's built-in `Intl.DisplayNames` to render native language labels automatically:

```javascript
const { namespaces, locales, available } = await translator.discover();

console.log(locales); // ["de", "en", "fr"]
console.log(available); // { auth: ["de", "en"], common: ["de", "en", "fr"] }

const languageOptions = locales.map((code) => ({
	code,
	label: new Intl.DisplayNames([code], { type: "language" }).of(code),
}));
```

### 5. Cache Invalidation & Graceful Shutdown

```javascript
// Invalidate a specific namespace + locale, an entire namespace, or the full cache
translator.invalidate("auth", "de");
translator.invalidate("auth");
translator.invalidate();

// Close SQLite file handles cleanly when shutting down your server
process.on("SIGTERM", () => {
	store.close();
	process.exit(0);
});
```

---

## Multi-Instance & Multi-Tenant Patterns

`kiss-i18n` avoids global mutable state, making it safe for multi-tenant SaaS apps or multi-app servers running in the same Node.js process:

- **Shared SQLite Database with `tenant` Isolation:** Store all tenants in a single `translations.db` (`PRIMARY KEY (tenant, namespace, locale, key)`) and isolate them via `{ tenant }`:
  ```javascript
  const portalStore = getDbStore("./locales/translations.db", {
  	tenant: "portal",
  });
  const adminStore = getDbStore("./locales/translations.db", {
  	tenant: "admin",
  });

  const portalTranslator = await createTranslator({
  	store: portalStore,
  	fallbackLocale: "de",
  });
  const adminTranslator = await createTranslator({
  	store: adminStore,
  	fallbackLocale: "en",
  });
  ```
- **Isolated Sub-Apps with `tenant`:** Pass `{ tenant }` to `createI18nMiddleware` so cookies (`portal_kiss_i18n` vs. `admin_kiss_i18n`) and session keys never collide across sub-apps:
  ```javascript
  portalApp.use(createI18nMiddleware(portalTranslator, { tenant: "portal" }));
  adminApp.use(createI18nMiddleware(adminTranslator, { tenant: "admin" }));
  ```
- **Tenant-Specific File Directories:** When using JSON files, pass `{ localesDirectory, tenant }` to `getFileStore({ localesDirectory: "./locales", tenant: "portal" })` to resolve `./locales/portal` automatically. RAM caches are isolated per resolved scope.
- **Multiple Namespaces per Request:** Within a single app, one user locale (`kiss_i18n`) applies across all namespaces. Route handlers can override the active namespace per route (`createI18nMiddleware(translator, { namespace: "auth" })`) or create scoped helpers on demand (`translator.createScopedT(req.locale, "auth")`).

---

## Architecture Overview

The package is cleanly split into a lightweight **runtime layer** (exported via `index.mjs` for your application) and an **offline CLI toolchain** (`cli/` + `translators/`) for managing translations:

```text
index.mjs                     # Public npm package entrypoint (runtime API)
cli/                          # Offline CLI toolchain (npx kiss-i18n) — not bundled at runtime
├── commands/                 # Command handlers (languages, translate)
└── ...                       # Orchestrates source diffing, hashing, and storage writes
translators/                  # Translation provider modules (used exclusively by the CLI)
├── amazon/                   # Amazon Translate provider implementation
├── deepl/                    # DeepL API provider implementation
├── google/                   # Google Cloud Translation provider implementation
└── libreTranslate/           # LibreTranslate self-hosted/cloud provider implementation
storage/
├── storageFactory.mjs        # Selects & instantiates the configured storage adapter (file vs. SQLite)
├── translationCache.mjs      # App-wide singleton registry & Promise-deduplicated RAM cache
├── dbStorage.mjs             # Multi-tenant SQLite writer (createDbStorage) & reader (getDbStore)
├── fileStorage.mjs           # CLI JSON writer (createFileStorage) & runtime reader (getFileStore)
└── hashStorage.mjs           # Reads & writes source-text hashes (.hashes.json) for diff-based CLI runs
core/
├── scope.mjs                 # Central scope resolver & validator (tenant, namespace, paths, prefixes)
├── translator.mjs            # Fail-fast createTranslator(), 4-step fallback & interpolation
└── types.jsdoc.mjs           # Shared JSDoc type definitions
middleware/
└── i18nMiddleware.mjs        # Express/Connect locale detection, BCP-47 matching & tenant scoping
examples/
├── basic-single-app.mjs      # Runnable single-app Express demo & interactive test server
├── multi-tenant-app.mjs      # Runnable multi-tenant Express demo (isolated sub-apps & DB tenants)
└── locales/                  # Sample SSR translation files & folder structure used by the demos
```

---

## Interactive Demos & Tests

Two runnable Express demo applications are included in `examples/` so you can test locale detection, BCP-47 matching, synchronous language switching via `req.setLocale()`, nested placeholder interpolation, fallback behavior, and multi-tenant isolation in your browser:

```bash
# 1. Standard single-app demo
node ./examples/basic-single-app.mjs

# 2. Multi-tenant sub-app demo (/portal & /admin)
node ./examples/multi-tenant-app.mjs
```

Run the automated test suite via Node's native test runner:

```bash
# Run the automated test suite via Node's native test runner
npm test

# Run tests with built-in code coverage report
npm run test:coverage
```

---

## Acknowledgments

Co-authored with Gemini as an AI pair-programming buddy. 🤖
