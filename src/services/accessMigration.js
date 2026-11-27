async function ejecutarLimpiezaDeAccesos(storage, {
  claveVersion,
  version,
  clavesAcceso,
  forzar = false,
}) {
  if (!forzar) {
    const lectura = typeof storage.getItemResult === 'function'
      ? await storage.getItemResult(claveVersion)
      : { exito: true, valor: await storage.getItem(claveVersion) };
    if (!lectura.exito) {
      return {
        exito: false,
        limpiezaRealizada: false,
        mensaje: 'No se pudo verificar la versión de accesos. Reintenta para continuar.',
      };
    }
    if (lectura.valor === String(version)) return { exito: true, limpiezaRealizada: false };
  } else {
    const marcadorRetirado = await storage.multiRemove([claveVersion]);
    if (marcadorRetirado !== true) {
      return {
        exito: false,
        limpiezaRealizada: false,
        limpiezaPendiente: false,
        mensaje: 'No se pudo preparar el restablecimiento. Las cuentas no se modificaron.',
      };
    }
  }

  const eliminados = await storage.multiRemove(clavesAcceso);
  if (eliminados !== true) {
    return {
      exito: false,
      limpiezaRealizada: false,
      limpiezaPendiente: true,
      mensaje: 'No se pudieron eliminar los accesos guardados. Reintenta para continuar.',
    };
  }

  const versionGuardada = await storage.setItem(claveVersion, String(version));
  if (versionGuardada !== true) {
    return {
      exito: false,
      limpiezaRealizada: true,
      limpiezaPendiente: true,
      mensaje: 'Se eliminaron los accesos, pero no se pudo guardar la versión. Reintenta para continuar.',
    };
  }

  return { exito: true, limpiezaRealizada: true, limpiezaPendiente: false };
}

module.exports = { ejecutarLimpiezaDeAccesos };
