/**
 * Förminskar en bild i webbläsaren innan den skickas: längsta sidan blir högst `maxSide`, och resultatet
 * är en JPEG. En bild från mobilens kamera går då från flera megabyte till ett par hundra kilobyte.
 * Bildens rotation följer med (`imageOrientation`). Kastar om filen inte är en bild som webbläsaren kan läsa.
 */
export async function compressImage(file: Blob, maxSide: number, quality = 0.8): Promise<Blob> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("toBlob"))), "image/jpeg", quality));
}
