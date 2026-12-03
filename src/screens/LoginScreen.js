import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { COLORS } from '../constants/colors';
import { useApp } from '../context/AppContext';
import { hayPerfiles } from '../services/supabase/auth';

const MODES = [
  { id: 'worker', label: 'Trabajador' },
  { id: 'staff', label: 'Dueño / Gerente' },
];

const MODO_CONFIGURAR = { id: 'setup', label: 'Crear cuenta' };

const MAX_INTENTOS = 3;
const BLOQUEO_SEGUNDOS = 30;

export default function LoginScreen() {
  const {
    ownerAccountConfigured,
    authMigrationReady,
    authMigrationError,
    reintentarMigracionAccesos,
    iniciarSesionTrabajador,
    iniciarSesionConCredenciales,
    crearCuentaDueño,
    supabaseConfigurado,
    crearCuentaDueñoNube,
    iniciarSesionNubeConCredenciales,
    iniciarSesionTrabajadorConNube,
  } = useApp();
  const [mode, setMode] = useState(ownerAccountConfigured ? 'worker' : 'setup');
  const [nombre, setNombre] = useState('');
  const [email, setEmail] = useState('');
  const [pin, setPin] = useState('');
  const [usuario, setUsuario] = useState('');
  const [clave, setClave] = useState('');
  const [mostrarClave, setMostrarClave] = useState(false);
  const [error, setError] = useState('');
  const [intentosFallidos, setIntentosFallidos] = useState(0);
  const [bloqueoRestante, setBloqueoRestante] = useState(0);
  const [reintentandoMigracion, setReintentandoMigracion] = useState(false);
  const [hayCuentasNube, setHayCuentasNube] = useState(supabaseConfigurado ? null : true);

  useEffect(() => {
    if (!supabaseConfigurado) return undefined;
    let activo = true;
    (async () => {
      try {
        const existen = await hayPerfiles();
        if (!activo) return;
        setHayCuentasNube(existen);
        setMode(existen ? 'worker' : 'setup');
      } catch {
        if (activo) setHayCuentasNube(true);
      }
    })();
    return () => { activo = false; };
  }, [supabaseConfigurado]);

  const mostrarConfigurar = supabaseConfigurado
    ? hayCuentasNube === false
    : !ownerAccountConfigured;

  const modosDisponibles = mostrarConfigurar
    ? [MODO_CONFIGURAR, ...MODES]
    : MODES;

  useEffect(() => {
    if (bloqueoRestante <= 0) return undefined;
    const timer = setInterval(() => {
      setBloqueoRestante((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [bloqueoRestante]);

  const cambiarModo = (nuevoModo) => {
    setMode(nuevoModo);
    setError('');
    setPin('');
    setClave('');
    setMostrarClave(false);
  };

  const reintentarActualizacion = async () => {
    setReintentandoMigracion(true);
    const result = await reintentarMigracionAccesos();
    setReintentandoMigracion(false);
    if (!result.exito) setError(result.mensaje);
  };

  const submit = async () => {
    if (bloqueoRestante > 0) {
      setError(`Demasiados intentos. Espera ${bloqueoRestante} s para volver a intentar.`);
      return;
    }

    if (mode !== 'setup') {
      if (mode === 'staff' && supabaseConfigurado) {
        if (!email.trim()) {
          setError('Ingresa tu correo electrónico.');
          return;
        }
      } else if (!usuario.trim()) {
        setError('Ingresa tu usuario para continuar.');
        return;
      }
      if (mode === 'worker' && !pin.trim()) {
        setError('Ingresa tu PIN personal.');
        return;
      }
      if (mode === 'staff' && !clave.trim()) {
        setError('Ingresa tu contraseña.');
        return;
      }
    } else {
      if (!nombre.trim() || !usuario.trim()) {
        setError('Ingresa tu nombre y un usuario.');
        return;
      }
      if (supabaseConfigurado && !email.trim()) {
        setError('Ingresa tu correo electrónico.');
        return;
      }
    }

    const result = await (mode === 'setup'
      ? (supabaseConfigurado
        ? crearCuentaDueñoNube({ nombre, email, usuario, clave })
        : crearCuentaDueño({ nombre, usuario, clave }))
      : mode === 'worker'
        ? (supabaseConfigurado
          ? iniciarSesionTrabajadorConNube(usuario, pin)
          : iniciarSesionTrabajador(usuario, pin))
        : (supabaseConfigurado
          ? iniciarSesionNubeConCredenciales(email, clave)
          : iniciarSesionConCredenciales(usuario, clave)));

    if (!result.exito) {
      if (mode === 'setup') {
        setError(result.mensaje);
        return;
      }
      const nuevosIntentos = intentosFallidos + 1;
      setPin('');
      setClave('');
      if (nuevosIntentos >= MAX_INTENTOS) {
        setIntentosFallidos(0);
        setBloqueoRestante(BLOQUEO_SEGUNDOS);
        setError(`Acceso bloqueado temporalmente (${BLOQUEO_SEGUNDOS} s) por ${MAX_INTENTOS} intentos fallidos.`);
      } else {
        setIntentosFallidos(nuevosIntentos);
        setError(`${result.mensaje} (Intento ${nuevosIntentos} de ${MAX_INTENTOS})`);
      }
      return;
    }

    setIntentosFallidos(0);
    setBloqueoRestante(0);
    setUsuario('');
    setPin('');
    setClave('');
    setError('');
  };

  const bloqueado = bloqueoRestante > 0;

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar style="dark" />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.brand}>
          <Text style={styles.brandMark}>B</Text>
          <Text style={styles.brandName}>BOLTSTOCK</Text>
          <Text style={styles.subtitle}>Acceso al equipo de planta</Text>
        </View>

        {!authMigrationReady ? (
          <View style={styles.card}>
            <Text style={styles.title}>Actualizar accesos</Text>
            <Text style={styles.helper}>
              {authMigrationError || 'No se pueden habilitar las cuentas hasta completar la limpieza local de accesos.'}
            </Text>
            {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
            <TouchableOpacity
              accessibilityRole="button"
              disabled={reintentandoMigracion}
              onPress={reintentarActualizacion}
              style={styles.submit}
            >
              <Text style={styles.submitText}>{reintentandoMigracion ? 'Actualizando…' : 'Reintentar actualización'}</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            <View style={styles.modeRow}>
              {modosDisponibles.map((item) => (
                <TouchableOpacity
                  key={item.id}
                  accessibilityRole="button"
                  accessibilityState={{ selected: mode === item.id }}
                  style={[styles.modeButton, mode === item.id && styles.modeButtonSelected]}
                  onPress={() => cambiarModo(item.id)}
                >
                  <Text style={[styles.modeText, mode === item.id && styles.modeTextSelected]}>{item.label}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <View style={styles.card}>
              <Text style={styles.title}>
                {mode === 'setup'
                  ? 'Configurar cuenta del dueño'
                  : mode === 'worker'
                    ? 'Acceso de trabajador'
                    : 'Acceso de Dueño / Gerente'}
              </Text>
              {mode === 'setup' ? (
                <>
                  <Text style={styles.helper}>
                    {supabaseConfigurado
                      ? 'Crea la primera cuenta. Queda como dueño en Supabase y verás los cambios en todos los dispositivos.'
                      : 'Crea la primera cuenta con un usuario y contraseña. No hay credenciales de fábrica.'}
                  </Text>
                  <Text style={styles.label}>NOMBRE DEL DUEÑO</Text>
                  <TextInput autoCapitalize="words" onChangeText={setNombre} placeholder="Nombre" placeholderTextColor="#94A3B8" style={styles.input} value={nombre} />
                  {supabaseConfigurado ? (
                    <>
                      <Text style={styles.label}>CORREO ELECTRÓNICO</Text>
                      <TextInput
                        autoCapitalize="none"
                        autoCorrect={false}
                        keyboardType="email-address"
                        onChangeText={(value) => { setEmail(value); setError(''); }}
                        placeholder="correo@empresa.com"
                        placeholderTextColor="#94A3B8"
                        style={styles.input}
                        value={email}
                      />
                    </>
                  ) : null}
                  <Text style={styles.label}>USUARIO</Text>
                  <TextInput autoCapitalize="none" autoCorrect={false} onChangeText={setUsuario} placeholder="Usuario" placeholderTextColor="#94A3B8" style={styles.input} value={usuario} />
                  <Text style={styles.label}>CONTRASEÑA (8 CARACTERES MÍNIMO)</Text>
                  <TextInput autoCapitalize="none" autoCorrect={false} onChangeText={setClave} placeholder="Contraseña" placeholderTextColor="#94A3B8" secureTextEntry style={styles.input} value={clave} />
                </>
              ) : mode === 'worker' ? (
                <>
                  <Text style={styles.label}>USUARIO</Text>
                  <TextInput
                    autoCapitalize="none"
                    autoCorrect={false}
                    editable={!bloqueado}
                    onChangeText={(value) => { setUsuario(value); setError(''); }}
                    placeholder="Usuario del trabajador"
                    placeholderTextColor="#94A3B8"
                    style={styles.input}
                    value={usuario}
                  />
                  <Text style={styles.label}>PIN PERSONAL</Text>
                  <TextInput
                    editable={!bloqueado}
                    keyboardType="number-pad"
                    maxLength={6}
                    onChangeText={(value) => { setPin(value.replace(/\D/g, '')); setError(''); }}
                    onSubmitEditing={submit}
                    placeholder="PIN de 4 a 6 dígitos"
                    placeholderTextColor="#94A3B8"
                    secureTextEntry
                    style={styles.input}
                    value={pin}
                  />
                  <Text style={styles.helper}>El dueño o gerente crea la cuenta y asigna el usuario y PIN.</Text>
                </>
              ) : (
                <>
                  {supabaseConfigurado ? (
                    <>
                      <Text style={styles.label}>CORREO ELECTRÓNICO</Text>
                      <TextInput
                        autoCapitalize="none"
                        autoCorrect={false}
                        editable={!bloqueado}
                        keyboardType="email-address"
                        onChangeText={(value) => { setEmail(value); setError(''); }}
                        placeholder="correo@empresa.com"
                        placeholderTextColor="#94A3B8"
                        style={styles.input}
                        value={email}
                      />
                    </>
                  ) : (
                    <>
                      <Text style={styles.label}>USUARIO</Text>
                      <TextInput
                        autoCapitalize="none"
                        autoCorrect={false}
                        editable={!bloqueado}
                        onChangeText={(value) => { setUsuario(value); setError(''); }}
                        placeholder="Usuario de dueño o gerente"
                        placeholderTextColor="#94A3B8"
                        style={styles.input}
                        value={usuario}
                      />
                    </>
                  )}
                  <Text style={styles.label}>CONTRASEÑA</Text>
                  <View style={styles.passwordRow}>
                    <TextInput
                      autoCapitalize="none"
                      autoCorrect={false}
                      editable={!bloqueado}
                      onChangeText={(value) => { setClave(value); setError(''); }}
                      onSubmitEditing={submit}
                      placeholder="Contraseña"
                      placeholderTextColor="#94A3B8"
                      secureTextEntry={!mostrarClave}
                      style={[styles.input, styles.passwordInput]}
                      value={clave}
                    />
                    <TouchableOpacity
                      accessibilityRole="button"
                      onPress={() => setMostrarClave((v) => !v)}
                      style={styles.togglePwdBtn}
                    >
                      <Text style={styles.togglePwdText}>{mostrarClave ? 'Ocultar' : 'Ver'}</Text>
                    </TouchableOpacity>
                  </View>
                  <Text style={styles.helper}>
                    {supabaseConfigurado
                      ? 'Acceso con el correo y la contraseña registrados en Supabase.'
                      : `Acceso protegido con usuario, contraseña y bloqueo tras ${MAX_INTENTOS} intentos fallidos.`}
                  </Text>
                </>
              )}
              {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
              <TouchableOpacity
                accessibilityRole="button"
                disabled={bloqueado}
                onPress={submit}
                style={[styles.submit, bloqueado && styles.submitDisabled]}
              >
                <Text style={styles.submitText}>
                  {bloqueado
                    ? `Bloqueado (${bloqueoRestante} s)`
                    : mode === 'setup'
                      ? 'Crear cuenta del dueño'
                      : 'Entrar'}
                </Text>
              </TouchableOpacity>
            </View>
          </>
        )}
        <Text style={styles.notice}>
          {supabaseConfigurado
            ? 'Las cuentas y los datos se sincronizan con Supabase.'
            : 'Las cuentas se guardan en este dispositivo. No hay sincronización centralizada.'}
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F8FAFC' },
  content: { flexGrow: 1, justifyContent: 'center', padding: 22 },
  brand: { alignItems: 'center', marginBottom: 24 },
  brandMark: { color: COLORS.primary, fontSize: 52, fontWeight: '900' },
  brandName: { color: '#0F172A', fontSize: 22, fontWeight: '900', letterSpacing: 2 },
  subtitle: { color: '#64748B', fontSize: 16, marginTop: 6 },
  modeRow: { flexDirection: 'row', backgroundColor: '#E2E8F0', borderRadius: 14, padding: 5, marginBottom: 16 },
  modeButton: { flex: 1, minHeight: 50, alignItems: 'center', justifyContent: 'center', borderRadius: 10 },
  modeButtonSelected: { backgroundColor: '#FFFFFF' },
  modeText: { color: '#64748B', fontSize: 15, fontWeight: '800' },
  modeTextSelected: { color: COLORS.primary },
  card: { backgroundColor: '#FFFFFF', borderRadius: 18, padding: 22, borderColor: '#E2E8F0', borderWidth: 1 },
  title: { color: '#0F172A', fontSize: 22, fontWeight: '800', marginBottom: 12 },
  label: { color: '#475569', fontSize: 13, fontWeight: '800', marginTop: 14, marginBottom: 6 },
  input: {
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    backgroundColor: '#F8FAFC',
    paddingHorizontal: 14,
    paddingVertical: 13,
    minHeight: 50,
    fontSize: 16,
    color: '#0F172A',
  },
  passwordRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  passwordInput: { flex: 1 },
  togglePwdBtn: {
    minHeight: 50,
    paddingHorizontal: 14,
    borderRadius: 10,
    backgroundColor: '#E2E8F0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  togglePwdText: { color: '#334155', fontSize: 14, fontWeight: '700' },
  helper: { color: '#64748B', fontSize: 14, lineHeight: 20, marginTop: 10 },
  error: { color: COLORS.danger, fontSize: 15, fontWeight: '700', marginTop: 14 },
  submit: { backgroundColor: COLORS.primary, minHeight: 54, justifyContent: 'center', alignItems: 'center', borderRadius: 12, marginTop: 20 },
  submitDisabled: { opacity: 0.5 },
  submitText: { color: '#FFFFFF', fontSize: 17, fontWeight: '800' },
  notice: { color: '#64748B', fontSize: 13, lineHeight: 19, textAlign: 'center', marginTop: 18 },
});
