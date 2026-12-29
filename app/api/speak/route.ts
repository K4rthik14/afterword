import { z } from "zod";
import { languageCode } from "@/lib/journal";
import { body, handle, sarvam } from "@/lib/server";
export async function POST(req: Request) {
  return handle(async () => {
    const input = await body(
      req,
      z.object({
        text: z.string().trim().min(1).max(500),
        language_code: languageCode,
      }),
    );
    const result = z
      .object({ audios: z.array(z.string().base64().min(1)).min(1) })
      .parse(
        await sarvam("/text-to-speech", {
          ...input,
          model: "bulbul:v3",
          speaker: "shubh",
          output_audio_codec: "wav",
        }),
      );
    return { audio: result.audios[0] };
  });
}
