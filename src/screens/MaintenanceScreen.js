import React, { useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { COLORS } from '../constants/colors';
import { useApp } from '../context/AppContext';

export default function MaintenanceScreen({ navigation }) {
  const { maquinas, mantenimientos, registrarMantenimiento, usuarioActual } = useApp();
  const [maquinaId, setMaquinaId] = useState(maquinas[0]?.id || '');
  const [piezaId, setPiezaId] = useState('');
  const [cantidad, setCantidad] = useState('0');
  const [horas, setHoras] = useState('');
  const [piezasPerdidas, setPiezasPerdidas] = useState('0');
  const [causa, setCausa] = useState('');
  const machine = maquinas.find((item) => item.id === maquinaId);

  const guardar = async () => {
    if (!horas.trim()) {
      Alert.alert('Falta el tiempo', 'Registra cuántas horas estuvo detenida la máquina; puedes indicar 0 si no hubo paro.');
      return;
    }
    const result = await registrarMantenimiento({
      maquinaId,
      piezaId,
      cantidadReemplazada: Number(cantidad),
      horasDetenidas: Number(horas),
      piezasPerdidas: Number(piezasPerdidas),
      causa,
    });
    if (!result.exito) {
      Alert.alert('No se pudo guardar', result.mensaje);
      return;
    }
    setCantidad('0');
    setPiezaId('');
    setHoras('');
    setPiezasPerdidas('0');
    setCausa('');
    Alert.alert('Mantenimiento registrado', 'El stock se descontó solo por las piezas reemplazadas.');
  };

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}><Text style={styles.back}>← Regresar</Text></TouchableOpacity>
        <Text style={styles.headerTitle}>Registrar mantenimiento</Text>
      </View>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.explainer}>Registra el tiempo detenido, piezas reemplazadas y producción perdida según el reporte real. No se estiman valores automáticamente.</Text>
        <View style={styles.card}>
          <Text style={styles.label}>MÁQUINA</Text>
          <View style={styles.chips}>
            {maquinas.map((item) => (
              <TouchableOpacity key={item.id} onPress={() => { setMaquinaId(item.id); setPiezaId(''); }} style={[styles.chip, maquinaId === item.id && styles.chipSelected]}>
                <Text style={[styles.chipText, maquinaId === item.id && styles.chipTextSelected]}>{item.tag}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <Text style={styles.label}>PIEZA REEMPLAZADA (OPCIONAL)</Text>
          <TouchableOpacity onPress={() => { setPiezaId(''); setCantidad('0'); }} style={[styles.option, !piezaId && styles.optionSelected]}>
            <Text style={styles.optionText}>Sin pieza retirada / solo inspección</Text>
          </TouchableOpacity>
          {machine?.piezas.map((part) => (
            <TouchableOpacity key={part.id} onPress={() => { setPiezaId(part.id); setCantidad('1'); }} style={[styles.option, piezaId === part.id && styles.optionSelected]}>
              <Text style={styles.optionText}>{part.nombre} · stock {part.stock}</Text>
            </TouchableOpacity>
          ))}
          {piezaId ? (
            <>
              <Text style={styles.label}>CANTIDAD REEMPLAZADA</Text>
              <TextInput value={cantidad} onChangeText={(value) => setCantidad(value.replace(/\D/g, ''))} keyboardType="number-pad" style={styles.input} />
            </>
          ) : null}
          <Text style={styles.label}>TIEMPO DETENIDO (HORAS)</Text>
          <TextInput value={horas} onChangeText={setHoras} keyboardType="decimal-pad" placeholder="Ej. 1.5" style={styles.input} />
          <Text style={styles.label}>PRODUCCIÓN PERDIDA (PIEZAS, OPCIONAL)</Text>
          <TextInput value={piezasPerdidas} onChangeText={(value) => setPiezasPerdidas(value.replace(/\D/g, ''))} keyboardType="number-pad" style={styles.input} />
          <Text style={styles.label}>MOTIVO / TRABAJO REALIZADO</Text>
          <TextInput value={causa} onChangeText={setCausa} placeholder="Mantenimiento, reparación o cambio realizado" style={[styles.input, styles.multiline]} multiline />
          <TouchableOpacity onPress={guardar} style={styles.primary}><Text style={styles.primaryText}>Guardar mantenimiento</Text></TouchableOpacity>
        </View>
        <Text style={styles.section}>REGISTROS ({mantenimientos.length})</Text>
        {mantenimientos.map((record) => (
          <View key={record.id} style={styles.record}>
            <Text style={styles.recordTitle}>{record.maquinaTag} · {record.causa}</Text>
            <Text style={styles.recordMeta}>{new Date(record.fecha).toLocaleString('es-MX')} · {record.horasDetenidas} h detenida</Text>
            <Text style={styles.recordMeta}>{record.pieza ? `${record.cantidadReemplazada} × ${record.pieza}` : 'Sin reemplazo de pieza'} · {record.piezasPerdidas} piezas de producción perdidas</Text>
            <Text style={styles.recordMeta}>Registró: {record.registradoPor || usuarioActual?.nombre}</Text>
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F8FAFC' },
  header: { flexDirection: 'row', alignItems: 'center', padding: 14, backgroundColor: '#FFFFFF', borderBottomWidth: 1, borderColor: '#E2E8F0' },
  back: { color: COLORS.primary, fontWeight: '700', marginRight: 12 },
  headerTitle: { color: '#0F172A', fontSize: 16, fontWeight: '800', flexShrink: 1 },
  content: { padding: 16, paddingBottom: 36 },
  explainer: { color: '#64748B', fontSize: 12, lineHeight: 18, marginBottom: 12 },
  card: { backgroundColor: '#FFFFFF', borderRadius: 14, padding: 15, borderWidth: 1, borderColor: '#E2E8F0' },
  label: { color: '#475569', fontSize: 10, fontWeight: '800', marginTop: 12, marginBottom: 6 },
  chips: { gap: 7 },
  chip: { padding: 9, borderRadius: 8, borderWidth: 1, borderColor: '#CBD5E1' },
  chipSelected: { borderColor: COLORS.primary, backgroundColor: '#EEF2FF' },
  chipText: { color: '#475569', fontSize: 12, fontWeight: '700' },
  chipTextSelected: { color: COLORS.primary },
  option: { borderWidth: 1, borderColor: '#E2E8F0', padding: 9, borderRadius: 7, marginBottom: 5 },
  optionSelected: { borderColor: COLORS.primary, backgroundColor: '#EEF2FF' },
  optionText: { color: '#334155', fontSize: 12 },
  input: { borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 8, backgroundColor: '#F8FAFC', padding: 10, color: '#0F172A' },
  multiline: { minHeight: 72, textAlignVertical: 'top' },
  primary: { backgroundColor: COLORS.primary, padding: 13, borderRadius: 9, alignItems: 'center', marginTop: 16 },
  primaryText: { color: '#FFFFFF', fontWeight: '800' },
  section: { color: '#475569', fontWeight: '800', fontSize: 11, marginTop: 22, marginBottom: 8 },
  record: { backgroundColor: '#FFFFFF', padding: 12, borderRadius: 10, marginBottom: 8 },
  recordTitle: { color: '#0F172A', fontWeight: '800', fontSize: 12 },
  recordMeta: { color: '#64748B', fontSize: 11, marginTop: 4 },
});
