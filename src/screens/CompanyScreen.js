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
import { useApp } from '../context/AppContext';

export default function CompanyScreen({ navigation }) {
  const { empresas, empresaSeleccionada, seleccionarEmpresa, restablecerDatosFabrica, cerrarSesion, usuarioActual } = useApp();
  const [empresaTemp, setEmpresaTemp] = useState(empresaSeleccionada);

  const handleConfirmar = () => {
    if (!empresaTemp) {
      Alert.alert('Atención', 'Por favor selecciona una empresa industrial antes de continuar.');
      return;
    }
    seleccionarEmpresa(empresaTemp);
    Alert.alert(
      'Planta Configurada',
      `Terminal conectada a: ${empresaTemp.nombre}`,
      [
        {
          text: 'Continuar',
          onPress: () => {
            navigation?.navigate('Inicio');
          },
        },
      ]
    );
  };

  const handleRestablecer = () => {
    Alert.alert(
      'Restablecer Inventario',
      '¿Deseas borrar las cuentas, PIN, costos, registros de mantenimiento y datos locales, y restaurar el stock y pedidos iniciales? Esta acción no se puede deshacer.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Sí, Restablecer',
          style: 'destructive',
          onPress: async () => {
            await restablecerDatosFabrica();
            setEmpresaTemp(empresas[0]);
            Alert.alert('Éxito', 'El almacenamiento local ha sido restablecido a los valores de fábrica.');
          },
        },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <Header title="Empresa Industrial" empresaNombre={empresaTemp?.nombre} />
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.empresaBannerCard}>
          <Text style={styles.empresaBannerTag}>● REGISTRO DE OPERADOR</Text>
          <Text style={styles.empresaBannerTitle}>¿En qué Empresa Industrial trabajas?</Text>
          <Text style={styles.empresaBannerSub}>
            Selecciona tu planta industrial configurada para activar el catálogo de maquinaria, SKUs y alertas de taller.
          </Text>
        </View>

        <Text style={styles.sectionTitle}>EMPRESAS / PLANTAS DISPONIBLES:</Text>

        {empresas.map((emp) => {
          const isSelected = empresaTemp?.id === emp.id;
          return (
            <TouchableOpacity
              key={emp.id}
              style={[styles.companyCard, isSelected && styles.companyCardSelected]}
              onPress={() => setEmpresaTemp(emp)}
              activeOpacity={0.8}
            >
              <View style={styles.companyHeaderRow}>
                <Text
                  style={[
                    styles.itemTag,
                    isSelected && { backgroundColor: COLORS.primary, color: '#FFF' },
                  ]}
                >
                  {emp.codigo}
                </Text>
                {isSelected && <Text style={styles.selectedBadge}>✓ SELECCIONADA</Text>}
              </View>
              <Text style={styles.companyName}>{emp.nombre}</Text>
              <Text style={styles.companyDetail}>Sector: {emp.sector}</Text>
              <Text style={styles.companyDetail}>Ubicación: {emp.planta}</Text>
            </TouchableOpacity>
          );
        })}

        <TouchableOpacity
          style={[styles.primaryButton, !empresaTemp && { backgroundColor: '#B0BEC5' }]}
          onPress={handleConfirmar}
          disabled={!empresaTemp}
          activeOpacity={0.85}
        >
          <Text style={styles.primaryButtonText}>Confirmar e ir a Inicio →</Text>
        </TouchableOpacity>

        {/* Botón cambiar PIN / Seguridad Admin */}
        {usuarioActual?.rol === 'owner' && (
          <TouchableOpacity
            style={styles.securityButton}
            onPress={() => navigation?.navigate('Supervisor')}
            activeOpacity={0.75}
          >
            <Text style={styles.securityButtonText}>🛡️ Cambiar credenciales del dueño</Text>
          </TouchableOpacity>
        )}

        {/* Botón de restablecer datos locales */}
        {usuarioActual?.rol === 'owner' && (
          <TouchableOpacity
            style={styles.resetButton}
            onPress={handleRestablecer}
            activeOpacity={0.7}
          >
            <Text style={styles.resetButtonText}>🔄 Restablecer Inventario de Fábrica</Text>
          </TouchableOpacity>
        )}

        {/* Botón de bloqueo de terminal / logout */}
        <TouchableOpacity
          style={styles.lockTerminalButton}
          onPress={cerrarSesion}
          activeOpacity={0.7}
        >
          <Text style={styles.lockTerminalButtonText}>🔒 Bloquear Terminal / Cerrar Sesión</Text>
        </TouchableOpacity>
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
  sectionTitle: {
    fontSize: 12,
    fontWeight: 'bold',
    color: COLORS.textSecondary,
    marginBottom: 10,
    marginTop: 6,
    letterSpacing: 0.5,
  },
  empresaBannerCard: {
    backgroundColor: COLORS.darkBg,
    padding: 18,
    borderRadius: 12,
    marginBottom: 16,
  },
  empresaBannerTag: {
    fontSize: 10,
    fontWeight: 'bold',
    color: COLORS.accentYellow,
    marginBottom: 4,
  },
  empresaBannerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: 6,
  },
  empresaBannerSub: {
    fontSize: 12,
    color: '#94A3B8',
    lineHeight: 16,
  },
  companyCard: {
    backgroundColor: COLORS.cardBackground,
    padding: 16,
    borderRadius: 10,
    marginBottom: 12,
    borderWidth: 2,
    borderColor: 'transparent',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  companyCardSelected: {
    borderColor: COLORS.primary,
    backgroundColor: '#F0F4FE',
  },
  companyHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  itemTag: {
    fontSize: 10,
    backgroundColor: COLORS.badgeBg,
    alignSelf: 'flex-start',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    color: '#3F51B5',
    fontWeight: 'bold',
  },
  selectedBadge: {
    fontSize: 10,
    fontWeight: 'bold',
    color: COLORS.primary,
  },
  companyName: {
    fontSize: 16,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    marginBottom: 4,
  },
  companyDetail: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  primaryButton: {
    backgroundColor: COLORS.primary,
    padding: 16,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 10,
    marginBottom: 14,
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontWeight: 'bold',
    fontSize: 15,
  },
  securityButton: {
    paddingVertical: 12,
    alignItems: 'center',
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: COLORS.primary,
    backgroundColor: '#F0F9FF',
    marginBottom: 10,
  },
  securityButtonText: {
    color: COLORS.primaryDark,
    fontSize: 12,
    fontWeight: 'bold',
  },
  resetButton: {
    paddingVertical: 12,
    alignItems: 'center',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
    marginBottom: 10,
  },
  resetButtonText: {
    color: '#64748B',
    fontSize: 12,
    fontWeight: 'bold',
  },
  lockTerminalButton: {
    paddingVertical: 12,
    alignItems: 'center',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#FFFFFF',
    marginBottom: 24,
  },
  lockTerminalButtonText: {
    color: '#334155',
    fontSize: 12,
    fontWeight: 'bold',
  },
});

