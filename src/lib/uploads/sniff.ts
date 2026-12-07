/** Minimal magic-byte sniffing for admin asset uploads. */

export type SniffedKind = "jpeg" | "png" | "gif" | "webp" | "pdf" | "ico" | null;

export function sniffMagicBytes(buffer: Buffer): SniffedKind {
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return "jpeg";
  }
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return "png";
  }
  if (
    buffer.length >= 6 &&
    buffer[0] === 0x47 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x38 &&
    (buffer[4] === 0x39 || buffer[4] === 0x37) &&
    buffer[5] === 0x61
  ) {
    return "gif";
  }
  if (
    buffer.length >= 12 &&
    buffer.toString("ascii", 0, 4) === "RIFF" &&
    buffer.toString("ascii", 8, 12) === "WEBP"
  ) {
    return "webp";
  }
  if (buffer.length >= 5 && buffer.toString("ascii", 0, 5) === "%PDF-") {
    return "pdf";
  }
  // ICO: little-endian reserved=0, type=1, count>=1
  if (
    buffer.length >= 6 &&
    buffer[0] === 0x00 &&
    buffer[1] === 0x00 &&
    buffer[2] === 0x01 &&
    buffer[3] === 0x00 &&
    buffer[4] >= 1
  ) {
    return "ico";
  }
  return null;
}

export function contentTypeForSniff(kind: SniffedKind): string | null {
  switch (kind) {
    case "jpeg":
      return "image/jpeg";
    case "png":
      return "image/png";
    case "gif":
      return "image/gif";
    case "webp":
      return "image/webp";
    case "pdf":
      return "application/pdf";
    case "ico":
      return "image/x-icon";
    default:
      return null;
  }
}

export function extensionForSniff(kind: SniffedKind): string | null {
  switch (kind) {
    case "jpeg":
      return "jpg";
    case "png":
      return "png";
    case "gif":
      return "gif";
    case "webp":
      return "webp";
    case "pdf":
      return "pdf";
    case "ico":
      return "ico";
    default:
      return null;
  }
}
