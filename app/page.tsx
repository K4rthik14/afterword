import { headers } from "next/headers";
import { accountMode, reader } from "@/lib/auth";
import { readJournal } from "@/lib/cloud";
import Shelf from "@/components/shelf";
import { SignIn } from "@/components/account";

export default async function Home() {
  const requestHeaders = await headers();
  const mode = accountMode();
  if (mode === "local") return <Shelf />;
  if (mode === "unavailable")
    return (
      <SignIn unavailable="Sign-in isn’t configured on this server. Please check the deployment settings." />
    );
  const result = await openJournal(requestHeaders).catch(() => undefined);
  if (result === undefined)
    return (
      <SignIn unavailable="We couldn’t open your journal. Please try again in a moment." />
    );
  if (!result) return <SignIn />;
  return <Shelf account={result.account} initial={result.stored} />;
}
async function openJournal(requestHeaders: Headers) {
  const account = await reader(requestHeaders);
  if (!account) return null;
  return { account, stored: await readJournal(account.id) };
}
