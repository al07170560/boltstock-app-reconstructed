import React, { useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { COLORS } from '../constants/colors';
import Header from '../components/Header';
import { useApp } from '../context/AppContext';
import { puedeAdministrarEquipo } from '../domain/businessRules';

export default function CompanyScreen({ navigation }) {
  const {
    empresaPrincipal,
    plantas,
    maxPlantas,
    plantaSeleccionada,
    seleccionarPlanta,
    actualizarEmpresaPrincipal,
    crearPlanta,
    editarPlanta,
    borrarPlanta,
    restablecerDatosFabrica,
    cerrarSesion,
    usuarioActual,
    modoNube,
  } = useApp();

  const esSupervisor = puedeAdministrarEquipo(usuarioActual?.rol);
  const [plantaTempId, setPlantaTempId] = useState(plantaSeleccionada?.id || plantas[0]?.id);

  // Edición de la empresa única
  const [editandoEmpresa, setEditandoEmpresa] = useState(false);
  const [nombreEmpresaInput, setNombreEmpresaInput] = useState(empresaPrincipal?.nombre || '');
  const [sectorEmpresaInput, setSectorEmpresaInput] = useState(empresaPrincipal?.sector || '');

  // Alta / edición de plantas (máximo 3)
  const [nuevaPlantaNombre, setNuevaPlantaNombre] = useState('');
  const [nuevaPlantaCodigo, setNuevaPlantaCodigo] = useState('');
  const [plantaEditandoId, setPlantaEditandoId] = useState(null);
  const [editPlantaNombre, setEditPlantaNombre] = useState('');
  const [editPlantaCodigo, setEditPlantaCodigo] = useState('');

  const plantaTemp = plantas.find((p) => p.id === plantaTempId)
    || plantas.find((p) => p.id === plantaSeleccionada?.id)
    || plantas[0];

  const handleToggleEditarEmpresa = () => {
    if (!editandoEmpresa) {
      setNombreEmpresaInput(empresaPrincipal?.nombre || '');
      setSectorEmpresaInput(empresaPrincipal?.sector || '');
    }
    setEditandoEmpresa(!editandoEmpresa);
  };

  const handleConfirmar = () => {
    if (!plantaTemp) {
      Alert.alert('Atención', 'Por favor selecciona una planta antes de continuar.');
      return;
    }
    seleccionarPlanta(plantaTemp);
    Alert.alert(
      'Planta Configurada',
      `Terminal conectada a: ${empresaPrincipal.nombre} · ${plantaTemp.nombre}`,
      [
        {
          text: 'Continuar',
          onPress: () => {
            if (navigation?.canGoBack()) {
              navigation.goBack();
            } else {
              navigation?.navigate('RecoveredScreens');
            }
          },
        },
      ]
    );
  };

  const handleGuardarEmpresa = () => {
    const res = actualizarEmpresaPrincipal({
      nombre: nombreEmpresaInput,
      sector: sectorEmpresaInput,
    });
    if (!res.exito) {
      Alert.alert('No se pudo actualizar', res.mensaje);
      return;
    }
    setEditandoEmpresa(false);
    Alert.alert('Empresa actualizada', 'Los datos de la empresa se guardaron correctamente.');
  };

  const handleAgregarPlanta = async () => {
    const res = await crearPlanta({
      nombre: nuevaPlantaNombre,
      codigo: nuevaPlantaCodigo,
    });
    if (!res.exito) {
      Alert.alert('Límite o validación', res.mensaje);
      return;
    }
    setNuevaPlantaNombre('');
    setNuevaPlantaCodigo('');
    setPlantaTempId(res.planta.id);
    seleccionarPlanta(res.planta);
    Alert.alert('Planta agregada', `Se registró ${res.planta.nombre} (${plantas.length + 1}/${maxPlantas}).`);
  };

  const iniciarEdicionPlanta = (planta) => {
    setPlantaEditandoId(planta.id);
    setEditPlantaNombre(planta.nombre);
    setEditPlantaCodigo(planta.codigo);
  };

  const handleGuardarEdicionPlanta = async () => {
    const res = await editarPlanta({
      id: plantaEditandoId,
      nombre: editPlantaNombre,
      codigo: editPlantaCodigo,
    });
    if (!res.exito) {
      Alert.alert('Error al editar', res.mensaje);
      return;
    }
    setPlantaEditandoId(null);
  };

  const handleEliminarPlanta = (planta) => {
    Alert.alert(
      'Eliminar Planta',
      `¿Eliminar "${planta.nombre}" de ${empresaPrincipal.nombre}?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: async () => {
            const res = await borrarPlanta(planta.id);
            if (!res.exito) {
              Alert.alert('No se puede eliminar', res.mensaje);
            }
          },
        },
      ]
    );
  };

  const handleRestablecer = () => {
    Alert.alert(
      'Restablecer Inventario',
      '¿Deseas borrar las cuentas, PIN, costos, registros de mantenimiento y datos locales, y restaurar el stock, empresa, plantas y pedidos iniciales? Esta acción no se puede deshacer.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Sí, Restablecer',
          style: 'destructive',
          onPress: async () => {
            const result = await restablecerDatosFabrica();
            if (!result.exito) {
              Alert.alert('No se pudo restablecer', result.mensaje);
              return;
            }
            Alert.alert('Éxito', 'La base de datos local ha sido restablecida a los valores de fábrica.');
          },
        },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <Header title="Empresa y Plantas" empresaNombre={empresaPrincipal?.nombre} />
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        {/* Tarjeta única de Empresa */}
        <View style={styles.empresaBannerCard}>
          <View style={styles.bannerTopRow}>
            <Text style={styles.empresaBannerTag}>● EMPRESA CONFIGURADA (1 EMPRESA)</Text>
            {esSupervisor && (
              <TouchableOpacity onPress={handleToggleEditarEmpresa} activeOpacity={0.75}>
                <Text style={styles.editLink}>{editandoEmpresa ? 'Cancelar' : 'Editar'}</Text>
              </TouchableOpacity>
            )}
          </View>

          {editandoEmpresa ? (
            <View style={styles.editBox}>
              <Text style={styles.editLabel}>NOMBRE DE LA EMPRESA</Text>
              <TextInput
                style={styles.darkInput}
                value={nombreEmpresaInput}
                onChangeText={setNombreEmpresaInput}
                placeholder="Nombre de la empresa"
                placeholderTextColor="#94A3B8"
              />
              <Text style={styles.editLabel}>SECTOR INDUSTRIAL</Text>
              <TextInput
                style={styles.darkInput}
                value={sectorEmpresaInput}
                onChangeText={setSectorEmpresaInput}
                placeholder="Ej. Manufactura e Industria"
                placeholderTextColor="#94A3B8"
              />
              <TouchableOpacity style={styles.saveDarkBtn} onPress={handleGuardarEmpresa} activeOpacity={0.85}>
                <Text style={styles.saveDarkBtnText}>Guardar Empresa</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <>
              <Text style={styles.empresaBannerTitle}>{empresaPrincipal?.nombre}</Text>
              <Text style={styles.empresaBannerSub}>
                Sector: {empresaPrincipal?.sector} · Selecciona en cuál de las {plantas.length} plantas (máx. {maxPlantas}) estás operando.
              </Text>
            </>
          )}
        </View>

        <View style={styles.sectionHeaderRow}>
          <Text style={styles.sectionTitle}>PLANTAS DE LA EMPRESA ({plantas.length}/{maxPlantas})</Text>
        </View>

        {plantas.map((planta) => {
          const isSelected = plantaTemp?.id === planta.id;
          const isEditingThis = plantaEditandoId === planta.id;

          return (
            <TouchableOpacity
              key={planta.id}
              style={[styles.companyCard, isSelected && styles.companyCardSelected]}
              onPress={() => setPlantaTempId(planta.id)}
              activeOpacity={0.85}
            >
              <View style={styles.companyHeaderRow}>
                <Text
                  style={[
                    styles.itemTag,
                    isSelected && { backgroundColor: COLORS.primary, color: '#FFF' },
                  ]}
                >
                  {planta.codigo}
                </Text>
                <View style={styles.cardBadges}>
                  {isSelected && <Text style={styles.selectedBadge}>✓ ACTIVA</Text>}
                  {esSupervisor && !isEditingThis && (
                    <TouchableOpacity onPress={() => iniciarEdicionPlanta(planta)} style={styles.miniBtn}>
                      <Text style={styles.miniBtnText}>Editar</Text>
                    </TouchableOpacity>
                  )}
                  {esSupervisor && plantas.length > 1 && !isEditingThis && (
                    <TouchableOpacity onPress={() => handleEliminarPlanta(planta)} style={[styles.miniBtn, styles.miniBtnDanger]}>
                      <Text style={styles.miniBtnDangerText}>Eliminar</Text>
                    </TouchableOpacity>
                  )}
                </View>
              </View>

              {isEditingThis ? (
                <View style={styles.inlineEdit}>
                  <TextInput
                    style={styles.input}
                    value={editPlantaNombre}
                    onChangeText={setEditPlantaNombre}
                    placeholder="Nombre o ubicación de planta"
                  />
                  <TextInput
                    style={styles.input}
                    value={editPlantaCodigo}
                    onChangeText={setEditPlantaCodigo}
                    placeholder="Código (ej. PLT-01)"
                    autoCapitalize="characters"
                  />
                  <View style={styles.inlineEditActions}>
                    <TouchableOpacity style={styles.saveInlineBtn} onPress={handleGuardarEdicionPlanta}>
                      <Text style={styles.saveInlineBtnText}>Guardar</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.cancelInlineBtn} onPress={() => setPlantaEditandoId(null)}>
                      <Text style={styles.cancelInlineBtnText}>Cancelar</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ) : (
                <>
                  <Text style={styles.companyName}>{planta.nombre}</Text>
                  <Text style={styles.companyDetail}>Terminal: {planta.terminal}</Text>
                </>
              )}
            </TouchableOpacity>
          );
        })}

        {/* Alta de planta (máximo 3) solo para dueño o gerente */}
        {esSupervisor && (
          <View style={styles.addPlantCard}>
            <Text style={styles.addPlantTitle}>
              {plantas.length < maxPlantas
                ? `Agregar Nueva Planta (${plantas.length}/${maxPlantas})`
                : `Límite de Plantas Alcanzado (${plantas.length}/${maxPlantas})`}
            </Text>
            {plantas.length < maxPlantas ? (
              <>
                <TextInput
                  style={styles.input}
                  value={nuevaPlantaNombre}
                  onChangeText={setNuevaPlantaNombre}
                  placeholder="Nombre o ubicación (ej. Planta Sur Monterrey)"
                  placeholderTextColor="#94A3B8"
                />
                <TextInput
                  style={styles.input}
                  value={nuevaPlantaCodigo}
                  onChangeText={setNuevaPlantaCodigo}
                  placeholder="Código opcional (ej. PLT-03-MTY)"
                  placeholderTextColor="#94A3B8"
                  autoCapitalize="characters"
                />
                <TouchableOpacity style={styles.addPlantBtn} onPress={handleAgregarPlanta} activeOpacity={0.85}>
                  <Text style={styles.addPlantBtnText}>+ Agregar Planta</Text>
                </TouchableOpacity>
              </>
            ) : (
              <Text style={styles.limitNote}>
                Solo se permiten máximo {maxPlantas} plantas por empresa. Edita o elimina una planta existente si deseas registrar otra.
              </Text>
            )}
          </View>
        )}

        <TouchableOpacity
          style={[styles.primaryButton, !plantaTemp && { backgroundColor: '#B0BEC5' }]}
          onPress={handleConfirmar}
          disabled={!plantaTemp}
          activeOpacity={0.85}
        >
          <Text style={styles.primaryButtonText}>Confirmar Planta e ir a Inicio →</Text>
        </TouchableOpacity>

        {/* Botón cambiar credenciales dueño */}
        {usuarioActual?.rol === 'owner' && (
          <TouchableOpacity
            style={styles.securityButton}
            onPress={() => navigation?.navigate('Supervisor')}
            activeOpacity={0.75}
          >
            <Text style={styles.securityButtonText}>🛡️ Cambiar credenciales del dueño</Text>
          </TouchableOpacity>
        )}

        {/* Restablecer datos: solo tiene sentido en el modo local */}
        {usuarioActual?.rol === 'owner' && (
          modoNube ? (
            <View style={styles.cloudNote}>
              <Text style={styles.cloudNoteText}>
                El inventario, las cuentas y el historial viven en Supabase. Para eliminar la cuenta del dueño y crear
                otra, usa Equipo → Zona de riesgo.
              </Text>
            </View>
          ) : (
            <TouchableOpacity
              style={styles.resetButton}
              onPress={handleRestablecer}
              activeOpacity={0.7}
            >
              <Text style={styles.resetButtonText}>🔄 Restablecer Inventario de Fábrica</Text>
            </TouchableOpacity>
          )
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
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionTitle: {
    fontSize: 15,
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
  bannerTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  empresaBannerTag: {
    fontSize: 13,
    fontWeight: 'bold',
    color: COLORS.accentYellow,
  },
  editLink: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#93C5FD',
  },
  empresaBannerTitle: {
    fontSize: 21,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: 6,
  },
  empresaBannerSub: {
    fontSize: 15,
    color: '#CBD5E1',
    lineHeight: 17,
  },
  editBox: {
    marginTop: 4,
    gap: 8,
  },
  editLabel: {
    fontSize: 13,
    fontWeight: 'bold',
    color: '#94A3B8',
  },
  darkInput: {
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    color: '#FFFFFF',
    fontSize: 15,
  },
  saveDarkBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: 8,
    paddingVertical: 10,
    alignItems: 'center',
    marginTop: 4,
  },
  saveDarkBtnText: {
    color: '#FFFFFF',
    fontWeight: 'bold',
    fontSize: 15,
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
    gap: 8,
  },
  itemTag: {
    fontSize: 13,
    backgroundColor: COLORS.badgeBg,
    alignSelf: 'flex-start',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    color: '#3F51B5',
    fontWeight: 'bold',
  },
  cardBadges: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  selectedBadge: {
    fontSize: 13,
    fontWeight: 'bold',
    color: COLORS.primary,
  },
  miniBtn: {
    backgroundColor: '#E2E8F0',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  miniBtnText: {
    fontSize: 13,
    fontWeight: 'bold',
    color: '#334155',
  },
  miniBtnDanger: {
    backgroundColor: '#FEE2E2',
  },
  miniBtnDangerText: {
    fontSize: 13,
    fontWeight: 'bold',
    color: COLORS.danger,
  },
  companyName: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    marginBottom: 4,
  },
  companyDetail: {
    fontSize: 15,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  inlineEdit: {
    gap: 8,
    marginTop: 4,
  },
  inlineEditActions: {
    flexDirection: 'row',
    gap: 8,
  },
  saveInlineBtn: {
    flex: 1,
    backgroundColor: COLORS.primary,
    paddingVertical: 9,
    borderRadius: 8,
    alignItems: 'center',
  },
  saveInlineBtnText: {
    color: '#FFFFFF',
    fontWeight: 'bold',
    fontSize: 15,
  },
  cancelInlineBtn: {
    flex: 1,
    backgroundColor: '#E2E8F0',
    paddingVertical: 9,
    borderRadius: 8,
    alignItems: 'center',
  },
  cancelInlineBtnText: {
    color: '#334155',
    fontWeight: 'bold',
    fontSize: 15,
  },
  addPlantCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 8,
  },
  addPlantTitle: {
    fontSize: 15,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
  },
  input: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    backgroundColor: '#F8FAFC',
    color: COLORS.textPrimary,
    fontSize: 15,
  },
  addPlantBtn: {
    backgroundColor: '#E0E7FF',
    borderWidth: 1,
    borderColor: '#C7D2FE',
    borderRadius: 8,
    paddingVertical: 10,
    alignItems: 'center',
  },
  addPlantBtnText: {
    color: COLORS.primary,
    fontWeight: 'bold',
    fontSize: 15,
  },
  limitNote: {
    fontSize: 14,
    color: '#64748B',
    lineHeight: 16,
  },
  primaryButton: {
    backgroundColor: COLORS.primary,
    padding: 16,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 6,
    marginBottom: 14,
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontWeight: 'bold',
    fontSize: 17,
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
    fontSize: 15,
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
    fontSize: 15,
    fontWeight: 'bold',
  },
  cloudNote: {
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#BAE6FD',
    backgroundColor: '#F0F9FF',
    padding: 12,
    marginBottom: 10,
  },
  cloudNoteText: {
    color: '#0C4A6E',
    fontSize: 12,
    lineHeight: 18,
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
    fontSize: 15,
    fontWeight: 'bold',
  },
});
