import { prisma } from "./db";
import { fetchHtml } from "./fetcher";
import { sha256 } from "./hasher";
import { extractText } from "./extractor";
import { summarizeDiff } from "./diff";

const FRESH_WINDOW_MS = 10 * 60 * 1000;

// TODO: add ignore rules/selectors per page.
// TODO: support per-page check intervals.
// TODO: send notifications when changes are detected.

export type CheckResult = {
  snapshot: {
    id: string;
    createdAt: Date;
    textHash: string | null;
    fetchError: string | null;
  };
  previousSnapshot: {
    id: string;
    textHash: string | null;
  } | null;
  changed: boolean;
};

type AutoEntryInput = {
  pageId: string;
  beforeSnapshotId: string;
  afterSnapshotId: string;
};

function resolveUrl(url: string, baseUrl?: string | null) {
  if (url.startsWith("http://") || url.startsWith("https://")) {
    return url;
  }
  if (!baseUrl) {
    return url;
  }
  return new URL(url, baseUrl).toString();
}

export async function checkPageNow(pageId: string): Promise<CheckResult> {
  const page = await prisma.page.findUnique({
    where: { id: pageId },
    include: {
      project: true,
      snapshots: { orderBy: { createdAt: "desc" }, take: 1 },
    },
  });

  if (!page) {
    throw new Error("Page not found");
  }

  const previousSnapshot = page.snapshots[0] ?? null;
  const targetUrl = resolveUrl(page.url, page.project?.baseUrl);

  let httpStatus = 0;
  let rawHtml: string | null = null;
  let extractedText: string | null = null;
  let rawHash: string | null = null;
  let textHash: string | null = null;
  let fetchError: string | null = null;

  try {
    const response = await fetchHtml(targetUrl);
    httpStatus = response.status;
    rawHtml = await response.text();
    extractedText = extractText(rawHtml);
    rawHash = sha256(rawHtml);
    textHash = sha256(extractedText);
  } catch (error) {
    fetchError = error instanceof Error ? error.message : "Unknown fetch error";
  }

  const snapshot = await prisma.snapshot.create({
    data: {
      pageId: page.id,
      httpStatus,
      rawHash,
      textHash,
      rawHtml,
      extractedText,
      fetchError,
    },
    select: {
      id: true,
      createdAt: true,
      textHash: true,
      fetchError: true,
    },
  });

  const changed =
    !!snapshot.textHash &&
    !!previousSnapshot?.textHash &&
    snapshot.textHash !== previousSnapshot.textHash;

  await prisma.page.update({
    where: { id: page.id },
    data: {
      lastCheckedAt: snapshot.createdAt,
      ...(changed ? { lastChangedAt: snapshot.createdAt } : {}),
    },
  });

  return {
    snapshot,
    previousSnapshot: previousSnapshot
      ? { id: previousSnapshot.id, textHash: previousSnapshot.textHash }
      : null,
    changed,
  };
}

export async function createAutoChangeEntry({
  pageId,
  beforeSnapshotId,
  afterSnapshotId,
}: AutoEntryInput) {
  const [beforeSnapshot, afterSnapshot] = await Promise.all([
    prisma.snapshot.findUnique({
      where: { id: beforeSnapshotId },
      select: { extractedText: true },
    }),
    prisma.snapshot.findUnique({
      where: { id: afterSnapshotId },
      select: { extractedText: true },
    }),
  ]);

  const body =
    beforeSnapshot?.extractedText && afterSnapshot?.extractedText
      ? summarizeDiff(beforeSnapshot.extractedText, afterSnapshot.extractedText)
      : "Auto change detected.";

  return prisma.changeEntry.create({
    data: {
      pageId,
      kind: "auto",
      title: "Change detected",
      body,
      beforeSnapshotId,
      afterSnapshotId,
    },
  });
}

export async function ensureFreshSnapshot(pageId: string) {
  const page = await prisma.page.findUnique({
    where: { id: pageId },
    include: { snapshots: { orderBy: { createdAt: "desc" }, take: 1 } },
  });

  if (!page) {
    throw new Error("Page not found");
  }

  const latest = page.snapshots[0] ?? null;
  if (latest) {
    const ageMs = Date.now() - latest.createdAt.getTime();
    if (ageMs < FRESH_WINDOW_MS && !latest.fetchError) {
      return latest;
    }
  }

  const result = await checkPageNow(pageId);
  return await prisma.snapshot.findUnique({ where: { id: result.snapshot.id } });
}
