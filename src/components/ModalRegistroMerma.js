import React, { useState, useMemo, useEffect } from 'react';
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

export default function ModalRegistroMerma({ visible, onClose, preselectedPiece, preselectedMachineId }) {
  const { maquinas, registrarMerma } = useApp();

  // Catálogo consolidado de todas las piezas de todas las máquinas en planta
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

  const [codigoIngresado, setCodigoIngresado] = useState(
    preselectedPiece?.sku || catalogoPiezas[0]?.sku || 'SKU-7742'
  );
  const [categoria, setCategoria] = useState('rotas');
  const [cantidad, setCantidad] = useState(1);
  const [causa, setCausa] = useState('');

  // Sincronizar automáticamente si se abre con una pieza preseleccionada desde una tarjeta
  useEffect(() => {
    if (preselectedPiece?.sku) {
      setCodigoIngresado(preselectedPiece.sku);
    } else if (catalogoPiezas.length > 0 && !codigoIngresado) {
      setCodigoIngresado(catalogoPiezas[0].sku);
    }
  }, [preselectedPiece, catalogoPiezas]);

  // Detección automática instantánea del nombre, máquina y stock según el código
  const piezaDetectada = useMemo(() => {
    if (!codigoIngresado.trim()) return null;
    return catalogoPiezas.find(
      (p) => p.sku.trim().toUpperCase() === codigoIngresado.trim().toUpperCase()
    );
  }, [codigoIngresado, catalogoPiezas]);

  const handleGuardar = () => {
    if (!codigoIngresado.trim()) {
      Alert.alert('Atención', 'Por favor ingresa o selecciona el código de la pieza.');
      return;
    }

    if (cantidad <= 0) {
      Alert.alert('Error', 'La cantidad debe ser mayor a 0');
      return;
    }

    const skuFinal = codigoIngresado.trim().toUpperCase();
    const nombreFinal = piezaDetectada ? piezaDetectada.nombre : `Pieza (${skuFinal})`;
    const targetMaquinaId = piezaDetectada?.maquinaId || preselectedMachineId;
    const targetPiezaId = piezaDetectada?.id || preselectedPiece?.id;

    registrarMerma({
      categoria,
      sku: skuFinal,
      nombre: nombreFinal,
      maquinaId: targetMaquinaId,
      piezaId: targetPiezaId,
      cantidad,
      causa: causa.trim() || 'Desgaste o daño operacional reportado',
    });

    Alert.alert(
      'Merma Registrada',
      `Se registraron ${cantidad} unidad(es) de baja para:\n\n• Código: ${skuFinal}\n• Nombre: ${nombreFinal}\n\nEl stock ha sido descontado automáticamente del inventario.`,
      [{ text: 'Aceptar', onPress: onClose }]
    );
  };

  return (
    <Modal visible={visible} animationType="slide" transparent={true} onRequestClose={onClose}>
      <View style={styles.modalOverlay}>
        <View style={styles.modalContent}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Reportar Merma / Bajas</Text>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Text style={styles.closeBtnText}>✕</Text>
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false}>
            {/* 1. Categoría de Incidencia */}
            <Text style={styles.label}>TIPO DE INCIDENCIA:</Text>
            <View style={styles.rowCategories}>
              <TouchableOpacity
                style={[styles.catBtn, categoria === 'rotas' && styles.catBtnSelected]}
                onPress={() => setCategoria('rotas')}
              >
                <Text style={[styles.catBtnText, categoria === 'rotas' && styles.catBtnTextSelected]}>
                  Pieza Rota
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.catBtn, categoria === 'fueraDeMedida' && styles.catBtnSelected]}
                onPress={() => setCategoria('fueraDeMedida')}
              >
                <Text style={[styles.catBtnText, categoria === 'fueraDeMedida' && styles.catBtnTextSelected]}>
                  Fuera Medida
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.catBtn, categoria === 'incompletas' && styles.catBtnSelected]}
                onPress={() => setCategoria('incompletas')}
              >
                <Text style={[styles.catBtnText, categoria === 'incompletas' && styles.catBtnTextSelected]}>
                  Incompleta
                </Text>
              </TouchableOpacity>
            </View>

            {/* 2. Código de la pieza (Input directo eficiente) */}
            <Text style={styles.label}>CÓDIGO DE LA PIEZA (SKU):</Text>
            <TextInput
              style={styles.inputCodigo}
              placeholder="Ej. SKU-7742, SKU-801, SKU-910..."
              placeholderTextColor="#94A3B8"
              value={codigoIngresado}
              onChangeText={setCodigoIngresado}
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
                    onPress={() => setCodigoIngresado(p.sku)}
                  >
                    <Text style={[styles.chipText, isSelected && styles.chipTextSelected]}>
                      {p.sku}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {/* 3. Nombre auto-completado automáticamente (sin pedir que el usuario lo escriba) */}
            <Text style={styles.label}>NOMBRE DE LA PIEZA (AUTO-ASIGNADO):</Text>
            {piezaDetectada ? (
              <View style={styles.autoDetectedCard}>
                <View style={styles.detectedRow}>
                  <Text style={styles.detectedCheck}>✓</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.detectedTitle}>{piezaDetectada.nombre}</Text>
                    <Text style={styles.detectedSub}>
                      Máquina: {piezaDetectada.maquinaTag} ({piezaDetectada.maquinaNombre}) | Stock actual: {piezaDetectada.stock} {piezaDetectada.unidad}
                    </Text>
                  </View>
                </View>
              </View>
            ) : (
              <View style={styles.unregisteredCard}>
                <Text style={styles.unregisteredText}>
                  ℹ️ Código no asociado a una máquina específica. Se registrará la merma para el SKU: "{codigoIngresado.trim().toUpperCase()}".
                </Text>
              </View>
            )}

            {/* 4. Cantidad Stepper */}
            <Text style={styles.label}>CANTIDAD DE PIEZAS:</Text>
            <View style={styles.stepperRow}>
              <TouchableOpacity
                style={styles.stepBtn}
                onPress={() => setCantidad((prev) => Math.max(1, prev - 1))}
              >
                <Text style={styles.stepBtnText}>-</Text>
              </TouchableOpacity>
              <Text style={styles.stepValue}>{cantidad}</Text>
              <TouchableOpacity
                style={styles.stepBtn}
                onPress={() => setCantidad((prev) => prev + 1)}
              >
                <Text style={styles.stepBtnText}>+</Text>
              </TouchableOpacity>
            </View>

            {/* 5. Causa */}
            <Text style={styles.label}>MOTIVO / CAUSA RAÍZ:</Text>
            <TextInput
              style={styles.input}
              placeholder="Ej. Choque mecánico, sobrecalentamiento, desgaste..."
              placeholderTextColor="#94A3B8"
              value={causa}
              onChangeText={setCausa}
            />

            {/* Botón de acción */}
            <TouchableOpacity style={styles.submitBtn} onPress={handleGuardar}>
              <Text style={styles.submitBtnText}>Confirmar y Descontar Stock</Text>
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
  },
  subLabel: {
    fontSize: 11,
    color: '#64748B',
    marginBottom: 6,
  },
  rowCategories: {
    flexDirection: 'row',
    gap: 8,
  },
  catBtn: {
    flex: 1,
    paddingVertical: 9,
    alignItems: 'center',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: '#F8FAFC',
  },
  catBtnSelected: {
    backgroundColor: COLORS.danger,
    borderColor: COLORS.danger,
  },
  catBtnText: {
    fontSize: 11,
    fontWeight: 'bold',
    color: COLORS.textSecondary,
  },
  catBtnTextSelected: {
    color: '#FFFFFF',
  },
  inputCodigo: {
    borderWidth: 1.5,
    borderColor: COLORS.primary,
    borderRadius: 8,
    padding: 12,
    fontSize: 15,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    backgroundColor: '#FFFFFF',
    letterSpacing: 1,
  },
  chipsScroll: {
    marginVertical: 6,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: '#F1F5F9',
    marginRight: 8,
  },
  chipSelected: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  chipText: {
    fontSize: 11,
    fontWeight: 'bold',
    color: COLORS.textSecondary,
  },
  chipTextSelected: {
    color: '#FFFFFF',
  },
  autoDetectedCard: {
    backgroundColor: '#F0FDF4',
    borderWidth: 1.5,
    borderColor: '#86EFAC',
    borderRadius: 10,
    padding: 12,
    marginVertical: 4,
  },
  detectedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  detectedCheck: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#16A34A',
    backgroundColor: '#DCFCE7',
    width: 28,
    height: 28,
    borderRadius: 14,
    textAlign: 'center',
    lineHeight: 28,
  },
  detectedTitle: {
    fontSize: 13,
    fontWeight: 'bold',
    color: '#166534',
  },
  detectedSub: {
    fontSize: 11,
    color: '#15803D',
    marginTop: 2,
  },
  unregisteredCard: {
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: 8,
    padding: 10,
    marginVertical: 4,
  },
  unregisteredText: {
    fontSize: 11,
    color: '#B45309',
  },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 20,
    marginVertical: 8,
  },
  stepBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLORS.badgeBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBtnText: {
    fontSize: 22,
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
  submitBtn: {
    backgroundColor: COLORS.danger,
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 18,
    marginBottom: 10,
  },
  submitBtnText: {
    color: '#FFFFFF',
    fontWeight: 'bold',
    fontSize: 14,
  },
});
