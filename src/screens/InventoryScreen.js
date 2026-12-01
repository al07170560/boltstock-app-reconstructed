import React, { useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { COLORS } from '../constants/colors';
import Header from '../components/Header';
import { useApp } from '../context/AppContext';

export default function InventoryScreen({ navigation, route }) {
  const {
    empresaSeleccionada,
    maquinas,
    piezasPerdidas,
    categoriasMerma,
    registrarMerma,
    metricas,
  } = useApp();
  const [categoriaActiva, setCategoriaActiva] = useState('rotas');
  const [seccionManual, setSeccionManual] = useState(null);
  const seccionSolicitada = route?.params?.vistaInicial === 'perdidas'
    || route?.params?.vistaInicial === 'merma'
    ? 'merma'
    : route?.params?.vistaInicial === 'maquinaria' ? 'maquinaria' : null;
  const seccionActiva = seccionManual?.actualizacion === route?.params?.actualizacion
    ? seccionManual.seccion
    : seccionSolicitada || 'maquinaria';
  const [piezaSeleccionadaId, setPiezaSeleccionadaId] = useState('');
  const [cantidadMerma, setCantidadMerma] = useState('');
  const [causaMerma, setCausaMerma] = useState('');
  const [guardandoMerma, setGuardandoMerma] = useState(false);
  const piezasInventario = maquinas.flatMap((maquina) => maquina.piezas.map((pieza) => ({
    ...pieza,
    maquinaId: maquina.id,
    maquinaNombre: maquina.nombre,
    maquinaTag: maquina.tag,
  })));
  const piezaSeleccionada = piezasInventario.find((pieza) => (
    `${pieza.maquinaId}:${pieza.id}` === piezaSeleccionadaId
  ))
    || piezasInventario[0];
  const categoriaSeleccionada = piezasPerdidas?.[categoriaActiva];
  const registrosMerma = Array.isArray(categoriaSeleccionada?.detalle)
    ? categoriaSeleccionada.detalle
    : [];

  const guardarMerma = async () => {
    if (guardandoMerma) return;
    if (!piezaSeleccionada) {
      Alert.alert('No hay piezas disponibles', 'Agrega piezas al inventario antes de registrar merma.');
      return;
    }
    setGuardandoMerma(true);
    try {
      const result = await registrarMerma({
        categoria: categoriaActiva,
        maquinaId: piezaSeleccionada.maquinaId,
        piezaId: piezaSeleccionada.id,
        cantidad: cantidadMerma,
        causa: causaMerma,
      });
      if (!result.exito) {
        Alert.alert('No se pudo guardar', result.mensaje);
        return;
      }
      setCantidadMerma('');
      setCausaMerma('');
      Alert.alert('Merma guardada', 'El registro quedó guardado en la categoría seleccionada. No modifica el stock automáticamente.');
    } finally {
      setGuardandoMerma(false);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <Header title="Inventario" empresaNombre={empresaSeleccionada?.nombre} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.description}>Consulta de existencias. Los retiros y cambios se registran desde mantenimiento para conservar su motivo y el tiempo de paro relacionado.</Text>
        <View style={styles.sectionTabs}>
          {[
            { id: 'maquinaria', label: 'Maquinaria y stock' },
            { id: 'merma', label: `Registro de merma (${metricas.totalMermaRegistrada})` },
          ].map((section) => {
            const activa = seccionActiva === section.id;
            return (
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityState={{ selected: activa }}
                key={section.id}
                onPress={() => setSeccionManual({
                  seccion: section.id,
                  actualizacion: route?.params?.actualizacion,
                })}
                style={[styles.sectionTab, activa && styles.sectionTabSelected]}
              >
                <Text style={[styles.sectionTabText, activa && styles.sectionTabTextSelected]}>
                  {section.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
        {seccionActiva === 'merma' ? (
        <View style={styles.wasteCard}>
          <Text style={styles.wasteTitle}>Registro de merma</Text>
          <Text style={styles.wasteDescription}>Selecciona una categoría para filtrar los registros y guardar una nueva merma.</Text>
          <View style={styles.categoryFilters}>
            {categoriasMerma.map((categoria) => {
              const activa = categoriaActiva === categoria;
              const etiqueta = categoria === 'fueraDeMedida' ? 'Medidas incorrectas o tolerancia'
                : categoria === 'incompletas' ? 'Faltantes o incompletos' : 'Rotas o dañadas';
              return (
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityState={{ selected: activa }}
                  key={categoria}
                  onPress={() => setCategoriaActiva(categoria)}
                  style={[styles.categoryFilter, activa && styles.categoryFilterSelected]}
                >
                  <Text style={[styles.categoryFilterText, activa && styles.categoryFilterTextSelected]}>{etiqueta}</Text>
                  <Text style={[styles.categoryCount, activa && styles.categoryCountSelected]}>
                    {piezasPerdidas?.[categoria]?.detalle?.length || 0}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={styles.formLabel}>PIEZA RELACIONADA</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.partOptions}>
            {piezasInventario.map((pieza) => {
              const activa = piezaSeleccionada?.maquinaId === pieza.maquinaId
                && piezaSeleccionada?.id === pieza.id;
              return (
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityState={{ selected: activa }}
                  key={`${pieza.maquinaId}-${pieza.id}`}
                  onPress={() => setPiezaSeleccionadaId(`${pieza.maquinaId}:${pieza.id}`)}
                  style={[styles.partOption, activa && styles.partOptionSelected]}
                >
                  <Text style={[styles.partOptionSku, activa && styles.partOptionTextSelected]}>{pieza.sku}</Text>
                  <Text numberOfLines={2} style={[styles.partOptionName, activa && styles.partOptionTextSelected]}>{pieza.nombre}</Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
          {piezaSeleccionada ? (
            <Text style={styles.selectedMachine}>{piezaSeleccionada.maquinaTag} · {piezaSeleccionada.maquinaNombre}</Text>
          ) : null}

          <Text style={styles.formLabel}>CANTIDAD</Text>
          <TextInput
            accessibilityLabel="Cantidad de piezas de merma"
            keyboardType="number-pad"
            onChangeText={(value) => setCantidadMerma(value.replace(/\D/g, ''))}
            placeholder="Ej. 2"
            style={styles.input}
            value={cantidadMerma}
          />
          <Text style={styles.formLabel}>MOTIVO</Text>
          <TextInput
            accessibilityLabel="Motivo de la merma"
            multiline
            onChangeText={setCausaMerma}
            placeholder="Describe el daño, tolerancia o faltante"
            style={[styles.input, styles.reasonInput]}
            value={causaMerma}
          />
          <Text style={styles.stockNote}>Este registro no descuenta existencias automáticamente.</Text>
          <TouchableOpacity
            accessibilityRole="button"
            disabled={guardandoMerma}
            onPress={guardarMerma}
            style={[styles.saveWaste, guardandoMerma && styles.saveWasteDisabled]}
          >
            <Text style={styles.saveWasteText}>{guardandoMerma ? 'Guardando…' : 'Guardar merma'}</Text>
          </TouchableOpacity>

          <Text style={styles.recordsTitle}>{categoriaSeleccionada?.titulo || 'Registros'} ({registrosMerma.length})</Text>
          {registrosMerma.map((registro) => (
            <View key={registro.id} style={styles.wasteRecord}>
              <View style={styles.recordHeading}>
                <Text style={styles.recordName}>{registro.nombre || 'Pieza sin nombre'}</Text>
                <Text style={styles.recordQuantity}>{registro.cantidad} {registro.unidad || 'unid.'}</Text>
              </View>
              <Text style={styles.recordMeta}>{registro.sku || 'Sin SKU'}{registro.maquinaTag ? ` · ${registro.maquinaTag}` : ''}</Text>
              <Text style={styles.recordReason}>{registro.causa}</Text>
              <Text style={styles.recordMeta}>
                {registro.fecha ? new Date(registro.fecha).toLocaleDateString('es-MX') : 'Sin fecha'}
                {registro.registradoPor ? ` · ${registro.registradoPor}` : ''}
              </Text>
            </View>
          ))}
          {registrosMerma.length === 0 ? <Text style={styles.emptyWaste}>No hay registros en esta categoría.</Text> : null}
        </View>
        ) : (
        <>
          <TouchableOpacity style={styles.maintenance} onPress={() => navigation.navigate('Mantenimiento')}>
            <Text style={styles.maintenanceText}>+ Registrar mantenimiento / retiro de piezas</Text>
          </TouchableOpacity>
          {maquinas.map((machine) => (
            <View key={machine.id} style={styles.machine}>
              <Text style={styles.machineTag}>{machine.tag}</Text>
              <Text style={styles.machineName}>{machine.nombre}</Text>
              {machine.piezas.map((part) => {
                const low = part.stock <= part.stockMinimo;
                return (
                  <View key={part.id} style={styles.part}>
                    <View style={styles.flex}>
                      <Text style={styles.partName}>{part.nombre}</Text>
                      <Text style={styles.sku}>{part.sku} · Mínimo {part.stockMinimo}</Text>
                    </View>
                    <Text style={[styles.stock, low && styles.low]}>{part.stock} {part.unidad}</Text>
                  </View>
                );
              })}
            </View>
          ))}
        </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 16, paddingBottom: 36 },
  description: { color: COLORS.textSecondary, fontSize: 12, lineHeight: 18, marginBottom: 12 },
  sectionTabs: {
    flexDirection: 'row', marginBottom: 12, backgroundColor: '#E2E8F0',
    borderRadius: 999, padding: 3,
  },
  sectionTab: { flex: 1, minHeight: 40, paddingHorizontal: 8, alignItems: 'center', justifyContent: 'center', borderRadius: 999 },
  sectionTabSelected: { backgroundColor: '#FFFFFF', elevation: 1 },
  sectionTabText: { color: COLORS.textSecondary, fontSize: 10, fontWeight: '700', textAlign: 'center' },
  sectionTabTextSelected: { color: COLORS.primary },
  wasteCard: { backgroundColor: '#FFFFFF', borderRadius: 12, padding: 14, marginBottom: 14 },
  wasteTitle: { color: COLORS.textPrimary, fontSize: 16, fontWeight: '900' },
  wasteDescription: { color: COLORS.textSecondary, fontSize: 11, lineHeight: 16, marginTop: 5, marginBottom: 10 },
  categoryFilters: { flexDirection: 'row', gap: 6, marginBottom: 5 },
  categoryFilter: {
    flex: 1, minHeight: 42, borderRadius: 999, backgroundColor: '#F1F5F9',
    paddingHorizontal: 8, paddingVertical: 8, alignItems: 'center', justifyContent: 'center',
    flexDirection: 'row', gap: 4,
  },
  categoryFilterSelected: { backgroundColor: COLORS.primary },
  categoryFilterText: { color: '#475569', fontWeight: '700', fontSize: 9, flexShrink: 1, textAlign: 'center' },
  categoryFilterTextSelected: { color: '#FFFFFF' },
  categoryCount: { color: '#475569', fontSize: 9, fontWeight: '800' },
  categoryCountSelected: { color: '#FFFFFF' },
  formLabel: { color: COLORS.textSecondary, fontSize: 10, fontWeight: '800', marginTop: 12, marginBottom: 6 },
  partOptions: { gap: 7, paddingBottom: 3 },
  partOption: { width: 140, minHeight: 62, padding: 9, borderRadius: 9, borderWidth: 1, borderColor: '#CBD5E1', backgroundColor: '#FFFFFF' },
  partOptionSelected: { backgroundColor: '#EFF6FF', borderColor: COLORS.primary },
  partOptionSku: { color: COLORS.primary, fontSize: 9, fontWeight: '900' },
  partOptionName: { color: COLORS.textPrimary, fontSize: 10, fontWeight: '700', marginTop: 3 },
  partOptionTextSelected: { color: COLORS.primary },
  selectedMachine: { color: COLORS.textSecondary, fontSize: 10, marginTop: 4 },
  input: { borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 9, color: COLORS.textPrimary, backgroundColor: '#FFFFFF' },
  reasonInput: { minHeight: 66, textAlignVertical: 'top' },
  stockNote: { color: COLORS.textSecondary, fontSize: 10, marginTop: 8 },
  saveWaste: { backgroundColor: COLORS.primary, padding: 12, borderRadius: 9, alignItems: 'center', marginTop: 10 },
  saveWasteDisabled: { opacity: 0.65 },
  saveWasteText: { color: '#FFFFFF', fontWeight: '800', fontSize: 12 },
  recordsTitle: { color: COLORS.textPrimary, fontSize: 12, fontWeight: '900', marginTop: 17, marginBottom: 6 },
  wasteRecord: { borderTopWidth: 1, borderTopColor: '#E2E8F0', paddingVertical: 9 },
  recordHeading: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  recordName: { color: COLORS.textPrimary, fontSize: 11, fontWeight: '800', flex: 1 },
  recordQuantity: { color: COLORS.danger, fontSize: 11, fontWeight: '900' },
  recordMeta: { color: COLORS.textSecondary, fontSize: 9, marginTop: 3 },
  recordReason: { color: COLORS.textPrimary, fontSize: 10, marginTop: 4 },
  emptyWaste: { color: COLORS.textSecondary, fontSize: 10, paddingVertical: 10 },
  maintenance: { backgroundColor: COLORS.primary, padding: 13, borderRadius: 9, alignItems: 'center', marginBottom: 14 },
  maintenanceText: { color: '#FFFFFF', fontWeight: '800', fontSize: 12 },
  machine: { backgroundColor: '#FFFFFF', borderRadius: 12, padding: 13, marginBottom: 11 },
  machineTag: { color: COLORS.primary, fontSize: 10, fontWeight: '900' },
  machineName: { color: COLORS.textPrimary, fontSize: 14, fontWeight: '800', marginTop: 4, marginBottom: 8 },
  part: { flexDirection: 'row', alignItems: 'center', borderTopWidth: 1, borderTopColor: '#F1F5F9', paddingVertical: 9 },
  flex: { flex: 1 },
  partName: { color: COLORS.textPrimary, fontSize: 12, fontWeight: '700' },
  sku: { color: COLORS.textSecondary, fontSize: 10, marginTop: 3 },
  stock: { color: '#15803D', fontSize: 11, fontWeight: '800' },
  low: { color: COLORS.danger },
});
