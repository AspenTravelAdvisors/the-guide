"use client";

/**
 * What happens after a save.
 *
 * A ♡ used to change colour and say nothing, so a first save had no visible
 * consequence. Now it says where the thing went. From the second one on there
 * is a list worth watching, and the note asks for an email (WatchList, the same
 * form the bucket list page carries).
 *
 * The first note promises nothing: until there is an email there is nobody to
 * tell. Villas do not count toward asking, because nothing in their feed can
 * change that we would write about (lib/watch.ts).
 *
 * Closing the email ask is an answer, and it is remembered. Later saves still
 * say where they went.
 */

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { getBucketList, onBucketList, useBucketList } from "@/lib/bucket-list";
import WatchList, { readWatch } from "./WatchList";

const DECLINED_KEY = "ebl.watchDeclined";
/** Saves before the email ask. */
const ASK_AT = 2;
const KEPT_MS = 6000;

type Note = "kept" | "ask" | "watching";

function declined(): boolean {
  try {
    return window.localStorage.getItem(DECLINED_KEY) === "1";
  } catch {
    return false;
  }
}

export default function BucketNote() {
  const items = useBucketList();
  const pathname = usePathname();
  const [note, setNote] = useState<Note | null>(null);
  const known = useRef<Set<string>>(new Set());

  useEffect(() => {
    known.current = new Set(getBucketList().map((i) => i.key));
    return onBucketList((next) => {
      const added = next.some((i) => !known.current.has(i.key));
      known.current = new Set(next.map((i) => i.key));
      // Another tab's save is that tab's to announce.
      if (document.visibilityState !== "visible") return;
      if (!added) {
        if (next.length === 0) setNote(null);
        return;
      }
      const watchable = next.filter((i) => i.type !== "villa").length;
      setNote(watchable >= ASK_AT && !readWatch() && !declined() ? "ask" : "kept");
    });
  }, []);

  // Only the notes that ask nothing leave by themselves.
  useEffect(() => {
    if (!note || note === "ask") return;
    const t = window.setTimeout(() => setNote(null), KEPT_MS);
    return () => window.clearTimeout(t);
  }, [note, items.length]);

  // The list page has the form, and the list, already.
  if (!note || pathname?.startsWith("/bucket-list")) return null;

  const close = () => {
    if (note === "ask") {
      try {
        window.localStorage.setItem(DECLINED_KEY, "1");
      } catch {
        /* asked again next visit at worst */
      }
    }
    setNote(null);
  };

  return (
    <aside className={`bl-note${note === "ask" ? " bl-note--ask" : ""}`} aria-label="Bucket list">
      <div className="bl-note-head">
        <p role="status">
          <span className="bl-glyph" aria-hidden="true">♥</span>
          {note === "watching"
            ? "Done. An advisor will write when something changes."
            : note === "ask"
              ? `${items.length} on your bucket list.`
              : "Kept on your bucket list."}{" "}
          <Link href="/bucket-list" onClick={() => setNote(null)}>
            See your list
          </Link>
        </p>
        <button type="button" className="bl-note-close" aria-label="Close" onClick={close}>
          ×
        </button>
      </div>
      {note === "ask" && <WatchList items={items} onSet={() => setNote("watching")} />}
    </aside>
  );
}
