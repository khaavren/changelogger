type PaginationProps = {
  page: number;
  totalPages: number;
  basePath: string;
  paramKey?: string;
  query?: Record<string, string | undefined>;
};

function buildUrl({
  basePath,
  page,
  paramKey,
  query,
}: {
  basePath: string;
  page: number;
  paramKey: string;
  query?: Record<string, string | undefined>;
}) {
  const params = new URLSearchParams();
  if (query) {
    Object.entries(query).forEach(([key, value]) => {
      if (value) params.set(key, value);
    });
  }

  if (page > 1) {
    params.set(paramKey, String(page));
  } else {
    params.delete(paramKey);
  }

  const queryString = params.toString();
  return queryString ? `${basePath}?${queryString}` : basePath;
}

export default function Pagination({
  page,
  totalPages,
  basePath,
  paramKey = "page",
  query,
}: PaginationProps) {
  if (totalPages <= 1) return null;

  const prevPage = Math.max(1, page - 1);
  const nextPage = Math.min(totalPages, page + 1);

  return (
    <div className="pagination">
      <a
        href={buildUrl({ basePath, page: prevPage, paramKey, query })}
        aria-disabled={page <= 1}
      >
        Previous
      </a>
      <span>
        Page {page} of {totalPages}
      </span>
      <a
        href={buildUrl({ basePath, page: nextPage, paramKey, query })}
        aria-disabled={page >= totalPages}
      >
        Next
      </a>
    </div>
  );
}
