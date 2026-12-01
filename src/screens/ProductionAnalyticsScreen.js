import React, { useMemo, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { COLORS } from '../constants/colors';
import { useApp } from '../context/AppContext';
import { puedeVerCostos, resumirMantenimientos } from '../domain/businessRules';

function formatNumber(value) {
  return Number(value || 0).toLocaleString('es-MX', { maximumFractionDigits: 2 });
}

export default function ProductionAnalyticsScreen({ navigation, embedded = false }) {
  const {
    usuarioActual, maquinas, mantenimientos, costosPiezas, costosMaquinas,
    actualizarCostoPieza, actualizarCostoProduccionHora,
  } = useApp();
  const [hourlyInputs, setHourlyInputs] = useState(costosMaquinas);
  const [pieceInputs, setPieceInputs] = useState(costosPiezas);
  const summary = useMemo(
    () => resumirMantenimientos(mantenimientos, costosPiezas, costosMaquinas),
    [mantenimientos, costosPiezas, costosMaquinas]
  );

  if (!puedeVerCostos(usuarioActual?.rol)) {
    if (embedded) {
      return <Text style={styles.denied}>Esta pantalla es exclusiva para gerentes y dueño.</Text>;
    }
    return (
      <SafeAreaView style={styles.safe}>
        <Text style={styles.denied}>Esta pantalla es exclusiva para gerentes y dueño.</Text>
      </SafeAreaView>
    );
  }

  const saveMachineRate = (machineId) => {
    if (!actualizarCostoProduccionHora(machineId, hourlyInputs[machineId] ?? '')) {
      Alert.alert('Costo no válido', 'Captura un valor numérico igual o mayor a cero.');
    }
  };
  const savePieceRate = (pieceId) => {
    if (!actualizarCostoPieza(pieceId, pieceInputs[pieceId] ?? '')) {
      Alert.alert('Costo no válido', 'Captura un valor numérico igual o mayor a cero.');
    }
  };

  const body = (
    <>
      <Text style={styles.intro}>Costos calculados solo con tasas que captures. No se asigna moneda ni tarifa por defecto; los datos faltantes se indican como no configurados.</Text>

      <View style={styles.grid}>
        <View style={styles.metric}><Text style={styles.label}>COSTO TOTAL CONFIGURADO</Text><Text style={styles.value}>{formatNumber(summary.costoProduccionDetenida + summary.costoRefacciones)}</Text><Text style={styles.missing}>Suma solo los conceptos con tarifa disponible</Text></View>
        <View style={styles.metric}><Text style={styles.label}>TIEMPO DETENIDO</Text><Text style={styles.value}>{formatNumber(summary.horasDetenidas)} h</Text></View>
        <View style={styles.metric}><Text style={styles.label}>PIEZAS DE PRODUCCIÓN PERDIDAS</Text><Text style={styles.value}>{formatNumber(summary.piezasPerdidas)}</Text></View>
        <View style={styles.metric}><Text style={styles.label}>COSTO DE PRODUCCIÓN DETENIDA</Text><Text style={styles.value}>{formatNumber(summary.costoProduccionDetenida)}</Text><Text style={styles.missing}>{summary.registrosSinCostoProduccion} registros sin costo/h configurado</Text></View>
        <View style={styles.metric}><Text style={styles.label}>COSTO DE REFACCIONES</Text><Text style={styles.value}>{formatNumber(summary.costoRefacciones)}</Text><Text style={styles.missing}>{summary.registrosSinCostoPieza} registros sin costo de pieza</Text></View>
      </View>

      <Text style={styles.section}>COSTO DE PRODUCCIÓN POR HORA DETENIDA</Text>
      {maquinas.map((machine) => (
        <View key={machine.id} style={styles.rateRow}>
          <View style={styles.flex}>
            <Text style={styles.rateTitle}>{machine.tag}</Text>
            <Text style={styles.rateSub}>{machine.nombre}</Text>
          </View>
          <TextInput
            accessibilityLabel={`Costo producción por hora de ${machine.tag}`}
            keyboardType="decimal-pad"
            onBlur={() => saveMachineRate(machine.id)}
            onChangeText={(value) => setHourlyInputs((prev) => ({ ...prev, [machine.id]: value }))}
            placeholder="No configurado"
            style={styles.rateInput}
            value={hourlyInputs[machine.id] === undefined ? '' : String(hourlyInputs[machine.id])}
          />
        </View>
      ))}

      <Text style={styles.section}>COSTO UNITARIO DE PIEZAS (REFACCIONES)</Text>
      {maquinas.flatMap((machine) => machine.piezas.map((part) => (
        <View key={part.id} style={styles.rateRow}>
          <View style={styles.flex}>
            <Text style={styles.rateTitle}>{part.nombre}</Text>
            <Text style={styles.rateSub}>{part.sku} · {machine.tag}</Text>
          </View>
          <TextInput
            accessibilityLabel={`Costo unitario de ${part.nombre}`}
            keyboardType="decimal-pad"
            onBlur={() => savePieceRate(part.id)}
            onChangeText={(value) => setPieceInputs((prev) => ({ ...prev, [part.id]: value }))}
            placeholder="No configurado"
            style={styles.rateInput}
            value={pieceInputs[part.id] === undefined ? '' : String(pieceInputs[part.id])}
          />
        </View>
      )))}
      <Text style={styles.note}>Los cambios se guardan al salir del campo. Los importes se expresan en unidades monetarias locales sin conversión. El total suma los costos calculables con las tarifas actuales; completa las tasas faltantes para una estimación íntegra. No se asigna moneda predeterminada.</Text>
      <Text style={styles.section}>REGISTRO DE PAROS ({mantenimientos.length})</Text>
      {mantenimientos.map((record) => (
        <View key={record.id} style={styles.record}>
          <Text style={styles.rateTitle}>{record.maquinaTag} · {record.causa}</Text>
          <Text style={styles.rateSub}>{formatNumber(record.horasDetenidas)} h detenida · {formatNumber(record.piezasPerdidas)} piezas perdidas · {record.cantidadReemplazada} refacciones</Text>
          <Text style={styles.rateSub}>{new Date(record.fecha).toLocaleString('es-MX')} · {record.registradoPor}</Text>
        </View>
      ))}
      {mantenimientos.length === 0 ? <Text style={styles.empty}>Aún no hay registros de mantenimiento.</Text> : null}
    </>
  );

  if (embedded) {
    return <View style={styles.embeddedContent}>{body}</View>;
  }

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}><Text style={styles.back}>← Regresar</Text></TouchableOpacity>
        <Text style={styles.headerTitle}>Costos y producción</Text>
      </View>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {body}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F8FAFC' },
  header: { flexDirection: 'row', alignItems: 'center', padding: 14, backgroundColor: '#FFFFFF', borderBottomWidth: 1, borderColor: '#E2E8F0' },
  back: { color: COLORS.primary, fontWeight: '700', marginRight: 12 },
  headerTitle: { color: '#0F172A', fontSize: 19, fontWeight: '800' },
  content: { padding: 15, paddingBottom: 38 },
  embeddedContent: { gap: 2 },
  intro: { color: '#64748B', fontSize: 15, lineHeight: 18, marginBottom: 12 },
  grid: { gap: 8 },
  metric: { backgroundColor: '#FFFFFF', borderColor: '#E2E8F0', borderWidth: 1, borderRadius: 10, padding: 13 },
  label: { color: '#64748B', fontSize: 13, fontWeight: '800' },
  value: { color: '#0F172A', fontSize: 23, fontWeight: '900', marginTop: 5 },
  missing: { color: '#B45309', fontSize: 13, marginTop: 4 },
  section: { color: '#334155', fontWeight: '900', fontSize: 14, marginTop: 22, marginBottom: 8 },
  rateRow: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#FFFFFF', borderRadius: 9, padding: 10, marginBottom: 7 },
  flex: { flex: 1 },
  rateTitle: { color: '#0F172A', fontWeight: '800', fontSize: 14 },
  rateSub: { color: '#64748B', fontSize: 13, marginTop: 3 },
  rateInput: { width: 110, borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 7, padding: 8, color: '#0F172A', textAlign: 'right' },
  note: { color: '#64748B', fontSize: 13, lineHeight: 15, marginTop: 10 },
  record: { backgroundColor: '#FFFFFF', borderRadius: 9, padding: 11, marginBottom: 7 },
  empty: { color: '#64748B', backgroundColor: '#FFFFFF', borderRadius: 9, padding: 12 },
  denied: { color: COLORS.danger, padding: 20, fontWeight: '700' },
});
