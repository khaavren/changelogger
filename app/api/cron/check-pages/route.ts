import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { checkPageNow, createAutoChangeEntry } from "@/lib/checker";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret) {
    const authHeader = request.headers.get("authorization");
    if (authHeader !== `Bearer ${secret}`) {
      return new NextResponse("Unauthorized", { status: 401 });
    }
  }

  const pages = await prisma.page.findMany({
    where: { isPaused: false },
    select: { id: true },
  });

  const results: Array<Record<string, string | boolean>> = [];

  for (const page of pages) {
    try {
      const result = await checkPageNow(page.id);
      if (result.changed && result.previousSnapshot) {
        await createAutoChangeEntry({
          pageId: page.id,
          beforeSnapshotId: result.previousSnapshot.id,
          afterSnapshotId: result.snapshot.id,
        });
      }
      results.push({ pageId: page.id, changed: result.changed });
    } catch (error) {
      results.push({
        pageId: page.id,
        error: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }

  return NextResponse.json({ ok: true, checked: pages.length, results });
}
