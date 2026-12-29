import { journalSchema, Journal } from "./journal";
import { starter } from "./starter";
import { database } from "./database";
import { RequestError } from "./server";

export async function readJournal(userId: string) {
  const {
    rows: [row],
  } = await database().query(
    "SELECT revision, data FROM journals WHERE user_id=$1",
    [userId],
  );
  return row
    ? {
        revision: row.revision as number,
        journal: journalSchema.parse(row.data),
      }
    : { revision: 0, journal: starter };
}
export async function writeJournal(
  userId: string,
  revision: number,
  journal: Journal,
) {
  const data = JSON.stringify(journal);
  const result =
    revision === 0
      ? await database().query(
          "INSERT INTO journals (user_id,data) VALUES ($1,$2) ON CONFLICT DO NOTHING RETURNING revision",
          [userId, data],
        )
      : await database().query(
          "UPDATE journals SET data=$2, revision=revision+1, updated_at=now() WHERE user_id=$1 AND revision=$3 RETURNING revision",
          [userId, data, revision],
        );
  if (!result.rowCount)
    throw new RequestError(
      "Your journal changed on another device or tab. Copy your edits, then refresh before saving.",
      409,
    );
  return { revision: result.rows[0].revision as number };
}
