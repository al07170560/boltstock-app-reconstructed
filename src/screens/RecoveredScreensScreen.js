import React, { useMemo, useState } from 'react';
import {
  Alert,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { COLORS } from '../constants/colors';
import { useApp } from '../context/AppContext';
import { normalizarEstadoPedido, puedeVerCostos } from '../domain/businessRules';
import ModalNuevoPedido from '../components/ModalNuevoPedido';
import ProductionAnalyticsScreen from './ProductionAnalyticsScreen';

const BASE_TABS = [
  { id: 'Inicio', label: 'Inicio', icon: '⌂' },
  { id: 'Inventario', label: 'Inventario', icon: '▤' },
  { id: 'Pedidos', label: 'Pedidos', icon: '▣' },
];

const WASTE_CATEGORY_LABELS = {
  fueraDeMedida: 'Medidas incorrectas o tolerancia',
  rotas: 'Piezas rotas o dañadas',
  incompletas: 'Faltantes o paquetes incompletos',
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

function MetricCard({ label, value, detail, accent = COLORS.primary, onPress }) {
  const content = (
    <>
      <Text style={styles.metricLabel}>{label}</Text>
      <Text style={[styles.metricValue, { color: accent }]}>{value}</Text>
      {!!detail && <Text style={styles.metricDetail}>{detail}</Text>}
    </>
  );

  if (onPress) {
    return (
      <TouchableOpacity
        accessibilityRole="button"
        activeOpacity={0.78}
        onPress={onPress}
        style={styles.metricCard}
      >
        {content}
      </TouchableOpacity>
    );
  }

  return <View style={styles.metricCard}>{content}</View>;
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
    pedidos,
    piezasPerdidas,
    categoriasMerma,
    mantenimientos,
    usuarioActual,
    recibirPedido,
    cancelarPedido,
    registrarMerma,
    cerrarSesion,
    metricas,
  } = useApp();

  const [activeTab, setActiveTab] = useState('Inicio');
  const [inventoryMode, setInventoryMode] = useState('stock');
  const [stockFilter, setStockFilter] = useState('all');
  const [stockPage, setStockPage] = useState(0);
  const [orderFilter, setOrderFilter] = useState('En proceso');
  const [selectedMachineId, setSelectedMachineId] = useState(null);
  const [orderVisible, setOrderVisible] = useState(false);
  const [wasteSubTab, setWasteSubTab] = useState('register');
  const [wasteMachineId, setWasteMachineId] = useState(null);
  const [wastePage, setWastePage] = useState(0);
  const [maintenancePage, setMaintenancePage] = useState(0);
  const [wasteCategory, setWasteCategory] = useState('fueraDeMedida');
  const [wastePartKey, setWastePartKey] = useState('');
  const [wasteQuantity, setWasteQuantity] = useState('');
  const [wasteReason, setWasteReason] = useState('');
  const [savingWaste, setSavingWaste] = useState(false);

  const tabsVisibles = useMemo(() => (
    puedeVerCostos(usuarioActual?.rol)
      ? [...BASE_TABS, { id: 'Costos', label: 'Costos', icon: '$' }]
      : BASE_TABS
  ), [usuarioActual?.rol]);

  const selectedMachine = maquinas.find((machine) => machine.id === selectedMachineId)
    || maquinas[0]
    || null;

  const selectedWasteMachine = maquinas.find((machine) => machine.id === wasteMachineId)
    || maquinas[0]
    || null;

  const wasteMachineParts = useMemo(
    () => (selectedWasteMachine?.piezas || []).map((part) => ({
      ...part,
      maquinaId: selectedWasteMachine.id,
      maquinaNombre: selectedWasteMachine.nombre,
      maquinaTag: selectedWasteMachine.tag,
    })),
    [selectedWasteMachine]
  );

  const selectedWastePart = wasteMachineParts.find((part) => `${part.maquinaId}:${part.id}` === wastePartKey)
    || wasteMachineParts[0]
    || null;

  const activeWasteGroup = piezasPerdidas?.[wasteCategory];
  const wasteRecords = Array.isArray(activeWasteGroup?.detalle) ? activeWasteGroup.detalle : [];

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

  const pageTitle = activeTab === 'Inventario'
    ? 'Inventario'
    : activeTab === 'Pedidos'
      ? 'Pedidos y Despacho'
      : activeTab === 'Costos'
        ? 'Costos y Producción'
        : 'Inicio';

  const saveWaste = async () => {
    if (savingWaste) return;
    if (!selectedWastePart) {
      Alert.alert('No hay piezas disponibles', 'Agrega piezas al inventario antes de registrar merma.');
      return;
    }
    setSavingWaste(true);
    try {
      const result = await registrarMerma({
        categoria: wasteCategory,
        maquinaId: selectedWastePart.maquinaId,
        piezaId: selectedWastePart.id,
        cantidad: wasteQuantity,
        causa: wasteReason,
      });
      if (!result.exito) {
        Alert.alert('No se pudo guardar', result.mensaje);
        return;
      }
      setWasteQuantity('');
      setWasteReason('');
      Alert.alert('Merma registrada', 'El registro quedó guardado en la categoría seleccionada.');
    } finally {
      setSavingWaste(false);
    }
  };

  const confirmReceipt = (order) => {
    Alert.alert(
      'Confirmar recepción',
      `¿Marcar ${order.codigo} como recibido e ingresar sus piezas al stock?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Ingresar stock',
          onPress: async () => {
            const resultado = await recibirPedido(order.id);
            if (!resultado?.exito) {
              Alert.alert('No se pudo recibir', resultado?.mensaje || 'Inténtalo de nuevo.');
            }
          },
        },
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

      <SectionHeading
        action="VER INVENTARIO  ›"
        onAction={() => {
          setInventoryMode('stock');
          setActiveTab('Inventario');
        }}
      >
        RESUMEN DE OPERACIÓN
      </SectionHeading>
      <View style={styles.summaryRow}>
        <MetricCard
          label="STOCK TOTAL"
          value={metricas.totalStockUnidades.toLocaleString('es-MX')}
          detail="unidades"
          onPress={() => {
            setInventoryMode('stock');
            setActiveTab('Inventario');
          }}
        />
        <MetricCard
          label="MERMA TOTAL"
          value={metricas.totalMermaRegistrada}
          detail="piezas"
          accent={COLORS.danger}
          onPress={() => {
            setInventoryMode('waste');
            setActiveTab('Inventario');
          }}
        />
        <MetricCard
          label="PEDIDOS ACTIVOS"
          value={metricas.ordenesEnTransito}
          detail="en proceso"
          onPress={() => {
            setOrderFilter('En proceso');
            setActiveTab('Pedidos');
          }}
        />
      </View>

      <SectionHeading
        action="VER INVENTARIO  ›"
        onAction={() => {
          setInventoryMode('stock');
          setActiveTab('Inventario');
        }}
      >
        ESTADO TALLER Y PLANTA
      </SectionHeading>
      <View style={styles.statusRow}>
        <MetricCard
          label="PIEZAS CRÍTICAS"
          value={metricas.piezasCriticasCount}
          detail="bajo stock"
          accent={COLORS.danger}
          onPress={() => {
            if (criticalParts[0]?.machine?.id) {
              setSelectedMachineId(criticalParts[0].machine.id);
            }
            setInventoryMode('stock');
            setActiveTab('Inventario');
          }}
        />
        <MetricCard
          label="EQUIPOS"
          value={maquinas.length}
          detail="registrados"
          accent="#B7791F"
          onPress={() => {
            setInventoryMode('stock');
            setActiveTab('Inventario');
          }}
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
        <ActionButton label="Registrar mantenimiento" onPress={() => navigation.navigate('Mantenimiento')} />
        {['owner', 'manager'].includes(usuarioActual?.rol) && (
          <ActionButton label="Administrar equipo" onPress={() => navigation.navigate('Equipo')} variant="tint" />
        )}
        {usuarioActual?.rol === 'owner' && (
          <ActionButton label="Credenciales del dueño" onPress={() => navigation.navigate('Supervisor')} variant="tint" />
        )}
        <ActionButton
          label="Cambiar planta industrial"
          onPress={() => navigation.navigate('AppTabs', { screen: 'Empresa' })}
          variant="tint"
        />
      </View>
    </>
  );

  const renderInventory = () => {
    const machineParts = selectedMachine?.piezas || [];
    const criticalCount = machineParts.filter((p) => p.stock <= p.stockMinimo).length;
    const normalCount = machineParts.length - criticalCount;
    const filteredParts = machineParts.filter((p) => {
      if (stockFilter === 'critical') return p.stock <= p.stockMinimo;
      if (stockFilter === 'normal') return p.stock > p.stockMinimo;
      return true;
    });
    const STOCK_PAGE_SIZE = 2;
    const totalStockPages = Math.max(1, Math.ceil(filteredParts.length / STOCK_PAGE_SIZE));
    const safeStockPage = Math.min(stockPage, totalStockPages - 1);
    const pagedParts = filteredParts.slice(
      safeStockPage * STOCK_PAGE_SIZE,
      safeStockPage * STOCK_PAGE_SIZE + STOCK_PAGE_SIZE
    );

    const WASTE_PAGE_SIZE = 3;
    const totalWastePages = Math.max(1, Math.ceil(wasteRecords.length / WASTE_PAGE_SIZE));
    const safeWastePage = Math.min(wastePage, totalWastePages - 1);
    const pagedWasteRecords = wasteRecords.slice(
      safeWastePage * WASTE_PAGE_SIZE,
      safeWastePage * WASTE_PAGE_SIZE + WASTE_PAGE_SIZE
    );

    const MAINT_PAGE_SIZE = 3;
    const totalMaintPages = Math.max(1, Math.ceil(mantenimientos.length / MAINT_PAGE_SIZE));
    const safeMaintPage = Math.min(maintenancePage, totalMaintPages - 1);
    const pagedMaint = mantenimientos.slice(
      safeMaintPage * MAINT_PAGE_SIZE,
      safeMaintPage * MAINT_PAGE_SIZE + MAINT_PAGE_SIZE
    );

    return (
      <>
        <View style={styles.segmentedControl}>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityState={{ selected: inventoryMode === 'stock' }}
            onPress={() => setInventoryMode('stock')}
            style={[styles.segment, inventoryMode === 'stock' && styles.segmentSelected]}
          >
            <Text style={[styles.segmentText, inventoryMode === 'stock' && styles.segmentTextSelected]}>
              Stock
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityState={{ selected: inventoryMode === 'waste' }}
            onPress={() => setInventoryMode('waste')}
            style={[styles.segment, inventoryMode === 'waste' && styles.segmentSelected]}
          >
            <Text style={[styles.segmentText, inventoryMode === 'waste' && styles.segmentTextSelected]}>
              Merma ({metricas.totalMermaRegistrada})
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityState={{ selected: inventoryMode === 'maintenance' }}
            onPress={() => setInventoryMode('maintenance')}
            style={[styles.segment, inventoryMode === 'maintenance' && styles.segmentSelected]}
          >
            <Text style={[styles.segmentText, inventoryMode === 'maintenance' && styles.segmentTextSelected]}>
              Mant. ({mantenimientos.length})
            </Text>
          </TouchableOpacity>
        </View>

        {inventoryMode === 'stock' ? (
          <>
            <View style={styles.compactRowWrap}>
              {maquinas.map((machine) => {
                const isSelected = machine.id === selectedMachine?.id;
                return (
                  <TouchableOpacity
                    key={machine.id}
                    accessibilityRole="button"
                    accessibilityState={{ selected: isSelected }}
                    onPress={() => {
                      setSelectedMachineId(machine.id);
                      setStockPage(0);
                    }}
                    style={[styles.compactPillBtn, isSelected && styles.compactPillBtnSelected]}
                  >
                    <Text style={[styles.compactPillText, isSelected && styles.compactPillTextSelected]}>
                      {machine.tag}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {!!selectedMachine && (
              <View style={styles.compactMachineBar}>
                <View style={styles.flexOne}>
                  <Text style={styles.compactMachineName} numberOfLines={1}>{selectedMachine.nombre}</Text>
                  <Text style={styles.compactMachineMeta} numberOfLines={1}>{selectedMachine.detalles}</Text>
                </View>
                <Text style={styles.compactCountBadge}>{machineParts.length} SKUs</Text>
              </View>
            )}

            <View style={styles.compactRowWrap}>
              {[
                { id: 'all', label: `Todas (${machineParts.length})` },
                { id: 'critical', label: `Críticas (${criticalCount})` },
                { id: 'normal', label: `Normal (${normalCount})` },
              ].map((item) => {
                const selected = stockFilter === item.id;
                return (
                  <TouchableOpacity
                    key={item.id}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    onPress={() => {
                      setStockFilter(item.id);
                      setStockPage(0);
                    }}
                    style={[styles.filterPillSmall, selected && styles.filterPillSmallSelected]}
                  >
                    <Text style={[styles.filterPillSmallText, selected && styles.filterPillSmallTextSelected]}>
                      {item.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {pagedParts.map((piece) => {
              const isCritical = piece.stock <= piece.stockMinimo;
              return (
                <View key={piece.id} style={styles.compactPartCard}>
                  <View style={styles.partHeader}>
                    <Text style={styles.skuBadge}>{piece.sku}</Text>
                    <Text style={[styles.stockStatus, isCritical && styles.stockStatusLow]}>
                      {isCritical ? '● BAJO STOCK' : '✓ NORMAL'}
                    </Text>
                  </View>
                  <Text style={styles.compactPartName}>{piece.nombre}</Text>
                  <Text style={styles.partStock}>
                    Stock: <Text style={styles.partStockValue}>{piece.stock} {piece.unidad}</Text>
                    <Text style={styles.partMinimum}>  ·  Mínimo: {piece.stockMinimo}</Text>
                  </Text>
                </View>
              );
            })}

            {filteredParts.length === 0 && (
              <Text style={styles.mutedBody}>No hay piezas en esta categoría.</Text>
            )}

            {totalStockPages > 1 && (
              <View style={styles.pagerRow}>
                <TouchableOpacity
                  disabled={safeStockPage === 0}
                  onPress={() => setStockPage((p) => Math.max(0, p - 1))}
                  style={[styles.pagerBtn, safeStockPage === 0 && styles.pagerBtnDisabled]}
                >
                  <Text style={styles.pagerBtnText}>‹ Anterior</Text>
                </TouchableOpacity>
                <Text style={styles.pagerInfo}>{safeStockPage + 1} / {totalStockPages}</Text>
                <TouchableOpacity
                  disabled={safeStockPage >= totalStockPages - 1}
                  onPress={() => setStockPage((p) => Math.min(totalStockPages - 1, p + 1))}
                  style={[styles.pagerBtn, safeStockPage >= totalStockPages - 1 && styles.pagerBtnDisabled]}
                >
                  <Text style={styles.pagerBtnText}>Siguiente ›</Text>
                </TouchableOpacity>
              </View>
            )}
          </>
        ) : inventoryMode === 'waste' ? (
          <>
            <View style={styles.compactRowWrap}>
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityState={{ selected: wasteSubTab === 'register' }}
                onPress={() => setWasteSubTab('register')}
                style={[styles.subTabBtn, wasteSubTab === 'register' && styles.subTabBtnSelected]}
              >
                <Text style={[styles.subTabText, wasteSubTab === 'register' && styles.subTabTextSelected]}>
                  + Registrar merma
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityState={{ selected: wasteSubTab === 'history' }}
                onPress={() => setWasteSubTab('history')}
                style={[styles.subTabBtn, wasteSubTab === 'history' && styles.subTabBtnSelected]}
              >
                <Text style={[styles.subTabText, wasteSubTab === 'history' && styles.subTabTextSelected]}>
                  Historial ({metricas.totalMermaRegistrada})
                </Text>
              </TouchableOpacity>
            </View>

            {wasteSubTab === 'register' ? (
              <View style={styles.whiteCard}>
                <Text style={styles.cardEyebrowCompact}>1. CATEGORÍA</Text>
                <View style={styles.wasteCategoryRow}>
                  {categoriasMerma.map((cat) => {
                    const selected = wasteCategory === cat;
                    return (
                      <TouchableOpacity
                        key={cat}
                        accessibilityRole="button"
                        accessibilityState={{ selected }}
                        onPress={() => setWasteCategory(cat)}
                        style={[styles.wasteCategoryPill, selected && styles.wasteCategoryPillSelected]}
                      >
                        <Text style={[styles.wasteCategoryText, selected && styles.wasteCategoryTextSelected]}>
                          {WASTE_CATEGORY_LABELS[cat] || cat}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                <Text style={styles.formFieldLabelCompact}>2. MÁQUINA Y PIEZA</Text>
                <View style={styles.compactRowWrap}>
                  {maquinas.map((machine) => {
                    const selected = selectedWasteMachine?.id === machine.id;
                    return (
                      <TouchableOpacity
                        key={machine.id}
                        accessibilityRole="button"
                        accessibilityState={{ selected }}
                        onPress={() => {
                          setWasteMachineId(machine.id);
                          setWastePartKey('');
                        }}
                        style={[styles.filterPillSmall, selected && styles.filterPillSmallSelected]}
                      >
                        <Text style={[styles.filterPillSmallText, selected && styles.filterPillSmallTextSelected]}>
                          {machine.tag}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                <View style={styles.compactRowWrap}>
                  {wasteMachineParts.map((part) => {
                    const isSelected = selectedWastePart?.maquinaId === part.maquinaId
                      && selectedWastePart?.id === part.id;
                    return (
                      <TouchableOpacity
                        key={`${part.maquinaId}-${part.id}`}
                        accessibilityRole="button"
                        accessibilityState={{ selected: isSelected }}
                        onPress={() => setWastePartKey(`${part.maquinaId}:${part.id}`)}
                        style={[styles.wastePartPill, isSelected && styles.wastePartPillSelected]}
                      >
                        <Text
                          numberOfLines={1}
                          style={[styles.wastePartPillText, isSelected && styles.wastePartTextSelected]}
                        >
                          {part.sku} · {part.nombre}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                <Text style={styles.formFieldLabelCompact}>3. CANTIDAD Y MOTIVO</Text>
                <View style={styles.qtyRow}>
                  <TextInput
                    accessibilityLabel="Cantidad de piezas de merma"
                    keyboardType="number-pad"
                    onChangeText={(value) => setWasteQuantity(value.replace(/\D/g, ''))}
                    placeholder="Cant."
                    placeholderTextColor="#94A3B8"
                    style={[styles.wasteInput, styles.qtyInputCompact]}
                    value={wasteQuantity}
                  />
                  {['1', '2', '5', '10'].map((preset) => (
                    <TouchableOpacity
                      key={preset}
                      onPress={() => setWasteQuantity(preset)}
                      style={[styles.qtyPresetBtn, wasteQuantity === preset && styles.qtyPresetBtnSelected]}
                    >
                      <Text style={[styles.qtyPresetText, wasteQuantity === preset && styles.qtyPresetTextSelected]}>
                        {preset}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>

                <TextInput
                  accessibilityLabel="Motivo de la merma"
                  multiline
                  onChangeText={setWasteReason}
                  placeholder="Motivo (daño, tolerancia o faltante)"
                  placeholderTextColor="#94A3B8"
                  style={[styles.wasteInput, styles.wasteReasonCompact]}
                  value={wasteReason}
                />

                <ActionButton
                  label={savingWaste ? 'Guardando...' : '+ Guardar Merma'}
                  onPress={saveWaste}
                  variant="primary"
                  disabled={savingWaste}
                />
              </View>
            ) : (
              <>
                <View style={styles.wasteCategoryRow}>
                  {categoriasMerma.map((cat) => {
                    const selected = wasteCategory === cat;
                    const count = piezasPerdidas?.[cat]?.detalle?.length || 0;
                    return (
                      <TouchableOpacity
                        key={cat}
                        accessibilityRole="button"
                        accessibilityState={{ selected }}
                        onPress={() => {
                          setWasteCategory(cat);
                          setWastePage(0);
                        }}
                        style={[styles.wasteCategoryPill, selected && styles.wasteCategoryPillSelected]}
                      >
                        <Text style={[styles.wasteCategoryText, selected && styles.wasteCategoryTextSelected]}>
                          {WASTE_CATEGORY_LABELS[cat] || cat} ({count})
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                <View style={styles.lossCard}>
                  <View style={styles.lossCardHeader}>
                    <View style={styles.flexOne}>
                      <Text style={styles.lossTitle}>{activeWasteGroup?.titulo || WASTE_CATEGORY_LABELS[wasteCategory]}</Text>
                    </View>
                    <Text style={styles.lossQuantity}>{wasteRecords.length} reg.</Text>
                  </View>
                  {pagedWasteRecords.map((record) => (
                    <View key={record.id} style={styles.lossItem}>
                      <View style={styles.flexOne}>
                        <Text style={styles.lossItemName}>{record.nombre || 'Pieza sin nombre'}</Text>
                        <Text style={styles.lossItemMeta}>
                          {record.sku || 'Sin SKU'}{record.maquinaTag ? ` · ${record.maquinaTag}` : ''} · {record.causa}
                        </Text>
                        <Text style={styles.lossItemMeta}>
                          {record.fecha ? new Date(record.fecha).toLocaleDateString('es-MX') : 'Sin fecha'}
                          {record.registradoPor ? ` · ${record.registradoPor}` : ''}
                        </Text>
                      </View>
                      <Text style={styles.lossItemQuantity}>{record.cantidad}</Text>
                    </View>
                  ))}
                  {wasteRecords.length === 0 ? (
                    <Text style={styles.mutedBody}>No hay registros en esta categoría.</Text>
                  ) : null}
                </View>

                {totalWastePages > 1 && (
                  <View style={styles.pagerRow}>
                    <TouchableOpacity
                      disabled={safeWastePage === 0}
                      onPress={() => setWastePage((p) => Math.max(0, p - 1))}
                      style={[styles.pagerBtn, safeWastePage === 0 && styles.pagerBtnDisabled]}
                    >
                      <Text style={styles.pagerBtnText}>‹ Anterior</Text>
                    </TouchableOpacity>
                    <Text style={styles.pagerInfo}>{safeWastePage + 1} / {totalWastePages}</Text>
                    <TouchableOpacity
                      disabled={safeWastePage >= totalWastePages - 1}
                      onPress={() => setWastePage((p) => Math.min(totalWastePages - 1, p + 1))}
                      style={[styles.pagerBtn, safeWastePage >= totalWastePages - 1 && styles.pagerBtnDisabled]}
                    >
                      <Text style={styles.pagerBtnText}>Siguiente ›</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </>
            )}
          </>
        ) : (
          <>
            <ActionButton
              label="+ Registrar mantenimiento"
              onPress={() => navigation.navigate('Mantenimiento')}
              variant="primary"
            />
            {pagedMaint.map((record) => (
              <View key={record.id} style={styles.orderCard}>
                <Text style={styles.orderCode}>{record.maquinaTag} · {record.causa}</Text>
                <Text style={styles.orderSupplier}>{new Date(record.fecha).toLocaleDateString('es-MX')} · {record.horasDetenidas} h detenido</Text>
                <Text style={styles.orderSupplier}>{record.pieza ? `${record.cantidadReemplazada} × ${record.pieza}` : 'Sin retiro de piezas'} · {record.piezasPerdidas} piezas perdidas</Text>
              </View>
            ))}
            {mantenimientos.length === 0 && <Text style={styles.mutedBody}>Sin registros de mantenimiento.</Text>}
            {totalMaintPages > 1 && (
              <View style={styles.pagerRow}>
                <TouchableOpacity
                  disabled={safeMaintPage === 0}
                  onPress={() => setMaintenancePage((p) => Math.max(0, p - 1))}
                  style={[styles.pagerBtn, safeMaintPage === 0 && styles.pagerBtnDisabled]}
                >
                  <Text style={styles.pagerBtnText}>‹ Anterior</Text>
                </TouchableOpacity>
                <Text style={styles.pagerInfo}>{safeMaintPage + 1} / {totalMaintPages}</Text>
                <TouchableOpacity
                  disabled={safeMaintPage >= totalMaintPages - 1}
                  onPress={() => setMaintenancePage((p) => Math.min(totalMaintPages - 1, p + 1))}
                  style={[styles.pagerBtn, safeMaintPage >= totalMaintPages - 1 && styles.pagerBtnDisabled]}
                >
                  <Text style={styles.pagerBtnText}>Siguiente ›</Text>
                </TouchableOpacity>
              </View>
            )}
          </>
        )}
      </>
    );
  };

  const renderOrders = () => (
    <>
      <View style={styles.ordersHero}>
        <Text style={styles.cardEyebrowLight}>GESTIÓN LOGÍSTICA</Text>
        <View style={styles.ordersHeroRow}>
          <Text style={styles.ordersHeroTitle}>Órdenes de Taller</Text>
          <Text style={styles.orderHeroCode}>
            {pedidos.find((order) => normalizarEstadoPedido(order.estado) === 'En proceso')?.codigo || 'SIN PENDIENTES'}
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

      <View style={styles.orderFilters}>
        {['En proceso', 'Cancelado', 'Confirmado'].map((status) => (
          <TouchableOpacity
            key={status}
            accessibilityRole="button"
            accessibilityState={{ selected: orderFilter === status }}
            onPress={() => setOrderFilter(status)}
            style={[styles.orderFilter, orderFilter === status && styles.orderFilterSelected]}
          >
            <Text style={[styles.orderFilterText, orderFilter === status && styles.orderFilterTextSelected]}>
              {status === 'Cancelado' ? 'Cancelados' : status === 'Confirmado' ? 'Confirmados' : status}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
      {pedidos.filter((order) => normalizarEstadoPedido(order.estado) === orderFilter).map((order) => {
        const status = normalizarEstadoPedido(order.estado);
        const inProgress = status === 'En proceso';
        return (
          <View key={order.id} style={styles.orderCard}>
            <View style={styles.orderCardHeader}>
              <View style={styles.flexOne}>
                <Text style={styles.orderCode}>{order.codigo}</Text>
                <Text style={styles.orderSupplier}>Proveedor: {order.proveedor}</Text>
              </View>
              <Text style={[
                styles.orderStatus,
                inProgress ? styles.orderStatusTransit : status === 'Cancelado' ? styles.orderStatusCancelled : styles.orderStatusReceived,
              ]}>
                {status.toUpperCase()}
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
            {inProgress && (
              <View style={styles.orderActions}>
                <ActionButton label="✓ Confirmar recepción e ingresar a stock" onPress={() => confirmReceipt(order)} variant="successTint" />
                <ActionButton label="Cancelar pedido" onPress={() => Alert.alert('Cancelar pedido', `¿Cancelar ${order.codigo}?`, [
                  { text: 'Conservar', style: 'cancel' },
                  { text: 'Cancelar pedido', style: 'destructive', onPress: () => cancelarPedido(order.id) },
                ])} variant="dangerTint" />
              </View>
            )}
          </View>
        );
      })}
      {!pedidos.some((order) => normalizarEstadoPedido(order.estado) === orderFilter) && (
        <Text style={styles.mutedBody}>No hay pedidos en esta categoría.</Text>
      )}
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
        {activeTab === 'Costos' && <ProductionAnalyticsScreen embedded navigation={navigation} />}
      </ScrollView>

      <View style={styles.bottomBar}>
        {tabsVisibles.map((tab) => {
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
    fontSize: 26,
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
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 1.4,
  },
  headerTitle: {
    color: COLORS.textPrimary,
    fontSize: 22,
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
    fontSize: 24,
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
    fontSize: 15,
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
    fontSize: 14,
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
    fontSize: 25,
    fontWeight: '800',
    color: '#433A00',
  },
  featureTitleLight: {
    fontSize: 23,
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
    fontSize: 16,
    color: '#65590B',
  },
  featureDescriptionLight: {
    fontSize: 16,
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
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: 0.5,
    flexShrink: 1,
  },
  sectionAction: {
    color: COLORS.primary,
    fontSize: 14,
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
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  metricValue: {
    color: COLORS.textPrimary,
    fontSize: 24,
    fontWeight: '800',
    marginTop: 6,
  },
  metricDetail: {
    color: '#7D8290',
    fontSize: 13,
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
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 0.6,
    marginBottom: 10,
  },
  mutedBody: {
    color: '#747A87',
    fontSize: 15,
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
    fontSize: 20,
    fontWeight: '800',
  },
  flexOne: {
    flex: 1,
    minWidth: 0,
  },
  suggestionName: {
    color: COLORS.textPrimary,
    fontSize: 15,
    fontWeight: '700',
  },
  suggestionMeta: {
    color: '#737988',
    fontSize: 13,
    marginTop: 3,
  },
  quantityBadge: {
    color: COLORS.danger,
    backgroundColor: '#FFF0ED',
    fontSize: 13,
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
    minHeight: 50,
    paddingHorizontal: 14,
    paddingVertical: 12,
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
    fontSize: 14,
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
    fontSize: 14,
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
    fontSize: 24,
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
    fontSize: 13,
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
    fontSize: 13,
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
    fontSize: 14,
    fontWeight: '800',
    marginBottom: 6,
  },
  machineSummaryName: {
    color: COLORS.textPrimary,
    fontSize: 20,
    fontWeight: '700',
  },
  machineSummaryDetails: {
    color: '#6E7481',
    fontSize: 15,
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
    fontSize: 13,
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
    fontSize: 13,
    fontWeight: '800',
  },
  stockStatusLow: {
    color: '#AD392F',
    backgroundColor: '#FFF0ED',
  },
  partName: {
    color: COLORS.textPrimary,
    fontSize: 17,
    fontWeight: '700',
  },
  partStock: {
    color: '#6E7481',
    fontSize: 15,
  },
  partStockValue: {
    color: COLORS.textPrimary,
    fontSize: 18,
    fontWeight: '800',
  },
  partMinimum: {
    color: '#828895',
    fontSize: 13,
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
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  moduleTitleLight: {
    color: '#FFFFFF',
    fontSize: 23,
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
    fontSize: 13,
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
    fontSize: 17,
    fontWeight: '700',
  },
  lossDescription: {
    color: '#797F8D',
    fontSize: 14,
    marginTop: 5,
  },
  lossQuantity: {
    color: COLORS.danger,
    backgroundColor: '#FFE9E8',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 6,
    overflow: 'hidden',
    fontSize: 13,
    fontWeight: '800',
  },
  lossDetailsLink: {
    color: COLORS.primaryDark,
    fontSize: 15,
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
    fontSize: 15,
    fontWeight: '700',
  },
  lossItemMeta: {
    color: '#747A87',
    fontSize: 13,
    marginTop: 3,
  },
  lossItemQuantity: {
    color: COLORS.danger,
    fontSize: 18,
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
    fontSize: 13,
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
    fontSize: 22,
    fontWeight: '800',
    flexShrink: 1,
  },
  orderHeroCode: {
    color: '#FFD348',
    backgroundColor: '#103E87',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 6,
    fontSize: 13,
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
    fontSize: 19,
    fontWeight: '800',
  },
  orderSupplier: {
    color: '#7B818D',
    fontSize: 14,
    marginTop: 3,
  },
  orderStatus: {
    overflow: 'hidden',
    borderRadius: 7,
    paddingHorizontal: 8,
    paddingVertical: 6,
    fontSize: 13,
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
  orderStatusCancelled: {
    color: COLORS.danger,
    backgroundColor: '#FEF2F2',
  },
  orderFilters: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 4,
  },
  orderFilter: {
    flex: 1,
    minWidth: 96,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 999,
    backgroundColor: '#E2E8F0',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  orderFilterSelected: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  orderFilterText: {
    color: '#475569',
    fontSize: 14,
    fontWeight: '700',
  },
  orderFilterTextSelected: {
    color: '#FFFFFF',
  },
  orderActions: {
    gap: 8,
    marginTop: 4,
  },
  wasteCategoryRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 6,
  },
  wasteCategoryPill: {
    borderRadius: 999,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  wasteCategoryPillSelected: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  wasteCategoryText: {
    color: '#475569',
    fontSize: 14,
    fontWeight: '700',
  },
  wasteCategoryTextSelected: {
    color: '#FFFFFF',
  },
  formFieldLabel: {
    color: '#5E6370',
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 0.5,
    marginTop: 12,
    marginBottom: 6,
  },
  wastePartPicker: {
    gap: 8,
    paddingBottom: 4,
  },
  wastePartCard: {
    width: 148,
    minHeight: 62,
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#FFFFFF',
  },
  wastePartCardSelected: {
    backgroundColor: '#EFF6FF',
    borderColor: COLORS.primary,
  },
  wastePartSku: {
    color: COLORS.primary,
    fontSize: 13,
    fontWeight: '900',
  },
  wastePartName: {
    color: COLORS.textPrimary,
    fontSize: 14,
    fontWeight: '700',
    marginTop: 3,
  },
  wastePartTextSelected: {
    color: COLORS.primary,
  },
  wasteMachineHint: {
    color: '#64748B',
    fontSize: 13,
    marginTop: 4,
  },
  wasteInput: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    color: COLORS.textPrimary,
    backgroundColor: '#FFFFFF',
    fontSize: 15,
  },
  wasteReasonInput: {
    minHeight: 68,
    textAlignVertical: 'top',
    marginBottom: 12,
  },
  compactRowWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  compactPillBtn: {
    flex: 1,
    minWidth: 92,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 10,
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  compactPillBtnSelected: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  compactPillText: {
    color: '#475569',
    fontSize: 13,
    fontWeight: '800',
  },
  compactPillTextSelected: {
    color: '#FFFFFF',
  },
  compactMachineBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#E8EAF6',
    borderLeftWidth: 4,
    borderLeftColor: COLORS.primary,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  compactMachineName: {
    color: COLORS.textPrimary,
    fontSize: 15,
    fontWeight: '800',
  },
  compactMachineMeta: {
    color: '#5E6370',
    fontSize: 13,
    marginTop: 2,
  },
  compactCountBadge: {
    color: COLORS.primaryDark,
    backgroundColor: '#DCE3FF',
    fontSize: 13,
    fontWeight: '800',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    overflow: 'hidden',
  },
  filterPillSmall: {
    borderRadius: 999,
    backgroundColor: '#E2E8F0',
    paddingHorizontal: 11,
    paddingVertical: 6,
  },
  filterPillSmallSelected: {
    backgroundColor: COLORS.primary,
  },
  filterPillSmallText: {
    color: '#475569',
    fontSize: 13,
    fontWeight: '700',
  },
  filterPillSmallTextSelected: {
    color: '#FFFFFF',
  },
  compactPartCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E7EAF0',
    gap: 4,
  },
  compactPartName: {
    color: COLORS.textPrimary,
    fontSize: 16,
    fontWeight: '700',
  },
  pagerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginTop: 2,
  },
  pagerBtn: {
    borderRadius: 999,
    backgroundColor: '#EDF1FF',
    borderWidth: 1,
    borderColor: '#D4DCFA',
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  pagerBtnDisabled: {
    opacity: 0.4,
  },
  pagerBtnText: {
    color: COLORS.primary,
    fontSize: 14,
    fontWeight: '800',
  },
  pagerInfo: {
    color: '#5E6370',
    fontSize: 14,
    fontWeight: '700',
  },
  subTabBtn: {
    flex: 1,
    borderRadius: 999,
    backgroundColor: '#E2E8F0',
    paddingVertical: 9,
    alignItems: 'center',
  },
  subTabBtnSelected: {
    backgroundColor: COLORS.darkBg,
  },
  subTabText: {
    color: '#475569',
    fontSize: 14,
    fontWeight: '800',
  },
  subTabTextSelected: {
    color: '#FFFFFF',
  },
  cardEyebrowCompact: {
    color: '#5E6370',
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 0.5,
    marginBottom: 6,
  },
  formFieldLabelCompact: {
    color: '#5E6370',
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 0.5,
    marginTop: 8,
    marginBottom: 6,
  },
  wastePartPill: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 10,
    paddingVertical: 6,
    maxWidth: '100%',
  },
  wastePartPillSelected: {
    backgroundColor: '#EFF6FF',
    borderColor: COLORS.primary,
  },
  wastePartPillText: {
    color: COLORS.textPrimary,
    fontSize: 13,
    fontWeight: '700',
  },
  qtyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
  },
  qtyInputCompact: {
    width: 72,
    paddingVertical: 7,
    textAlign: 'center',
  },
  qtyPresetBtn: {
    flex: 1,
    borderRadius: 999,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    paddingVertical: 8,
    alignItems: 'center',
  },
  qtyPresetBtnSelected: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  qtyPresetText: {
    color: '#475569',
    fontSize: 14,
    fontWeight: '800',
  },
  qtyPresetTextSelected: {
    color: '#FFFFFF',
  },
  wasteReasonCompact: {
    minHeight: 46,
    textAlignVertical: 'top',
    marginBottom: 10,
  },
  orderItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  orderItemName: {
    color: COLORS.textPrimary,
    fontSize: 15,
    fontWeight: '700',
    marginTop: 6,
  },
  orderItemQuantity: {
    color: COLORS.textPrimary,
    fontSize: 20,
    fontWeight: '800',
  },
  orderItemUnit: {
    color: '#777D89',
    fontSize: 13,
    fontWeight: '700',
  },
  bottomBar: {
    minHeight: 74,
    backgroundColor: '#F1F2FC',
    borderTopWidth: 1,
    borderTopColor: '#E8EAF4',
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingBottom: 4,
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
    fontSize: 23,
    lineHeight: 24,
  },
  bottomIconSelected: {
    color: COLORS.primary,
  },
  bottomLabel: {
    color: '#5F6572',
    fontSize: 14,
  },
  bottomLabelSelected: {
    color: COLORS.primary,
    fontWeight: '700',
  },
});
