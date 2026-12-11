import { describe, expect, it } from "vite-plus/test";

import { withoutStatedLength } from "@/features/music/utils/stated-length";
import { bytesOf, SONG_LENGTH, soundFile } from "@/features/music/utils/test-sound-file";

// Sound well past the part read for the header, so the rest of the file is seen to come along
const sound = new Uint8Array(100_000).fill(7);

describe("withoutStatedLength", () => {
  it("clears the length a fragmented sound file states, so Apple's player adds it up from the sound", async () => {
    const file = new Blob([soundFile({ length: SONG_LENGTH }), sound], { type: "audio/mp4" });

    const fixed = await withoutStatedLength(file);

    expect(await bytesOf(fixed)).toEqual(
      await bytesOf(new Blob([soundFile({ length: 0 }), sound])),
    );
    expect(fixed.type).toBe("audio/mp4");
  });

  it("clears 64-bit lengths too", async () => {
    const file = soundFile({ length: SONG_LENGTH, version: 1 });

    const fixed = await withoutStatedLength(file);

    expect(await bytesOf(fixed)).toEqual(await bytesOf(soundFile({ length: 0, version: 1 })));
  });

  it("leaves a plain MP4 as it is: there, no length means no sound", async () => {
    const file = soundFile({ length: SONG_LENGTH, fragmented: false });

    expect(await withoutStatedLength(file)).toBe(file);
  });

  it("leaves a file it cannot read as it is", async () => {
    const cut = (await soundFile({ length: SONG_LENGTH }).arrayBuffer()).slice(0, 60);

    for (const file of [new Blob(["no sound file"]), new Blob([cut]), new Blob()])
      expect(await withoutStatedLength(file)).toBe(file);
  });
});
