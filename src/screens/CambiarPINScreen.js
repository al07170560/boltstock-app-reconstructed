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

export default function CambiarPINScreen({ navigation }) {
  const {
    pinSeguridad,
    adminCreds,
    cambiarPinSeguridad,
    cambiarCredencialesAdmin,
    cerrarSesion,
    estaAutenticado,
  } = useApp();

  const [seccion, setSeccion] = useState('pin'); // 'pin' | 'admin'

  // — Cambio de PIN —
  const [nuevoPin, setNuevoPin] = useState('');
  const [confirmarPin, setConfirmarPin] = useState('');

  // — Cambio de Credenciales Admin —
  const [nuevoUsuario, setNuevoUsuario] = useState('');
  const [nuevaClave, setNuevaClave] = useState('');
  const [verNuevaClave, setVerNuevaClave] = useState(false);

  const handleGuardarPin = async () => {
    if (!/^\d{6}$/.test(nuevoPin)) {
      Alert.alert('PIN inválido', 'El nuevo PIN debe tener exactamente 6 dígitos numéricos (0-9).');
      return;
    }
    if (nuevoPin !== confirmarPin) {
      Alert.alert('No coinciden', 'El PIN ingresado y la confirmación no son iguales.');
      return;
    }
    const r = await cambiarPinSeguridad(nuevoPin);
    if (r.exito) {
      Alert.alert(
        '✓ PIN Actualizado',
        `El nuevo código de acceso a la terminal es:\n\n${nuevoPin}\n\nLa próxima vez que se bloquee la pantalla se solicitará este PIN.`,
        [{ text: 'Entendido', onPress: () => { setNuevoPin(''); setConfirmarPin(''); } }]
      );
    } else {
      Alert.alert('Error', r.mensaje);
    }
  };

  const handleGuardarAdmin = async () => {
    if (!nuevoUsuario.trim() || !nuevaClave.trim()) {
      Alert.alert('Campos vacíos', 'El nuevo usuario y contraseña no pueden estar vacíos.');
      return;
    }
    const r = await cambiarCredencialesAdmin(nuevoUsuario, nuevaClave);
    if (r.exito) {
      Alert.alert(
        '✓ Credenciales Actualizadas',
        `Las nuevas credenciales de supervisor son:\n\nUsuario: ${nuevoUsuario}\nContraseña: ${nuevaClave}\n\nAnótalas en un lugar seguro.`,
        [{ text: 'Entendido', onPress: () => { setNuevoUsuario(''); setNuevaClave(''); } }]
      );
    }
  };

  const handleSalir = () => {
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

  const handleBloquear = () => {
    cerrarSesion();
  };

  // — Previsualización del PIN —
  const PinPreview = ({ value }) => (
    <View style={styles.pinPreview}>
      {[0, 1, 2, 3, 4, 5].map((i) => {
        const d = value[i];
        return (
          <View key={i} style={[styles.pinSlot, d !== undefined && styles.pinSlotFilled]}>
            <Text style={styles.pinSlotText}>{d ?? '•'}</Text>
          </View>
        );
      })}
    </View>
  );

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar style="dark" />

      {/* Cabecera */}
      <View style={styles.topBar}>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={handleSalir}
          activeOpacity={0.7}
        >
          <Text style={styles.backBtnText}>← Salir</Text>
        </TouchableOpacity>
        <Text style={styles.topTitle}>Panel de Seguridad</Text>
        <TouchableOpacity
          style={styles.lockBtn}
          onPress={handleBloquear}
          activeOpacity={0.7}
        >
          <Text style={styles.lockBtnText}>🔒 Bloquear</Text>
        </TouchableOpacity>
      </View>

      {/* Selector de sección */}
      <View style={styles.tabRow}>
        <TouchableOpacity
          style={[styles.tab, seccion === 'pin' && styles.tabActive]}
          onPress={() => setSeccion('pin')}
          activeOpacity={0.8}
        >
          <Text style={[styles.tabText, seccion === 'pin' && styles.tabTextActive]}>
            🔢 Cambiar PIN
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, seccion === 'admin' && styles.tabActive]}
          onPress={() => setSeccion('admin')}
          activeOpacity={0.8}
        >
          <Text style={[styles.tabText, seccion === 'admin' && styles.tabTextActive]}>
            👤 Credenciales Admin
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>

        {seccion === 'pin' ? (
          /* ============================
             SECCIÓN: Cambiar PIN Terminal
             ============================ */
          <View>
            {/* PIN activo en uso */}
            <View style={styles.activeCard}>
              <View>
                <Text style={styles.activeLabel}>PIN ACTUAL DE LA TERMINAL</Text>
                <Text style={styles.activeValue}>{pinSeguridad}</Text>
              </View>
              <View style={styles.activeBadge}>
                <Text style={styles.activeBadgeText}>EN USO</Text>
              </View>
            </View>

            {/* Formulario nuevo PIN */}
            <View style={styles.formCard}>
              <Text style={styles.cardTitle}>Definir Nuevo Código de Acceso</Text>
              <Text style={styles.cardSub}>
                Debe ser exactamente 6 dígitos numéricos. Los operadores necesitarán este nuevo código para desbloquear la terminal.
              </Text>

              <Text style={styles.inputLabel}>NUEVO PIN (6 DÍGITOS)</Text>
              <TextInput
                style={styles.pinInput}
                placeholder="000000"
                placeholderTextColor="#CBD5E1"
                value={nuevoPin}
                onChangeText={(t) => setNuevoPin(t.replace(/[^0-9]/g, '').slice(0, 6))}
                keyboardType="numeric"
                maxLength={6}
                textAlign="center"
              />
              <PinPreview value={nuevoPin} />

              <Text style={styles.inputLabel}>CONFIRMAR NUEVO PIN</Text>
              <TextInput
                style={[styles.pinInput, nuevoPin && confirmarPin && nuevoPin !== confirmarPin && styles.pinInputError]}
                placeholder="000000"
                placeholderTextColor="#CBD5E1"
                value={confirmarPin}
                onChangeText={(t) => setConfirmarPin(t.replace(/[^0-9]/g, '').slice(0, 6))}
                keyboardType="numeric"
                maxLength={6}
                textAlign="center"
              />
              {nuevoPin && confirmarPin && nuevoPin !== confirmarPin && (
                <Text style={styles.mismatchText}>⚠️ Los PINs no coinciden</Text>
              )}

              <TouchableOpacity
                style={[styles.btnSave, (!nuevoPin || !confirmarPin) && styles.btnDisabled]}
                onPress={handleGuardarPin}
                activeOpacity={0.85}
                disabled={!nuevoPin || !confirmarPin}
              >
                <Text style={styles.btnSaveText}>💾 Guardar Nuevo PIN de Terminal</Text>
              </TouchableOpacity>
            </View>
          </View>

        ) : (
          /* ============================
             SECCIÓN: Credenciales Admin
             ============================ */
          <View>
            {/* Credenciales actuales */}
            <View style={styles.activeCard}>
              <View>
                <Text style={styles.activeLabel}>CREDENCIALES ACTUALES DE SUPERVISOR</Text>
                <Text style={styles.activeUser}>
                  Usuario: <Text style={styles.boldMono}>{adminCreds.usuario}</Text>
                </Text>
                <Text style={styles.activeUser}>
                  Contraseña: <Text style={styles.boldMono}>{adminCreds.clave}</Text>
                </Text>
              </View>
            </View>

            <View style={styles.formCard}>
              <Text style={styles.cardTitle}> de Administrador</Text>
              <Text style={styles.cardSub}>
                Estas credenciales son las que se piden al intentar cambiar el PIN de la terminal o acceder al panel de supervisor.
              </Text>

              <Text style={styles.inputLabel}>NUEVO NOMBRE DE USUARIO</Text>
              <View style={styles.inputRow}>
                <Text style={styles.inputRowIcon}>👤</Text>
                <TextInput
                  style={styles.textInput}
                  placeholder="Nuevo usuario"
                  placeholderTextColor="#94A3B8"
                  value={nuevoUsuario}
                  onChangeText={setNuevoUsuario}
                  autoCapitalize="none"
                  autoCorrect={false}
                />
              </View>

              <Text style={styles.inputLabel}>NUEVA CONTRASEÑA</Text>
              <View style={styles.inputRow}>
                <Text style={styles.inputRowIcon}>🔑</Text>
                <TextInput
                  style={[styles.textInput, { flex: 1 }]}
                  placeholder="Nueva contraseña"
                  placeholderTextColor="#94A3B8"
                  value={nuevaClave}
                  onChangeText={setNuevaClave}
                  secureTextEntry={!verNuevaClave}
                  autoCapitalize="none"
                />
                <TouchableOpacity onPress={() => setVerNuevaClave(!verNuevaClave)} style={styles.eyeBtn}>
                  <Text style={styles.eyeText}>{verNuevaClave ? '🙈' : '👁️'}</Text>
                </TouchableOpacity>
              </View>

              <TouchableOpacity
                style={[styles.btnSave, { backgroundColor: '#475569' }, (!nuevoUsuario || !nuevaClave) && styles.btnDisabled]}
                onPress={handleGuardarAdmin}
                activeOpacity={0.85}
                disabled={!nuevoUsuario || !nuevaClave}
              >
                <Text style={styles.btnSaveText}>💾  de Supervisor</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F8FAFC' },
  topBar: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 14, paddingVertical: 12,
    backgroundColor: '#FFFFFF', borderBottomWidth: 1, borderBottomColor: '#E2E8F0',
  },
  backBtn: {
    paddingHorizontal: 10, paddingVertical: 6, backgroundColor: '#F1F5F9',
    borderRadius: 8, borderWidth: 1, borderColor: '#CBD5E1',
  },
  backBtnText: { fontSize: 12, fontWeight: 'bold', color: '#475569' },
  topTitle: { fontSize: 15, fontWeight: 'bold', color: '#0F172A' },
  lockBtn: {
    paddingHorizontal: 10, paddingVertical: 6, backgroundColor: '#FEF2F2',
    borderRadius: 8, borderWidth: 1, borderColor: '#FECACA',
  },
  lockBtnText: { fontSize: 11, fontWeight: 'bold', color: '#DC2626' },
  tabRow: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  tab: {
    flex: 1, paddingVertical: 12, alignItems: 'center',
    borderBottomWidth: 2, borderBottomColor: 'transparent',
  },
  tabActive: { borderBottomColor: COLORS.primary },
  tabText: { fontSize: 13, fontWeight: 'bold', color: '#94A3B8' },
  tabTextActive: { color: COLORS.primary },
  scroll: { padding: 18, paddingBottom: 48 },
  activeCard: {
    backgroundColor: '#1E293B',
    borderRadius: 12, padding: 16,
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    marginBottom: 16,
  },
  activeLabel: { fontSize: 10, fontWeight: 'bold', color: '#94A3B8', letterSpacing: 0.6 },
  activeValue: { fontSize: 28, fontWeight: '900', color: '#FFFFFF', letterSpacing: 4, marginTop: 4 },
  activeUser: { fontSize: 13, color: '#E2E8F0', marginTop: 2 },
  boldMono: { fontWeight: 'bold', color: '#FFFFFF' },
  activeBadge: {
    backgroundColor: '#0F172A', paddingHorizontal: 10,
    paddingVertical: 5, borderRadius: 8,
  },
  activeBadgeText: { fontSize: 10, fontWeight: 'bold', color: '#F59E0B', letterSpacing: 0.5 },
  formCard: {
    backgroundColor: '#FFFFFF', borderRadius: 14, padding: 18,
    borderWidth: 1, borderColor: '#E2E8F0',
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04, shadowRadius: 4, elevation: 2,
  },
  cardTitle: { fontSize: 15, fontWeight: 'bold', color: '#0F172A' },
  cardSub: { fontSize: 12, color: '#64748B', marginTop: 4, marginBottom: 8, lineHeight: 18 },
  inputLabel: {
    fontSize: 11, fontWeight: 'bold', color: '#475569',
    letterSpacing: 0.6, marginTop: 14, marginBottom: 6,
  },
  pinInput: {
    borderWidth: 2, borderColor: COLORS.primary, borderRadius: 10,
    padding: 14, fontSize: 22, fontWeight: 'bold', color: '#0F172A',
    backgroundColor: '#FFFFFF', letterSpacing: 6,
  },
  pinInputError: { borderColor: COLORS.danger },
  mismatchText: { fontSize: 12, fontWeight: 'bold', color: COLORS.danger, marginTop: 4 },
  pinPreview: { flexDirection: 'row', justifyContent: 'center', gap: 8, marginVertical: 10 },
  pinSlot: {
    width: 38, height: 42, borderRadius: 8,
    borderWidth: 1.5, borderColor: '#CBD5E1', backgroundColor: '#F8FAFC',
    alignItems: 'center', justifyContent: 'center',
  },
  pinSlotFilled: { borderColor: COLORS.primary, backgroundColor: '#EFF6FF' },
  pinSlotText: { fontSize: 16, fontWeight: 'bold', color: '#1D4ED8' },
  inputRow: {
    flexDirection: 'row', alignItems: 'center',
    borderWidth: 1.5, borderColor: '#CBD5E1', borderRadius: 10,
    backgroundColor: '#F8FAFC', paddingHorizontal: 10,
  },
  inputRowIcon: { fontSize: 16, marginRight: 8 },
  textInput: { flex: 1, paddingVertical: 12, fontSize: 15, color: '#0F172A' },
  eyeBtn: { padding: 6 },
  eyeText: { fontSize: 18 },
  btnSave: {
    backgroundColor: COLORS.primary, paddingVertical: 14,
    borderRadius: 10, alignItems: 'center', marginTop: 20,
  },
  btnDisabled: { opacity: 0.45 },
  btnSaveText: { color: '#FFFFFF', fontSize: 14, fontWeight: 'bold' },
});
