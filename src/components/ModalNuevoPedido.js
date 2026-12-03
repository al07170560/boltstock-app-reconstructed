import React, { useState, useMemo } from 'react';
import {
  Modal,
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  TextInput,
  ScrollView,
  Alert,
} from 'react-native';
import { COLORS } from '../constants/colors';
import { useApp } from '../context/AppContext';
import { PROVEEDORES_POR_TAMANO, sumarDiasDMY, validarFechaDMY } from '../domain/businessRules';

export default function ModalNuevoPedido({ visible, onClose }) {
  const { maquinas, crearPedido, clasificarPieza } = useApp();

  // Lista aplanada de todos los repuestos registrados en todas las máquinas
  const catalogoPiezas = useMemo(() => {
    const lista = [];
    maquinas.forEach((m) => {
      m.piezas.forEach((p) => {
        lista.push({
          ...p,
          maquinaTag: m.tag,
          maquinaNombre: m.nombre,
          maquinaId: m.id,
        });
      });
    });
    return lista;
  }, [maquinas]);

  const fechaDefault = useMemo(() => sumarDiasDMY(3), []);
  const [codigoIngresado, setCodigoIngresado] = useState(catalogoPiezas[0]?.sku || 'SKU-7742');
  const [cantidad, setCantidad] = useState(10);
  const [tamanoManual, setTamanoManual] = useState('');
  const [diaLlegada, setDiaLlegada] = useState(fechaDefault.dia);
  const [mesLlegada, setMesLlegada] = useState(fechaDefault.mes);
  const [anioLlegada, setAnioLlegada] = useState(fechaDefault.anio);

  const aplicarDiasLlegada = (dias) => {
    const f = sumarDiasDMY(dias);
    setDiaLlegada(f.dia);
    setMesLlegada(f.mes);
    setAnioLlegada(f.anio);
  };

  // Buscar automáticamente la pieza en cuanto se escribe o selecciona el código
  const piezaDetectada = useMemo(() => {
    if (!codigoIngresado.trim()) return null;
    return catalogoPiezas.find(
      (p) => p.sku.trim().toUpperCase() === codigoIngresado.trim().toUpperCase()
    );
  }, [codigoIngresado, catalogoPiezas]);

  const tamano = piezaDetectada?.tamano || tamanoManual;

  const cambiarCodigo = (value) => {
    setCodigoIngresado(value);
    setTamanoManual('');
  };

  const seleccionarTamano = (value) => {
    setTamanoManual(value);
    if (piezaDetectada) clasificarPieza(piezaDetectada.maquinaId, piezaDetectada.id, value);
  };

  const handleCrear = async () => {
    if (!codigoIngresado.trim()) {
      Alert.alert('Atención', 'Por favor ingresa o selecciona el código de la pieza.');
      return;
    }

    if (cantidad <= 0) {
      Alert.alert('Error', 'La cantidad a ordenar debe ser mayor a 0');
      return;
    }
    if (!tamano) {
      Alert.alert('Selecciona el tamaño', 'Clasifica la pieza como pequeña, mediana o grande para asignar el proveedor correspondiente.');
      return;
    }

    const fechaLlegadaValida = validarFechaDMY(diaLlegada, mesLlegada, anioLlegada);
    if (!fechaLlegadaValida) {
      Alert.alert('Fecha inválida', 'Ingresa un día, mes y año válidos para la llegada del pedido.');
      return;
    }

    const skuFinal = codigoIngresado.trim().toUpperCase();
    const nombreFinal = piezaDetectada ? piezaDetectada.nombre : `Pieza Industrial (${skuFinal})`;

    const creado = await crearPedido({
      tamano,
      sku: skuFinal,
      nombre: nombreFinal,
      cantidad,
      fechaLlegada: fechaLlegadaValida,
    });
    if (!creado) {
      Alert.alert('No se pudo crear el pedido', 'Verifica el tamaño de la pieza, el SKU y la cantidad.');
      return;
    }

    Alert.alert(
      'Orden Creada',
      `Se ha generado la orden de despacho para:\n\n• Código: ${skuFinal}\n• Nombre: ${nombreFinal}\n• Cantidad: ${cantidad} unidades\n• Llegada estimada: ${fechaLlegadaValida}`,
      [{ text: 'Aceptar', onPress: onClose }]
    );
  };

  return (
    <Modal visible={visible} animationType="slide" transparent={true} onRequestClose={onClose}>
      <View style={styles.modalOverlay}>
        <View style={styles.modalContent}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Nueva Orden de Pedido</Text>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Text style={styles.closeBtnText}>✕</Text>
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false}>
            {/* 1. Código de la pieza (Input directo) */}
            <Text style={styles.label}>CÓDIGO DE LA PIEZA (SKU):</Text>
            <TextInput
              style={styles.inputCodigo}
              placeholder="Ej. SKU-7742, SKU-801, SKU-910..."
              placeholderTextColor="#94A3B8"
              value={codigoIngresado}
              onChangeText={cambiarCodigo}
              autoCapitalize="characters"
            />

            {/* Sugerencias rápidas de códigos registrados */}
            <Text style={styles.subLabel}>Códigos registrados en planta (toca uno para seleccionar):</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipsScroll}>
              {catalogoPiezas.map((p) => {
                const isSelected = p.sku.toUpperCase() === codigoIngresado.trim().toUpperCase();
                return (
                  <TouchableOpacity
                    key={p.id}
                    style={[styles.chip, isSelected && styles.chipSelected]}
                    onPress={() => cambiarCodigo(p.sku)}
                  >
                    <Text style={[styles.chipText, isSelected && styles.chipTextSelected]}>
                      {p.sku}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {/* 2. Nombre auto-completado automáticamente según el código */}
            <Text style={styles.label}>NOMBRE DE LA PIEZA (AUTO-ASIGNADO):</Text>
            {piezaDetectada ? (
              <View style={styles.autoDetectedCard}>
                <View style={styles.detectedRow}>
                  <Text style={styles.detectedCheck}>✓</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.detectedTitle}>{piezaDetectada.nombre}</Text>
                    <Text style={styles.detectedSub}>
                      Máquina: {piezaDetectada.maquinaTag} | Stock: {piezaDetectada.stock} {piezaDetectada.unidad}
                      {'\n'}Tamaño: {piezaDetectada.tamano || 'pendiente de clasificar'}
                    </Text>
                  </View>
                </View>
              </View>
            ) : (
              <View style={styles.unregisteredCard}>
                <Text style={styles.unregisteredText}>
                  ℹ️ Código no registrado en catálogo. Se registrará como nuevo ítem SKU: &quot;{codigoIngresado.trim().toUpperCase()}&quot;.
                </Text>
              </View>
            )}

            {/* 3. Cantidad Stepper */}
            <Text style={styles.label}>CANTIDAD A ORDENAR:</Text>
            <View style={styles.stepperRow}>
              <TouchableOpacity
                style={styles.stepBtn}
                onPress={() => setCantidad((prev) => Math.max(1, prev - 5))}
              >
                <Text style={styles.stepBtnText}>-5</Text>
              </TouchableOpacity>
              <Text style={styles.stepValue}>{cantidad}</Text>
              <TouchableOpacity
                style={styles.stepBtn}
                onPress={() => setCantidad((prev) => prev + 5)}
              >
                <Text style={styles.stepBtnText}>+5</Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.label}>TAMAÑO Y PROVEEDOR</Text>
            <View style={styles.sizeRow}>
              {[
                ['pequena', 'Pequeña'],
                ['mediana', 'Mediana'],
                ['grande', 'Grande'],
              ].map(([value, label]) => (
                <TouchableOpacity
                  key={value}
                  accessibilityRole="button"
                  accessibilityState={{ selected: tamano === value }}
                  onPress={() => seleccionarTamano(value)}
                  style={[styles.sizeButton, tamano === value && styles.sizeButtonSelected]}
                >
                  <Text style={[styles.sizeText, tamano === value && styles.sizeTextSelected]}>{label}</Text>
                </TouchableOpacity>
              ))}
            </View>
            {tamano ? <Text style={styles.providerHint}>Proveedor asignado: {PROVEEDORES_POR_TAMANO[tamano]}</Text> : null}

            {/* 4. Fecha estimada de llegada */}
            <Text style={styles.label}>FECHA DE LLEGADA (DÍA / MES / AÑO):</Text>
            <View style={styles.datePresetRow}>
              {[3, 7, 15].map((dias) => (
                <TouchableOpacity
                  key={dias}
                  style={styles.datePresetBtn}
                  onPress={() => aplicarDiasLlegada(dias)}
                >
                  <Text style={styles.datePresetText}>+{dias} días</Text>
                </TouchableOpacity>
              ))}
            </View>
            <View style={styles.dateRow}>
              <View style={styles.dateCol}>
                <Text style={styles.dateColLabel}>DÍA</Text>
                <TextInput
                  style={styles.dateInput}
                  keyboardType="number-pad"
                  maxLength={2}
                  value={diaLlegada}
                  onChangeText={(v) => setDiaLlegada(v.replace(/\D/g, '').slice(0, 2))}
                  placeholder="DD"
                />
              </View>
              <View style={styles.dateCol}>
                <Text style={styles.dateColLabel}>MES</Text>
                <TextInput
                  style={styles.dateInput}
                  keyboardType="number-pad"
                  maxLength={2}
                  value={mesLlegada}
                  onChangeText={(v) => setMesLlegada(v.replace(/\D/g, '').slice(0, 2))}
                  placeholder="MM"
                />
              </View>
              <View style={[styles.dateCol, { flex: 1.4 }]}>
                <Text style={styles.dateColLabel}>AÑO</Text>
                <TextInput
                  style={styles.dateInput}
                  keyboardType="number-pad"
                  maxLength={4}
                  value={anioLlegada}
                  onChangeText={(v) => setAnioLlegada(v.replace(/\D/g, '').slice(0, 4))}
                  placeholder="AAAA"
                />
              </View>
            </View>

            {/* Botón Guardar */}
            <TouchableOpacity style={styles.submitBtn} onPress={handleCrear}>
              <Text style={styles.submitBtnText}>Generar Orden de Despacho →</Text>
            </TouchableOpacity>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: COLORS.cardBackground,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    maxHeight: '88%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    paddingBottom: 12,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
  },
  closeBtn: {
    padding: 6,
  },
  closeBtnText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.textSecondary,
  },
  label: {
    fontSize: 11,
    fontWeight: 'bold',
    color: COLORS.textSecondary,
    marginTop: 12,
    marginBottom: 6,
    letterSpacing: 0.5,
  },
  subLabel: {
    fontSize: 10,
    color: COLORS.textSecondary,
    marginBottom: 6,
    marginTop: 4,
  },
  inputCodigo: {
    borderWidth: 1.5,
    borderColor: COLORS.primary,
    borderRadius: 8,
    padding: 12,
    fontSize: 15,
    fontWeight: 'bold',
    color: COLORS.primaryDark,
    backgroundColor: '#F0F4FE',
    letterSpacing: 1,
  },
  chipsScroll: {
    flexDirection: 'row',
    marginBottom: 6,
  },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    marginRight: 6,
  },
  chipSelected: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  chipText: {
    fontSize: 11,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
  },
  chipTextSelected: {
    color: '#FFFFFF',
  },
  autoDetectedCard: {
    backgroundColor: '#ECFDF5',
    borderWidth: 1.5,
    borderColor: '#10B981',
    borderRadius: 8,
    padding: 12,
    marginBottom: 4,
  },
  detectedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  detectedCheck: {
    fontSize: 20,
    color: '#059669',
    fontWeight: 'bold',
  },
  detectedTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#065F46',
  },
  detectedSub: {
    fontSize: 11,
    color: '#047857',
    marginTop: 2,
  },
  unregisteredCard: {
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: 8,
    padding: 10,
    marginBottom: 4,
  },
  unregisteredText: {
    fontSize: 11,
    color: '#92400E',
  },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 20,
    marginVertical: 8,
  },
  stepBtn: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
    backgroundColor: COLORS.badgeBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBtnText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: COLORS.primary,
  },
  stepValue: {
    fontSize: 22,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
  },
  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 8,
    padding: 10,
    fontSize: 13,
    color: COLORS.textPrimary,
    backgroundColor: '#F8FAFC',
  },
  sizeRow: { flexDirection: 'row', gap: 7 },
  sizeButton: { flex: 1, borderWidth: 1, borderColor: COLORS.border, borderRadius: 8, paddingVertical: 10, alignItems: 'center', backgroundColor: '#F8FAFC' },
  sizeButtonSelected: { borderColor: COLORS.primary, backgroundColor: '#EEF2FF' },
  sizeText: { color: COLORS.textSecondary, fontSize: 11, fontWeight: '700' },
  sizeTextSelected: { color: COLORS.primary },
  providerHint: { color: COLORS.primary, fontSize: 13, fontWeight: '700', marginTop: 6 },
  datePresetRow: { flexDirection: 'row', gap: 8, marginBottom: 8 },
  datePresetBtn: {
    flex: 1,
    borderRadius: 999,
    backgroundColor: '#EEF2FF',
    borderWidth: 1,
    borderColor: '#C7D2FE',
    paddingVertical: 8,
    alignItems: 'center',
  },
  datePresetText: { color: COLORS.primary, fontSize: 13, fontWeight: '700' },
  dateRow: { flexDirection: 'row', gap: 8 },
  dateCol: { flex: 1 },
  dateColLabel: { fontSize: 11, fontWeight: '700', color: COLORS.textSecondary, marginBottom: 4 },
  dateInput: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 8,
    paddingVertical: 10,
    paddingHorizontal: 8,
    fontSize: 16,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    backgroundColor: '#F8FAFC',
    textAlign: 'center',
  },
  submitBtn: {
    backgroundColor: COLORS.primary,
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 20,
    marginBottom: 10,
  },
  submitBtnText: {
    color: '#FFFFFF',
    fontWeight: 'bold',
    fontSize: 14,
  },
});
