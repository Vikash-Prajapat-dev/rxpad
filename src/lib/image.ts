export const MAX_IMAGE_BYTES = 300_000;

const SIGNATURES = [
  { mime: "image/png", magic: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] },
  { mime: "image/jpeg", magic: [0xff, 0xd8, 0xff] },
];

/**
 * Small images are kept in the database as data URLs, so they are part of every
 * backup. The type is read from the file's bytes, not from its name.
 */
export function toImageDataUrl(bytes: Uint8Array): string | null {
  if (bytes.length > MAX_IMAGE_BYTES) return null;
  const match = SIGNATURES.find(({ magic }) => magic.every((byte, i) => bytes[i] === byte));
  return match ? `data:${match.mime};base64,${Buffer.from(bytes).toString("base64")}` : null;
}
