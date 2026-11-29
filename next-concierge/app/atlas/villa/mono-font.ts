import localFont from "next/font/local";

/*
 * IBM Plex Mono for the Villa Atlas data labels (.villa-atlas .mono), from
 * files in app/fonts rather than next/font/google. See app/fonts.ts for why
 * the build no longer downloads fonts from Google.
 *
 * Its own module, imported only by the two villa pages, so other pages
 * neither ship nor preload it. Latin and extended Latin keep Google's
 * unicode-range, and both halves share the "Guide Mono" family. Anything
 * outside them falls back per character to ui-monospace, as globals.css
 * already lists.
 */
export const mono = localFont({
  src: [
    { path: "../../fonts/ibm-plex-mono-400-latin.woff2", weight: "400", style: "normal" },
    { path: "../../fonts/ibm-plex-mono-500-latin.woff2", weight: "500", style: "normal" },
  ],
  declarations: [
    { prop: "font-family", value: "Guide Mono" },
    { prop: "unicode-range", value: "U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD" },
  ],
  display: "swap",
  variable: "--font-mono",
  adjustFontFallback: "Arial",
});

export const monoLatinExt = localFont({
  src: [
    { path: "../../fonts/ibm-plex-mono-400-latin-ext.woff2", weight: "400", style: "normal" },
    { path: "../../fonts/ibm-plex-mono-500-latin-ext.woff2", weight: "500", style: "normal" },
  ],
  declarations: [
    { prop: "font-family", value: "Guide Mono" },
    { prop: "unicode-range", value: "U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF" },
  ],
  display: "swap",
  preload: false,
  adjustFontFallback: false,
});
