// Compartir desde la app instalable con el menú del teléfono (WhatsApp,
// correo, guardar en Archivos…). Solo se usa dentro de la app: en la web se
// imprime o se descarga como siempre.
export async function compartirEnlace(titulo: string, texto: string, url: string) {
  const { Share } = await import("@capacitor/share");
  await Share.share({ title: titulo, text: texto, url, dialogTitle: titulo });
}

export async function compartirArchivo(nombre: string, contenido: string, titulo: string) {
  const [{ Filesystem, Directory, Encoding }, { Share }] = await Promise.all([import("@capacitor/filesystem"), import("@capacitor/share")]);
  const { uri } = await Filesystem.writeFile({ path: nombre, data: contenido, directory: Directory.Cache, encoding: Encoding.UTF8 });
  await Share.share({ title: titulo, files: [uri], dialogTitle: titulo });
}
