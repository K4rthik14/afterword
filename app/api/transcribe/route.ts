import { authorize, chargeUsage } from "@/lib/access";
import { z } from "zod";
import { language } from "@/lib/journal";
import { handle, RequestError, sarvam } from "@/lib/server";
const types: Record<string, string> = {
  "audio/webm": "webm",
  "audio/ogg": "ogg",
  "audio/mp4": "mp4",
  "audio/wav": "wav",
};
export async function POST(req: Request) {
  return handle(async () => {
    const user = await authorize(req);
    const form = await req.formData().catch(() => null);
    const file = form?.get("file");
    const code = language.safeParse(form?.get("language")).data;
    if (!(file instanceof File) || !file.size || !code)
      throw new RequestError("Choose a language and record a clip.");
    if (file.size > 4000000)
      throw new RequestError(
        "This clip is too large. Try a shorter recording.",
        413,
      );
    const type = file.type.split(";")[0];
    if (!Object.hasOwn(types, type))
      throw new RequestError("Unsupported audio format.");
    if (user) await chargeUsage(user.id);
    const data = new FormData();
    data.set("file", file.slice(0, file.size, type), "clip." + types[type]);
    data.set("model", "saaras:v4");
    data.set("mode", "transcribe");
    data.set("language_code", code);
    const output = z
      .object({
        transcript: z.string().trim(),
        language_code: z.string().nullable(),
      })
      .parse(await sarvam("/speech-to-text", data));
    if (!output.transcript)
      throw new RequestError(
        "No speech detected. Try again closer to your microphone.",
      );
    return output;
  });
}
