import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import MutedText from "@/components/MutedText";
import Pagination from "@/components/Pagination";
import { getPageParam, getStringParam } from "@/lib/search-params";

async function createPage(projectId: string, formData: FormData) {
  "use server";
  const name = String(formData.get("name") || "").trim();
  const url = String(formData.get("url") || "").trim();
  const requestedBy = String(formData.get("requestedBy") || "").trim();
  const changedBy = String(formData.get("changedBy") || "").trim();

  if (!name || !url) return;

  await prisma.page.create({
    data: {
      projectId,
      name,
      url,
      requestedBy: requestedBy || null,
      changedBy: changedBy || null,
    },
  });

  revalidatePath(`/projects/${projectId}`);
}

async function deletePage(projectId: string, formData: FormData) {
  "use server";
  const pageId = String(formData.get("pageId") || "");
  if (!pageId) return;

  await prisma.page.delete({ where: { id: pageId } });
  revalidatePath(`/projects/${projectId}`);
}

export default async function ProjectDetailPage({
  params,
  searchParams,
}: {
  params: { projectId: string };
  searchParams: Record<string, string | string[] | undefined>;
}) {
  const project = await prisma.project.findUnique({
    where: { id: params.projectId },
  });

  if (!project) {
    return (
      <section>
        <h1>Project not found</h1>
        <a href="/projects">Back to projects</a>
      </section>
    );
  }

  const query = getStringParam(searchParams.q).trim();
  const pageParam = getPageParam(searchParams.page);
  const PAGE_SIZE = 10;

  const where = {
    projectId: project.id,
    ...(query
      ? {
          OR: [
            { name: { contains: query, mode: "insensitive" } },
            { url: { contains: query, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const total = await prisma.page.count({ where });
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const currentPage = Math.min(pageParam, totalPages);

  const pages = await prisma.page.findMany({
    where,
    orderBy: { createdAt: "desc" },
    skip: (currentPage - 1) * PAGE_SIZE,
    take: PAGE_SIZE,
  });

  return (
    <>
      <section>
        <h1>{project.name}</h1>
        <MutedText>Base URL: {project.baseUrl || "-"}</MutedText>
        <form action={createPage.bind(null, project.id)}>
          <label>
            Page name
            <input name="name" placeholder="Homepage" required />
          </label>
          <label>
            URL
            <input name="url" placeholder="/" required />
          </label>
          <label>
            Requested by (optional)
            <input name="requestedBy" placeholder="Product" />
          </label>
          <label>
            Changed by (optional)
            <input name="changedBy" placeholder="Marketing" />
          </label>
          <button type="submit">Add page</button>
        </form>
      </section>

      <section>
        <h2>Pages</h2>
        <form className="search" method="get">
          <label>
            Search
            <input name="q" placeholder="Name or URL" defaultValue={query} />
          </label>
          <button className="secondary" type="submit">
            Search
          </button>
          <a href={`/projects/${project.id}`}>Clear</a>
        </form>
        {pages.length === 0 ? (
          <MutedText>{query ? "No matching pages." : "No pages yet."}</MutedText>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>Name</th>
                <th>URL</th>
                <th>Status</th>
                <th>Last checked</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {pages.map((page) => (
                <tr key={page.id}>
                  <td>
                    <a href={`/pages/${page.id}`}>{page.name}</a>
                  </td>
                  <td>{page.url}</td>
                  <td>{page.isPaused ? "Paused" : "Active"}</td>
                  <td>
                    {page.lastCheckedAt
                      ? new Date(page.lastCheckedAt).toLocaleString()
                      : "-"}
                  </td>
                  <td>
                    <form action={deletePage.bind(null, project.id)}>
                      <input type="hidden" name="pageId" value={page.id} />
                      <button className="danger" type="submit">
                        Delete
                      </button>
                    </form>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <Pagination
          page={currentPage}
          totalPages={totalPages}
          basePath={`/projects/${project.id}`}
          query={{ q: query || undefined }}
        />
      </section>
    </>
  );
}
