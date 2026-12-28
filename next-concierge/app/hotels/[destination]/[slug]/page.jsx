// /hotels/[destination]/[slug] — one property, in full, as HTML.
//
// The atlas has always known all of this. None of it was ever crawlable: the
// map is a client component, the dossier fetches /api/hotel/luxury-hotels/:id,
// and robots.txt disallows /api/. So the site could say "1,930 Virtuoso
// properties" and not name one in a form a search or answer engine could read,
// which is the weakest possible position for a page whose entire claim is
// first-hand knowledge of specific hotels.
//
// This is that knowledge, server-rendered: the supplier's own description, the
// year-stamped benefits, coordinates, room counts, the live offers, each with
// Hotel + BreadcrumbList JSON-LD. Every one of them built at deploy — the
// arrangement the villa detail pages also use.

import AtlasTeaser from "@/components/AtlasTeaser";
import VipBooking from "@/components/VipBooking";
import atlasDispatch from "@/lib/atlas/index.js";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  getHotelBySlug,
  hotelDetailParams,
  relatedHotels,
  activePromotions,
  hotelJsonLd,
  hotelBreadcrumbJsonLd,
} from "@/lib/seo/hotels";
import { SITE_URL } from "@/lib/answers";
import { hotelSnippet } from "@/lib/seo/snippets";
import { jsonLd } from "@/lib/seo/json-ld";
import { SITE_OG_IMAGE } from "@/lib/seo/site";
import SiteFooter from "@/components/SiteFooter";
import GuideTake from "@/components/GuideTake";
import { brandPathFor } from "@/lib/seo/suppliers";
import VisitedBadge from "@/components/VisitedBadge";
import { hotelVisits } from "@/lib/visited";
import { detailRobots } from "@/lib/seo/index-policy";

/*
 * Static, not ISR. See "The ISR writes were paying for nothing" in STATE.md.
 *
 * generateStaticParams below returns every property, so with `dynamicParams = false`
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
  return hotelDetailParams();
}

export async function generateMetadata({ params }) {
  const { destination, slug } = await params;
  const h = getHotelBySlug(destination, slug);
  if (!h) return {};
  // The search snippet says what this page has that the hotel's own does not:
  // the amenities a booking through us carries (lib/seo/snippets.js).
  const { title, description } = hotelSnippet({ ...h, activeOffers: activePromotions(h) });
  return {
    title,
    description,
    alternates: { canonical: `${SITE_URL}${h.path}` },
    // Un-annotated supplier pages stay live and followable, and ask not to be
    // indexed. The self-canonical stays: noindex takes precedence, and if a
    // page later gains a Guide's take the correct canonical is already there.
    // Same pattern as the villa detail pages. See lib/seo/index-policy.js.
    robots: detailRobots(h.path),
    openGraph: {
      title: h.name,
      description: (h.summary || h.description || "").slice(0, 240),
      type: "website",
      url: `${SITE_URL}${h.path}`,
      images: h.thumb ? [h.thumb] : [SITE_OG_IMAGE],
    },
  };
}

function Facts({ h }) {
  const rows = [
    ["Where", [h.address, h.city, h.adminRegion, h.country].filter(Boolean).join(", ")],
    ["Category", h.category],
    ["Property type", h.propertyType],
    ["Brand", h.brand && brandPathFor(h.brand) ? <Link href={brandPathFor(h.brand)}>{h.brand}</Link> : h.brand],
    ["Hotel group", h.chain],
    ["Rooms", Number.isFinite(h.numberOfRooms) ? h.numberOfRooms.toLocaleString("en-US") : null],
    ["Room types", Number.isFinite(h.roomTypeCount) ? h.roomTypeCount : null],
    [
      "Nearest airport",
      h.nearestAirport
        ? Number.isFinite(h.nearestAirportMiles)
          ? `${h.nearestAirport} · ${h.nearestAirportMiles} miles`
          : h.nearestAirport
        : null,
    ],
    ["Advisor programme", h.program],
    ["Style", (h.vibes || []).join(", ") || null],
    ["Known for", (h.experiences || []).join(", ") || null],
    ["Sustainability", (h.sustainability || []).join(", ") || null],
  ].filter(([, v]) => v != null && v !== "");

  return (
    <div className="answers-table-scroll">
      <table>
        <caption>The facts, as the supplier files them</caption>
        <tbody>
          {rows.map(([k, v]) => (
            <tr key={k}>
              <th scope="row">{k}</th>
              <td>{v}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default async function HotelPage({ params }) {
  const { destination, slug } = await params;
  const h = getHotelBySlug(destination, slug);
  if (!h) notFound();

  const where = [h.city, h.adminRegion, h.country].filter(Boolean).join(", ");
  const offers = activePromotions(h);
  const related = relatedHotels(h);
  // The booking identity (TravelWits id, booking site, access code) is joined
  // onto the atlas record server-side; the SEO feed does not carry it.
  const rec = atlasDispatch.getById("hotel", h.id);
  const booking =
    rec && (rec.tw || rec.bookUrl)
      ? {
          id: h.id,
          name: h.name,
          city: h.city ?? null,
          country: h.country ?? null,
          adminRegion: h.adminRegion ?? null,
          tw: rec.tw ?? null,
          bookUrl: rec.bookUrl ?? null,
          bookPassword: rec.bookPassword ?? null,
        }
      : null;
  const askHref = `/?ask=${encodeURIComponent(
    `Tell me about ${h.name} in ${where} — would it suit my trip, and what do I get booking it through you?`,
  )}`;

  return (
    <article className="answers-wrap answers-article hotel-detail">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd(hotelJsonLd(h)) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd(hotelBreadcrumbJsonLd(h)) }}
      />

      <nav className="answers-crumbs">
        <Link href="/hotels">Hotels</Link>
        <span aria-hidden="true"> / </span>
        <Link href={`/hotels/${h.destination}`}>{h.country}</Link>
        <span aria-hidden="true"> / </span>
        <span>{h.name}</span>
      </nav>

      <h1>{h.name}</h1>
      <VisitedBadge visits={hotelVisits(h.id)} variant="detail" />
      <p className="answers-updated">
        {where}
        {h.program ? ` · ${h.program}` : ""}
        {h.perksYear ? ` · ${h.perksYear} benefits` : ""}
      </p>

      {/* The photo first. People choose a hotel by looking at it, so the
          picture comes before the map teaser and the booking card. */}
      {h.thumb && (
        // eslint-disable-next-line @next/next/no-img-element
        <img className="hotel-hero" src={h.thumb} alt={h.name} loading="eager" />
      )}

      {/* The two ways forward, side by side under the photo: see it on
          the globe, or book it now at the VIP rate. Booking it yourself is the
          automated revenue path, so it sits level with the map rather than in
          the closing paragraph. */}
      <div className={booking ? "hotel-top" : undefined}>
        <AtlasTeaser
          href={`/atlas/hotel?hotel=${encodeURIComponent(h.id)}`}
          collection="hotel"
          name={h.name}
          pin={Number.isFinite(h.lng) && Number.isFinite(h.lat) ? [h.lng, h.lat] : null}
          selfId={h.id}
        />
        {booking && <VipBooking hotel={booking} variant="card" />}
      </div>

      {/* The direct answer to "what is this place", in the supplier's own
          words — first, before any of our framing, because it is the part an
          answer engine will lift. */}
      {(h.summary || h.description) && (
        <div className="answers-lead">
          <p>{h.summary || h.description}</p>
          {h.summary && h.description && h.description !== h.summary && (
            <p>{h.description}</p>
          )}
        </div>
      )}

      {/* Our own words, straight after the supplier's. */}
      <GuideTake path={h.path} />

      {(h.vipUpgrades || []).length > 0 && (
        <section>
          <h2>
            What you get booking it through us
            {h.perksYear ? ` (${h.perksYear} benefits)` : ""}
          </h2>
          <ul>
            {h.vipUpgrades.map((p, i) => (
              <li key={i}>{p}</li>
            ))}
          </ul>
          <p>
            These are the {h.program || "preferred partner"} benefits on file for this
            property, on top of the hotel&apos;s own best flexible rate — not a
            discount and not a package.{" "}
            <Link href="/answers/virtuoso-perks-vs-booking-direct">
              How the benefit stack compares to booking direct
            </Link>
            .
          </p>
        </section>
      )}

      {offers.length > 0 && (
        <section>
          <h2>Current offers</h2>
          <ul>
            {offers.map((o) => (
              <li key={o.id}>
                <strong>{o.name}</strong>
                {o.endDate ? ` — through ${o.endDate}` : ""}
                {o.description ? <> · {o.description}</> : null}
              </li>
            ))}
          </ul>
        </section>
      )}

      {h.inTheKnow && (
        <section>
          <h2>In the know</h2>
          <p>{h.inTheKnow}</p>
        </section>
      )}

      <section>
        <h2>The property, in facts</h2>
        <Facts h={h} />
      </section>

      {(h.rooms || []).length > 0 && (
        <section>
          <h2>Rooms and suites</h2>
          <ul>
            {h.rooms.map((r, i) => (
              <li key={i}>
                <strong>{r.name}</strong>
                {r.description ? ` — ${r.description}` : ""}
              </li>
            ))}
          </ul>
        </section>
      )}

      {(h.roomAmenities || []).length > 0 && (
        <section>
          <h2>In the room</h2>
          <p>{h.roomAmenities.join(" · ")}</p>
        </section>
      )}

      {/* Attributed rather than marked up as our own rating. These are
          Virtuoso ADVISOR reviews collected by the supplier, and "% who
          recommend" is not a star rating — so the number is stated with its
          source and deliberately kept out of the JSON-LD. See the note on
          hotelJsonLd in lib/seo/hotels.js. */}
      {h.reviews && h.reviews.total > 0 && (
        <section>
          <h2>What advisors say</h2>
          <p>
            {h.reviews.recommendedPercent}% of the {h.reviews.total} Virtuoso advisors
            who have filed a review of this property recommend it. Those reviews are
            collected by Virtuoso from advisors who have stayed, not by us and not from
            the public.
          </p>
        </section>
      )}

      {related.length > 0 && (
        <section>
          <h2>Nearby in the atlas</h2>
          <ul>
            {related.map((r) => (
              <li key={r.id}>
                <Link href={r.path}>{r.name}</Link> — {[r.city, r.country].filter(Boolean).join(", ")}
              </li>
            ))}
          </ul>
        </section>
      )}

      <aside className="answers-related">
        <h2>Book it, or ask about it</h2>
        <p className="answers-cta">
          <Link href={askHref} rel="nofollow">Ask The Guide about {h.name}</Link> — our AI concierge —
          or have our advisors price it with the benefits above included.
        </p>
      </aside>
      <SiteFooter />
    </article>
  );
}
