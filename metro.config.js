const fs = require('fs');
const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

// En Windows + OneDrive (Files On-Demand), los archivos/carpetas sincronizados pueden
// reportar isSymbolicLink() = true por su reparse point y fallar con EINVAL en readlink.
// Este ajuste consulta statSync para preservar correctamente si es archivo o directorio.
if (process.platform === 'win32') {
  const origLstat = fs.lstat.bind(fs);
  const origLstatSync = fs.lstatSync.bind(fs);
  const origStatSync = fs.statSync.bind(fs);
  const origReadlinkSync = fs.readlinkSync.bind(fs);
  const origReaddir = fs.readdir.bind(fs);
  const origReaddirSync = fs.readdirSync.bind(fs);
  const origPromisesLstat = fs.promises.lstat.bind(fs.promises);
  const origPromisesReaddir = fs.promises.readdir.bind(fs.promises);

  const isOneDrivePlaceholder = (targetPath) => {
    try {
      origReadlinkSync(targetPath);
      return false;
    } catch (err) {
      return err && err.code === 'EINVAL';
    }
  };

  const patchDirentOrStat = (item, targetPath) => {
    if (!item || typeof item.isSymbolicLink !== 'function' || !item.isSymbolicLink()) {
      return item;
    }
    if (!isOneDrivePlaceholder(targetPath)) {
      return item;
    }
    try {
      const realStat = origStatSync(targetPath);
      const isDir = realStat.isDirectory();
      const isFile = realStat.isFile();
      item.isSymbolicLink = () => false;
      item.isDirectory = () => isDir;
      item.isFile = () => isFile;
    } catch {
      item.isSymbolicLink = () => false;
    }
    return item;
  };

  fs.lstat = (targetPath, optionsOrCb, maybeCb) => {
    const cb = typeof optionsOrCb === 'function' ? optionsOrCb : maybeCb;
    const opts = typeof optionsOrCb === 'function' ? undefined : optionsOrCb;
    const wrappedCb = (err, stat) => {
      if (err) return cb(err);
      return cb(null, patchDirentOrStat(stat, targetPath));
    };
    return opts !== undefined
      ? origLstat(targetPath, opts, wrappedCb)
      : origLstat(targetPath, wrappedCb);
  };

  fs.lstatSync = (targetPath, options) => {
    const stat = origLstatSync(targetPath, options);
    return patchDirentOrStat(stat, targetPath);
  };

  fs.readdir = (dirPath, optionsOrCb, maybeCb) => {
    const cb = typeof optionsOrCb === 'function' ? optionsOrCb : maybeCb;
    const opts = typeof optionsOrCb === 'function' ? undefined : optionsOrCb;
    const wrappedCb = (err, entries) => {
      if (err) return cb(err);
      if (opts && typeof opts === 'object' && opts.withFileTypes && Array.isArray(entries)) {
        for (const entry of entries) {
          patchDirentOrStat(entry, path.join(String(dirPath), entry.name));
        }
      }
      return cb(null, entries);
    };
    return opts !== undefined
      ? origReaddir(dirPath, opts, wrappedCb)
      : origReaddir(dirPath, wrappedCb);
  };

  fs.readdirSync = (dirPath, options) => {
    const entries = origReaddirSync(dirPath, options);
    if (options && typeof options === 'object' && options.withFileTypes && Array.isArray(entries)) {
      for (const entry of entries) {
        patchDirentOrStat(entry, path.join(String(dirPath), entry.name));
      }
    }
    return entries;
  };

  fs.promises.lstat = async (targetPath, options) => {
    const stat = await origPromisesLstat(targetPath, options);
    return patchDirentOrStat(stat, targetPath);
  };

  fs.promises.readdir = async (dirPath, options) => {
    const entries = await origPromisesReaddir(dirPath, options);
    if (options && typeof options === 'object' && options.withFileTypes && Array.isArray(entries)) {
      for (const entry of entries) {
        patchDirentOrStat(entry, path.join(String(dirPath), entry.name));
      }
    }
    return entries;
  };
}

const config = getDefaultConfig(__dirname);

module.exports = config;
