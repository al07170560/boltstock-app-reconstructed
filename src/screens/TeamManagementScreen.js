import React, { useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { COLORS } from '../constants/colors';
import { useApp } from '../context/AppContext';
import { puedeAdministrarEquipo, puedeCrearGerentes } from '../domain/businessRules';

export default function TeamManagementScreen({ navigation }) {
  const {
    usuarioActual, equipo, crearUsuarioEquipo, eliminarUsuarioEquipo,
    eliminarCuentaDueno, supabaseConfigurado, modoNube,
  } = useApp();
  const puedeCrearCuentaGerente = puedeCrearGerentes(usuarioActual?.rol);
  const [rol, setRol] = useState('worker');
  const [nombre, setNombre] = useState('');
  const [pin, setPin] = useState('');
  const [usuario, setUsuario] = useState('');
  const [email, setEmail] = useState('');
  const [clave, setClave] = useState('');
  const [error, setError] = useState('');

  if (!puedeAdministrarEquipo(usuarioActual?.rol)) {
    return (
      <SafeAreaView style={styles.safe}>
        <Text style={styles.denied}>Solo el dueño o gerente puede administrar trabajadores.</Text>
      </SafeAreaView>
    );
  }

  const guardar = async () => {
    const result = await crearUsuarioEquipo({ nombre, rol, pin, usuario, clave, email });
    if (!result.exito) {
      setError(result.mensaje);
      return;
    }
    setNombre('');
    setPin('');
    setUsuario('');
    setEmail('');
    setClave('');
    setError('');
    Alert.alert(
      'Cuenta creada',
      supabaseConfigurado
        ? 'El acceso ya está disponible en Supabase y en este dispositivo.'
        : 'El usuario ya puede entrar desde este dispositivo.'
    );
  };

  const confirmarEliminar = (member) => Alert.alert(
    'Eliminar cuenta',
    `¿Eliminar el acceso de ${member.nombre}?`,
    [
      { text: 'Conservar', style: 'cancel' },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: async () => {
          const result = await eliminarUsuarioEquipo(member.id);
          if (!result?.exito) {
            Alert.alert('No se pudo eliminar', result?.mensaje || 'Inténtalo de nuevo.');
          }
        },
      },
    ]
  );

  const confirmarEliminarDueno = () => {
    Alert.alert(
      'Reiniciar accesos',
      'Se eliminará TU cuenta de dueño y también las cuentas de gerentes y trabajadores. El inventario, los pedidos, las mermas y los mantenimientos se conservan.\n\nDespués podrás crear un dueño nuevo desde la app.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Continuar',
          style: 'destructive',
          onPress: () => Alert.alert(
            'Confirmación definitiva',
            'Esta acción no se puede deshacer. ¿Reiniciar los accesos ahora?',
            [
              { text: 'No', style: 'cancel' },
              {
                text: 'Sí, reiniciar',
                style: 'destructive',
                onPress: async () => {
                  const result = await eliminarCuentaDueno();
                  if (!result?.exito) {
                    Alert.alert('No se pudo completar', result?.mensaje || 'Inténtalo de nuevo.');
                    return;
                  }
                  Alert.alert(
                    'Accesos reiniciados',
                    'Ya no queda ninguna cuenta. Crea la del nuevo dueño con correo y contraseña.'
                  );
                },
              },
            ]
          ),
        },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}><Text style={styles.back}>← Regresar</Text></TouchableOpacity>
        <Text style={styles.headerTitle}>Equipo de trabajo</Text>
      </View>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.intro}>
          Crea accesos individuales. Dueños y gerentes pueden crear trabajadores; solo el dueño puede crear gerentes.
          {supabaseConfigurado
            ? ' Las cuentas se guardan en Supabase y funcionan en todos los dispositivos.'
            : ' Las credenciales se guardan en este dispositivo.'}
        </Text>
        <View style={styles.card}>
          <Text style={styles.title}>Nueva cuenta</Text>
          <View style={styles.roleRow}>
            {(puedeCrearCuentaGerente
              ? [['worker', 'Trabajador · usuario y PIN'], ['manager', 'Gerente · usuario y contraseña']]
              : [['worker', 'Trabajador · usuario y PIN']]).map(([value, label]) => (
              <TouchableOpacity key={value} onPress={() => { setRol(value); setError(''); }} style={[styles.roleButton, rol === value && styles.roleSelected]}>
                <Text style={[styles.roleText, rol === value && styles.roleTextSelected]}>{label}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <Text style={styles.label}>NOMBRE</Text>
          <TextInput value={nombre} onChangeText={setNombre} placeholder="Nombre para identificar la cuenta" style={styles.input} />
          <Text style={styles.label}>USUARIO ÚNICO</Text>
          <TextInput value={usuario} onChangeText={setUsuario} autoCapitalize="none" autoCorrect={false} placeholder="Usuario para iniciar sesión" style={styles.input} />
          {rol === 'worker' ? (
            <>
              <Text style={styles.label}>PIN PERSONAL (4–6 DÍGITOS)</Text>
              <TextInput value={pin} onChangeText={(value) => setPin(value.replace(/\D/g, '').slice(0, 6))} keyboardType="number-pad" secureTextEntry maxLength={6} placeholder="PIN" style={styles.input} />
            </>
          ) : (
            <>
              {supabaseConfigurado ? (
                <>
                  <Text style={styles.label}>CORREO DEL GERENTE</Text>
                  <TextInput
                    value={email}
                    onChangeText={setEmail}
                    autoCapitalize="none"
                    autoCorrect={false}
                    keyboardType="email-address"
                    placeholder="correo@empresa.com"
                    style={styles.input}
                  />
                </>
              ) : null}
              <Text style={styles.label}>CONTRASEÑA (8 CARACTERES MÍNIMO)</Text>
              <TextInput value={clave} onChangeText={setClave} secureTextEntry placeholder="Contraseña" style={styles.input} />
            </>
          )}
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <TouchableOpacity onPress={guardar} style={styles.primary}><Text style={styles.primaryText}>Crear acceso</Text></TouchableOpacity>
        </View>

        <Text style={styles.section}>CUENTAS REGISTRADAS ({equipo.length})</Text>
        {equipo.length === 0 ? <Text style={styles.empty}>Aún no hay cuentas disponibles para administrar.</Text> : equipo.map((member) => (
          <View key={member.id} style={styles.member}>
            <View style={styles.memberDetails}>
              <Text style={styles.memberName}>{member.nombre}</Text>
              <Text style={styles.memberRole}>
                {member.rol === 'owner'
                  ? `Dueño · ${member.usuario}`
                  : member.rol === 'manager'
                    ? `Gerente · ${member.usuario}`
                    : `Trabajador · usuario ${member.usuario}`}
              </Text>
            </View>
            {member.rol === 'owner' ? null : (
              <TouchableOpacity accessibilityRole="button" onPress={() => confirmarEliminar(member)}><Text style={styles.remove}>Eliminar</Text></TouchableOpacity>
            )}
          </View>
        ))}

        {modoNube && usuarioActual?.rol === 'owner' ? (
          <View style={styles.dangerCard}>
            <Text style={styles.dangerTitle}>Zona de riesgo</Text>
            <Text style={styles.dangerText}>
              Elimina tu cuenta de dueño y todas las del equipo en Supabase. El inventario, los pedidos, las mermas y los
              mantenimientos se conservan. Después podrás registrar un dueño nuevo desde la app.
            </Text>
            <TouchableOpacity onPress={confirmarEliminarDueno} style={styles.dangerButton}>
              <Text style={styles.dangerButtonText}>Eliminar dueño y reiniciar accesos</Text>
            </TouchableOpacity>
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F8FAFC' },
  header: { flexDirection: 'row', alignItems: 'center', padding: 16, backgroundColor: '#FFFFFF', borderBottomWidth: 1, borderColor: '#E2E8F0' },
  back: { color: COLORS.primary, fontWeight: '700', marginRight: 18 },
  headerTitle: { color: '#0F172A', fontSize: 18, fontWeight: '800' },
  content: { padding: 16, paddingBottom: 36 },
  intro: { color: '#64748B', fontSize: 12, lineHeight: 18, marginBottom: 14 },
  card: { backgroundColor: '#FFFFFF', borderRadius: 14, padding: 16, borderWidth: 1, borderColor: '#E2E8F0' },
  title: { color: '#0F172A', fontSize: 17, fontWeight: '800', marginBottom: 8 },
  roleRow: { gap: 8, marginTop: 6 },
  roleButton: { borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 8, padding: 10 },
  roleSelected: { backgroundColor: '#EEF2FF', borderColor: COLORS.primary },
  roleText: { color: '#475569', fontWeight: '700', fontSize: 12 },
  roleTextSelected: { color: COLORS.primary },
  label: { color: '#475569', fontSize: 10, fontWeight: '800', marginTop: 12, marginBottom: 5 },
  input: { borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 8, backgroundColor: '#F8FAFC', padding: 11, color: '#0F172A' },
  error: { color: COLORS.danger, fontWeight: '700', fontSize: 12, marginTop: 10 },
  primary: { backgroundColor: COLORS.primary, padding: 13, borderRadius: 9, alignItems: 'center', marginTop: 16 },
  primaryText: { color: '#FFFFFF', fontWeight: '800' },
  section: { color: '#475569', fontWeight: '800', fontSize: 11, marginTop: 22, marginBottom: 8 },
  empty: { color: '#64748B', backgroundColor: '#FFFFFF', borderRadius: 10, padding: 14 },
  member: { backgroundColor: '#FFFFFF', borderRadius: 10, padding: 13, marginBottom: 8, flexDirection: 'row', alignItems: 'center' },
  memberDetails: { flex: 1 },
  memberName: { color: '#0F172A', fontWeight: '800' },
  memberRole: { color: '#64748B', fontSize: 11, marginTop: 3 },
  remove: { color: COLORS.danger, fontSize: 12, fontWeight: '700', padding: 8 },
  dangerCard: {
    marginTop: 24, backgroundColor: '#FEF2F2', borderRadius: 12, padding: 14,
    borderWidth: 1, borderColor: '#FECACA',
  },
  dangerTitle: { color: '#991B1B', fontSize: 13, fontWeight: '800', marginBottom: 6 },
  dangerText: { color: '#B91C1C', fontSize: 11, lineHeight: 17 },
  dangerButton: {
    marginTop: 12, borderWidth: 1, borderColor: '#DC2626', borderRadius: 9,
    paddingVertical: 11, alignItems: 'center',
  },
  dangerButtonText: { color: '#B91C1C', fontWeight: '800', fontSize: 12 },
  denied: { color: COLORS.danger, fontWeight: '700', padding: 20 },
});
