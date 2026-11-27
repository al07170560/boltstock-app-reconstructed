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

  setItem: async (key, value) => {
    try {
      await AsyncStorage.setItem(key, value);
    } catch (error) {
      console.warn(`[Storage] Error al escribir la clave ${key}:`, error);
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
    } catch (error) {
      console.warn('[Storage] Error en multiRemove:', error);
    }
  },
};
