import React, { useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  TextInput,
  ScrollView,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { COLORS } from '../constants/colors';
import { useApp } from '../context/AppContext';

export default function SupervisorScreen({ navigation }) {
  const { adminCreds, validarCredencialesAdmin, estaAutenticado } = useApp();
  const [usuario, setUsuario] = useState('');
  const [clave, setClave] = useState('');
  const [claveVisible, setClaveVisible] = useState(false);
  const [error, setError] = useState('');
  const [intentos, setIntentos] = useState(0);

  const handleRegresar = () => {
    setError('');
    setUsuario('');
    setClave('');
    if (estaAutenticado) {
      if (navigation.canGoBack()) {
        navigation.goBack();
      } else {
        navigation.navigate('AppTabs');
      }
    } else {
      navigation.navigate('Login');
    }
  };

  const handleValidar = () => {
    if (!usuario.trim() || !clave.trim()) {
      setError('Completa los dos campos para continuar.');
      return;
    }

    if (validarCredencialesAdmin(usuario, clave)) {
      setError('');
      setIntentos(0);
      navigation.navigate('CambiarPIN');
    } else {
      const nuevosIntentos = intentos + 1;
      setIntentos(nuevosIntentos);
      if (nuevosIntentos >= 3) {
        Alert.alert(
          'Acceso Bloqueado',
          'Has superado el número de intentos permitidos. Regresa e inténtalo más tarde.',
          [{ text: 'Regresar', onPress: handleRegresar }]
        );
        setIntentos(0);
        setUsuario('');
        setClave('');
        return;
      }
      setError(`Credenciales incorrectas. Intento ${nuevosIntentos} de 3.`);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar style="dark" />

      {/* Cabecera con botón de regreso */}
      <View style={styles.topBar}>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={handleRegresar}
          activeOpacity={0.7}
        >
          <Text style={styles.backBtnText}>← Regresar</Text>
        </TouchableOpacity>
        <Text style={styles.topTitle}>Acceso de Supervisor</Text>
        <View style={{ width: 80 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>

        {/* Icono y descripción */}
        <View style={styles.hero}>
          <View style={styles.shieldCircle}>
            <Text style={styles.shieldEmoji}>🛡️</Text>
          </View>
          <Text style={styles.heroTitle}>Autenticación de Administrador</Text>
          <Text style={styles.heroSub}>
            Este acceso está restringido al personal de supervisión. Ingresa tus credenciales para acceder al panel de seguridad.
          </Text>
        </View>

        {/* Formulario */}
        <View style={styles.formCard}>

          {/* Usuario */}
          <Text style={styles.inputLabel}>USUARIO ADMINISTRADOR</Text>
          <View style={styles.inputWrapper}>
            <Text style={styles.inputIcon}>👤</Text>
            <TextInput
              style={styles.textInput}
              placeholder="Nombre de usuario"
              placeholderTextColor="#94A3B8"
              value={usuario}
              onChangeText={(t) => { setUsuario(t); setError(''); }}
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="next"
            />
          </View>

          {/* Contraseña */}
          <Text style={styles.inputLabel}>CONTRASEÑA</Text>
          <View style={styles.inputWrapper}>
            <Text style={styles.inputIcon}>🔑</Text>
            <TextInput
              style={[styles.textInput, { flex: 1 }]}
              placeholder="Contraseña de supervisor"
              placeholderTextColor="#94A3B8"
              value={clave}
              onChangeText={(t) => { setClave(t); setError(''); }}
              secureTextEntry={!claveVisible}
              autoCapitalize="none"
              returnKeyType="done"
              onSubmitEditing={handleValidar}
            />
            <TouchableOpacity onPress={() => setClaveVisible(!claveVisible)} style={styles.eyeBtn}>
              <Text style={styles.eyeText}>{claveVisible ? '🙈' : '👁️'}</Text>
            </TouchableOpacity>
          </View>

          {/* Error */}
          {error ? (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>⚠️ {error}</Text>
            </View>
          ) : null}

          {/* Info de credenciales predeterminadas */}
          <View style={styles.defaultInfoBox}>
            <Text style={styles.defaultInfoTitle}>💡 Credenciales predeterminadas de fábrica:</Text>
            <Text style={styles.defaultInfoText}>
              Usuario: <Text style={styles.defaultInfoCode}>{adminCreds.usuario}</Text>{'   '}
              Contraseña: <Text style={styles.defaultInfoCode}>{adminCreds.clave}</Text>
            </Text>
          </View>

          {/* Botón de acceso */}
          <TouchableOpacity
            style={styles.btnAccess}
            onPress={handleValidar}
            activeOpacity={0.85}
          >
            <Text style={styles.btnAccessText}>Validar y Acceder al Panel →</Text>
          </TouchableOpacity>
        </View>

        {/* Regreso al Login o pantalla anterior */}
        <TouchableOpacity
          style={styles.cancelLink}
          onPress={handleRegresar}
          activeOpacity={0.7}
        >
          <Text style={styles.cancelLinkText}>
            {estaAutenticado ? '← Cancelar y volver' : '← Cancelar y volver al Login'}
          </Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F8FAFC' },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  backBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: '#F1F5F9',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    width: 100,
    alignItems: 'center',
  },
  backBtnText: { fontSize: 12, fontWeight: 'bold', color: '#475569' },
  topTitle: { fontSize: 16, fontWeight: 'bold', color: '#0F172A' },
  scroll: { flexGrow: 1, padding: 20, paddingBottom: 40 },
  hero: { alignItems: 'center', marginBottom: 24 },
  shieldCircle: {
    width: 72, height: 72, borderRadius: 36,
    backgroundColor: '#EFF6FF', borderWidth: 2, borderColor: '#BFDBFE',
    alignItems: 'center', justifyContent: 'center', marginBottom: 14,
  },
  shieldEmoji: { fontSize: 34 },
  heroTitle: { fontSize: 20, fontWeight: '900', color: '#0F172A', textAlign: 'center' },
  heroSub: { fontSize: 12, color: '#64748B', textAlign: 'center', marginTop: 6, lineHeight: 18 },
  formCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
    marginBottom: 16,
  },
  inputLabel: {
    fontSize: 11, fontWeight: 'bold', color: '#475569',
    letterSpacing: 0.6, marginTop: 14, marginBottom: 6,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    backgroundColor: '#F8FAFC',
    paddingHorizontal: 10,
  },
  inputIcon: { fontSize: 16, marginRight: 8 },
  textInput: {
    flex: 1,
    paddingVertical: 12,
    fontSize: 15,
    color: '#0F172A',
  },
  eyeBtn: { padding: 6 },
  eyeText: { fontSize: 18 },
  errorBox: {
    backgroundColor: '#FEF2F2',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FECACA',
    padding: 10,
    marginTop: 12,
  },
  errorText: { fontSize: 12, fontWeight: 'bold', color: '#DC2626' },
  defaultInfoBox: {
    backgroundColor: '#F0F9FF',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#BAE6FD',
    padding: 12,
    marginTop: 16,
    marginBottom: 4,
  },
  defaultInfoTitle: { fontSize: 11, fontWeight: 'bold', color: '#0369A1', marginBottom: 4 },
  defaultInfoText: { fontSize: 12, color: '#0C4A6E' },
  defaultInfoCode: { fontWeight: 'bold', fontFamily: 'monospace' },
  btnAccess: {
    backgroundColor: COLORS.primary,
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 16,
  },
  btnAccessText: { color: '#FFFFFF', fontSize: 15, fontWeight: 'bold' },
  cancelLink: { alignItems: 'center', paddingVertical: 12 },
  cancelLinkText: { fontSize: 13, color: '#64748B', fontWeight: '600' },
});
