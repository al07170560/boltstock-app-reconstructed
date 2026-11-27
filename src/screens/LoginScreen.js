import React, { useState, useRef } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  TextInput,
  Vibration,
  Animated,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { COLORS } from '../constants/colors';
import { useApp } from '../context/AppContext';

export default function LoginScreen({ navigation }) {
  const { iniciarSesion, pinSeguridad } = useApp();
  const [pin, setPin] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [accesoCorrecto, setAccesoCorrecto] = useState(false);
  const inputRef = useRef(null);
  const shakeAnim = useRef(new Animated.Value(0)).current;

  const triggerShake = () => {
    Animated.sequence([
      Animated.timing(shakeAnim, { toValue: 10, duration: 60, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: -10, duration: 60, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: 8, duration: 60, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: -8, duration: 60, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: 0, duration: 60, useNativeDriver: true }),
    ]).start();
  };

  const procesarPin = (codigo) => {
    if (codigo.length === 6) {
      const res = iniciarSesion(codigo);
      if (res.exito) {
        setAccesoCorrecto(true);
        setErrorMsg('');
      } else {
        triggerShake();
        try { Vibration.vibrate(200); } catch (e) {}
        setErrorMsg('Contraseña incorrecta');
        setTimeout(() => { setPin(''); setErrorMsg(''); }, 900);
      }
    }
  };

  const presionarTecla = (num) => {
    if (pin.length < 6) {
      const nuevo = pin + num;
      setPin(nuevo);
      setErrorMsg('');
      if (nuevo.length === 6) procesarPin(nuevo);
    }
  };

  const borrar = () => {
    if (pin.length > 0) { setPin(pin.slice(0, -1)); setErrorMsg(''); }
  };

  const limpiar = () => { setPin(''); setErrorMsg(''); };

  const handleTextChange = (text) => {
    const solo = text.replace(/[^0-9]/g, '').slice(0, 6);
    setPin(solo);
    setErrorMsg('');
    if (solo.length === 6) procesarPin(solo);
  };

  const teclado = [
    ['1', '2', '3'],
    ['4', '5', '6'],
    ['7', '8', '9'],
    ['C', '0', '⌫'],
  ];

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar style="dark" />

      {/* Cabecera de la pantalla */}
      <View style={styles.topBar}>
        <Text style={styles.topBrand}>⚙ BOLTSTOCK INDUSTRIAL</Text>
        <View style={styles.topBadge}>
          <Text style={styles.topBadgeText}>TERMINAL</Text>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Icono y título */}
        <View style={styles.hero}>
          <View style={styles.lockCircle}>
            <Text style={styles.lockEmoji}>🔒</Text>
          </View>
          <Text style={styles.title}>Acceso Operativo</Text>
          <Text style={styles.subtitle}>Ingresa el código de 6 dígitos de la terminal</Text>
        </View>

        {/* Input oculto para teclado físico */}
        <TextInput
          ref={inputRef}
          style={styles.hiddenInput}
          keyboardType="numeric"
          maxLength={6}
          value={pin}
          onChangeText={handleTextChange}
        />

        {/* Casillas visuales del PIN */}
        <TouchableOpacity activeOpacity={1} onPress={() => inputRef.current?.focus()}>
          <Animated.View style={[styles.pinRow, { transform: [{ translateX: shakeAnim }] }]}>
            {[0, 1, 2, 3, 4, 5].map((i) => {
              const dig = pin[i];
              const lleno = dig !== undefined;
              const actual = pin.length === i;
              return (
                <View key={i} style={[
                  styles.pinSlot,
                  lleno && styles.pinSlotFilled,
                  actual && styles.pinSlotActive,
                  errorMsg ? styles.pinSlotError : null,
                  accesoCorrecto ? styles.pinSlotOk : null,
                ]}>
                  <Text style={[styles.pinDot, accesoCorrecto && { color: COLORS.success }]}>
                    {lleno ? (accesoCorrecto ? dig : '●') : ''}
                  </Text>
                </View>
              );
            })}
          </Animated.View>
        </TouchableOpacity>

        {/* Estado */}
        <View style={styles.msgBox}>
          {errorMsg
            ? <Text style={styles.msgError}>⚠️ {errorMsg}</Text>
            : accesoCorrecto
              ? <Text style={styles.msgOk}>✓ Acceso concedido</Text>
              : <Text style={styles.msgHint}>Código de {6 - pin.length} dígito{6 - pin.length !== 1 ? 's' : ''} restante{6 - pin.length !== 1 ? 's' : ''}</Text>
          }
        </View>

        {/* Teclado numérico */}
        <View style={styles.keypad}>
          {teclado.map((fila, fi) => (
            <View key={fi} style={styles.keyRow}>
              {fila.map((tecla) => {
                const esClear = tecla === 'C';
                const esBack = tecla === '⌫';
                return (
                  <TouchableOpacity
                    key={tecla}
                    style={[styles.key, (esClear || esBack) && styles.keySpecial]}
                    onPress={() => esClear ? limpiar() : esBack ? borrar() : presionarTecla(tecla)}
                    activeOpacity={0.65}
                  >
                    <Text style={[styles.keyText, (esClear || esBack) && styles.keySpecialText]}>
                      {tecla}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          ))}
        </View>

        {/* Separador */}
        <View style={styles.divider} />

        {/* Acceso supervisor — navega a pantalla real */}
        <TouchableOpacity
          style={styles.supervisorBtn}
          onPress={() => navigation.navigate('Supervisor')}
          activeOpacity={0.8}
        >
          <Text style={styles.supervisorBtnText}>🛡️ Acceso de Supervisor</Text>
          <Text style={styles.supervisorBtnSub}>Cambiar contraseña · Gestión de accesos</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F8FAFC' },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingVertical: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  topBrand: { fontSize: 12, fontWeight: '900', color: '#0F172A', letterSpacing: 0.5 },
  topBadge: { backgroundColor: '#DBEAFE', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 },
  topBadgeText: { fontSize: 10, fontWeight: 'bold', color: '#1D4ED8' },
  scroll: { flexGrow: 1, alignItems: 'center', paddingHorizontal: 24, paddingVertical: 28 },
  hero: { alignItems: 'center', marginBottom: 24 },
  lockCircle: {
    width: 72, height: 72, borderRadius: 36,
    backgroundColor: '#EFF6FF', borderWidth: 2, borderColor: '#BFDBFE',
    alignItems: 'center', justifyContent: 'center', marginBottom: 14,
  },
  lockEmoji: { fontSize: 34 },
  title: { fontSize: 22, fontWeight: '900', color: '#0F172A' },
  subtitle: { fontSize: 13, color: '#64748B', marginTop: 4, textAlign: 'center' },
  hiddenInput: { position: 'absolute', opacity: 0, width: 1, height: 1 },
  pinRow: { flexDirection: 'row', gap: 10, marginBottom: 12 },
  pinSlot: {
    width: 46, height: 54, borderRadius: 10,
    borderWidth: 2, borderColor: '#CBD5E1', backgroundColor: '#FFF',
    alignItems: 'center', justifyContent: 'center',
  },
  pinSlotActive: { borderColor: COLORS.primary, backgroundColor: '#EFF6FF' },
  pinSlotFilled: { borderColor: '#1D4ED8', backgroundColor: '#F8FAFC' },
  pinSlotError: { borderColor: COLORS.danger, backgroundColor: '#FEF2F2' },
  pinSlotOk: { borderColor: COLORS.success, backgroundColor: '#F0FDF4' },
  pinDot: { fontSize: 22, fontWeight: 'bold', color: '#1D4ED8' },
  msgBox: { minHeight: 26, alignItems: 'center', marginBottom: 20 },
  msgError: { fontSize: 13, fontWeight: 'bold', color: COLORS.danger },
  msgOk: { fontSize: 13, fontWeight: 'bold', color: COLORS.success },
  msgHint: { fontSize: 12, color: '#94A3B8' },
  keypad: { width: '100%', maxWidth: 290, gap: 10 },
  keyRow: { flexDirection: 'row', gap: 12 },
  key: {
    flex: 1, height: 56, borderRadius: 28,
    backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0',
    alignItems: 'center', justifyContent: 'center',
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 2, elevation: 1,
  },
  keyText: { fontSize: 22, fontWeight: '700', color: '#1E293B' },
  keySpecial: { backgroundColor: '#F1F5F9', borderColor: '#CBD5E1' },
  keySpecialText: { fontSize: 18, fontWeight: '700', color: '#475569' },
  divider: { width: '80%', height: 1, backgroundColor: '#E2E8F0', marginVertical: 24 },
  supervisorBtn: {
    width: '100%', backgroundColor: '#FFFFFF',
    borderWidth: 1.5, borderColor: '#CBD5E1', borderRadius: 12,
    paddingVertical: 14, paddingHorizontal: 20,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
  },
  supervisorBtnText: { fontSize: 14, fontWeight: 'bold', color: '#334155' },
  supervisorBtnSub: { fontSize: 11, color: '#94A3B8', marginTop: 2 },
});
