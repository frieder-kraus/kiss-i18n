import path from "node:path";

import cookieParser from "cookie-parser";
import express from "express";
import session from "express-session";
import { createTranslator, getDbStore } from "kiss-i18n";
import { createI18nMiddleware } from "kiss-i18n/middleware";

const mainApp = express();
const PORT = 3000;

// A shared SQLite database for all clients/tenants
const dbFilePath = path.join(import.meta.dirname, "locales", "translations.db");

// Static assets & basic middleware at the root level
mainApp.use(express.static(import.meta.dirname));
mainApp.use(cookieParser());
mainApp.use(
	session({
		secret: "kiss-test-secret",
		resave: false,
		saveUninitialized: true,
	})
);

// Helper factory that builds a complete, isolated tenant sub-app
async function createTenantSubApp({
	tenant,
	defaultNamespace,
	fallbackLocale,
	title,
}) {
	// 1. Load the tenant-specific store from the same database (or getFileStore({ localesDirectory, tenant }))
	const store = getDbStore(dbFilePath, { tenant });

	// 2. Create an isolated translator with its own fallback & namespace
	const translator = await createTranslator({
		store,
		defaultNamespace,
		fallbackLocale,
	});

	const subApp = express();

	// 3. Integrate middleware with `{ tenant }` -> automatically isolates cookies (`portal_kiss_i18n` vs `admin_kiss_i18n`)
	subApp.use(
		createI18nMiddleware(translator, {
			tenant,
		})
	);

	// Language change applies only to this client!
	subApp.get("/set-locale/:lang", (req, res) => {
		if (!req.setLocale(req.params.lang)) {
			return res
				.status(400)
				.send(`Unsupported locale for ${tenant}: ${req.params.lang}`);
		}
		res.redirect(req.baseUrl || "/");
	});

	subApp.get("/", async (req, res, next) => {
		try {
			const { t, locale } = res.locals;
			const { locales } = await translator.discover();
			const cookieKey = `${tenant}_kiss_i18n`;

			res.send(`
				<!DOCTYPE html>
				<html lang="${locale}">
				<head>
					<meta charset="UTF-8">
					<title>${title} (${tenant})</title>
					<link rel="stylesheet" href="/css/style.css">
				</head>
				<body>
					<nav style="margin-bottom: 1rem;">
						<a class="btn" href="/portal">Switch to Portal App</a>
						<a class="btn" href="/admin">Switch to Admin App</a>
						<a class="btn" id="reset-btn" href="/reset">Reset all cookies &amp; sessions</a>
					</nav>
					<p style="font-size: 0.9rem; color: #555;">
						<em>
							Note: Locale cookies persist for 1 year across server restarts. Click <strong>Reset</strong> to clear saved selections—without a cookie or session, your browser's <code>Accept-Language</code> header takes priority before falling back to each tenant's <code>fallbackLocale</code>.
						</em>
					</p>
					<h1>${title}: ${await t("home.welcome", { user: { firstName: "Max" } })}</h1>
					<div class="box">
						<strong>Tenant:</strong> ${tenant}<br>
						<strong>Fallback Locale:</strong> ${translator.fallbackLocale}<br>
						<strong>Supported Locales (isolated):</strong> ${locales.join(", ")}<br>
						<strong>Active Locale:</strong> ${req.locale}<br>
						<strong>Scoped Cookie (${cookieKey}):</strong> ${req.cookies?.[cookieKey] || "none"}<br>
						<strong>Scoped Session (${cookieKey}):</strong> ${req.session?.[cookieKey] || "none"}
					</div>

					<h3>Switch Language (only affects '${tenant}'):</h3>
					<p>
						${locales
							.map(
								(lang) =>
									`<a class="btn" href="${req.baseUrl}/set-locale/${lang}">${lang.toUpperCase()}</a>`
							)
							.join(" ")}
					</p>
					<script>
					document.getElementById('reset-btn').addEventListener('click', () => {
						alert('All cookies and sessions have been reset.');
					});
  				</script>
				</body>
				</html>
			`);
		} catch (err) {
			next(err);
		}
	});

	return { subApp, store };
}

// ============================================================================
// Initialize & mount two disjoint worlds
// ============================================================================
const portalApp = await createTenantSubApp({
	tenant: "portal",
	defaultNamespace: "common",
	fallbackLocale: "de",
	title: "Kunden-Portal",
});

const adminApp = await createTenantSubApp({
	tenant: "admin",
	defaultNamespace: "dashboard",
	fallbackLocale: "en",
	title: "Admin-Backend",
});

// IMPORTANT: Mount `.subApp` (not the wrapper object `{ subApp, store }`)
mainApp.use("/portal", portalApp.subApp);
mainApp.use("/admin", adminApp.subApp);
mainApp.get("/", (_req, res) => res.redirect("/portal"));
mainApp.get("/reset", (req, res) => {
	res.clearCookie("portal_kiss_i18n");
	res.clearCookie("admin_kiss_i18n");
	if (req.session) {
		delete req.session.portal_kiss_i18n;
		delete req.session.admin_kiss_i18n;
	}
	res.redirect(req.get("Referrer") || "/portal");
});

mainApp.use((err, req, res, _next) => {
	console.error("🔥 Catched error:", err);
	res.status(500).send(`<h1>500 - ${err.name}</h1><pre>${err.message}</pre>`);
});

// Collect the stores when creating the sub-apps:
const activeStores = [portalApp.store, adminApp.store];

const server = mainApp.listen(PORT, () => {
	console.log(
		`Multi-Tenant Server running on http://localhost:${PORT}/portal and /admin`
	);
});

function gracefulShutdown(signal) {
	console.log(`\nReceived ${signal}. Shutting down gracefully...`);

	server.close(() => {
		for (const store of activeStores) {
			store.close();
		}
		console.log("All tenant translation stores closed. Exiting.");
		process.exit(0);
	});

	setTimeout(() => {
		for (const store of activeStores) {
			store.close();
		}
		process.exit(1);
	}, 5000).unref();
}

process.on("SIGINT", () => gracefulShutdown("SIGINT"));
process.on("SIGTERM", () => gracefulShutdown("SIGTERM"));
