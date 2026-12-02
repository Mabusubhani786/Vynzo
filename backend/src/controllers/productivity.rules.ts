import { AppError } from "@/shared/errors/index.ts";

export const maxAttachmentBytes = 2 * 1024 * 1024;
export const maxAttachmentEncodingLength = 4 * Math.ceil(maxAttachmentBytes / 3);

const fileFormats = {
  pdf: { type: "application/pdf", signature: Buffer.from("%PDF-") },
  png: { type: "image/png", signature: Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]) },
  jpg: { type: "image/jpeg", signature: Buffer.from([255, 216, 255]) },
  jpeg: { type: "image/jpeg", signature: Buffer.from([255, 216, 255]) },
} as const;

export const decodeAttachment = ({ name, content_type, data }: {
  name: string;
  content_type: string;
  data: string;
}) => {
  const extension = name.split(".").at(-1)?.toLowerCase();
  const format = extension && Object.hasOwn(fileFormats, extension)
    ? fileFormats[extension as keyof typeof fileFormats]
    : undefined;

  if (!format || name.length > 180 || !name.includes(".") || /[\/\\\x00-\x1f\x7f]/.test(name) ||
      content_type !== format.type || data.length > maxAttachmentEncodingLength) {
    throw new AppError(422, "validation_error", "Use a PDF, PNG, or JPEG file up to 2 MB");
  }

  const bytes = Buffer.from(data, "base64");
  if (bytes.length > maxAttachmentBytes || bytes.toString("base64") !== data ||
      !bytes.subarray(0, format.signature.length).equals(format.signature)) {
    throw new AppError(422, "validation_error", "The file contents do not match the selected format");
  }
  return { bytes, contentType: format.type };
};

export const findMentionIds = (content: string): string[] =>
  [...new Set(Array.from(content.matchAll(/@\[[a-zA-Z0-9_-]{1,100}\]/g), ([token]) =>
    token.slice(2, -1),
  ))].slice(0, 20);
