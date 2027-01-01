// Lets a plain Node script import the site's own modules ("@/lib/seo/hotels").
//
//   import './lib/site-modules.mjs';
//   const { allHotels } = await import('@/lib/seo/hotels');
//
// The entity modules under lib/seo are written for the Next bundler: "@/"
// aliases, extensionless paths, bare JSON imports, and TypeScript adapters.
// Node resolves none of those. Every script that needed the page tree has so
// far re-derived it, and a second copy of a slug rule is a second answer to
// "which URLs exist". With these hooks a script asks the module that builds
// the pages.
//
// SITE_ROOT points it at another checkout of this app; the default is this one.

import { register } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
export const SITE_ROOT = path.resolve(process.env.SITE_ROOT || path.join(here, '../..'));

register('./site-modules-hooks.mjs', import.meta.url, { data: { root: SITE_ROOT } });
