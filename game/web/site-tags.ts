// Tags shared by the web build's pages (the game page in vite.config.ts, the lab pages in scripts/web-labs.ts).
// The apps never get these: they are added in web mode only.

/** Cloudflare Web Analytics (no cookies), the same beacon the rest of groundlearn.com uses. */
export const BEACON = `<script defer src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon='{"token": "4d9a89c8f06e40f4a2c14a1a95d9450d"}'></script>`;

/** Curio Island on the App Store (iPhone and iPad). */
export const APP_STORE_ID = '6838385970';
export const APP_STORE_URL = `https://apps.apple.com/app/apple-store/id${APP_STORE_ID}?pt=129851090&amp;ct=website&amp;mt=8`;

/** Curio Island on Google Play (Android). */
export const PLAY_STORE_URL = 'https://play.google.com/store/apps/details?id=com.groundlearn.curio&amp;referrer=utm_source%3Dwebsite%26utm_medium%3Dweb%26utm_campaign%3Dlaunch';
