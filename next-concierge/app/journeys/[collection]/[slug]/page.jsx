// /journeys/[collection]/[slug] — one itinerary, with every departure of it.
//
// Grouped by itinerary rather than by departure on purpose; the argument is in
// lib/seo/journeys.js and it is the difference between 902 substantial pages
// and 3,662 near-identical ones.

import AtlasTeaser from "@/components/AtlasTeaser";
import { isCurrent } from "@/lib/atlas/dates";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  getJourney,
  journeysIn,
  JOURNEY_COLLECTIONS,
  journeyDetailParams,
  relatedJourneys,
  collectionMeta,
  journeyJsonLd,
  journeyBreadcrumbJsonLd,
} from "@/lib/seo/journeys";
import { SITE_URL } from "@/lib/answers";
import { journeySnippet, sharedHeads } from "@/lib/seo/snippets";
import VisitedBadge from "@/components/VisitedBadge";
import { visitsForRecord } from "@/lib/visited";

// Once per build: which subtitle-less names several itineraries share, across
// every collection (Seabourn files one route as a cruise and its longer version
// as a world cruise), so no title is shortened into another page's
// (lib/seo/snippets.js).
let SHARED = null;
const sharedHeadsAll = () =>
  (SHARED ??= sharedHeads(JOURNEY_COLLECTIONS.flatMap((c) => journeysIn(c).map((x) => x.title))));
import { jsonLd } from "@/lib/seo/json-ld";
import { SITE_OG_IMAGE } from "@/lib/seo/site";
import SiteFooter from "@/components/SiteFooter";
import GuideTake from "@/components/GuideTake";
import { operatorPathFor } from "@/lib/seo/suppliers";
import { detailRobots } from "@/lib/seo/index-policy";

/*
 * Static, not ISR. See "The ISR writes were paying for nothing" in STATE.md.
 *
 * generateStaticParams below returns every itinerary, so with `dynamicParams = false`
 * there is no unbuilt page to render: a path the feed does not carry is a 404
 * from the CDN instead of a function call that renders one. That is the answer
 * `notFound()` already gave, reached without a render.
 *
 * `revalidate = false` says the same thing from the other side. Nothing here
 * can change between deployments — it resolves from JSON committed to this
 * repository, and the nightly sync's commit that changes that JSON is itself a
 * deploy. A timer could only ever re-render identical bytes, and every
 * regeneration is a billed ISR write.
 */
export const revalidate = false;
export const dynamicParams = false;

export function generateStaticParams() {
  return journeyDetailParams();
}

export async function generateMetadata({ params }) {
  const { collection, slug } = await params;
  const j = getJourney(collection, slug);
  if (!j) return {};
  // The search snippet says what this page has that the operator's own does
  // not: every departure on one page, and the offers running now
  // (lib/seo/snippets.js).
  const { title, description } = journeySnippet(j, { shared: sharedHeadsAll() });
  return {
    title,
    description,
    alternates: { canonical: `${SITE_URL}${j.path}` },
    // Un-annotated supplier pages stay live and followable, and ask not to be
    // indexed. A ship- or cruise-line "Been here" badge is not a page-level
    // note. The self-canonical stays, matching the villa detail pages.
    // See lib/seo/index-policy.js.
    robots: detailRobots(j.path),
    openGraph: {
      title: j.title,
      description: (j.description || "").slice(0, 240),
      type: "website",
      url: `${SITE_URL}${j.path}`,
      images: j.thumb ? [j.thumb] : [SITE_OG_IMAGE],
    },
  };
}

function dayLabel(row) {
  if (row.startDay == null) return null;
  return row.endDay && row.endDay !== row.startDay
    ? `Days ${row.startDay}–${row.endDay}`
    : `Day ${row.startDay}`;
}

export default async function JourneyPage({ params }) {
  const { collection, slug } = await params;
  const j = getJourney(collection, slug);
  if (!j) notFound();
  const meta = collectionMeta(collection);

  const related = relatedJourneys(j);
  const operatorPath = j.operator ? operatorPathFor(j.collection, j.operator) : null;
  const askHref = `/?ask=${encodeURIComponent(
    `Tell me about ${j.title}${j.operator ? ` with ${j.operator}` : ""}. Which departure would suit me, and what would it cost?`,
  )}`;

  const dated = j.departures.filter((d) => d.startDate);
  // The atlas hides departed trips, so "Open the map" frames the next one that
  // has not left; the earliest listed (Around the World, 28 Aug 2026) opened
  // to "Nothing matches". Falls back to the first if every one is past.
  const mapDeparture = j.departures.find((d) => isCurrent(d)) || j.departures[0];
  const facts = [
    ["Operator", j.operator],
    [meta.noun === "sailing" || meta.noun === "voyage" ? "Ship" : "Vessel", j.vessels.join(", ") || null],
    ["Length", j.days ? `${j.days} days` : null],
    ["Region", j.regions.join(", ") || null],
    ["Countries", j.countries.join(", ") || null],
    [
      "Departures",
      j.onDemand
        ? j.window || "On request, year-round"
        : `${j.departures.length} listed${
            dated.length ? ` · ${dated[0].startDate} to ${dated[dated.length - 1].startDate}` : ""
          }`,
    ],
  ].filter(([, v]) => v != null && v !== "");

  return (
    <article className="answers-wrap answers-article hotel-detail">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd(journeyJsonLd(j)) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd(journeyBreadcrumbJsonLd(j)) }}
      />

      <nav className="answers-crumbs">
        <Link href="/journeys">Journeys</Link>
        <span aria-hidden="true"> / </span>
        <Link href={`/journeys/${j.collection}`}>{meta.label}</Link>
        <span aria-hidden="true"> / </span>
        <span>{j.title}</span>
      </nav>

      <h1>{j.title}</h1>
      <VisitedBadge
        visits={visitsForRecord({
          collection: j.collection === "cruise" ? "cruise" : j.collection,
          operator: j.operator,
          vessels: j.vessels,
        })}
        variant="detail"
      />
      <p className="answers-updated">
        {operatorPath ? <Link href={operatorPath}>{j.operator}</Link> : j.operator}
        {[j.vessels.join(", "), j.days ? `${j.days} days` : null]
          .filter(Boolean)
          .map((x, i) => (j.operator || i > 0 ? ` · ${x}` : x))
          .join("")}
      </p>

      <AtlasTeaser
        href={`/atlas/${j.collection}?ids=${encodeURIComponent(mapDeparture.atlasId)}`}
        collection={j.collection}
        name={j.title}
        route={j.geometry}
        stops={j.stops.filter((st) => st.at).map((st) => st.at)}
      />

      {j.thumb && (
        // eslint-disable-next-line @next/next/no-img-element
        <img className="hotel-hero" src={j.thumb} alt={j.title} loading="eager" />
      )}

      {j.description && (
        <div className="answers-lead">
          <p>{j.description}</p>
        </div>
      )}

      {/* Our own words, straight after the supplier's. */}
      <GuideTake path={j.path} />

      <section>
        <h2>The {meta.noun}, in facts</h2>
        <div className="answers-table-scroll">
          <table>
            <tbody>
              {facts.map(([k, v]) => (
                <tr key={k}>
                  <th scope="row">{k}</th>
                  <td>{v}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {j.itinerary.length > 0 && (
        <section>
          <h2>Day by day</h2>
          <div className="answers-table-scroll">
            <table>
              <caption>
                The route as the supplier files it. Ports and stops without a
                coordinate are still listed — they are calls, not gaps.
              </caption>
              <thead>
                <tr>
                  <th>Day</th>
                  <th>Where</th>
                </tr>
              </thead>
              <tbody>
                {j.itinerary.map((row, i) => (
                  <tr key={i}>
                    <th scope="row">{dayLabel(row) || "—"}</th>
                    <td>{row.name}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* The whole reason this page is an itinerary and not a departure. */}
      <section>
        <h2>Every departure</h2>
        {j.onDemand ? (
          <p>
            This {meta.noun} runs on request rather than to a fixed calendar
            {j.window ? ` — ${j.window}` : ""}. Dates are built around you.
          </p>
        ) : (
          <div className="answers-table-scroll">
            <table>
              <caption>
                {j.departures.length} departure
                {j.departures.length === 1 ? "" : "s"} of this itinerary in the
                atlas. Dates come from the supplier feed and are refreshed nightly.
              </caption>
              <thead>
                <tr>
                  <th>Departs</th>
                  <th>Returns</th>
                  <th>Days</th>
                  <th>Ship</th>
                  <th>Offer</th>
                </tr>
              </thead>
              <tbody>
                {j.departures.map((d) => (
                  <tr key={d.id}>
                    <th scope="row">{d.startDate || d.window || "On request"}</th>
                    <td>{d.endDate || "—"}</td>
                    <td>{d.days ?? "—"}</td>
                    <td>{d.vessel || "—"}</td>
                    <td>{d.hasPromotion ? "Yes" : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {j.included.length > 0 && (
        <section>
          <h2>What the fare includes</h2>
          <ul>
            {j.included.map((item, i) => (
              <li key={i}>{item}</li>
            ))}
          </ul>
        </section>
      )}

      {j.promotions.length > 0 && (
        <section>
          <h2>Current offers</h2>
          <ul>
            {j.promotions.map((p, i) => (
              <li key={i}>
                <strong>{p.name}</strong>
                {p.dates ? ` — ${p.dates}` : p.endDate ? ` — through ${p.endDate}` : ""}
                {p.description ? <> · {p.description}</> : null}
              </li>
            ))}
          </ul>
          <p>
            Supplier offers, from the Virtuoso promotions feed. They stack with the
            advisor benefits on the booking rather than replacing them —{" "}
            <Link href="/answers/virtuoso-perks-vs-booking-direct">
              how that works
            </Link>
            .
          </p>
        </section>
      )}

      {related.length > 0 && (
        <section>
          <h2>Related in the atlas</h2>
          <ul>
            {related.map((r) => (
              <li key={r.slug}>
                <Link href={r.path}>{r.title}</Link>
                {r.operator ? ` — ${r.operator}` : ""}
                {r.days ? `, ${r.days} days` : ""}
              </li>
            ))}
          </ul>
        </section>
      )}

      <aside className="answers-related">
        <h2>Book it, or ask about it</h2>
        <p className="answers-cta">
          <Link href={askHref} rel="nofollow">Ask The Guide about this {meta.noun}</Link> — our AI
          concierge — or have our advisors price a departure with VIP benefits
          included.
        </p>
      </aside>
      <SiteFooter />
    </article>
  );
}
