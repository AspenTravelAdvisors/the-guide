// app/api/cron/virtuoso-sync/route.ts — starts the nightly Virtuoso sync on time.
//
// The sync is a GitHub Actions workflow (.github/workflows/virtuoso-sync.yml)
// and used to rely on GitHub's own `schedule` trigger. GitHub treats that as
// best-effort, and on this repository it drifted from three hours late in
// September to seventeen by December, with some nights skipped outright. Every
// scheduled workflow here lagged the same way, so it was GitHub's queue, not
// the cron line. The watch digest (13:00 UTC) and the flyover survey are timed
// to follow the sync, so a late sync made them compare against yesterday.
//
// Vercel Cron (vercel.json) is punctual, so it does the timing now: at 09:00
// UTC it calls this route, which asks GitHub to run the workflow at once via
// workflow_dispatch. The workflow's own schedule stays as a backstop and stands
// down when a run already started that day; see its `gate` job.
//
// Auth: Vercel sends `Authorization: Bearer $CRON_SECRET` on cron requests.
// Without the secret this route refuses everyone.
//
// GitHub: SYNC_DISPATCH_GITHUB_TOKEN, a fine-grained token on this one
// repository with Actions: read and write and nothing else. Until it is set
// the route answers 503 and the backstop schedule keeps the sync running.

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const REPO = process.env.SYNC_DISPATCH_REPO || "AspenTravelAdvisors/the-guide";
const WORKFLOW = "virtuoso-sync.yml";
const REF = "main";

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return new Response("Unauthorized", { status: 401 });
  }

  const token = process.env.SYNC_DISPATCH_GITHUB_TOKEN;
  if (!token) {
    console.error("Virtuoso sync dispatch: SYNC_DISPATCH_GITHUB_TOKEN is not set.");
    return Response.json({ ok: false, error: "dispatch token not set" }, { status: 503 });
  }

  const res = await fetch(
    `https://api.github.com/repos/${REPO}/actions/workflows/${WORKFLOW}/dispatches`,
    {
      method: "POST",
      headers: {
        authorization: `Bearer ${token}`,
        accept: "application/vnd.github+json",
        "x-github-api-version": "2022-11-28",
        "user-agent": "the-guide-sync-dispatch",
        "content-type": "application/json",
      },
      body: JSON.stringify({ ref: REF }),
      cache: "no-store",
    },
  );

  if (res.ok) return Response.json({ ok: true, workflow: WORKFLOW, ref: REF });

  const detail = (await res.text().catch(() => "")).slice(0, 300);
  const hint =
    res.status === 401
      ? "GitHub refused the token. Check SYNC_DISPATCH_GITHUB_TOKEN in Vercel."
      : res.status === 403 || res.status === 404
        ? "The token cannot run workflows here. It needs Actions: read and write on this repository."
        : `GitHub error ${res.status}`;
  console.error(`Virtuoso sync dispatch failed: ${hint} ${detail}`);
  // 502 so the failure shows in Vercel's cron log; the backstop schedule still runs.
  return Response.json({ ok: false, error: hint }, { status: 502 });
}
