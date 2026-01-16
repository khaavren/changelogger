import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { diffLines } from "@/lib/diff";
import MutedText from "@/components/MutedText";

async function updateEntry(entryId: string, formData: FormData) {
  "use server";
  const title = String(formData.get("title") || "").trim();
  const body = String(formData.get("body") || "");

  await prisma.changeEntry.update({
    where: { id: entryId },
    data: {
      title: title || null,
      body,
    },
  });

  revalidatePath(`/entries/${entryId}`);
}

export default async function EntryDetail({
  params,
}: {
  params: { entryId: string };
}) {
  const entry = await prisma.changeEntry.findUnique({
    where: { id: params.entryId },
    include: {
      page: true,
      beforeSnapshot: true,
      afterSnapshot: true,
    },
  });

  if (!entry) {
    return (
      <section>
        <h1>Entry not found</h1>
        <a href="/projects">Back to projects</a>
      </section>
    );
  }

  const beforeText = entry.beforeSnapshot?.extractedText || "";
  const afterText = entry.afterSnapshot?.extractedText || "";
  const diff = entry.beforeSnapshot && entry.afterSnapshot
    ? diffLines(beforeText, afterText)
    : [];

  return (
    <>
      <section>
        <h1>{entry.title || "Untitled entry"}</h1>
        <MutedText>
          Page: <a href={`/pages/${entry.pageId}`}>{entry.page.name}</a>
        </MutedText>
        <div className="actions">
          <span
            className={`badge ${entry.kind === "auto" ? "auto" : "manual"}`}
          >
            {entry.kind === "auto" ? "Auto" : "Manual"}
          </span>
        </div>
        <MutedText>
          Before snapshot: {entry.beforeSnapshot?.createdAt?.toLocaleString() || "-"}
          <br />
          After snapshot: {entry.afterSnapshot?.createdAt?.toLocaleString() || "-"}
        </MutedText>
      </section>

      <section>
        <h2>Entry details</h2>
        <form action={updateEntry.bind(null, entry.id)}>
          <label>
            Title
            <input name="title" defaultValue={entry.title || ""} />
          </label>
          <label>
            Body
            <textarea name="body" defaultValue={entry.body} />
          </label>
          <button type="submit">Save entry</button>
        </form>
      </section>

      <section>
        <h2>Text diff</h2>
        {!entry.beforeSnapshot || !entry.afterSnapshot ? (
          <MutedText>Both snapshots are required to show a diff.</MutedText>
        ) : (
          <pre className="diff">
            <code>
              {diff.map((line, index) => (
                <span
                  key={`${line.type}-${index}`}
                  className={line.type === "same" ? "" : line.type}
                >
                  {line.type === "add"
                    ? "+ "
                    : line.type === "remove"
                    ? "- "
                    : "  "}
                  {line.line}
                  {"\n"}
                </span>
              ))}
            </code>
          </pre>
        )}
      </section>
    </>
  );
}
