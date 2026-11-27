import React, { useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { COLORS } from '../constants/colors';
import Header from '../components/Header';
import ModalNuevoPedido from '../components/ModalNuevoPedido';
import { useApp } from '../context/AppContext';

export default function OrdersScreen({ navigation }) {
  const { empresaSeleccionada, pedidos, recibirPedido } = useApp();
  const [modalVisible, setModalVisible] = useState(false);

  const ordenesEnTransito = pedidos.filter((p) => p.estado === 'En Tránsito');
  const skusUnicos = new Set();
  let volumenTotal = 0;

  pedidos.forEach((p) => {
    p.items.forEach((item) => {
      skusUnicos.add(item.sku);
      volumenTotal += item.cantidad;
    });
  });

  const handleRecibir = (pedido) => {
    Alert.alert(
      'Confirmar Recepción de Pedido',
      `¿Deseas marcar la orden ${pedido.codigo} como recibida? Las piezas se sumarán automáticamente al stock disponible.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Confirmar e Ingresar Stock',
          onPress: () => {
            recibirPedido(pedido.id);
            Alert.alert('Éxito', `Stock reabastecido con éxito para la orden ${pedido.codigo}.`);
          },
        },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <Header title="Pedidos y Despacho" empresaNombre={empresaSeleccionada?.nombre} />
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Resumen Superior */}
        <View style={[styles.summaryCard, { backgroundColor: COLORS.primaryDark }]}>
          <View>
            <Text style={[styles.summarySubtitle, { color: '#90CAF9' }]}>GESTIÓN LOGÍSTICA</Text>
            <Text style={[styles.summaryTitle, { color: '#FFFFFF' }]}>Órdenes de Taller</Text>
          </View>
          <View style={styles.badgeCode}>
            <Text style={styles.badgeCodeText}>
              {ordenesEnTransito.length > 0 ? ordenesEnTransito[0].codigo : 'SIN PENDIENTES'}
            </Text>
          </View>
        </View>

        {/* Botón Nueva Orden */}
        <TouchableOpacity
          style={styles.btnNuevaOrden}
          onPress={() => setModalVisible(true)}
          activeOpacity={0.85}
        >
          <Text style={styles.btnNuevaOrdenText}>+ Crear Nueva Orden de Pedido</Text>
        </TouchableOpacity>

        {/* Métricas */}
        <View style={styles.row}>
          <View style={styles.metricCard}>
            <Text style={styles.metricLabel}>SKUs REQUERIDOS</Text>
            <Text style={styles.metricValue}>
              {skusUnicos.size} <Text style={styles.metricSub}>ÍTEMS ÚNICOS</Text>
            </Text>
          </View>
          <View style={styles.metricCard}>
            <Text style={styles.metricLabel}>VOLUMEN TOTAL</Text>
            <Text style={styles.metricValue}>
              {volumenTotal} <Text style={styles.metricSub}>UNIDADES</Text>
            </Text>
          </View>
        </View>

        <Text style={styles.sectionTitle}>ÓRDENES EN PROCESO Y RECIBIDAS:</Text>

        {pedidos.map((pedido) => {
          const esTransito = pedido.estado === 'En Tránsito';
          return (
            <View key={pedido.id} style={styles.orderCardContainer}>
              <View style={styles.orderCardHeader}>
                <View>
                  <Text style={styles.orderCode}>{pedido.codigo}</Text>
                  <Text style={styles.orderProveedor}>Proveedor: {pedido.proveedor}</Text>
                </View>
                <View
                  style={[
                    styles.statusBadge,
                    { backgroundColor: esTransito ? '#FEF3C7' : '#E8F5E9' },
                  ]}
                >
                  <Text
                    style={[
                      styles.statusBadgeText,
                      { color: esTransito ? COLORS.warning : '#2E7D32' },
                    ]}
                  >
                    {pedido.estado.toUpperCase()}
                  </Text>
                </View>
              </View>

              {/* Items del pedido */}
              <View style={styles.itemsList}>
                {pedido.items.map((item, idx) => (
                  <View key={idx} style={styles.itemRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.itemSkuTag}>{item.sku}</Text>
                      <Text style={styles.itemTitle}>{item.nombre}</Text>
                    </View>
                    <Text style={styles.orderQty}>{item.cantidad} UDS</Text>
                  </View>
                ))}
              </View>

              {/* Acción si está en tránsito */}
              {esTransito && (
                <TouchableOpacity
                  style={styles.btnRecibir}
                  onPress={() => handleRecibir(pedido)}
                  activeOpacity={0.8}
                >
                  <Text style={styles.btnRecibirText}>✓ Marcar como Recibido e Ingresar a Stock</Text>
                </TouchableOpacity>
              )}
            </View>
          );
        })}

        {/* Botón para regresar al inicio */}
        <TouchableOpacity
          style={styles.bottomNavButton}
          onPress={() => navigation?.navigate('Inicio')}
          activeOpacity={0.8}
        >
          <Text style={styles.bottomNavButtonText}>← Regresar al Inicio</Text>
        </TouchableOpacity>
      </ScrollView>

      {/* Modal para nueva orden */}
      <ModalNuevoPedido visible={modalVisible} onClose={() => setModalVisible(false)} />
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
  summaryCard: {
    padding: 16,
    borderRadius: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  summarySubtitle: {
    fontSize: 10,
    fontWeight: 'bold',
  },
  summaryTitle: {
    fontSize: 20,
    fontWeight: 'bold',
  },
  badgeCode: {
    backgroundColor: '#1E3A8A',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  badgeCodeText: {
    color: '#FFD54F',
    fontWeight: 'bold',
    fontSize: 11,
  },
  btnNuevaOrden: {
    backgroundColor: COLORS.primary,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    alignItems: 'center',
    marginBottom: 14,
  },
  btnNuevaOrdenText: {
    color: '#FFFFFF',
    fontWeight: 'bold',
    fontSize: 13,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 16,
  },
  metricCard: {
    flex: 1,
    backgroundColor: COLORS.cardBackground,
    padding: 12,
    borderRadius: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  metricLabel: {
    fontSize: 10,
    color: COLORS.textSecondary,
    fontWeight: 'bold',
  },
  metricValue: {
    fontSize: 20,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    marginTop: 4,
  },
  metricSub: {
    fontSize: 9,
    color: COLORS.primary,
    fontWeight: 'bold',
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: 'bold',
    color: COLORS.textSecondary,
    marginBottom: 8,
    letterSpacing: 0.5,
  },
  orderCardContainer: {
    backgroundColor: COLORS.cardBackground,
    borderRadius: 10,
    padding: 14,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  orderCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    paddingBottom: 8,
    marginBottom: 8,
  },
  orderCode: {
    fontSize: 15,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
  },
  orderProveedor: {
    fontSize: 11,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  statusBadgeText: {
    fontSize: 10,
    fontWeight: 'bold',
  },
  itemsList: {
    gap: 8,
    marginVertical: 4,
  },
  itemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  itemSkuTag: {
    fontSize: 9,
    backgroundColor: COLORS.badgeBg,
    alignSelf: 'flex-start',
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 4,
    color: '#3F51B5',
    fontWeight: 'bold',
  },
  itemTitle: {
    fontSize: 13,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    marginTop: 2,
  },
  orderQty: {
    fontSize: 16,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
  },
  btnRecibir: {
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    paddingVertical: 8,
    borderRadius: 6,
    alignItems: 'center',
    marginTop: 10,
  },
  btnRecibirText: {
    color: '#059669',
    fontSize: 12,
    fontWeight: 'bold',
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
