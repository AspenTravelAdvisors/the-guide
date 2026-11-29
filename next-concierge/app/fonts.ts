import localFont from "next/font/local";

/*
 * The site's two typefaces, served from files in this repo.
 *
 * These used to come from next/font/google, which downloads the fonts from
 * Google during `next build`. That download fails now and then: Google hands
 * back a file link the Next 15 loader can't parse, and the whole build dies
 * with "An error occurred in `next/font`... Cannot read properties of null
 * (reading '1')". Four Vercel builds failed that way in November 2026. With
 * the files committed, the build no longer depends on Google at all.
 *
 * The files in ./fonts are the ones Google served (Inter v20, Cormorant
 * Garamond v21), and each subset keeps Google's unicode-range. A browser
 * fetches the Latin file up front and the others only when a page has a
 * character from their range: extended Latin for names like Māui, Kraków or
 * Göcek, Vietnamese for hotel names like "Hồ". Greek and Cyrillic were left
 * out because no traveler-facing text uses them.
 *
 * The subsets need one localFont() call each, since unicode-range can only be
 * set per call. Each call names its family through `declarations`, so all
 * three subsets of a typeface end up as one family. Only the Latin call sets
 * the CSS variable and the size-adjusted fallback.
 *
 * To update a typeface, request it from fonts.googleapis.com/css2 with a
 * current browser user agent and replace the matching files here.
 */

// Inter is one variable file per subset. 300–600 are the weights the site
// asked Google for, so anything bolder still resolves to 600 as before.
export const sans = localFont({
  src: [{ path: "./fonts/inter-latin.woff2", weight: "300 600", style: "normal" }],
  declarations: [
    { prop: "font-family", value: "Guide Sans" },
    { prop: "unicode-range", value: "U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD" },
  ],
  display: "swap",
  variable: "--font-sans",
  adjustFontFallback: "Arial",
});

export const sansLatinExt = localFont({
  src: [{ path: "./fonts/inter-latin-ext.woff2", weight: "300 600", style: "normal" }],
  declarations: [
    { prop: "font-family", value: "Guide Sans" },
    { prop: "unicode-range", value: "U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF" },
  ],
  display: "swap",
  preload: false,
  adjustFontFallback: false,
});

export const sansVietnamese = localFont({
  src: [{ path: "./fonts/inter-vietnamese.woff2", weight: "300 600", style: "normal" }],
  declarations: [
    { prop: "font-family", value: "Guide Sans" },
    { prop: "unicode-range", value: "U+0102-0103, U+0110-0111, U+0128-0129, U+0168-0169, U+01A0-01A1, U+01AF-01B0, U+0300-0301, U+0303-0304, U+0308-0309, U+0323, U+0329, U+1EA0-1EF9, U+20AB" },
  ],
  display: "swap",
  preload: false,
  adjustFontFallback: false,
});

// Cormorant Garamond: one variable file per style per subset, 500–600.
export const serif = localFont({
  src: [
    { path: "./fonts/cormorant-garamond-latin.woff2", weight: "500 600", style: "normal" },
    { path: "./fonts/cormorant-garamond-italic-latin.woff2", weight: "500 600", style: "italic" },
  ],
  declarations: [
    { prop: "font-family", value: "Guide Serif" },
    { prop: "unicode-range", value: "U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD" },
  ],
  display: "swap",
  variable: "--font-serif",
  adjustFontFallback: "Times New Roman",
});

export const serifLatinExt = localFont({
  src: [
    { path: "./fonts/cormorant-garamond-latin-ext.woff2", weight: "500 600", style: "normal" },
    { path: "./fonts/cormorant-garamond-italic-latin-ext.woff2", weight: "500 600", style: "italic" },
  ],
  declarations: [
    { prop: "font-family", value: "Guide Serif" },
    { prop: "unicode-range", value: "U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF" },
  ],
  display: "swap",
  preload: false,
  adjustFontFallback: false,
});

export const serifVietnamese = localFont({
  src: [
    { path: "./fonts/cormorant-garamond-vietnamese.woff2", weight: "500 600", style: "normal" },
    { path: "./fonts/cormorant-garamond-italic-vietnamese.woff2", weight: "500 600", style: "italic" },
  ],
  declarations: [
    { prop: "font-family", value: "Guide Serif" },
    { prop: "unicode-range", value: "U+0102-0103, U+0110-0111, U+0128-0129, U+0168-0169, U+01A0-01A1, U+01AF-01B0, U+0300-0301, U+0303-0304, U+0308-0309, U+0323, U+0329, U+1EA0-1EF9, U+20AB" },
  ],
  display: "swap",
  preload: false,
  adjustFontFallback: false,
});

/**
 * For <html>: the two variables globals.css reads. The other four calls need
 * no class. Their @font-face rules ship because this module imports them, and
 * they only add ranges to the "Guide Sans" and "Guide Serif" families above.
 */
export const fontVariables = `${serif.variable} ${sans.variable}`;
