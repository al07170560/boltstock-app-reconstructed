import AsyncStorage from '@react-native-async-storage/async-storage';

// Servicio seguro de almacenamiento local con manejo de errores y fallback
export const storage = {
  getItem: async (key) => {
    try {
      return await AsyncStorage.getItem(key);
    } catch (error) {
      console.warn(`[Storage] Error al leer la clave ${key}:`, error);
      return null;
    }
  },

  getItemResult: async (key) => {
    try {
      return { exito: true, valor: await AsyncStorage.getItem(key) };
    } catch (error) {
      console.warn(`[Storage] Error al leer la clave ${key}:`, error);
      return { exito: false, valor: null };
    }
  },

  setItem: async (key, value) => {
    try {
      await AsyncStorage.setItem(key, value);
      return true;
    } catch (error) {
      console.warn(`[Storage] Error al escribir la clave ${key}:`, error);
      return false;
    }
  },

  multiGet: async (keys) => {
    try {
      return await AsyncStorage.multiGet(keys);
    } catch (error) {
      console.warn('[Storage] Error en multiGet:', error);
      return keys.map((k) => [k, null]);
    }
  },

  multiRemove: async (keys) => {
    try {
      await AsyncStorage.multiRemove(keys);
      return true;
    } catch (error) {
      console.warn('[Storage] Error en multiRemove:', error);
      return false;
    }
  },
};
