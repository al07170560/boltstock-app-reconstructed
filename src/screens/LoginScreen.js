import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { COLORS } from '../constants/colors';
import { useApp } from '../context/AppContext';

const MODES = [
  { id: 'worker', label: 'Trabajador' },
  { id: 'staff', label: 'Dueño / Gerente' },
];

export default function LoginScreen() {
  const {
    ownerAccountConfigured,
    iniciarSesionTrabajador,
    migrarCuentaTrabajadorAntigua,
    iniciarSesionConCredenciales,
    crearCuentaDueño,
  } = useApp();
  const [mode, setMode] = useState(ownerAccountConfigured ? 'worker' : 'setup');
  const [migracionAntigua, setMigracionAntigua] = useState(false);
  const [nombre, setNombre] = useState('');
  const [pin, setPin] = useState('');
  const [usuario, setUsuario] = useState('');
  const [clave, setClave] = useState('');
  const [error, setError] = useState('');

  const submit = () => {
    const result = mode === 'setup'
      ? crearCuentaDueño({ nombre, usuario, clave })
      : mode === 'worker'
        ? migracionAntigua
          ? migrarCuentaTrabajadorAntigua({ nombre, usuario, pin })
          : iniciarSesionTrabajador(usuario, pin)
        : iniciarSesionConCredenciales(usuario, clave);
    if (!result.exito) {
      setError(result.mensaje);
      return;
    }
    setError('');
  };

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar style="dark" />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.brand}>
          <Text style={styles.brandMark}>B</Text>
          <Text style={styles.brandName}>BOLTSTOCK</Text>
          <Text style={styles.subtitle}>Acceso al equipo de planta</Text>
        </View>

        {ownerAccountConfigured ? (
          <View style={styles.modeRow}>
            {MODES.map((item) => (
              <TouchableOpacity
                key={item.id}
                accessibilityRole="button"
                accessibilityState={{ selected: mode === item.id }}
                style={[styles.modeButton, mode === item.id && styles.modeButtonSelected]}
                onPress={() => { setMode(item.id); setMigracionAntigua(false); setError(''); }}
              >
                <Text style={[styles.modeText, mode === item.id && styles.modeTextSelected]}>{item.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
        ) : null}

        <View style={styles.card}>
          <Text style={styles.title}>
            {mode === 'setup' ? 'Configurar cuenta del dueño' : mode === 'worker' ? 'Acceso de trabajador' : 'Acceso de supervisión'}
          </Text>
          {mode === 'setup' ? (
            <>
              <Text style={styles.helper}>Crea la primera cuenta con un usuario y contraseña. No hay credenciales de fábrica.</Text>
              <Text style={styles.label}>NOMBRE DEL DUEÑO</Text>
              <TextInput autoCapitalize="words" onChangeText={setNombre} placeholder="Nombre" style={styles.input} value={nombre} />
              <Text style={styles.label}>USUARIO</Text>
              <TextInput autoCapitalize="none" autoCorrect={false} onChangeText={setUsuario} placeholder="Usuario" style={styles.input} value={usuario} />
              <Text style={styles.label}>CONTRASEÑA (8 CARACTERES MÍNIMO)</Text>
              <TextInput autoCapitalize="none" onChangeText={setClave} placeholder="Contraseña" secureTextEntry style={styles.input} value={clave} />
            </>
          ) : mode === 'worker' ? (
            migracionAntigua ? (
              <>
                <Text style={styles.helper}>Las cuentas anteriores deben completar un usuario único antes de entrar.</Text>
                <Text style={styles.label}>NOMBRE REGISTRADO</Text>
                <TextInput
                  autoCapitalize="words"
                  autoCorrect={false}
                  onChangeText={(value) => { setNombre(value); setError(''); }}
                  placeholder="Nombre usado antes"
                  style={styles.input}
                  value={nombre}
                />
                <Text style={styles.label}>PIN ANTERIOR</Text>
                <TextInput
                  keyboardType="number-pad"
                  maxLength={6}
                  onChangeText={(value) => { setPin(value.replace(/\D/g, '')); setError(''); }}
                  placeholder="PIN de 4 a 6 dígitos"
                  secureTextEntry
                  style={styles.input}
                  value={pin}
                />
                <Text style={styles.label}>ELIGE UN USUARIO ÚNICO</Text>
                <TextInput
                  autoCapitalize="none"
                  autoCorrect={false}
                  onChangeText={(value) => { setUsuario(value); setError(''); }}
                  onSubmitEditing={submit}
                  placeholder="Usuario nuevo"
                  style={styles.input}
                  value={usuario}
                />
              </>
            ) : (
              <>
                <Text style={styles.label}>USUARIO</Text>
                <TextInput
                  autoCapitalize="none"
                  autoCorrect={false}
                  onChangeText={(value) => { setUsuario(value); setError(''); }}
                  placeholder="Usuario del trabajador"
                  style={styles.input}
                  value={usuario}
                />
                <Text style={styles.label}>PIN PERSONAL</Text>
                <TextInput
                  keyboardType="number-pad"
                  maxLength={6}
                  onChangeText={(value) => { setPin(value.replace(/\D/g, '')); setError(''); }}
                  onSubmitEditing={submit}
                  placeholder="PIN de 4 a 6 dígitos"
                  secureTextEntry
                  style={styles.input}
                  value={pin}
                />
                <Text style={styles.helper}>El dueño o gerente crea la cuenta y asigna el usuario y PIN.</Text>
              </>
            )
          ) : (
            <>
              <Text style={styles.label}>USUARIO</Text>
              <TextInput
                autoCapitalize="none"
                autoCorrect={false}
                onChangeText={(value) => { setUsuario(value); setError(''); }}
                placeholder="Usuario"
                style={styles.input}
                value={usuario}
              />
              <Text style={styles.label}>CONTRASEÑA</Text>
              <TextInput
                autoCapitalize="none"
                onChangeText={(value) => { setClave(value); setError(''); }}
                onSubmitEditing={submit}
                placeholder="Contraseña"
                secureTextEntry
                style={styles.input}
                value={clave}
              />
              <Text style={styles.helper}>Dueño y gerente usan cuentas individuales.</Text>
            </>
          )}
          {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
          <TouchableOpacity accessibilityRole="button" onPress={submit} style={styles.submit}>
            <Text style={styles.submitText}>
              {mode === 'setup' ? 'Crear cuenta del dueño' : migracionAntigua ? 'Actualizar acceso y entrar' : 'Entrar'}
            </Text>
          </TouchableOpacity>
          {mode === 'worker' ? (
            <TouchableOpacity
              accessibilityRole="button"
              onPress={() => {
                setMigracionAntigua(!migracionAntigua);
                setNombre('');
                setUsuario('');
                setPin('');
                setError('');
              }}
            >
              <Text style={styles.legacyLink}>
                {migracionAntigua ? 'Volver al acceso actual' : '¿Tu cuenta anterior solo tenía nombre y PIN?'}
              </Text>
            </TouchableOpacity>
          ) : null}
        </View>
        <Text style={styles.notice}>Las cuentas se guardan en este dispositivo. No hay sincronización centralizada.</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F8FAFC' },
  content: { flexGrow: 1, justifyContent: 'center', padding: 22 },
  brand: { alignItems: 'center', marginBottom: 28 },
  brandMark: { color: COLORS.primary, fontSize: 44, fontWeight: '900' },
  brandName: { color: '#0F172A', fontSize: 18, fontWeight: '900', letterSpacing: 2 },
  subtitle: { color: '#64748B', fontSize: 13, marginTop: 6 },
  modeRow: { flexDirection: 'row', backgroundColor: '#E2E8F0', borderRadius: 12, padding: 4, marginBottom: 14 },
  modeButton: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 9 },
  modeButtonSelected: { backgroundColor: '#FFFFFF' },
  modeText: { color: '#64748B', fontSize: 13, fontWeight: '700' },
  modeTextSelected: { color: COLORS.primary },
  card: { backgroundColor: '#FFFFFF', borderRadius: 16, padding: 20, borderColor: '#E2E8F0', borderWidth: 1 },
  title: { color: '#0F172A', fontSize: 19, fontWeight: '800', marginBottom: 12 },
  label: { color: '#475569', fontSize: 11, fontWeight: '800', marginTop: 12, marginBottom: 6 },
  input: { borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 9, backgroundColor: '#F8FAFC', padding: 12, fontSize: 15, color: '#0F172A' },
  helper: { color: '#64748B', fontSize: 11, marginTop: 8 },
  error: { color: COLORS.danger, fontSize: 12, fontWeight: '700', marginTop: 12 },
  submit: { backgroundColor: COLORS.primary, padding: 14, alignItems: 'center', borderRadius: 10, marginTop: 18 },
  submitText: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
  legacyLink: { color: COLORS.primary, fontSize: 12, fontWeight: '700', textAlign: 'center', marginTop: 16 },
  notice: { color: '#64748B', fontSize: 11, lineHeight: 17, textAlign: 'center', marginTop: 18 },
});
