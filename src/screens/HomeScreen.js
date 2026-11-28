import React from 'react';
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
import { useApp } from '../context/AppContext';

export default function HomeScreen({ navigation }) {
  const { empresaSeleccionada, metricas, pedidos, usuarioActual } = useApp();

  const irAInventario = (vistaInicial = 'maquinaria') => navigation?.navigate('Inventario', {
    vistaInicial,
    actualizacion: Date.now(),
  });
  const irAPedidos = () => navigation?.navigate('Pedidos');

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <Header title="Inicio" empresaNombre={empresaSeleccionada?.nombre} />
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Terminal Info */}
        <View style={styles.terminalCard}>
          <Text style={styles.terminalText}>
            ● TERMINAL PLANTA: {empresaSeleccionada ? empresaSeleccionada.planta.toUpperCase() : 'NO SELECCIONADA'}
          </Text>
        </View>

        {/* Tarjeta de Inventario */}
        <TouchableOpacity
          style={[styles.card, { backgroundColor: COLORS.accentYellow }]}
          onPress={() => irAInventario('maquinaria')}
          activeOpacity={0.88}
        >
          <View style={styles.cardHeaderRow}>
            <Text style={[styles.cardTitle, { color: '#333333' }]}>INVENTARIO</Text>
            <Text style={styles.cardArrow}>→</Text>
          </View>
          <Text style={[styles.cardSubtitle, { color: '#444444' }]}>
            {metricas.totalStockUnidades} ítems en stock disponible ({metricas.totalPiezasRegistradas} SKUs)
          </Text>
        </TouchableOpacity>

        {/* Tarjeta de Pedidos */}
        <TouchableOpacity
          style={[styles.card, { backgroundColor: COLORS.primary }]}
          onPress={() => navigation?.navigate('Pedidos')}
          activeOpacity={0.88}
        >
          <View style={styles.cardHeaderRow}>
            <Text style={[styles.cardTitle, { color: '#FFFFFF' }]}>PEDIDOS Y DESPACHO</Text>
            <Text style={[styles.cardArrow, { color: '#FFFFFF' }]}>→</Text>
          </View>
          <Text style={[styles.cardSubtitle, { color: '#E0E0E0' }]}>
            {metricas.ordenesEnTransito} órdenes activas en tránsito logístico
          </Text>
        </TouchableOpacity>

        {/* Resumen de Operación */}
        <View style={styles.summaryContainer}>
          <Text style={styles.sectionTitle}>RESUMEN DE OPERACIÓN Y MERMA</Text>

          <View style={styles.summaryBox}>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Ver pedidos en proceso"
              onPress={irAPedidos}
              style={styles.summaryColumn}
            >
              <Text style={styles.summaryBoxLabel}>EN PROCESO</Text>
              <Text style={styles.summaryBoxValue}>{metricas.ordenesEnTransito}</Text>
              <Text style={styles.summaryBoxSub}>Pedidos activos</Text>
            </TouchableOpacity>
            <View style={styles.summaryDivider} />
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Ver registros de merma en inventario"
              onPress={() => irAInventario('perdidas')}
              style={styles.summaryColumn}
            >
              <Text style={styles.summaryBoxLabel}>MERMA TOTAL</Text>
              <Text style={[styles.summaryBoxValue, { color: COLORS.danger }]}>
                {metricas.totalMermaRegistrada}
              </Text>
              <Text style={styles.summaryBoxSub}>Piezas registradas</Text>
            </TouchableOpacity>
            <View style={styles.summaryDivider} />
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Ver todos los pedidos"
              onPress={irAPedidos}
              style={styles.summaryColumn}
            >
              <Text style={styles.summaryBoxLabel}>PEDIDOS</Text>
              <Text style={styles.summaryBoxValue}>{pedidos.length}</Text>
              <Text style={styles.summaryBoxSub}>Total registrados</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Estado Taller y Planta */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>ESTADO TALLER Y PLANTA</Text>
          <Text style={styles.onlineBadge}>● EN LÍNEA</Text>
        </View>

        <View style={styles.row}>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Ver inventario y piezas críticas"
            activeOpacity={0.8}
            onPress={irAInventario}
            style={[styles.metricCard, { borderLeftColor: COLORS.danger, borderLeftWidth: 4 }]}
          >
            <Text style={styles.metricLabel}>PIEZAS CRÍTICAS</Text>
            <Text style={styles.metricValue}>
              {metricas.piezasCriticasCount} <Text style={styles.metricSub}>BAJO STOCK</Text>
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Ver máquinas con alertas en inventario"
            activeOpacity={0.8}
            onPress={irAInventario}
            style={[styles.metricCard, { borderLeftColor: COLORS.warning, borderLeftWidth: 4 }]}
          >
            <Text style={styles.metricLabel}>ALERTAS TALLER</Text>
            <Text style={styles.metricValue}>
              {metricas.maquinasConAlertasCount} <Text style={[styles.metricSub, { color: COLORS.warning }]}>ACTIVAS</Text>
            </Text>
          </TouchableOpacity>
        </View>

        {/* Botón Cambiar Empresa */}
        <TouchableOpacity
          style={styles.bottomNavButton}
          onPress={() => navigation?.navigate('Empresa')}
          activeOpacity={0.8}
        >
          <Text style={styles.bottomNavButtonText}>
            ⚙ Cambiar Planta Industrial: {empresaSeleccionada?.nombre}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.bottomNavButton} onPress={() => navigation.navigate('Mantenimiento')}>
          <Text style={styles.bottomNavButtonText}>Registrar mantenimiento / retiro</Text>
        </TouchableOpacity>
        {['owner', 'manager'].includes(usuarioActual?.rol) && (
          <TouchableOpacity style={styles.bottomNavButton} onPress={() => navigation.navigate('Equipo')}>
            <Text style={styles.bottomNavButtonText}>Administrar equipo y accesos</Text>
          </TouchableOpacity>
        )}
        {usuarioActual?.rol === 'owner' && (
          <TouchableOpacity style={styles.bottomNavButton} onPress={() => navigation.navigate('Supervisor')}>
            <Text style={styles.bottomNavButtonText}>Cambiar credenciales del dueño</Text>
          </TouchableOpacity>
        )}
        {['owner', 'manager'].includes(usuarioActual?.rol) && (
          <TouchableOpacity style={styles.bottomNavButton} onPress={() => navigation.navigate('AnaliticaProduccion')}>
            <Text style={styles.bottomNavButtonText}>Costos y producción (supervisión)</Text>
          </TouchableOpacity>
        )}
      </ScrollView>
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
  terminalCard: {
    backgroundColor: COLORS.badgeBg,
    padding: 10,
    borderRadius: 20,
    alignItems: 'center',
    marginBottom: 16,
  },
  terminalText: {
    fontSize: 11,
    fontWeight: 'bold',
    color: '#3F51B5',
  },
  card: {
    padding: 20,
    borderRadius: 12,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cardTitle: {
    fontSize: 20,
    fontWeight: 'bold',
  },
  cardArrow: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333333',
  },
  cardSubtitle: {
    fontSize: 12,
    marginTop: 4,
  },
  summaryContainer: {
    marginTop: 6,
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: 'bold',
    color: COLORS.textSecondary,
    marginBottom: 8,
    letterSpacing: 0.5,
  },
  summaryBox: {
    backgroundColor: COLORS.cardBackground,
    borderRadius: 12,
    flexDirection: 'row',
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  summaryColumn: {
    flex: 1,
    alignItems: 'center',
  },
  summaryDivider: {
    width: 1,
    backgroundColor: '#E0E0E0',
    marginHorizontal: 8,
  },
  summaryBoxLabel: {
    fontSize: 9,
    fontWeight: 'bold',
    color: COLORS.textSecondary,
    letterSpacing: 0.5,
  },
  summaryBoxValue: {
    fontSize: 22,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    marginTop: 4,
  },
  summaryBoxSub: {
    fontSize: 9,
    color: COLORS.textSecondary,
    marginTop: 2,
    textAlign: 'center',
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
    marginBottom: 10,
  },
  onlineBadge: {
    fontSize: 10,
    color: COLORS.success,
    fontWeight: 'bold',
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
    fontSize: 22,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    marginTop: 4,
  },
  metricSub: {
    fontSize: 9,
    color: COLORS.danger,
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
    fontSize: 12,
    fontWeight: 'bold',
  },
});
