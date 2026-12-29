import { z } from "zod";
import { authorize } from "@/lib/access";
import { writeJournal } from "@/lib/cloud";
import { journalSchema } from "@/lib/journal";
import { body, handle, RequestError } from "@/lib/server";

const input = z.strictObject({
  readerId: z.string(),
  revision: z.number().int().nonnegative(),
  journal: journalSchema,
});
export async function POST(request: Request) {
  return handle(async () => {
    const user = await authorize(request);
    if (!user) throw new RequestError("Please sign in.", 401);
    const { readerId, revision, journal } = await body(request, input, 3000000);
    // An old tab must never write its previous reader's data into a new session.
    if (readerId !== user.id)
      throw new RequestError(
        "The signed-in account changed. Reload your bookshelf.",
        403,
      );
    return writeJournal(user.id, revision, journal);
  });
}
