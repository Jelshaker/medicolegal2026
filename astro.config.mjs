// @ts-check
import { defineConfig } from "astro/config";
import { loadEnv } from "vite";
import sitemap from "@astrojs/sitemap";
import cloudflare from "@astrojs/cloudflare";
import tailwindcss from "@tailwindcss/vite";

// `site` is the canonical origin: it feeds <link rel="canonical">, the OpenGraph
// URLs, the XML sitemap and — via `src/pages/robots.txt.ts` — robots.txt, so all
// four can never disagree. Set PUBLIC_SITE_URL in `.env` (or as a build
// environment variable); `src/consts.ts` → SITE_URL reads the same value.
const FALLBACK_SITE = "https://radiologylaw.com";

function normaliseSiteUrl(rawValue) {
	const cleaned = (rawValue ?? "").trim().replace(/^['"]+|['"]+$/g, "");
	if (!cleaned) return FALLBACK_SITE;
	const withScheme = /^https?:\/\//i.test(cleaned) ? cleaned : `https://${cleaned}`;
	const candidate = withScheme.replace(/\/+$/, "");
	try {
		new URL(candidate);
		return candidate;
	} catch {
		console.warn(`[astro.config] Invalid PUBLIC_SITE_URL "${cleaned}", falling back to ${FALLBACK_SITE}`);
		return FALLBACK_SITE;
	}
}

const env = loadEnv(process.env.NODE_ENV ?? "production", process.cwd(), "");
const site = normaliseSiteUrl(env.PUBLIC_SITE_URL ?? process.env.PUBLIC_SITE_URL);

// https://astro.build/config
export default defineConfig({
	site,
	output: "server",
	integrations: [
		sitemap({
			// Only real pages belong in the sitemap. `/login` is an access screen
			// (and is disallowed in robots.txt); endpoints such as `/robots.txt`
			// carry a file extension and are not pages.
			filter: (page) => {
				const { pathname } = new URL(page);
				if (pathname.startsWith("/login")) return false;
				return !/\.[a-z0-9]+$/i.test(pathname);
			},
		}),
	],

	// Canonical 6-section hierarchy. These legacy routes duplicated canonical
	// pages (or the retired parallel blog tree); they redirect permanently so
	// old inbound links and any indexed URLs keep resolving.
	//
	// The first block preserves the routes retired when each page file was
	// renamed to match its own <h1> (e.g. /radiology-resources carried the
	// heading "Radiology Fundamentals").
	redirects: {
		"/legal-blog": "/recent-developments",
		"/legal-blog/[slug]": "/recent-developments/[slug]",
		"/image-review": "/free-dicom-viewer",
		"/radiology-reference": "/radiology-fundamentals",
		"/disclaimer": "/disclaimer-and-terms-of-use",
		"/dicom-viewer": "/free-dicom-viewer",
		"/dicom-viewer-guide": "/how-to-use-the-dicom-viewer",
	},
	adapter: cloudflare({
		platformProxy: {
			enabled: true,
		},
	}),
	// Internal navigation is the most common action on a reference site, so links
	// are fetched as they scroll into view (`viewport`) and served from the
	// browser cache on click. Astro injects a ~1 kB script for this; the payload
	// it fetches is small now that images are served from the optimised ladder.
	prefetch: {
		prefetchAll: true,
		defaultStrategy: "viewport",
	},
	vite: {
		plugins: [tailwindcss()],
	},
});
