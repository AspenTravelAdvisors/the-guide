// The written introduction under each collection's map. Server-rendered, so it
// is in the page before any of the atlas's own JavaScript runs.
// The words live in lib/seo/atlas-hubs.js.

import Link from "next/link";
import { ATLAS_HUBS } from "@/lib/seo/atlas-hubs";

export default function AtlasIntro({ type }) {
  const hub = ATLAS_HUBS[type];
  if (!hub) return null;
  return (
    <section className="atlas-intro" aria-labelledby="atlas-intro-title">
      <h2 id="atlas-intro-title">{hub.heading}</h2>
      {hub.paragraphs.map((p) => (
        <p key={p}>{p}</p>
      ))}
      <ul>
        {hub.links.map(([href, label]) => (
          <li key={href}>
            <Link href={href}>{label}</Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
