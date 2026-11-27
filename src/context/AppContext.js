import React, { createContext, useContext, useState, useEffect, useMemo } from 'react';
import { View, ActivityIndicator, Text, StyleSheet } from 'react-native';
import { storage } from '../services/storage';
import { COLORS } from '../constants/colors';
import {
  EMPRESAS_DISPONIBLES,
  MAQUINAS_INICIALES,
  PIEZAS_PERDIDAS_INICIALES,
  PEDIDOS_INICIALES,
} from '../data/initialData';

const STORAGE_KEYS = {
  EMPRESA: '@boltstock_empresa_v1',
  MAQUINAS: '@boltstock_maquinas_v1',
  MERMAS: '@boltstock_mermas_v1',
  PEDIDOS: '@boltstock_pedidos_v1',
  PIN: '@boltstock_terminal_pin',
  ADMIN: '@boltstock_admin_creds',
};

const AppContext = createContext();

export function AppProvider({ children }) {
  const [cargandoDatos, setCargandoDatos] = useState(true);

  // Estados locales en memoria
  const [empresaSeleccionada, setEmpresaSeleccionada] = useState(EMPRESAS_DISPONIBLES[0]);
  const [maquinas, setMaquinas] = useState(MAQUINAS_INICIALES);
  const [piezasPerdidas, setPiezasPerdidas] = useState(PIEZAS_PERDIDAS_INICIALES);
  const [pedidos, setPedidos] = useState(PEDIDOS_INICIALES);
  const [pinSeguridad, setPinSeguridad] = useState('000000');
  const [adminCreds, setAdminCreds] = useState({ usuario: 'admin', clave: 'admin123' });
  const [estaAutenticado, setEstaAutenticado] = useState(false);

  // 1. CARGA INICIAL DESDE ALMACENAMIENTO LOCAL
  useEffect(() => {
    let montado = true;

    const cargarDatosGuardados = async () => {
      try {
        const valores = await storage.multiGet([
          STORAGE_KEYS.EMPRESA,
          STORAGE_KEYS.MAQUINAS,
          STORAGE_KEYS.MERMAS,
          STORAGE_KEYS.PEDIDOS,
          STORAGE_KEYS.PIN,
          STORAGE_KEYS.ADMIN,
        ]);

        if (!montado) return;

        const [
          [, empresaVal],
          [, maquinasVal],
          [, mermasVal],
          [, pedidosVal],
          [, pinVal],
          [, adminVal],
        ] = valores;

        if (empresaVal) {
          try {
            setEmpresaSeleccionada(JSON.parse(empresaVal));
          } catch (e) {}
        }
        if (maquinasVal) {
          try {
            setMaquinas(JSON.parse(maquinasVal));
          } catch (e) {}
        }
        if (mermasVal) {
          try {
            setPiezasPerdidas(JSON.parse(mermasVal));
          } catch (e) {}
        }
        if (pedidosVal) {
          try {
            setPedidos(JSON.parse(pedidosVal));
          } catch (e) {}
        }
        if (pinVal) {
          setPinSeguridad(pinVal);
        }
        if (adminVal) {
          try {
            setAdminCreds(JSON.parse(adminVal));
          } catch (e) {}
        }
      } catch (error) {
        console.warn('Advertencia al inicializar datos:', error);
      } finally {
        if (montado) {
          setCargandoDatos(false);
        }
      }
    };

    cargarDatosGuardados();

    return () => {
      montado = false;
    };
  }, []);

  // --- ACCIONES PERSISTENTES ---

  // Guardar empresa seleccionada
  const seleccionarEmpresa = (empresa) => {
    setEmpresaSeleccionada(empresa);
    storage.setItem(STORAGE_KEYS.EMPRESA, JSON.stringify(empresa));
  };

  // Modificar stock manualmente (+1, -1 o delta) y persistir
  const modificarStock = (maquinaId, piezaId, delta) => {
    setMaquinas((prevMaquinas) => {
      const actualizadas = prevMaquinas.map((maq) => {
        if (maq.id !== maquinaId) return maq;
        return {
          ...maq,
          piezas: maq.piezas.map((p) => {
            if (p.id !== piezaId) return p;
            const nuevoStock = Math.max(0, p.stock + delta);
            return { ...p, stock: nuevoStock };
          }),
        };
      });

      storage.setItem(STORAGE_KEYS.MAQUINAS, JSON.stringify(actualizadas));
      return actualizadas;
    });
  };

  // Registrar una nueva merma y persistir merma + descuento de stock
  const registrarMerma = ({ categoria, maquinaId, piezaId, sku, nombre, cantidad, causa }) => {
    const cantNum = parseInt(cantidad, 10) || 1;

    let targetMaquinaId = maquinaId;
    let targetPiezaId = piezaId;
    let skuEncontrado = sku || 'SKU-GEN';
    let nombrePieza = nombre || 'Repuesto Industrial';

    // Buscar automáticamente la máquina y la pieza en el catálogo por SKU o ID
    maquinas.forEach((maq) => {
      maq.piezas.forEach((p) => {
        const matchesPiece = targetPiezaId && p.id === targetPiezaId && (!targetMaquinaId || maq.id === targetMaquinaId);
        const matchesSku = sku && p.sku.trim().toUpperCase() === sku.trim().toUpperCase();
        if (matchesPiece || matchesSku) {
          targetMaquinaId = maq.id;
          targetPiezaId = p.id;
          skuEncontrado = p.sku;
          nombrePieza = p.nombre;
        }
      });
    });

    const nuevoRegistro = {
      id: `l-${Date.now()}`,
      sku: skuEncontrado,
      nombre: nombrePieza,
      cantidad: cantNum,
      causa: causa || 'Reporte de operario en taller',
      fecha: new Date().toISOString().split('T')[0],
    };

    // 1. Guardar merma
    setPiezasPerdidas((prev) => {
      const categoriaDestino = prev[categoria] ? categoria : 'rotas';
      const nuevasMermas = {
        ...prev,
        [categoriaDestino]: {
          ...prev[categoriaDestino],
          detalle: [nuevoRegistro, ...(prev[categoriaDestino]?.detalle || [])],
        },
      };

      storage.setItem(STORAGE_KEYS.MERMAS, JSON.stringify(nuevasMermas));
      return nuevasMermas;
    });

    // 2. Descontar stock de la máquina identificada
    if (targetMaquinaId && targetPiezaId) {
      modificarStock(targetMaquinaId, targetPiezaId, -cantNum);
    }
  };

  // Crear un nuevo pedido y persistir
  const crearPedido = ({ proveedor, sku, nombre, cantidad }) => {
    const nuevoCodigo = `BS-2026-${Math.floor(100 + Math.random() * 900)}`;
    const nuevoPedido = {
      id: `ped-${Date.now()}`,
      codigo: nuevoCodigo,
      fecha: 'Hoy',
      estado: 'En Tránsito',
      proveedor: proveedor || 'Proveedor Industrial Autorizado',
      items: [
        {
          sku: sku || 'SKU-AUTO',
          nombre: nombre || 'Repuesto Taller',
          cantidad: parseInt(cantidad, 10) || 1,
        },
      ],
    };

    setPedidos((prev) => {
      const nuevosPedidos = [nuevoPedido, ...prev];
      storage.setItem(STORAGE_KEYS.PEDIDOS, JSON.stringify(nuevosPedidos));
      return nuevosPedidos;
    });
  };

  // Recibir pedido e ingresar piezas al inventario persistente
  const recibirPedido = (pedidoId) => {
    setPedidos((prevPedidos) => {
      const pedidosActualizados = prevPedidos.map((ped) => {
        if (ped.id !== pedidoId) return ped;
        if (ped.estado === 'Recibido') return ped;

        // Aumentar stock de cada ítem
        ped.items.forEach((item) => {
          setMaquinas((prevMaq) => {
            const maqActualizadas = prevMaq.map((maq) => ({
              ...maq,
              piezas: maq.piezas.map((p) => {
                if (p.sku === item.sku || p.nombre === item.nombre) {
                  return { ...p, stock: p.stock + item.cantidad };
                }
                return p;
              }),
            }));

            storage.setItem(STORAGE_KEYS.MAQUINAS, JSON.stringify(maqActualizadas));
            return maqActualizadas;
          });
        });

        return { ...ped, estado: 'Recibido' };
      });

      storage.setItem(STORAGE_KEYS.PEDIDOS, JSON.stringify(pedidosActualizados));
      return pedidosActualizados;
    });
  };

  // Función para restablecer los datos originales de fábrica
  const restablecerDatosFabrica = async () => {
    try {
      await storage.multiRemove([
        STORAGE_KEYS.EMPRESA,
        STORAGE_KEYS.MAQUINAS,
        STORAGE_KEYS.MERMAS,
        STORAGE_KEYS.PEDIDOS,
        STORAGE_KEYS.PIN,
        STORAGE_KEYS.ADMIN,
      ]);
      setEmpresaSeleccionada(EMPRESAS_DISPONIBLES[0]);
      setMaquinas(MAQUINAS_INICIALES);
      setPiezasPerdidas(PIEZAS_PERDIDAS_INICIALES);
      setPedidos(PEDIDOS_INICIALES);
      setPinSeguridad('000000');
      setAdminCreds({ usuario: 'admin', clave: 'admin123' });
    } catch (error) {
      console.error('Error al restablecer datos:', error);
    }
  };

  // --- CONTROL DE ACCESO / SEGURIDAD INDUSTRIAL ---
  const iniciarSesion = (pinIngresado) => {
    if (pinIngresado === pinSeguridad) {
      setEstaAutenticado(true);
      return { exito: true };
    }
    return {
      exito: false,
      mensaje: `Contraseña numérica incorrecta. Debe ser ${pinSeguridad}`,
    };
  };

  const cerrarSesion = () => {
    setEstaAutenticado(false);
  };

  // Validar usuario y contraseña de administrador para cambiar clave
  const validarCredencialesAdmin = (usuario, clave) => {
    if (!usuario || !clave) return false;
    return (
      usuario.trim().toLowerCase() === adminCreds.usuario.toLowerCase() &&
      clave.trim() === adminCreds.clave
    );
  };

  // Cambiar PIN numérico de 6 dígitos de la terminal
  const cambiarPinSeguridad = async (nuevoPin) => {
    if (!nuevoPin || nuevoPin.length !== 6 || !/^\d{6}$/.test(nuevoPin)) {
      return {
        exito: false,
        mensaje: 'El nuevo PIN debe contener exactamente 6 dígitos numéricos.',
      };
    }
    setPinSeguridad(nuevoPin);
    await storage.setItem(STORAGE_KEYS.PIN, nuevoPin);
    return {
      exito: true,
      mensaje: `PIN de seguridad actualizado a: ${nuevoPin}`,
    };
  };

  // Cambiar credenciales del administrador (opcional)  
  const cambiarCredencialesAdmin = async (nuevoUsuario, nuevaClave) => {
    if (!nuevoUsuario?.trim() || !nuevaClave?.trim()) {
      return {
        exito: false,
        mensaje: 'Usuario y contraseña no pueden estar vacíos.',
      };
    }
    const nuevas = { usuario: nuevoUsuario.trim(), clave: nuevaClave.trim() };
    setAdminCreds(nuevas);
    await storage.setItem(STORAGE_KEYS.ADMIN, JSON.stringify(nuevas));
    return { exito: true };
  };

  // --- CÁLCULO DE MÉTRICAS DINÁMICAS (Memoized) ---
  const metricas = useMemo(() => {
    let piezasCriticasCount = 0;
    let totalStockUnidades = 0;
    let totalPiezasRegistradas = 0;
    
    maquinas.forEach((m) => {
      m.piezas.forEach((p) => {
        totalPiezasRegistradas += 1;
        totalStockUnidades += p.stock;
        if (p.stock <= p.stockMinimo) {
          piezasCriticasCount += 1;
        }
      });
    });

    const totalMermaSemanal = Object.values(piezasPerdidas).reduce(
      (acc, cat) => acc + cat.detalle.reduce((cAcc, item) => cAcc + item.cantidad, 0),
      0
    );

    const ordenesEnTransito = pedidos.filter((p) => p.estado === 'En Tránsito').length;

    return {
      piezasCriticasCount,
      totalStockUnidades,
      totalPiezasRegistradas,
      totalMermaSemanal,
      ordenesEnTransito,
    };
  }, [maquinas, piezasPerdidas, pedidos]);

  // Pantalla de carga mientras se lee el almacenamiento local
  if (cargandoDatos) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={COLORS.primary} />
        <Text style={styles.loadingText}>Cargando datos de planta...</Text>
      </View>
    );
  }

  return (
    <AppContext.Provider
      value={{
        empresas: EMPRESAS_DISPONIBLES,
        empresaSeleccionada,
        seleccionarEmpresa,
        maquinas,
        modificarStock,
        piezasPerdidas,
        registrarMerma,
        pedidos,
        crearPedido,
        recibirPedido,
        restablecerDatosFabrica,
        metricas,
        pinSeguridad,
        adminCreds,
        estaAutenticado,
        iniciarSesion,
        cerrarSesion,
        validarCredencialesAdmin,
        cambiarPinSeguridad,
        cambiarCredencialesAdmin,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    backgroundColor: COLORS.background,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 12,
  },
  loadingText: {
    fontSize: 13,
    fontWeight: 'bold',
    color: COLORS.textSecondary,
    letterSpacing: 0.5,
  },
});

export function useApp() {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp debe ser usado dentro de un AppProvider');
  }
  return context;
}

