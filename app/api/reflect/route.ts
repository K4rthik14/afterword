import { authorize, chargeUsage } from "@/lib/access";
import { z } from "zod";
import { body, handle, parse, sarvam, RequestError } from "@/lib/server";
import {
  completion,
  reflectionInput,
  resolveOutput,
  sentences,
} from "@/lib/reflection";
export async function POST(req: Request) {
  return handle(async () => {
    const user = await authorize(req);
    const input = await body(req, reflectionInput);
    const source = sentences(input.passages);
    if (source.length > 1500)
      throw new RequestError("Please use fewer sentences.");
    if (user) await chargeUsage(user.id);
    const response = await sarvam(
      "/v2/chat/completions",
      completion(input, source),
    );
    const { choices } = z
      .object({
        choices: z
          .array(z.object({ message: z.object({ content: z.string() }) }))
          .min(1),
      })
      .parse(response);
    return resolveOutput(input.task, source, parse(choices[0].message.content));
  });
}
