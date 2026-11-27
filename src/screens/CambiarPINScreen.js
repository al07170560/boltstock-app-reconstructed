import React, { useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { COLORS } from '../constants/colors';
import { useApp } from '../context/AppContext';
import { puedeCrearGerentes } from '../domain/businessRules';

export default function CambiarPINScreen({ navigation }) {
  const { usuarioActual, adminCreds, cambiarCredencialesAdmin, restablecerAccesos } = useApp();
  const [usuario, setUsuario] = useState('');
  const [clave, setClave] = useState('');
  const [error, setError] = useState('');

  if (!puedeCrearGerentes(usuarioActual?.rol)) {
    return <SafeAreaView style={styles.safe}><Text style={styles.error}>Solo el dueño puede cambiar sus credenciales.</Text></SafeAreaView>;
  }

  const guardar = async () => {
    const result = await cambiarCredencialesAdmin(usuario, clave);
    if (!result.exito) {
      setError(result.mensaje);
      return;
    }
    setUsuario('');
    setClave('');
    setError('');
    Alert.alert('Credenciales actualizadas', 'La nueva contraseña se usará la próxima vez que inicies sesión.');
  };

  const confirmarRestablecerAccesos = () => Alert.alert(
    'Restablecer accesos',
    'Se eliminarán la cuenta del dueño, gerentes y trabajadores, y se cerrará la sesión. El inventario, pedidos, mantenimientos, costos y preferencias se conservarán. Después deberás crear una cuenta de dueño nueva.',
    [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Restablecer accesos',
        style: 'destructive',
        onPress: async () => {
          const result = await restablecerAccesos();
          if (!result.exito) Alert.alert('No se pudo restablecer', result.mensaje);
        },
      },
    ]
  );

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}><Text style={styles.back}>← Regresar</Text></TouchableOpacity>
        <Text style={styles.title}>Cuenta del dueño</Text>
      </View>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.card}>
          <Text style={styles.label}>USUARIO ACTUAL</Text>
          <Text style={styles.current}>{adminCreds?.usuario}</Text>
          <Text style={styles.label}>NUEVO USUARIO</Text>
          <TextInput value={usuario} onChangeText={setUsuario} autoCapitalize="none" autoCorrect={false} placeholder="Usuario" style={styles.input} />
          <Text style={styles.label}>NUEVA CONTRASEÑA (8 CARACTERES MÍNIMO)</Text>
          <TextInput value={clave} onChangeText={setClave} secureTextEntry placeholder="Nueva contraseña" style={styles.input} />
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <TouchableOpacity onPress={guardar} style={styles.save}><Text style={styles.saveText}>Guardar credenciales</Text></TouchableOpacity>
          <Text style={styles.note}>Credenciales locales del prototipo; no se sincronizan ni se guardan en un servidor.</Text>
        </View>
        <View style={styles.resetCard}>
          <Text style={styles.resetTitle}>Restablecer accesos</Text>
          <Text style={styles.note}>
            Borra las cuentas guardadas sin eliminar inventario, pedidos ni registros comerciales.
          </Text>
          <TouchableOpacity accessibilityRole="button" onPress={confirmarRestablecerAccesos} style={styles.resetButton}>
            <Text style={styles.resetButtonText}>Borrar cuentas y volver al alta</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F8FAFC' },
  header: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF', padding: 15, borderBottomWidth: 1, borderColor: '#E2E8F0' },
  back: { color: COLORS.primary, fontWeight: '700', marginRight: 18 },
  title: { color: '#0F172A', fontSize: 17, fontWeight: '800' },
  content: { padding: 16 },
  card: { backgroundColor: '#FFFFFF', padding: 17, borderRadius: 13, borderWidth: 1, borderColor: '#E2E8F0' },
  label: { color: '#475569', fontSize: 10, fontWeight: '800', marginTop: 13, marginBottom: 5 },
  current: { color: '#0F172A', fontWeight: '800', fontSize: 16 },
  input: { borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 8, padding: 11, backgroundColor: '#F8FAFC', color: '#0F172A' },
  error: { color: COLORS.danger, padding: 18, fontWeight: '700' },
  save: { backgroundColor: COLORS.primary, padding: 13, borderRadius: 9, alignItems: 'center', marginTop: 18 },
  saveText: { color: '#FFFFFF', fontWeight: '800' },
  note: { color: '#64748B', fontSize: 10, lineHeight: 15, marginTop: 12 },
  resetCard: { backgroundColor: '#FFF7F7', padding: 17, borderRadius: 13, borderWidth: 1, borderColor: '#FECACA', marginTop: 16 },
  resetTitle: { color: '#991B1B', fontSize: 15, fontWeight: '800' },
  resetButton: { backgroundColor: '#B91C1C', padding: 13, borderRadius: 9, alignItems: 'center', marginTop: 14 },
  resetButtonText: { color: '#FFFFFF', fontWeight: '800' },
});
