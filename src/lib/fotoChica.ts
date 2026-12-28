// Una foto achicada (lado mayor 1024 px, JPEG; 2048 para leer letra chica) para mandarla a la IA.
export async function fotoChica(file: File, lado = 1024): Promise<{ mime: string; base64: string }> {
  const img = await createImageBitmap(file);
  const k = Math.min(1, lado / Math.max(img.width, img.height));
  const c = document.createElement("canvas");
  c.width = Math.round(img.width * k);
  c.height = Math.round(img.height * k);
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  const url = c.toDataURL("image/jpeg", 0.8);
  return { mime: "image/jpeg", base64: url.slice(url.indexOf(",") + 1) };
}
