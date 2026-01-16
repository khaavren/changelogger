import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import {
  checkPageNow,
  createAutoChangeEntry,
  ensureFreshSnapshot,
} from "@/lib/checker";
import MutedText from "@/components/MutedText";
import Pagination from "@/components/Pagination";
import { getPageParam, getStringParam } from "@/lib/search-params";

async function updatePageMeta(pageId: string, formData: FormData) {
  "use server";
  const requestedBy = String(formData.get("requestedBy") || "").trim();
  const changedBy = String(formData.get("changedBy") || "").trim();
  const isPaused = formData.get("isPaused") === "on";

  await prisma.page.update({
    where: { id: pageId },
    data: {
      requestedBy: requestedBy || null,
      changedBy: changedBy || null,
      isPaused,
    },
  });

  revalidatePath(`/pages/${pageId}`);
}

async function checkNow(pageId: string, _formData: FormData) {
  "use server";
  const result = await checkPageNow(pageId);
  if (result.changed && result.previousSnapshot) {
    await createAutoChangeEntry({
      pageId,
      beforeSnapshotId: result.previousSnapshot.id,
      afterSnapshotId: result.snapshot.id,
    });
  }
  revalidatePath(`/pages/${pageId}`);
  redirect(`/pages/${pageId}`);
}

async function startChangeEntry(pageId: string, _formData: FormData) {
  "use server";
  const snapshot = await ensureFreshSnapshot(pageId);
  if (!snapshot) {
    throw new Error("Snapshot missing after check");
  }

  const entry = await prisma.changeEntry.create({
    data: {
      pageId,
      kind: "manual",
      beforeSnapshotId: snapshot.id,
    },
  });

  redirect(`/entries/${entry.id}`);
}

export default async function PageDetail({
  params,
  searchParams,
}: {
  params: { pageId: string };
  searchParams: Record<string, string | string[] | undefined>;
}) {
  const page = await prisma.page.findUnique({
    where: { id: params.pageId },
    include: {
      project: true,
    },
  });

  if (!page) {
    return (
      <section>
        <h1>Page not found</h1>
        <a href="/projects">Back to projects</a>
      </section>
    );
  }

  const entryQuery = getStringParam(searchParams.entryQ).trim();
  const entryPageParam = getPageParam(searchParams.entryPage);
  const snapshotPageParam = getPageParam(searchParams.snapshotPage);
  const ENTRY_PAGE_SIZE = 10;
  const SNAPSHOT_PAGE_SIZE = 8;

  const entryWhere = {
    pageId: page.id,
    ...(entryQuery
      ? {
          OR: [
            { title: { contains: entryQuery, mode: "insensitive" } },
            { body: { contains: entryQuery, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const entryTotal = await prisma.changeEntry.count({ where: entryWhere });
  const entryTotalPages = Math.max(
    1,
    Math.ceil(entryTotal / ENTRY_PAGE_SIZE)
  );
  const entryPage = Math.min(entryPageParam, entryTotalPages);

  const entries = await prisma.changeEntry.findMany({
    where: entryWhere,
    orderBy: { createdAt: "desc" },
    include: { beforeSnapshot: true, afterSnapshot: true },
    skip: (entryPage - 1) * ENTRY_PAGE_SIZE,
    take: ENTRY_PAGE_SIZE,
  });

  const snapshotTotal = await prisma.snapshot.count({
    where: { pageId: page.id },
  });
  const snapshotTotalPages = Math.max(
    1,
    Math.ceil(snapshotTotal / SNAPSHOT_PAGE_SIZE)
  );
  const snapshotPage = Math.min(snapshotPageParam, snapshotTotalPages);

  const snapshots = await prisma.snapshot.findMany({
    where: { pageId: page.id },
    orderBy: { createdAt: "desc" },
    skip: (snapshotPage - 1) * SNAPSHOT_PAGE_SIZE,
    take: SNAPSHOT_PAGE_SIZE,
  });

  return (
    <>
      <section>
        <h1>{page.name}</h1>
        <MutedText>
          Project: <a href={`/projects/${page.projectId}`}>{page.project.name}</a>
        </MutedText>
        <MutedText>URL: {page.url}</MutedText>
        <MutedText>
          Last checked: {page.lastCheckedAt?.toLocaleString() || "-"} | Last
          changed: {page.lastChangedAt?.toLocaleString() || "-"}
        </MutedText>
        <div className="actions">
          <form action={checkNow.bind(null, page.id)}>
            <button type="submit">Check Now</button>
          </form>
          <form action={startChangeEntry.bind(null, page.id)}>
            <button className="secondary" type="submit">
              Start Change Entry
            </button>
          </form>
        </div>
      </section>

      <section>
        <h2>Page settings</h2>
        <form action={updatePageMeta.bind(null, page.id)}>
          <label>
            Requested by
            <input name="requestedBy" defaultValue={page.requestedBy || ""} />
          </label>
          <label>
            Changed by
            <input name="changedBy" defaultValue={page.changedBy || ""} />
          </label>
          <label>
            <input type="checkbox" name="isPaused" defaultChecked={page.isPaused} />
            Pause checks
          </label>
          <button type="submit">Save</button>
        </form>
      </section>

      <section>
        <h2>Change entries</h2>
        <form className="search" method="get">
          <label>
            Search entries
            <input
              name="entryQ"
              placeholder="Title or body"
              defaultValue={entryQuery}
            />
          </label>
          <input type="hidden" name="snapshotPage" value={snapshotPage} />
          <button className="secondary" type="submit">
            Search
          </button>
          <a href={`/pages/${page.id}`}>Clear</a>
        </form>
        {entries.length === 0 ? (
          <MutedText>
            {entryQuery ? "No matching entries." : "No entries yet."}
          </MutedText>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>Created</th>
                <th>Title</th>
                <th>Kind</th>
                <th>Snapshots</th>
              </tr>
            </thead>
            <tbody>
              {entries.map((entry) => (
                <tr key={entry.id}>
                  <td>{entry.createdAt.toLocaleString()}</td>
                  <td>
                    <a href={`/entries/${entry.id}`}>
                      {entry.title || "Untitled entry"}
                    </a>
                  </td>
                  <td>
                    <span
                      className={`badge ${entry.kind === "auto" ? "auto" : "manual"}`}
                    >
                      {entry.kind === "auto" ? "Auto" : "Manual"}
                    </span>
                  </td>
                  <td>
                    {entry.beforeSnapshot?.createdAt
                      ? `Before ${entry.beforeSnapshot.createdAt.toLocaleString()}`
                      : "-"}
                    {entry.afterSnapshot?.createdAt
                      ? ` / After ${entry.afterSnapshot.createdAt.toLocaleString()}`
                      : ""}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <Pagination
          page={entryPage}
          totalPages={entryTotalPages}
          basePath={`/pages/${page.id}`}
          paramKey="entryPage"
          query={{
            entryQ: entryQuery || undefined,
            snapshotPage: snapshotPage > 1 ? String(snapshotPage) : undefined,
          }}
        />
      </section>

      <section>
        <h2>Recent snapshots</h2>
        {snapshots.length === 0 ? (
          <MutedText>No snapshots yet.</MutedText>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>Time</th>
                <th>Status</th>
                <th>Text hash</th>
                <th>Error</th>
              </tr>
            </thead>
            <tbody>
              {snapshots.map((snapshot) => (
                <tr key={snapshot.id}>
                  <td>{snapshot.createdAt.toLocaleString()}</td>
                  <td>{snapshot.httpStatus}</td>
                  <td>{snapshot.textHash || "-"}</td>
                  <td>{snapshot.fetchError || "-"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <Pagination
          page={snapshotPage}
          totalPages={snapshotTotalPages}
          basePath={`/pages/${page.id}`}
          paramKey="snapshotPage"
          query={{
            entryQ: entryQuery || undefined,
            entryPage: entryPage > 1 ? String(entryPage) : undefined,
          }}
        />
      </section>
    </>
  );
}
