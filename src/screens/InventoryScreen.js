import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { COLORS } from '../constants/colors';
import Header from '../components/Header';
import { useApp } from '../context/AppContext';

export default function InventoryScreen({ navigation }) {
  const { empresaSeleccionada, maquinas } = useApp();

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <Header title="Inventario" empresaNombre={empresaSeleccionada?.nombre} />
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.description}>Consulta de existencias. Los retiros y cambios se registran desde mantenimiento para conservar su motivo y el tiempo de paro relacionado.</Text>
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
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 16, paddingBottom: 36 },
  description: { color: COLORS.textSecondary, fontSize: 12, lineHeight: 18, marginBottom: 12 },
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
