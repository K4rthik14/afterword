import { authorize } from "@/lib/access";
import { z } from "zod";
import { handle, RequestError } from "@/lib/server";
import { bookInfo } from "@/lib/journal";
const result = z.object({
  key: z.string(),
  title: z.string(),
  author_name: z.array(z.string()).optional(),
  first_publish_year: z.number().optional(),
  cover_i: z.number().optional(),
});
export async function GET(req: Request) {
  return handle(async () => {
    await authorize(req);
    const q = new URL(req.url).searchParams.get("q")?.trim();
    if (!q || q.length > 160)
      throw new RequestError("Enter a title or author.");
    const params = new URLSearchParams({
      q,
      fields: "key,title,author_name,first_publish_year,cover_i",
      limit: "14",
    });
    const res = await fetch("https://openlibrary.org/search.json?" + params, {
      headers: { "User-Agent": "Afterword/1.0 (reading journal)" },
      signal: AbortSignal.timeout(12000),
      next: { revalidate: 3600 },
    });
    if (!res.ok)
      throw new RequestError(
        "Open Library is unavailable. Try adding a book manually.",
        502,
      );
    const { docs } = z
      .object({ docs: z.array(z.unknown()) })
      .parse(await res.json());
    return docs.flatMap((entry) => {
      const item = result.safeParse(entry).data;
      if (!item) return [];
      const info = bookInfo.safeParse({
        id: item.key,
        title: item.title,
        author: item.author_name?.join(", ").slice(0, 500) || "Unknown author",
        year: item.first_publish_year ?? null,
        cover: item.cover_i
          ? "https://covers.openlibrary.org/b/id/" +
            item.cover_i +
            "-L.jpg?default=false"
          : null,
      });
      return info.success ? [info.data] : [];
    });
  });
}
