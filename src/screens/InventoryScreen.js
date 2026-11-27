import React, { useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { COLORS } from '../constants/colors';
import Header from '../components/Header';
import ModalRegistroMerma from '../components/ModalRegistroMerma';
import { useApp } from '../context/AppContext';

export default function InventoryScreen({ navigation }) {
  const { empresaSeleccionada, maquinas, modificarStock, piezasPerdidas, metricas } = useApp();

  const [vistaActual, setVistaActual] = useState('maquinaria'); // 'maquinaria' | 'perdidas'
  const [maquinaSeleccionada, setMaquinaSeleccionada] = useState(null);
  const [categoriaPerdidaSeleccionada, setCategoriaPerdidaSeleccionada] = useState(null);

  // Estado para el modal de merma
  const [modalMermaVisible, setModalMermaVisible] = useState(false);
  const [piezaPreseleccionada, setPiezaPreseleccionada] = useState(null);
  const [maquinaPreseleccionadaId, setMaquinaPreseleccionadaId] = useState(null);

  const abrirReporteMerma = (pieza = null, maquinaId = null) => {
    setPiezaPreseleccionada(pieza);
    setMaquinaPreseleccionadaId(maquinaId);
    setModalMermaVisible(true);
  };

  const maquinaActiva = maquinaSeleccionada
    ? maquinas.find((m) => m.id === maquinaSeleccionada.id) || maquinaSeleccionada
    : null;

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <Header title="Inventario" empresaNombre={empresaSeleccionada?.nombre} />
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* SELECTOR DE PESTAÑAS */}
        <View style={styles.inventoryTabRow}>
          <TouchableOpacity
            style={[styles.inventoryTabButton, vistaActual === 'maquinaria' && styles.inventoryTabActive]}
            onPress={() => {
              setVistaActual('maquinaria');
              setMaquinaSeleccionada(null);
            }}
          >
            <Text
              style={[
                styles.inventoryTabText,
                vistaActual === 'maquinaria' && styles.inventoryTabTextActive,
              ]}
            >
              Maquinaria y Stock
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.inventoryTabButton, vistaActual === 'perdidas' && styles.inventoryTabActive]}
            onPress={() => {
              setVistaActual('perdidas');
              setCategoriaPerdidaSeleccionada(null);
            }}
          >
            <Text
              style={[
                styles.inventoryTabText,
                vistaActual === 'perdidas' && styles.inventoryTabTextActive,
              ]}
            >
              Piezas Perdidas ({metricas.totalMermaSemanal} Uds)
            </Text>
          </TouchableOpacity>
        </View>

        {/* --- VISTA 1: MAQUINARIA Y STOCK --- */}
        {vistaActual === 'maquinaria' ? (
          <>
            <View style={styles.summaryCard}>
              <View>
                <Text style={styles.summarySubtitle}>MÓDULO OPERATIVO</Text>
                <Text style={styles.summaryTitle}>
                  {maquinaActiva ? maquinaActiva.tag : 'Inventario de Planta'}
                </Text>
              </View>
              <View style={styles.badge}>
                <Text style={styles.badgeText}>
                  {maquinaActiva
                    ? `${maquinaActiva.piezas.length} REPUESTOS`
                    : `${metricas.totalStockUnidades} UDS TOTALES`}
                </Text>
              </View>
            </View>

            {!maquinaActiva ? (
              <>
                <Text style={styles.sectionTitle}>SELECCIONE UNA MÁQUINA DE TALLER:</Text>
                {maquinas.map((maquina) => {
                  const piezasBajas = maquina.piezas.filter((p) => p.stock <= p.stockMinimo).length;
                  return (
                    <TouchableOpacity
                      key={maquina.id}
                      style={styles.itemCard}
                      onPress={() => setMaquinaSeleccionada(maquina)}
                      activeOpacity={0.8}
                    >
                      <View style={styles.rowBetween}>
                        <Text style={styles.itemTag}>{maquina.tag}</Text>
                        {piezasBajas > 0 && (
                          <View style={styles.alertBadge}>
                            <Text style={styles.alertBadgeText}>{piezasBajas} BAJO STOCK</Text>
                          </View>
                        )}
                      </View>
                      <Text style={styles.itemTitle}>{maquina.nombre}</Text>
                      <Text style={styles.itemDetail}>{maquina.detalles}</Text>
                      <Text style={styles.actionPrompt}>Tocar para gestionar repuestos →</Text>
                    </TouchableOpacity>
                  );
                })}
              </>
            ) : (
              <>
                {/* Cabecera de Máquina Seleccionada */}
                <View style={[styles.itemCard, { backgroundColor: '#E8EAF6' }]}>
                  <Text style={styles.itemTag}>{maquinaActiva.tag}</Text>
                  <Text style={[styles.itemTitle, { fontSize: 16 }]}>{maquinaActiva.nombre}</Text>
                  <Text style={styles.itemDetail}>{maquinaActiva.detalles}</Text>
                </View>

                <View style={styles.rowBetween}>
                  <Text style={styles.sectionTitle}>REPUESTOS Y NIVELES DE STOCK:</Text>
                  <TouchableOpacity
                    style={styles.btnQuickReport}
                    onPress={() => abrirReporteMerma(null, maquinaActiva.id)}
                  >
                    <Text style={styles.btnQuickReportText}>+ Reportar Bajas</Text>
                  </TouchableOpacity>
                </View>

                {maquinaActiva.piezas.map((pieza) => {
                  const esCritico = pieza.stock <= pieza.stockMinimo;
                  return (
                    <View key={pieza.id} style={styles.itemCard}>
                      <View style={styles.rowBetween}>
                        <Text style={styles.itemTag}>{pieza.sku}</Text>
                        <View style={[styles.stockBadge, esCritico && styles.stockBadgeCritical]}>
                          <Text style={[styles.stockBadgeText, esCritico && styles.stockBadgeTextCritical]}>
                            {esCritico ? '⚠️ BAJO STOCK' : '✓ NORMAL'}
                          </Text>
                        </View>
                      </View>

                      <Text style={styles.itemTitle}>{pieza.nombre}</Text>

                      <View style={styles.stockRow}>
                        <Text style={styles.stockText}>
                          Stock:{' '}
                          <Text style={[styles.stockValue, esCritico && { color: COLORS.danger }]}>
                            {pieza.stock}
                          </Text>{' '}
                          {pieza.unidad}
                        </Text>
                        <Text style={styles.stockMinText}>(Mínimo requerido: {pieza.stockMinimo})</Text>
                      </View>

                      {/* Botones de acción directa en la UI */}
                      <View style={styles.actionButtonGroup}>
                        <TouchableOpacity
                          style={[styles.smallBtn, styles.btnMinus]}
                          onPress={() => modificarStock(maquinaActiva.id, pieza.id, -1)}
                          disabled={pieza.stock <= 0}
                        >
                          <Text style={styles.smallBtnText}>- 1 Consumo</Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                          style={[styles.smallBtn, styles.btnPlus]}
                          onPress={() => modificarStock(maquinaActiva.id, pieza.id, 1)}
                        >
                          <Text style={[styles.smallBtnText, { color: COLORS.primary }]}>+ 1 Ingreso</Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                          style={[styles.smallBtn, styles.btnMerma]}
                          onPress={() => abrirReporteMerma(pieza, maquinaActiva.id)}
                        >
                          <Text style={[styles.smallBtnText, { color: COLORS.danger }]}>⚠️ Merma</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  );
                })}

                <TouchableOpacity
                  style={styles.backButton}
                  onPress={() => setMaquinaSeleccionada(null)}
                >
                  <Text style={styles.backButtonText}>← Volver a lista de máquinas</Text>
                </TouchableOpacity>
              </>
            )}
          </>
        ) : (
          /* --- VISTA 2: PIEZAS PERDIDAS / CONTROL DE MERMA --- */
          <>
            <View style={[styles.summaryCard, { backgroundColor: COLORS.darkBg }]}>
              <View>
                <Text style={[styles.summarySubtitle, { color: COLORS.accentYellow }]}>
                  CONTROL DE MERMA SEMANAL
                </Text>
                <Text style={[styles.summaryTitle, { color: '#FFFFFF' }]}>Registro de Bajas</Text>
              </View>
              <View style={[styles.badge, { backgroundColor: '#1E293B' }]}>
                <Text style={[styles.badgeText, { color: COLORS.accentYellow }]}>
                  {metricas.totalMermaSemanal} UDS TOTALES
                </Text>
              </View>
            </View>

            <TouchableOpacity
              style={styles.btnReportarMermaPrincipal}
              onPress={() => abrirReporteMerma()}
              activeOpacity={0.85}
            >
              <Text style={styles.btnReportarMermaPrincipalText}>+ Reportar Nueva Pieza de Baja / Rota</Text>
            </TouchableOpacity>

            {!categoriaPerdidaSeleccionada ? (
              <>
                <Text style={styles.sectionTitle}>SELECCIONE CATEGORÍA DE BAJAS:</Text>

                <TouchableOpacity
                  style={styles.lostCategoryCard}
                  onPress={() => setCategoriaPerdidaSeleccionada('rotas')}
                  activeOpacity={0.8}
                >
                  <View style={styles.lostHeaderRow}>
                    <Text style={styles.lostCategoryTitle}>{piezasPerdidas.rotas.titulo}</Text>
                    <View style={[styles.lostBadgeCount, { backgroundColor: '#FEE2E2' }]}>
                      <Text style={[styles.lostBadgeText, { color: COLORS.danger }]}>
                        {piezasPerdidas.rotas.detalle.reduce((a, b) => a + b.cantidad, 0)} UDS
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.lostCategoryDesc}>{piezasPerdidas.rotas.descripcion}</Text>
                  <Text style={styles.lostActionPrompt}>Ver detalle de roturas ({piezasPerdidas.rotas.detalle.length} registros) →</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.lostCategoryCard}
                  onPress={() => setCategoriaPerdidaSeleccionada('fueraDeMedida')}
                  activeOpacity={0.8}
                >
                  <View style={styles.lostHeaderRow}>
                    <Text style={styles.lostCategoryTitle}>{piezasPerdidas.fueraDeMedida.titulo}</Text>
                    <View style={[styles.lostBadgeCount, { backgroundColor: '#FEF3C7' }]}>
                      <Text style={[styles.lostBadgeText, { color: COLORS.warning }]}>
                        {piezasPerdidas.fueraDeMedida.detalle.reduce((a, b) => a + b.cantidad, 0)} UDS
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.lostCategoryDesc}>{piezasPerdidas.fueraDeMedida.descripcion}</Text>
                  <Text style={styles.lostActionPrompt}>Ver registros fuera de tolerancia →</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.lostCategoryCard}
                  onPress={() => setCategoriaPerdidaSeleccionada('incompletas')}
                  activeOpacity={0.8}
                >
                  <View style={styles.lostHeaderRow}>
                    <Text style={styles.lostCategoryTitle}>{piezasPerdidas.incompletas.titulo}</Text>
                    <View style={[styles.lostBadgeCount, { backgroundColor: '#E0E7FF' }]}>
                      <Text style={[styles.lostBadgeText, { color: COLORS.primary }]}>
                        {piezasPerdidas.incompletas.detalle.reduce((a, b) => a + b.cantidad, 0)} UDS
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.lostCategoryDesc}>{piezasPerdidas.incompletas.descripcion}</Text>
                  <Text style={styles.lostActionPrompt}>Ver detalle de faltantes proveedor →</Text>
                </TouchableOpacity>
              </>
            ) : (
              <>
                <View style={[styles.itemCard, { backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0' }]}>
                  <Text style={styles.itemTag}>CATEGORÍA SEMANAL</Text>
                  <Text style={[styles.itemTitle, { fontSize: 18 }]}>
                    {piezasPerdidas[categoriaPerdidaSeleccionada].titulo}
                  </Text>
                  <Text style={styles.itemDetail}>
                    {piezasPerdidas[categoriaPerdidaSeleccionada].descripcion}
                  </Text>
                </View>

                <Text style={styles.sectionTitle}>PIEZAS REGISTRADAS ESTA SEMANA:</Text>

                {piezasPerdidas[categoriaPerdidaSeleccionada].detalle.length === 0 ? (
                  <View style={styles.emptyCard}>
                    <Text style={styles.emptyText}>No hay incidencias reportadas en esta categoría.</Text>
                  </View>
                ) : (
                  piezasPerdidas[categoriaPerdidaSeleccionada].detalle.map((item) => (
                    <View key={item.id} style={styles.itemCard}>
                      <View style={styles.rowBetween}>
                        <Text style={styles.itemTag}>{item.sku}</Text>
                        <Text style={[styles.orderQty, { fontSize: 14, color: COLORS.danger }]}>
                          -{item.cantidad} UDS
                        </Text>
                      </View>
                      <Text style={styles.itemTitle}>{item.nombre}</Text>
                      <Text style={styles.itemDetail}>Motivo / Causa: {item.causa}</Text>
                      {item.fecha && <Text style={styles.dateText}>Registrado: {item.fecha}</Text>}
                    </View>
                  ))
                )}

                <TouchableOpacity
                  style={styles.backButton}
                  onPress={() => setCategoriaPerdidaSeleccionada(null)}
                >
                  <Text style={styles.backButtonText}>← Volver a categorías de pérdidas</Text>
                </TouchableOpacity>
              </>
            )}
          </>
        )}

        {/* Botón para regresar al inicio */}
        <TouchableOpacity
          style={styles.bottomNavButton}
          onPress={() => navigation?.navigate('Inicio')}
          activeOpacity={0.8}
        >
          <Text style={styles.bottomNavButtonText}>← Regresar al Inicio</Text>
        </TouchableOpacity>
      </ScrollView>

      {/* Modal para reportar mermas */}
      <ModalRegistroMerma
        visible={modalMermaVisible}
        onClose={() => setModalMermaVisible(false)}
        preselectedPiece={piezaPreseleccionada}
        preselectedMachineId={maquinaPreseleccionadaId}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  inventoryTabRow: {
    flexDirection: 'row',
    marginBottom: 16,
    backgroundColor: '#E2E8F0',
    borderRadius: 8,
    padding: 3,
  },
  inventoryTabButton: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: 6,
  },
  inventoryTabActive: {
    backgroundColor: COLORS.cardBackground,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 1,
    elevation: 1,
  },
  inventoryTabText: {
    fontSize: 12,
    fontWeight: 'bold',
    color: COLORS.textSecondary,
  },
  inventoryTabTextActive: {
    color: COLORS.primary,
  },
  summaryCard: {
    backgroundColor: COLORS.badgeBg,
    padding: 16,
    borderRadius: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  summarySubtitle: {
    fontSize: 10,
    color: '#5C6BC0',
    fontWeight: 'bold',
  },
  summaryTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
  },
  badge: {
    backgroundColor: '#C5CAE9',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  badgeText: {
    fontSize: 10,
    color: '#1A237E',
    fontWeight: 'bold',
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: 'bold',
    color: COLORS.textSecondary,
    marginBottom: 8,
    marginTop: 6,
    letterSpacing: 0.5,
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  itemCard: {
    backgroundColor: COLORS.cardBackground,
    padding: 14,
    borderRadius: 10,
    marginBottom: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  itemTag: {
    fontSize: 10,
    backgroundColor: COLORS.badgeBg,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    color: '#3F51B5',
    fontWeight: 'bold',
  },
  alertBadge: {
    backgroundColor: '#FEE2E2',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  alertBadgeText: {
    fontSize: 9,
    fontWeight: 'bold',
    color: COLORS.danger,
  },
  itemTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    marginTop: 6,
  },
  itemDetail: {
    fontSize: 11,
    color: COLORS.textSecondary,
    marginTop: 4,
  },
  actionPrompt: {
    fontSize: 11,
    color: COLORS.primary,
    fontWeight: 'bold',
    marginTop: 8,
  },
  stockRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 6,
  },
  stockText: {
    fontSize: 13,
    color: COLORS.textSecondary,
  },
  stockValue: {
    fontSize: 16,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
  },
  stockMinText: {
    fontSize: 10,
    color: '#94A3B8',
  },
  stockBadge: {
    backgroundColor: '#E8F5E9',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  stockBadgeCritical: {
    backgroundColor: '#FEE2E2',
  },
  stockBadgeText: {
    fontSize: 9,
    fontWeight: 'bold',
    color: '#2E7D32',
  },
  stockBadgeTextCritical: {
    color: COLORS.danger,
  },
  actionButtonGroup: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    paddingTop: 10,
  },
  smallBtn: {
    flex: 1,
    paddingVertical: 6,
    borderRadius: 6,
    alignItems: 'center',
    borderWidth: 1,
  },
  btnMinus: {
    backgroundColor: '#F1F5F9',
    borderColor: '#CBD5E1',
  },
  btnPlus: {
    backgroundColor: '#EEF2FF',
    borderColor: '#C7D2FE',
  },
  btnMerma: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
  },
  smallBtnText: {
    fontSize: 11,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
  },
  btnQuickReport: {
    backgroundColor: '#FEE2E2',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  btnQuickReportText: {
    fontSize: 11,
    fontWeight: 'bold',
    color: COLORS.danger,
  },
  btnReportarMermaPrincipal: {
    backgroundColor: COLORS.danger,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    alignItems: 'center',
    marginBottom: 16,
  },
  btnReportarMermaPrincipalText: {
    color: '#FFFFFF',
    fontWeight: 'bold',
    fontSize: 13,
  },
  lostCategoryCard: {
    backgroundColor: COLORS.cardBackground,
    padding: 16,
    borderRadius: 10,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  lostHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  lostCategoryTitle: {
    fontSize: 15,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
  },
  lostBadgeCount: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  lostBadgeText: {
    fontSize: 12,
    fontWeight: 'bold',
  },
  lostCategoryDesc: {
    fontSize: 11,
    color: COLORS.textSecondary,
    marginBottom: 8,
  },
  lostActionPrompt: {
    fontSize: 12,
    fontWeight: 'bold',
    color: COLORS.primary,
  },
  backButton: {
    backgroundColor: COLORS.primary,
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 10,
    marginBottom: 20,
  },
  backButtonText: {
    color: '#FFFFFF',
    fontWeight: 'bold',
    fontSize: 14,
  },
  orderQty: {
    fontSize: 16,
    fontWeight: 'bold',
  },
  dateText: {
    fontSize: 10,
    color: '#94A3B8',
    marginTop: 2,
  },
  emptyCard: {
    padding: 20,
    alignItems: 'center',
    backgroundColor: COLORS.cardBackground,
    borderRadius: 8,
    marginBottom: 12,
  },
  emptyText: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  bottomNavButton: {
    backgroundColor: '#E0E7FF',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 10,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#C7D2FE',
  },
  bottomNavButtonText: {
    color: COLORS.primary,
    fontSize: 13,
    fontWeight: 'bold',
  },
});
