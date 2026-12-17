import { readFileSync } from "node:fs";
import path from "node:path";

import cookieParser from "cookie-parser";
import express from "express";
import session from "express-session";
import { createTranslator, getFileStore } from "kiss-i18n";
import { createI18nMiddleware } from "kiss-i18n/middleware";

const pkgUrl = new URL("../package.json", import.meta.url);
const pkg = JSON.parse(readFileSync(pkgUrl, "utf8"));

const app = express();
const PORT = 3000;

// 1. Load store (FileStore or alternatively DbStore)
const localesDir = path.join(import.meta.dirname, "locales");
const store = getFileStore(localesDir);

// Alternative: SQLite DbStore (single-mode automatically uses tenant = "")
// const dbFilePath = path.join(import.meta.dirname, "locales", "translations.db");
// const store = getDbStore(dbFilePath);

// 2. Initialize translator with fail-fast check
const translator = await createTranslator({
	store,
	fallbackLocale: "en",
});

// Static assets (css/style.css, js/dropdown.js)
app.use(express.static(import.meta.dirname));

// Basis-Middlewares (VOR i18n-Middleware!)
app.use(cookieParser());
app.use(
	session({
		secret: "kiss-test-secret",
		resave: false,
		saveUninitialized: true,
	})
);

// 3. Register i18n middleware globally
app.use(createI18nMiddleware(translator));

// --- Test-Routes ---

app.get("/set-locale/:lang", (req, res) => {
	const success = req.setLocale(req.params.lang);
	if (!success) {
		return res.status(400).send(`Unsupported locale: ${req.params.lang}`);
	}
	res.redirect("/");
});

app.get("/set-cookie/:lang", (req, res) => {
	if (req.session) delete req.session.kiss_i18n;
	res.cookie("kiss_i18n", req.params.lang, { maxAge: 900000 });
	res.redirect("/");
});

app.get("/set-session/:lang", (req, res) => {
	if (req.session) req.session.kiss_i18n = req.params.lang;
	res.redirect("/");
});

app.get("/reset", (req, res) => {
	res.clearCookie("kiss_i18n");
	if (req.session) delete req.session.kiss_i18n;
	res.redirect("/");
});

const formatLocaleOption = (code) => ({
	code,
	label: new Intl.DisplayNames([code], { type: "language" }).of(code) ?? code,
});

// Home page (uses defaultNamespace "common")
app.get("/", async (req, res, next) => {
	try {
		const { t, locale } = res.locals;
		const { locales } = await translator.discover();
		const serverLocales = locales.map(formatLocaleOption);

		res.send(`
			<!DOCTYPE html>
			<html lang="${locale}">
			<head>
				<meta charset="UTF-8">
				<meta name="viewport" content="width=device-width, initial-scale=1.0">
				<title>kiss-i18n Single-App Demo</title>
				<link rel="stylesheet" href="/css/style.css">
				<script src="/js/dropdown.js"></script>
			</head>
			<body>
				<h1>${await t("home.welcome", { user: { firstName: "Max", role: "Admin" }, count: 3 })}</h1>

				<div class="box">
					<strong>Mode:</strong> Basic Single-App<br>
					<strong>Detected language (req.locale):</strong> ${req.locale}<br>
					<strong>Accept-Language Header:</strong> ${req.headers["accept-language"] || "none"}<br>
					<strong>Cookie (kiss_i18n):</strong> ${req.cookies?.kiss_i18n || "none"}<br>
					<strong>Session (kiss_i18n):</strong> ${req.session?.kiss_i18n || "none"}
				</div>

				<div class="box">
					<label style="display: block; margin-bottom: 0.5rem;">
						<strong>${await t("home.select_language")}:</strong>
					</label>
					<div class="custom-select" id="country-select">
						<button type="button" class="select-button" aria-haspopup="listbox" aria-expanded="false">
							<span class="selected-value">Sprache wählen...</span>
							<span class="arrow">▼</span>
						</button>
						<ul class="select-dropdown" role="listbox" hidden></ul>
					</div>
				</div>

				<h3>1. Test Language Detection:</h3>
				<p>
					<a class="btn" href="/set-locale/fr">Switch language: fr (Session + Cookie)</a>
					<a class="btn" href="/set-cookie/fr">Set cookie (fr)</a>
					<a class="btn" href="/set-session/de">Set session (de)</a>
					<a class="btn" href="/reset">Clear cookie & session (Header test)</a>
					<a class="btn" href="/auth/login">Test Namespace Route (/auth/login)</a>
				</p>

				<h3>2. Scattered UI Elements & Nested Interpolation:</h3>
				<button title="${await t("buttons.save_tooltip")}">${await t("buttons.save")}</button>
				<button onclick="alert('${await t("alerts.confirm_delete", { file: { name: "Test-Datei.pdf", size: "2 MB" } })}')">
					${await t("buttons.delete")}
				</button>

				<h3>3. Fallback Test (missing in 'fr' -> falls back to 'en'):</h3>
				<p><em>${await t("about.headline", { module: { name: pkg.name } })}</em></p>
				<p><em>${await t("about.description", { module: { version: pkg.version } })}</em></p>

				<button type="button" id="invalidate-i18n-btn">Clear translation cache</button>

				<script>
					const serverCountries = ${JSON.stringify(serverLocales)};
					const activeLocale = "${req.locale}";

					initCountrySelect('#country-select', serverCountries, activeLocale);

					document.getElementById('country-select')?.addEventListener('change', (event) => {
						window.location.href = '/set-locale/' + event.detail.code;
					});

					document.getElementById("invalidate-i18n-btn")?.addEventListener("click", async () => {
						const response = await fetch("/invalidate", { method: "POST" });
						alert(response.ok ? "Translation cache cleared!" : "Failed to clear cache.");
					});
				</script>
			</body>
			</html>
		`);
	} catch (err) {
		next(err);
	}
});

// Demonstrates route scoping to a second namespace ("auth") within the same app
app.get(
	"/auth/login",
	createI18nMiddleware(translator, { namespace: "auth" }),
	async (req, res, next) => {
		try {
			res.send(`
				<h1>${await req.t("login.title")}</h1>
				<p>Active Namespace: <strong>auth</strong> | Locale: <strong>${req.locale}</strong></p>
				<a href="/">${await req.t("links.back")}</a>
			`);
		} catch (err) {
			next(err);
		}
	}
);

app.post("/invalidate", (req, res) => {
	translator.invalidate();
	res.sendStatus(204);
});

app.use((err, req, res, _next) => {
	console.error("🔥 Catched error:", err);
	res
		.status(500)
		.send(
			`<h1>500 - ${err.name}</h1><pre>${err.message}\n\n${err.stack}</pre>`
		);
});

const server = app.listen(PORT, () => {
	console.log(`Single-App Test-Server running on http://localhost:${PORT}`);
});

function gracefulShutdown(signal) {
	console.log(`\nReceived ${signal}. Shutting down gracefully...`);

	// 1. Stop accepting new HTTP connections, finish ongoing requests
	server.close(() => {
		// 2. Clear cache & properly close the SQLite file handle
		store.close();
		console.log("Translation store closed. Exiting.");
		process.exit(0);
	});

	// Safety timeout (in case a keep-alive connection hangs)
	setTimeout(() => {
		console.error("Forced shutdown after timeout.");
		store.close();
		process.exit(1);
	}, 5000).unref();
}

process.on("SIGINT", () => gracefulShutdown("SIGINT"));
process.on("SIGTERM", () => gracefulShutdown("SIGTERM"));
