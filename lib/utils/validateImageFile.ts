type ImageValidation = { ok: true; extension: "jpg" | "png" | "webp" } | { ok: false };

// Check the declared content type against the actual file header before upload.
export async function validateImageFile(file: File | null | undefined, maxBytes = 5 * 1024 * 1024): Promise<ImageValidation> {
  if (!file || file.size <= 0 || file.size > maxBytes) return { ok: false };
  try {
    const bytes = new Uint8Array(await file.slice(0, 16).arrayBuffer());
    const matches = (signature: number[], offset = 0) => signature.every((byte, i) => bytes[offset + i] === byte);
    if (file.type === "image/jpeg" && matches([255, 216, 255])) return { ok: true, extension: "jpg" };
    if (file.type === "image/png" && matches([137, 80, 78, 71, 13, 10, 26, 10])) return { ok: true, extension: "png" };
    if (file.type === "image/webp" && matches([82, 73, 70, 70]) && matches([87, 69, 66, 80], 8) &&
        (matches([86, 80, 56, 32], 12) || matches([86, 80, 56, 76], 12) || matches([86, 80, 56, 88], 12))) return { ok: true, extension: "webp" };
    return { ok: false };
  } catch {
    return { ok: false };
  }
}
