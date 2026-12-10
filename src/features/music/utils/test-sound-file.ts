// The start of a sound file as YouTube sends it (ADR 0028), for tests: MP4 boxes, big-endian

const words = (...values: number[]) => {
  const bytes = new Uint8Array(values.length * 4);
  const view = new DataView(bytes.buffer);
  values.forEach((value, index) => {
    view.setUint32(index * 4, value);
  });
  return bytes;
};

const box = (type: string, ...body: Uint8Array[]) => {
  const size = body.reduce((sum, part) => sum + part.length, 8);
  const bytes = new Uint8Array(size);
  new DataView(bytes.buffer).setUint32(0, size);
  bytes.set(new TextEncoder().encode(type), 4);
  body.reduce((at, part) => {
    bytes.set(part, at);
    return at + part.length;
  }, 8);
  return bytes;
};

// What a song of 213 s states, at 44 100 a second
export const SONG_LENGTH = 9_397_248;

/** A file's bytes, to compare. */
export const bytesOf = async (file: Blob) => new Uint8Array(await file.arrayBuffer());

type SoundFile = {
  /** What the header says three times (mvhd, tkhd, mdhd), in 1/44100 s */
  length: number;
  /** 1: the header's times and lengths in 64 bits */
  version?: 0 | 1;
  /** false: a plain MP4, without the mvex box that announces fragments */
  fragmented?: boolean;
};

/** A sound file's header and the start of its first fragment. */
export const soundFile = ({ length, version = 0, fragmented = true }: SoundFile) => {
  const wide = (value: number) => (version ? words(0, value) : words(value));
  const head = words(version * 0x1_00_00_00);
  const times = [wide(1), wide(2)];
  const moov = box(
    "moov",
    box("mvhd", head, ...times, words(44_100), wide(length), words(0x1_00_00)),
    ...(fragmented ? [box("mvex", box("trex", words(0, 1)))] : []),
    box(
      "trak",
      box("tkhd", head, ...times, words(1, 0), wide(length), words(0)),
      box("mdia", box("mdhd", head, ...times, words(44_100), wide(length), words(0x55_c4_00_00))),
    ),
  );
  return new Blob([box("ftyp", words(0x64_61_73_68)), moov, box("moof", words(1)), box("mdat")], {
    type: "audio/mp4",
  });
};
