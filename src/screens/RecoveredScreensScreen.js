import React, { useMemo, useState } from 'react';
import {
  Alert,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { COLORS } from '../constants/colors';
import { useApp } from '../context/AppContext';
import ModalNuevoPedido from '../components/ModalNuevoPedido';
import ModalRegistroMerma from '../components/ModalRegistroMerma';

const TABS = [
  { id: 'Inicio', label: 'Inicio', icon: '⌂' },
  { id: 'Inventario', label: 'Inventario', icon: '▤' },
  { id: 'Pedidos', label: 'Pedidos', icon: '▣' },
];

const LOSS_LABELS = {
  rotas: 'Piezas Rotas / Dañadas',
  fueraDeMedida: 'Fuera de Medida / Tolerancia',
  incompletas: 'Llegaron Incompletas / Faltantes',
};

function ActionButton({ label, onPress, variant = 'secondary', disabled = false, compact = false }) {
  return (
    <TouchableOpacity
      accessibilityRole="button"
      activeOpacity={0.78}
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.actionButton,
        compact && styles.actionButtonCompact,
        styles[`actionButton_${variant}`],
        disabled && styles.actionButtonDisabled,
      ]}
    >
      <Text style={[styles.actionButtonText, styles[`actionButtonText_${variant}`]]}>{label}</Text>
    </TouchableOpacity>
  );
}

function MetricCard({ label, value, detail, accent = COLORS.primary }) {
  return (
    <View style={styles.metricCard}>
      <Text style={styles.metricLabel}>{label}</Text>
      <Text style={[styles.metricValue, { color: accent }]}>{value}</Text>
      {!!detail && <Text style={styles.metricDetail}>{detail}</Text>}
    </View>
  );
}

function SectionHeading({ children, action, onAction }) {
  return (
    <View style={styles.sectionHeading}>
      <Text style={styles.sectionTitle}>{children}</Text>
      {!!action && (
        <TouchableOpacity accessibilityRole="button" onPress={onAction} activeOpacity={0.75}>
          <Text style={styles.sectionAction}>{action}</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

export default function RecoveredScreensScreen({ navigation }) {
  const {
    empresaSeleccionada,
    maquinas,
    modificarStock,
    piezasPerdidas,
    pedidos,
    recibirPedido,
    cerrarSesion,
    metricas,
  } = useApp();

  const [activeTab, setActiveTab] = useState('Inicio');
  const [inventoryMode, setInventoryMode] = useState('stock');
  const [selectedMachineId, setSelectedMachineId] = useState(null);
  const [expandedLoss, setExpandedLoss] = useState(null);
  const [reportVisible, setReportVisible] = useState(false);
  const [reportTarget, setReportTarget] = useState(null);
  const [orderVisible, setOrderVisible] = useState(false);

  const selectedMachine = maquinas.find((machine) => machine.id === selectedMachineId)
    || maquinas[0]
    || null;

  const orderSummary = useMemo(() => {
    const skus = new Set();
    let units = 0;
    pedidos.forEach((order) => {
      order.items.forEach((item) => {
        skus.add(item.sku);
        units += Number(item.cantidad) || 0;
      });
    });
    return { skuCount: skus.size, units };
  }, [pedidos]);

  const criticalParts = useMemo(
    () => maquinas.flatMap((machine) => machine.piezas
      .filter((part) => part.stock <= part.stockMinimo)
      .map((part) => ({ ...part, machine }))),
    [maquinas]
  );

  const totalLosses = Object.values(piezasPerdidas).reduce(
    (total, category) => total + category.detalle.reduce((sum, item) => sum + item.cantidad, 0),
    0
  );

  const pageTitle = activeTab === 'Inventario'
    ? 'Inventario'
    : activeTab === 'Pedidos'
      ? 'Pedidos y Despacho'
      : 'Inicio';

  const openReport = (piece = null, machineId = null) => {
    setReportTarget({ piece, machineId });
    setReportVisible(true);
  };

  const confirmReceipt = (order) => {
    Alert.alert(
      'Confirmar recepción',
      `¿Marcar ${order.codigo} como recibido e ingresar sus piezas al stock?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Ingresar stock', onPress: () => recibirPedido(order.id) },
      ]
    );
  };

  const renderHome = () => (
    <>
      <View style={styles.terminalPill}>
        <View style={styles.onlineDot} />
        <Text style={styles.terminalText}>
          TERMINAL PLANTA: {(empresaSeleccionada?.planta || 'SIN PLANTA SELECCIONADA').toUpperCase()}
        </Text>
      </View>

      <TouchableOpacity
        accessibilityRole="button"
        activeOpacity={0.82}
        onPress={() => setActiveTab('Inventario')}
        style={styles.featureCard}
      >
        <View style={styles.featureCardHeading}>
          <Text style={styles.featureTitleDark}>INVENTARIO</Text>
          <Text style={styles.featureArrowDark}>→</Text>
        </View>
        <Text style={styles.featureDescriptionDark}>
          {metricas.totalStockUnidades.toLocaleString('es-MX')} ítems en stock disponible
          {' '}({metricas.totalPiezasRegistradas} SKUs)
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        accessibilityRole="button"
        activeOpacity={0.82}
        onPress={() => setActiveTab('Pedidos')}
        style={[styles.featureCard, styles.featureCardBlue]}
      >
        <View style={styles.featureCardHeading}>
          <Text style={styles.featureTitleLight}>PEDIDOS Y DESPACHO</Text>
          <Text style={styles.featureArrowLight}>→</Text>
        </View>
        <Text style={styles.featureDescriptionLight}>
          {metricas.ordenesEnTransito} órdenes activas en tránsito logístico
        </Text>
      </TouchableOpacity>

      <SectionHeading>RESUMEN DE OPERACIÓN Y MERMA</SectionHeading>
      <View style={styles.summaryRow}>
        <MetricCard
          label="STOCK TOTAL"
          value={metricas.totalStockUnidades.toLocaleString('es-MX')}
          detail="unidades"
        />
        <MetricCard
          label="MERMA REGISTRADA"
          value={totalLosses}
          detail="unidades"
          accent={COLORS.danger}
        />
        <MetricCard
          label="PEDIDOS ACTIVOS"
          value={metricas.ordenesEnTransito}
          detail="en tránsito"
        />
      </View>

      <SectionHeading
        action="VER INVENTARIO  ›"
        onAction={() => setActiveTab('Inventario')}
      >
        ESTADO TALLER Y PLANTA
      </SectionHeading>
      <View style={styles.statusRow}>
        <MetricCard
          label="PIEZAS CRÍTICAS"
          value={metricas.piezasCriticasCount}
          detail="bajo stock"
          accent={COLORS.danger}
        />
        <MetricCard
          label="EQUIPOS"
          value={maquinas.length}
          detail="registrados"
          accent="#B7791F"
        />
      </View>

      <View style={styles.whiteCard}>
        <Text style={styles.cardEyebrow}>REVISIÓN INMEDIATA SUGERIDA</Text>
        {criticalParts.length === 0 ? (
          <Text style={styles.mutedBody}>No hay piezas por debajo de su mínimo registrado.</Text>
        ) : criticalParts.slice(0, 3).map(({ id, sku, nombre, stock, unidad, machine }) => (
          <TouchableOpacity
            key={`${machine.id}-${id}`}
            onPress={() => {
              setSelectedMachineId(machine.id);
              setActiveTab('Inventario');
            }}
            style={styles.suggestionRow}
          >
            <View style={styles.suggestionIcon}>
              <Text style={styles.suggestionIconText}>!</Text>
            </View>
            <View style={styles.flexOne}>
              <Text numberOfLines={1} style={styles.suggestionName}>{nombre}</Text>
              <Text style={styles.suggestionMeta}>{sku} · {machine.tag}</Text>
            </View>
            <Text style={styles.quantityBadge}>{stock} {unidad}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <View style={styles.homeActions}>
        <ActionButton
          label="Mi cuenta y PIN"
          onPress={() => navigation.navigate('Supervisor')}
        />
        <ActionButton
          label="Cambiar planta industrial"
          onPress={() => navigation.navigate('AppTabs', { screen: 'Empresa' })}
          variant="tint"
        />
      </View>
    </>
  );

  const renderInventory = () => (
    <>
      <View style={styles.segmentedControl}>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityState={{ selected: inventoryMode === 'stock' }}
          onPress={() => setInventoryMode('stock')}
          style={[styles.segment, inventoryMode === 'stock' && styles.segmentSelected]}
        >
          <Text style={[styles.segmentText, inventoryMode === 'stock' && styles.segmentTextSelected]}>
            Maquinaria y Stock
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityState={{ selected: inventoryMode === 'losses' }}
          onPress={() => {
            setInventoryMode('losses');
            setExpandedLoss(null);
          }}
          style={[styles.segment, inventoryMode === 'losses' && styles.segmentSelected]}
        >
          <Text style={[styles.segmentText, inventoryMode === 'losses' && styles.segmentTextSelected]}>
            Piezas Perdidas ({totalLosses} Uds)
          </Text>
        </TouchableOpacity>
      </View>

      {inventoryMode === 'stock' ? (
        <>
          <View style={styles.moduleCard}>
            <Text style={styles.cardEyebrow}>MÓDULO OPERATIVO</Text>
            <Text style={styles.moduleTitle}>
              {selectedMachine?.tag || 'Inventario de Planta'}
            </Text>
            <Text style={styles.moduleCount}>
              {selectedMachine?.piezas.length || 0} REPUESTOS
            </Text>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.machinePicker}
          >
            {maquinas.map((machine) => {
              const isSelected = machine.id === selectedMachine?.id;
              return (
                <TouchableOpacity
                  key={machine.id}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSelected }}
                  onPress={() => setSelectedMachineId(machine.id)}
                  style={[styles.machineChip, isSelected && styles.machineChipSelected]}
                >
                  <Text style={[styles.machineChipText, isSelected && styles.machineChipTextSelected]}>
                    {machine.tag}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {!!selectedMachine && (
            <View style={styles.machineSummary}>
              <Text style={styles.machineSummaryTag}>{selectedMachine.tag}</Text>
              <Text style={styles.machineSummaryName}>{selectedMachine.nombre}</Text>
              <Text style={styles.machineSummaryDetails}>{selectedMachine.detalles}</Text>
            </View>
          )}

          <SectionHeading
            action="+ Reportar bajas"
            onAction={() => openReport(null, selectedMachine?.id)}
          >
            REPUESTOS Y NIVELES DE STOCK
          </SectionHeading>

          {selectedMachine?.piezas.map((piece) => {
            const isCritical = piece.stock <= piece.stockMinimo;
            return (
              <View key={piece.id} style={styles.partCard}>
                <View style={styles.partHeader}>
                  <Text style={styles.skuBadge}>{piece.sku}</Text>
                  <Text style={[styles.stockStatus, isCritical && styles.stockStatusLow]}>
                    {isCritical ? '● BAJO STOCK' : '✓ NORMAL'}
                  </Text>
                </View>
                <Text style={styles.partName}>{piece.nombre}</Text>
                <Text style={styles.partStock}>
                  Stock: <Text style={styles.partStockValue}>{piece.stock} {piece.unidad}</Text>
                  <Text style={styles.partMinimum}>  ·  Mínimo: {piece.stockMinimo}</Text>
                </Text>
                <View style={styles.partActions}>
                  <ActionButton
                    compact
                    label="−1 Consumo"
                    disabled={piece.stock <= 0}
                    onPress={() => modificarStock(selectedMachine.id, piece.id, -1)}
                  />
                  <ActionButton
                    compact
                    label="+1 Ingreso"
                    onPress={() => modificarStock(selectedMachine.id, piece.id, 1)}
                    variant="tint"
                  />
                  <ActionButton
                    compact
                    label="Merma"
                    onPress={() => openReport(piece, selectedMachine.id)}
                    variant="dangerTint"
                  />
                </View>
              </View>
            );
          })}
        </>
      ) : (
        <>
          <View style={styles.moduleCardDark}>
            <Text style={styles.lossEyebrow}>CONTROL DE MERMA SEMANAL</Text>
            <Text style={styles.moduleTitleLight}>Registro de Bajas</Text>
            <Text style={styles.lossTotal}>{totalLosses} UDS TOTALES</Text>
          </View>
          <ActionButton
            label="+ Reportar Nueva Pieza de Baja / Rota"
            onPress={() => openReport()}
            variant="danger"
          />
          <SectionHeading>SELECCIONE CATEGORÍA DE BAJAS</SectionHeading>
          {Object.entries(piezasPerdidas).map(([key, category]) => {
            const quantity = category.detalle.reduce((sum, item) => sum + item.cantidad, 0);
            const isExpanded = expandedLoss === key;
            return (
              <View key={key} style={styles.lossCard}>
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityState={{ expanded: isExpanded }}
                  onPress={() => setExpandedLoss(isExpanded ? null : key)}
                  style={styles.lossCardHeader}
                >
                  <View style={styles.flexOne}>
                    <Text style={styles.lossTitle}>{category.titulo || LOSS_LABELS[key] || key}</Text>
                    <Text style={styles.lossDescription}>{category.descripcion}</Text>
                  </View>
                  <Text style={styles.lossQuantity}>{quantity} UDS</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  accessibilityRole="button"
                  onPress={() => setExpandedLoss(isExpanded ? null : key)}
                >
                  <Text style={styles.lossDetailsLink}>
                    {isExpanded ? 'Ocultar registros' : `Ver detalle (${category.detalle.length} registros)`} →
                  </Text>
                </TouchableOpacity>
                {isExpanded && category.detalle.map((item) => (
                  <View key={item.id} style={styles.lossItem}>
                    <View style={styles.flexOne}>
                      <Text style={styles.lossItemName}>{item.nombre}</Text>
                      <Text style={styles.lossItemMeta}>{item.sku} · {item.fecha}</Text>
                      <Text style={styles.lossItemMeta}>{item.causa}</Text>
                    </View>
                    <Text style={styles.lossItemQuantity}>{item.cantidad}</Text>
                  </View>
                ))}
              </View>
            );
          })}
          <ActionButton
            label="← Regresar al Inventario"
            onPress={() => setInventoryMode('stock')}
            variant="tint"
          />
        </>
      )}
    </>
  );

  const renderOrders = () => (
    <>
      <View style={styles.ordersHero}>
        <Text style={styles.cardEyebrowLight}>GESTIÓN LOGÍSTICA</Text>
        <View style={styles.ordersHeroRow}>
          <Text style={styles.ordersHeroTitle}>Órdenes de Taller</Text>
          <Text style={styles.orderHeroCode}>
            {pedidos.find((order) => order.estado === 'En Tránsito')?.codigo || 'SIN PENDIENTES'}
          </Text>
        </View>
      </View>

      <ActionButton
        label="+ Crear Nueva Orden de Pedido"
        onPress={() => setOrderVisible(true)}
        variant="primary"
      />

      <View style={styles.summaryRow}>
        <MetricCard label="SKUs REQUERIDOS" value={orderSummary.skuCount} detail="ítems únicos" />
        <MetricCard label="VOLUMEN TOTAL" value={orderSummary.units} detail="unidades" />
      </View>

      <SectionHeading>ÓRDENES EN PROCESO Y RECIBIDAS</SectionHeading>
      {pedidos.map((order) => {
        const inTransit = order.estado === 'En Tránsito';
        return (
          <View key={order.id} style={styles.orderCard}>
            <View style={styles.orderCardHeader}>
              <View style={styles.flexOne}>
                <Text style={styles.orderCode}>{order.codigo}</Text>
                <Text style={styles.orderSupplier}>Proveedor: {order.proveedor}</Text>
              </View>
              <Text style={[styles.orderStatus, inTransit ? styles.orderStatusTransit : styles.orderStatusReceived]}>
                {inTransit ? 'EN TRÁNSITO' : 'RECIBIDO'}
              </Text>
            </View>
            {order.items.map((item, index) => (
              <View key={`${item.sku}-${index}`} style={styles.orderItem}>
                <View style={styles.flexOne}>
                  <Text style={styles.skuBadge}>{item.sku}</Text>
                  <Text style={styles.orderItemName}>{item.nombre}</Text>
                </View>
                <Text style={styles.orderItemQuantity}>
                  {item.cantidad} <Text style={styles.orderItemUnit}>UDS</Text>
                </Text>
              </View>
            ))}
            {inTransit && (
              <ActionButton
                label="✓ Marcar como Recibido e Ingresar a Stock"
                onPress={() => confirmReceipt(order)}
                variant="successTint"
              />
            )}
          </View>
        );
      })}
    </>
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right', 'bottom']}>
      <StatusBar barStyle="dark-content" backgroundColor={COLORS.background} />
      <View style={styles.header}>
        <TouchableOpacity
          accessibilityRole="button"
          onPress={() => navigation.navigate('AppTabs', { screen: 'Empresa' })}
          style={styles.brandBlock}
        >
          <View style={styles.brandMark}><Text style={styles.brandMarkText}>B</Text></View>
          <View>
            <View style={styles.brandLabelRow}>
              <View style={styles.onlineDot} />
              <Text style={styles.brandLabel}>BOLTSTOCK</Text>
            </View>
            <Text style={styles.headerTitle}>{pageTitle}</Text>
          </View>
        </TouchableOpacity>
        <View style={styles.headerActions}>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Cambiar de planta"
            onPress={() => navigation.navigate('AppTabs', { screen: 'Empresa' })}
            style={styles.headerIconButton}
          >
            <Text style={styles.headerIcon}>⌂</Text>
          </TouchableOpacity>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Bloquear terminal"
            onPress={cerrarSesion}
            style={styles.lockButton}
          >
            <Text style={styles.lockButtonText}>Bloquear</Text>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {activeTab === 'Inicio' && renderHome()}
        {activeTab === 'Inventario' && renderInventory()}
        {activeTab === 'Pedidos' && renderOrders()}
      </ScrollView>

      <View style={styles.bottomBar}>
        {TABS.map((tab) => {
          const selected = activeTab === tab.id;
          return (
            <TouchableOpacity
              key={tab.id}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              onPress={() => setActiveTab(tab.id)}
              style={styles.bottomTab}
            >
              <Text style={[styles.bottomIcon, selected && styles.bottomIconSelected]}>{tab.icon}</Text>
              <Text style={[styles.bottomLabel, selected && styles.bottomLabelSelected]}>{tab.label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <ModalRegistroMerma
        visible={reportVisible}
        onClose={() => setReportVisible(false)}
        preselectedPiece={reportTarget?.piece || null}
        preselectedMachineId={reportTarget?.machineId || null}
      />
      <ModalNuevoPedido visible={orderVisible} onClose={() => setOrderVisible(false)} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  header: {
    minHeight: 72,
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: COLORS.cardBackground,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: '#E8EAF1',
  },
  brandBlock: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  brandMark: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: '#E8EEFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandMarkText: {
    color: COLORS.primary,
    fontSize: 24,
    fontWeight: '900',
  },
  brandLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  onlineDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#38B98D',
  },
  brandLabel: {
    color: COLORS.primary,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.4,
  },
  headerTitle: {
    color: COLORS.textPrimary,
    fontSize: 20,
    fontWeight: '700',
    marginTop: 1,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerIconButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F3F5FC',
  },
  headerIcon: {
    fontSize: 22,
    color: COLORS.primary,
  },
  lockButton: {
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#D8DEEA',
    backgroundColor: '#FAFBFE',
  },
  lockButtonText: {
    fontSize: 12,
    color: COLORS.textPrimary,
    fontWeight: '700',
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 28,
    gap: 12,
  },
  terminalPill: {
    minHeight: 42,
    borderRadius: 24,
    backgroundColor: '#E8EAF6',
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 2,
  },
  terminalText: {
    color: '#334C91',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.6,
    textAlign: 'center',
    flexShrink: 1,
  },
  featureCard: {
    minHeight: 118,
    borderRadius: 16,
    paddingHorizontal: 20,
    paddingVertical: 18,
    justifyContent: 'center',
    backgroundColor: COLORS.accentYellow,
    elevation: 2,
  },
  featureCardBlue: {
    backgroundColor: COLORS.primary,
  },
  featureCardHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  featureTitleDark: {
    fontSize: 23,
    fontWeight: '800',
    color: '#433A00',
  },
  featureTitleLight: {
    fontSize: 21,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  featureArrowDark: {
    fontSize: 30,
    color: '#514800',
  },
  featureArrowLight: {
    fontSize: 30,
    color: '#FFFFFF',
  },
  featureDescriptionDark: {
    fontSize: 14,
    color: '#65590B',
  },
  featureDescriptionLight: {
    fontSize: 14,
    color: '#E6ECFF',
  },
  sectionHeading: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
    marginBottom: 1,
  },
  sectionTitle: {
    color: '#5E6370',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.5,
    flexShrink: 1,
  },
  sectionAction: {
    color: COLORS.primary,
    fontSize: 11,
    fontWeight: '800',
    marginLeft: 8,
  },
  summaryRow: {
    flexDirection: 'row',
    gap: 8,
  },
  statusRow: {
    flexDirection: 'row',
    gap: 10,
  },
  metricCard: {
    flex: 1,
    minWidth: 0,
    minHeight: 92,
    borderRadius: 14,
    paddingHorizontal: 11,
    paddingVertical: 13,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#EAECF2',
  },
  metricLabel: {
    color: '#676D7A',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  metricValue: {
    color: COLORS.textPrimary,
    fontSize: 22,
    fontWeight: '800',
    marginTop: 6,
  },
  metricDetail: {
    color: '#7D8290',
    fontSize: 10,
    marginTop: 1,
  },
  whiteCard: {
    backgroundColor: COLORS.cardBackground,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E9EBF2',
  },
  cardEyebrow: {
    color: '#5E6370',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.6,
    marginBottom: 10,
  },
  mutedBody: {
    color: '#747A87',
    fontSize: 13,
    paddingVertical: 10,
  },
  suggestionRow: {
    minHeight: 58,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    borderTopWidth: 1,
    borderTopColor: '#F0F1F6',
  },
  suggestionIcon: {
    width: 34,
    height: 34,
    borderRadius: 9,
    backgroundColor: '#FFF0EA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  suggestionIconText: {
    color: COLORS.danger,
    fontSize: 18,
    fontWeight: '800',
  },
  flexOne: {
    flex: 1,
    minWidth: 0,
  },
  suggestionName: {
    color: COLORS.textPrimary,
    fontSize: 12,
    fontWeight: '700',
  },
  suggestionMeta: {
    color: '#737988',
    fontSize: 10,
    marginTop: 3,
  },
  quantityBadge: {
    color: COLORS.danger,
    backgroundColor: '#FFF0ED',
    fontSize: 10,
    fontWeight: '800',
    overflow: 'hidden',
    paddingHorizontal: 7,
    paddingVertical: 5,
    borderRadius: 6,
  },
  homeActions: {
    gap: 8,
    marginTop: 2,
  },
  actionButton: {
    minHeight: 46,
    paddingHorizontal: 12,
    paddingVertical: 11,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 12,
    borderColor: '#D7DDEA',
    backgroundColor: '#FFFFFF',
  },
  actionButtonCompact: {
    minHeight: 40,
    flex: 1,
    paddingHorizontal: 6,
    paddingVertical: 8,
    borderRadius: 10,
  },
  actionButton_primary: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  actionButton_secondary: {
    backgroundColor: '#FFFFFF',
  },
  actionButton_tint: {
    backgroundColor: '#EDF1FF',
    borderColor: '#D4DCFA',
  },
  actionButton_danger: {
    backgroundColor: COLORS.danger,
    borderColor: COLORS.danger,
  },
  actionButton_dangerTint: {
    backgroundColor: '#FFF0EF',
    borderColor: '#F6D6D4',
  },
  actionButton_successTint: {
    backgroundColor: '#E8FAF3',
    borderColor: '#B9EBD6',
  },
  actionButtonDisabled: {
    opacity: 0.45,
  },
  actionButtonText: {
    color: COLORS.textPrimary,
    fontSize: 11,
    fontWeight: '700',
    textAlign: 'center',
  },
  actionButtonText_primary: {
    color: '#FFFFFF',
  },
  actionButtonText_secondary: {
    color: COLORS.textPrimary,
  },
  actionButtonText_tint: {
    color: COLORS.primary,
  },
  actionButtonText_danger: {
    color: '#FFFFFF',
  },
  actionButtonText_dangerTint: {
    color: COLORS.danger,
  },
  actionButtonText_successTint: {
    color: '#087B5D',
  },
  segmentedControl: {
    flexDirection: 'row',
    backgroundColor: '#E5E9F1',
    borderRadius: 14,
    padding: 4,
    marginBottom: 4,
  },
  segment: {
    flex: 1,
    minHeight: 48,
    paddingHorizontal: 8,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentSelected: {
    backgroundColor: '#FFFFFF',
    elevation: 1,
  },
  segmentText: {
    color: '#656B77',
    fontSize: 11,
    fontWeight: '700',
    textAlign: 'center',
  },
  segmentTextSelected: {
    color: COLORS.primary,
  },
  moduleCard: {
    backgroundColor: '#E8EAF6',
    borderLeftWidth: 4,
    borderLeftColor: COLORS.primary,
    borderRadius: 15,
    padding: 17,
    position: 'relative',
  },
  moduleTitle: {
    color: COLORS.textPrimary,
    fontSize: 22,
    fontWeight: '800',
    marginTop: 3,
    paddingRight: 100,
  },
  moduleCount: {
    position: 'absolute',
    top: 26,
    right: 12,
    color: COLORS.primaryDark,
    backgroundColor: '#DCE3FF',
    fontSize: 10,
    fontWeight: '800',
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 8,
  },
  machinePicker: {
    gap: 8,
    paddingVertical: 1,
  },
  machineChip: {
    borderWidth: 1,
    borderColor: '#DADEEA',
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 11,
    paddingVertical: 8,
  },
  machineChipSelected: {
    borderColor: COLORS.primary,
    backgroundColor: '#E9EEFF',
  },
  machineChipText: {
    color: '#555C6A',
    fontSize: 10,
    fontWeight: '700',
  },
  machineChipTextSelected: {
    color: COLORS.primary,
  },
  machineSummary: {
    padding: 15,
    backgroundColor: '#FFFFFF',
    borderRadius: 15,
    borderWidth: 1,
    borderColor: '#E9EBF2',
  },
  machineSummaryTag: {
    color: COLORS.primary,
    fontSize: 11,
    fontWeight: '800',
    marginBottom: 6,
  },
  machineSummaryName: {
    color: COLORS.textPrimary,
    fontSize: 18,
    fontWeight: '700',
  },
  machineSummaryDetails: {
    color: '#6E7481',
    fontSize: 12,
    marginTop: 6,
  },
  partCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 15,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E7EAF0',
    gap: 8,
  },
  partHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  skuBadge: {
    color: '#42548B',
    backgroundColor: '#E8EAF6',
    paddingHorizontal: 7,
    paddingVertical: 4,
    borderRadius: 6,
    fontSize: 10,
    fontWeight: '800',
    alignSelf: 'flex-start',
    overflow: 'hidden',
  },
  stockStatus: {
    color: '#237650',
    backgroundColor: '#E8F7ED',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 7,
    overflow: 'hidden',
    fontSize: 9,
    fontWeight: '800',
  },
  stockStatusLow: {
    color: '#AD392F',
    backgroundColor: '#FFF0ED',
  },
  partName: {
    color: COLORS.textPrimary,
    fontSize: 15,
    fontWeight: '700',
  },
  partStock: {
    color: '#6E7481',
    fontSize: 12,
  },
  partStockValue: {
    color: COLORS.textPrimary,
    fontSize: 16,
    fontWeight: '800',
  },
  partMinimum: {
    color: '#828895',
    fontSize: 10,
  },
  partActions: {
    flexDirection: 'row',
    gap: 7,
    marginTop: 3,
  },
  moduleCardDark: {
    minHeight: 112,
    borderRadius: 17,
    backgroundColor: COLORS.darkBg,
    padding: 18,
    justifyContent: 'center',
    position: 'relative',
  },
  lossEyebrow: {
    color: COLORS.accentYellow,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  moduleTitleLight: {
    color: '#FFFFFF',
    fontSize: 21,
    fontWeight: '800',
    marginTop: 6,
  },
  lossTotal: {
    position: 'absolute',
    right: 12,
    top: 20,
    color: '#FFCE43',
    backgroundColor: '#202940',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 6,
    fontSize: 10,
    fontWeight: '800',
  },
  lossCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 15,
    borderWidth: 1,
    borderColor: '#E7EAF0',
    padding: 15,
    gap: 10,
  },
  lossCardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  lossTitle: {
    color: COLORS.textPrimary,
    fontSize: 15,
    fontWeight: '700',
  },
  lossDescription: {
    color: '#797F8D',
    fontSize: 11,
    marginTop: 5,
  },
  lossQuantity: {
    color: COLORS.danger,
    backgroundColor: '#FFE9E8',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 6,
    overflow: 'hidden',
    fontSize: 10,
    fontWeight: '800',
  },
  lossDetailsLink: {
    color: COLORS.primaryDark,
    fontSize: 12,
    fontWeight: '700',
  },
  lossItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderTopWidth: 1,
    borderTopColor: '#EDF0F5',
    paddingTop: 10,
  },
  lossItemName: {
    color: COLORS.textPrimary,
    fontSize: 12,
    fontWeight: '700',
  },
  lossItemMeta: {
    color: '#747A87',
    fontSize: 10,
    marginTop: 3,
  },
  lossItemQuantity: {
    color: COLORS.danger,
    fontSize: 16,
    fontWeight: '800',
  },
  ordersHero: {
    minHeight: 116,
    borderRadius: 17,
    padding: 18,
    justifyContent: 'center',
    backgroundColor: COLORS.primaryDark,
  },
  cardEyebrowLight: {
    color: '#B7CCFF',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  ordersHeroRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    marginTop: 8,
  },
  ordersHeroTitle: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '800',
    flexShrink: 1,
  },
  orderHeroCode: {
    color: '#FFD348',
    backgroundColor: '#103E87',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 6,
    fontSize: 10,
    fontWeight: '800',
    overflow: 'hidden',
    maxWidth: 132,
    textAlign: 'center',
  },
  orderCard: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E8EAF0',
    borderRadius: 16,
    padding: 14,
    gap: 11,
  },
  orderCardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 9,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#EDF0F5',
  },
  orderCode: {
    color: COLORS.textPrimary,
    fontSize: 17,
    fontWeight: '800',
  },
  orderSupplier: {
    color: '#7B818D',
    fontSize: 11,
    marginTop: 3,
  },
  orderStatus: {
    overflow: 'hidden',
    borderRadius: 7,
    paddingHorizontal: 8,
    paddingVertical: 6,
    fontSize: 9,
    fontWeight: '800',
  },
  orderStatusTransit: {
    color: '#986700',
    backgroundColor: '#FFF2C6',
  },
  orderStatusReceived: {
    color: '#2A754E',
    backgroundColor: '#E6F6EA',
  },
  orderItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  orderItemName: {
    color: COLORS.textPrimary,
    fontSize: 13,
    fontWeight: '700',
    marginTop: 6,
  },
  orderItemQuantity: {
    color: COLORS.textPrimary,
    fontSize: 18,
    fontWeight: '800',
  },
  orderItemUnit: {
    color: '#777D89',
    fontSize: 9,
    fontWeight: '700',
  },
  bottomBar: {
    minHeight: 68,
    backgroundColor: '#F1F2FC',
    borderTopWidth: 1,
    borderTopColor: '#E8EAF4',
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingBottom: 3,
  },
  bottomTab: {
    flex: 1,
    minHeight: 58,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  bottomIcon: {
    color: '#5F6572',
    fontSize: 21,
    lineHeight: 24,
  },
  bottomIconSelected: {
    color: COLORS.primary,
  },
  bottomLabel: {
    color: '#5F6572',
    fontSize: 11,
  },
  bottomLabelSelected: {
    color: COLORS.primary,
    fontWeight: '700',
  },
});
