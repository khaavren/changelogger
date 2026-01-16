import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import MutedText from "@/components/MutedText";
import Pagination from "@/components/Pagination";
import { getPageParam, getStringParam } from "@/lib/search-params";

async function createProject(formData: FormData) {
  "use server";
  const name = String(formData.get("name") || "").trim();
  const baseUrl = String(formData.get("baseUrl") || "").trim();
  if (!name) return;

  await prisma.project.create({
    data: {
      name,
      baseUrl: baseUrl || null,
    },
  });

  revalidatePath("/projects");
}

async function deleteProject(formData: FormData) {
  "use server";
  const projectId = String(formData.get("projectId") || "");
  if (!projectId) return;

  await prisma.project.delete({ where: { id: projectId } });
  revalidatePath("/projects");
}

export default async function ProjectsPage({
  searchParams,
}: {
  searchParams: Record<string, string | string[] | undefined>;
}) {
  const query = getStringParam(searchParams.q).trim();
  const pageParam = getPageParam(searchParams.page);
  const PAGE_SIZE = 10;

  const where = query
    ? {
        OR: [
          { name: { contains: query, mode: "insensitive" } },
          { baseUrl: { contains: query, mode: "insensitive" } },
        ],
      }
    : {};

  const total = await prisma.project.count({ where });
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const currentPage = Math.min(pageParam, totalPages);

  const projects = await prisma.project.findMany({
    where,
    orderBy: { createdAt: "desc" },
    include: { _count: { select: { pages: true } } },
    skip: (currentPage - 1) * PAGE_SIZE,
    take: PAGE_SIZE,
  });

  return (
    <>
      <section>
        <h1>Projects</h1>
        <MutedText>Track collections of pages under a common base URL.</MutedText>
        <form action={createProject}>
          <label>
            Project name
            <input name="name" placeholder="Marketing site" required />
          </label>
          <label>
            Base URL (optional)
            <input name="baseUrl" placeholder="https://example.com" />
          </label>
          <button type="submit">Create project</button>
        </form>
      </section>

      <section>
        <h2>Existing projects</h2>
        <form className="search" method="get">
          <label>
            Search
            <input name="q" placeholder="Name or base URL" defaultValue={query} />
          </label>
          <button className="secondary" type="submit">
            Search
          </button>
          <a href="/projects">Clear</a>
        </form>
        {projects.length === 0 ? (
          <MutedText>
            {query ? "No matching projects." : "No projects yet."}
          </MutedText>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Base URL</th>
                <th>Pages</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {projects.map((project) => (
                <tr key={project.id}>
                  <td>
                    <a href={`/projects/${project.id}`}>{project.name}</a>
                  </td>
                  <td>{project.baseUrl || "-"}</td>
                  <td>{project._count.pages}</td>
                  <td>
                    <form action={deleteProject}>
                      <input type="hidden" name="projectId" value={project.id} />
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
          basePath="/projects"
          query={{ q: query || undefined }}
        />
      </section>
    </>
  );
}
