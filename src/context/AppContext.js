import React, { createContext, useContext, useState, useEffect, useMemo, useRef } from 'react';
import { Alert, View, ActivityIndicator, Text, StyleSheet } from 'react-native';
import {
  initializeDatabase,
  setStorageErrorHandler,
  storage,
  verifyCredential,
} from '../services/storage';
import { ejecutarLimpiezaDeAccesos } from '../services/accessMigration';
import { supabase, supabaseConfigurado } from '../services/supabase/client';
import {
  cargarPerfil,
  cerrarSesionNube,
  iniciarSesionEmail,
  iniciarSesionTrabajadorNube,
  registrarDueno,
  sesionActual,
} from '../services/supabase/auth';
import {
  actualizarTamanoPiezaNube,
  borrarPlantaNube,
  cargarCatalogoNube,
  crearPlantaNube,
  editarPlantaNube,
  guardarCostoMaquinaNube,
  guardarCostoPiezaNube,
  guardarEmpresaNube,
} from '../services/supabase/catalog';
import { guardarStockNube } from '../services/supabase/stock';
import {
  cargarMantenimientosNube,
  cargarMermasNube,
  cargarPedidosNube,
  cancelarPedidoNube,
  confirmarPedidoNube,
  crearPedidoNube,
  registrarMantenimientoNube,
  registrarMermaNube,
} from '../services/supabase/operations';
import {
  cargarEquipoNube,
  crearMiembroEquipo,
  eliminarMiembroNube,
  reiniciarAccesosNube,
} from '../services/supabase/team';
import { STORAGE_KEYS } from '../database/keys';
import { COLORS } from '../constants/colors';
import {
  normalizarEstadoPedido,
  crearRegistroMerma,
  CATEGORIAS_MERMA,
  MAX_PLANTAS,
  agregarPlanta,
  actualizarPlanta,
  eliminarPlanta,
  formatearFechaDMY,
  sumarDiasDMY,
  puedeAdministrarEquipo,
  puedeCrearGerentes,
  puedeVerCostos,
  PROVEEDORES_POR_TAMANO,
  esClaveValida,
  normalizarUsuario,
  usuarioDisponible,
  crearCuentaEquipo,
  buscarPiezaPorSku,
  recibirPedidoEnCatalogo,
} from '../domain/businessRules';
import {
  EMPRESA_INICIAL,
  PLANTAS_INICIALES,
  MAQUINAS_INICIALES,
  PIEZAS_PERDIDAS_INICIALES,
  PEDIDOS_INICIALES,
} from '../data/initialData';

const AUTH_MIGRATION_VERSION = '1';
const AUTH_KEYS_TO_RESET = [STORAGE_KEYS.ADMIN, STORAGE_KEYS.EQUIPO];
const DEFAULT_DATABASE_STATE = {
  [STORAGE_KEYS.EMPRESA]: JSON.stringify({ id: PLANTAS_INICIALES[0].id }),
  [STORAGE_KEYS.EMPRESA_INFO]: JSON.stringify(EMPRESA_INICIAL),
  [STORAGE_KEYS.PLANTAS]: JSON.stringify(PLANTAS_INICIALES),
  [STORAGE_KEYS.MAQUINAS]: JSON.stringify(MAQUINAS_INICIALES),
  [STORAGE_KEYS.MERMAS]: JSON.stringify(PIEZAS_PERDIDAS_INICIALES),
  [STORAGE_KEYS.PEDIDOS]: JSON.stringify(PEDIDOS_INICIALES),
  [STORAGE_KEYS.MANTENIMIENTOS]: JSON.stringify([]),
  [STORAGE_KEYS.COSTOS_PIEZAS]: JSON.stringify({}),
  [STORAGE_KEYS.COSTOS_MAQUINAS]: JSON.stringify({}),
};

function parseStoredJSON(value, key) {
  if (typeof value !== 'string') throw new Error(`Falta el estado SQLite requerido ${key}.`);
  try {
    return JSON.parse(value);
  } catch (error) {
    throw new Error(`No se pudo interpretar ${key} desde SQLite: ${error.message}`);
  }
}

const AppContext = createContext();

export function AppProvider({ children }) {
  const [cargandoDatos, setCargandoDatos] = useState(true);

  // Estados locales en memoria (1 empresa con hasta 3 plantas)
  const [empresaPrincipal, setEmpresaPrincipal] = useState(EMPRESA_INICIAL);
  const [plantas, setPlantas] = useState(PLANTAS_INICIALES);
  const [plantaSeleccionadaId, setPlantaSeleccionadaId] = useState(PLANTAS_INICIALES[0].id);
  const [maquinas, setMaquinas] = useState(MAQUINAS_INICIALES);
  const [piezasPerdidas, setPiezasPerdidas] = useState(PIEZAS_PERDIDAS_INICIALES);
  const [pedidos, setPedidos] = useState(PEDIDOS_INICIALES);
  const [adminCreds, setAdminCreds] = useState(null);
  const [equipo, setEquipo] = useState([]);
  const [mantenimientos, setMantenimientos] = useState([]);
  const [costosPiezas, setCostosPiezas] = useState({});
  const [costosMaquinas, setCostosMaquinas] = useState({});
  const [estaAutenticado, setEstaAutenticado] = useState(false);
  const [usuarioActual, setUsuarioActual] = useState(null);
  const [authMigrationReady, setAuthMigrationReady] = useState(false);
  const [authMigrationError, setAuthMigrationError] = useState('');
  const [modoNube, setModoNube] = useState(false);
  const [sincronizandoNube, setSincronizandoNube] = useState(false);
  const [errorNube, setErrorNube] = useState('');
  const [ultimaSyncNube, setUltimaSyncNube] = useState(null);

  // 1. CARGA INICIAL DESDE ALMACENAMIENTO LOCAL
  useEffect(() => {
    let montado = true;
    setStorageErrorHandler((message, operation) => {
      Alert.alert(
        'Error de base de datos',
        `No se pudo completar ${operation} en SQLite. ${message}`
      );
    });

    const cargarDatosGuardados = async () => {
      try {
        await initializeDatabase({ defaults: DEFAULT_DATABASE_STATE });
        if (!montado) return;

        const resultadoMigracion = await ejecutarLimpiezaDeAccesos(storage, {
          claveVersion: STORAGE_KEYS.AUTH_MIGRATION,
          version: AUTH_MIGRATION_VERSION,
          clavesAcceso: AUTH_KEYS_TO_RESET,
        });

        if (!montado) return;
        const accesosDisponibles = resultadoMigracion.exito && !resultadoMigracion.limpiezaRealizada;
        setAuthMigrationReady(resultadoMigracion.exito);
        setAuthMigrationError(resultadoMigracion.exito ? '' : resultadoMigracion.mensaje);

        const valores = await storage.multiGet([
          STORAGE_KEYS.EMPRESA,
          STORAGE_KEYS.EMPRESA_INFO,
          STORAGE_KEYS.PLANTAS,
          STORAGE_KEYS.MAQUINAS,
          STORAGE_KEYS.MERMAS,
          STORAGE_KEYS.PEDIDOS,
          STORAGE_KEYS.MANTENIMIENTOS,
          STORAGE_KEYS.COSTOS_PIEZAS,
          STORAGE_KEYS.COSTOS_MAQUINAS,
        ]);
        if (!montado) return;

        const [
          [, empresaVal],
          [, empresaInfoVal],
          [, plantasVal],
          [, maquinasVal],
          [, mermasVal],
          [, pedidosVal],
          [, mantenimientosVal],
          [, costosPiezasVal],
          [, costosMaquinasVal],
        ] = valores;

        const parsedInfo = parseStoredJSON(empresaInfoVal, STORAGE_KEYS.EMPRESA_INFO);
        const parsedPlantas = parseStoredJSON(plantasVal, STORAGE_KEYS.PLANTAS);
        const parsedSelected = parseStoredJSON(empresaVal, STORAGE_KEYS.EMPRESA);
        const savedMachines = parseStoredJSON(maquinasVal, STORAGE_KEYS.MAQUINAS);
        const savedLosses = parseStoredJSON(mermasVal, STORAGE_KEYS.MERMAS);
        const savedOrders = parseStoredJSON(pedidosVal, STORAGE_KEYS.PEDIDOS);
        const savedMaintenance = parseStoredJSON(mantenimientosVal, STORAGE_KEYS.MANTENIMIENTOS);
        const savedPartCosts = parseStoredJSON(costosPiezasVal, STORAGE_KEYS.COSTOS_PIEZAS);
        const savedMachineCosts = parseStoredJSON(costosMaquinasVal, STORAGE_KEYS.COSTOS_MAQUINAS);
        if (!parsedInfo || typeof parsedInfo.nombre !== 'string' || !parsedInfo.nombre.trim()) {
          throw new Error('Los datos de empresa en SQLite no tienen un formato válido.');
        }
        if (!Array.isArray(parsedPlantas) || parsedPlantas.length === 0 || parsedPlantas.length > MAX_PLANTAS) {
          throw new Error('La lista de plantas en SQLite no tiene un formato válido.');
        }
        if (!parsedSelected?.id || !parsedPlantas.some((plant) => plant.id === parsedSelected.id)) {
          throw new Error('La planta seleccionada guardada en SQLite no existe.');
        }
        if (!Array.isArray(savedMachines) || !savedMachines.length
          || !savedLosses || typeof savedLosses !== 'object'
          || !Array.isArray(savedOrders) || !Array.isArray(savedMaintenance)
          || !savedPartCosts || typeof savedPartCosts !== 'object' || Array.isArray(savedPartCosts)
          || !savedMachineCosts || typeof savedMachineCosts !== 'object' || Array.isArray(savedMachineCosts)) {
          throw new Error('Los datos operativos guardados en SQLite no tienen un formato válido.');
        }
        setEmpresaPrincipal(parsedInfo);
        setPlantas(parsedPlantas);
        setPlantaSeleccionadaId(parsedSelected.id);
        setMaquinas(savedMachines);
        setPiezasPerdidas(savedLosses);
        setPedidos(savedOrders.map((pedido) => ({
          ...pedido,
          estado: normalizarEstadoPedido(pedido.estado),
        })));
        setMantenimientos(savedMaintenance);
        setCostosPiezas(savedPartCosts);
        setCostosMaquinas(savedMachineCosts);

        if (accesosDisponibles) {
          const [adminVal, equipoVal] = await Promise.all([
            storage.getItemResult(STORAGE_KEYS.ADMIN),
            storage.getItemResult(STORAGE_KEYS.EQUIPO),
          ]);
          if (!montado) return;

          if (!adminVal.exito || !equipoVal.exito) {
            throw new Error('No se pudieron leer las cuentas guardadas en SQLite.');
          }
          const savedOwner = adminVal.valor
            ? parseStoredJSON(adminVal.valor, STORAGE_KEYS.ADMIN)
            : null;
          if (savedOwner && (
            typeof savedOwner.usuario !== 'string' || !savedOwner.usuario.trim()
            || typeof savedOwner.credentialHash !== 'string' || !savedOwner.credentialHash.trim()
          )) {
            throw new Error('La cuenta del dueño guardada en SQLite no es válida.');
          }
          const savedTeam = parseStoredJSON(equipoVal.valor, STORAGE_KEYS.EQUIPO);
          if (!Array.isArray(savedTeam) || savedTeam.some((member) => (
            !member
            || typeof member.id !== 'string'
            || typeof member.nombre !== 'string'
            || !member.nombre.trim()
            || !['worker', 'manager'].includes(member.rol)
            || typeof member.credentialHash !== 'string'
            || !member.credentialHash.trim()
            || !normalizarUsuario(member.usuario)
          ))) {
            throw new Error('Las cuentas del equipo guardadas en SQLite no son válidas.');
          }
          setAdminCreds(savedOwner);
          setEquipo(savedTeam.map((member) => ({ ...member, usuario: member.usuario.trim() })));
        }
      } catch (error) {
        console.error('Error al inicializar la base SQLite:', error);
        if (montado) {
          setAuthMigrationReady(false);
          setAuthMigrationError(
            `No se pudo abrir o migrar la base SQLite: ${error.message || 'error desconocido'}. Reintenta para continuar.`
          );
        }
      } finally {
        if (montado) {
          setCargandoDatos(false);
        }
      }
    };

    cargarDatosGuardados();

    return () => {
      montado = false;
      setStorageErrorHandler(null);
    };
  }, []);

  // --- ACCIONES PERSISTENTES ---

  // --- EMPRESA ÚNICA Y HASTA 3 PLANTAS ---
  const plantaSeleccionada = useMemo(
    () => plantas.find((p) => p.id === plantaSeleccionadaId) || plantas[0],
    [plantas, plantaSeleccionadaId]
  );

  const empresasCombinadas = useMemo(
    () => plantas.map((p) => ({
      id: p.id,
      nombre: empresaPrincipal.nombre,
      sector: empresaPrincipal.sector,
      planta: p.nombre,
      codigo: p.codigo,
      terminal: p.terminal,
    })),
    [plantas, empresaPrincipal]
  );

  const empresaSeleccionada = useMemo(() => {
    const p = plantaSeleccionada || PLANTAS_INICIALES[0];
    return {
      id: p.id,
      nombre: empresaPrincipal.nombre,
      sector: empresaPrincipal.sector,
      planta: p.nombre,
      codigo: p.codigo,
      terminal: p.terminal,
    };
  }, [empresaPrincipal, plantaSeleccionada]);

  // Guardar planta seleccionada (compatible con seleccionarEmpresa y seleccionarPlanta)
  const seleccionarPlanta = (plantaOItem) => {
    if (!estaAutenticado || !plantaOItem?.id) return false;
    setPlantaSeleccionadaId(plantaOItem.id);
    storage.setItem(STORAGE_KEYS.EMPRESA, JSON.stringify({ id: plantaOItem.id }));
    return true;
  };

  const seleccionarEmpresa = (empresa) => seleccionarPlanta(empresa);

  const actualizarEmpresaPrincipal = ({ nombre, sector }) => {
    if (!estaAutenticado || !puedeAdministrarEquipo(usuarioActual?.rol)) {
      return { exito: false, mensaje: 'Solo dueño o gerente pueden editar los datos de la empresa.' };
    }
    const nombreLimpio = typeof nombre === 'string' ? nombre.trim() : '';
    const sectorLimpio = typeof sector === 'string' ? sector.trim() : '';
    if (!nombreLimpio) {
      return { exito: false, mensaje: 'El nombre de la empresa no puede estar vacío.' };
    }
    const actualizada = {
      ...empresaPrincipal,
      nombre: nombreLimpio,
      sector: sectorLimpio || empresaPrincipal.sector,
    };
    setEmpresaPrincipal(actualizada);
    storage.setItem(STORAGE_KEYS.EMPRESA_INFO, JSON.stringify(actualizada));
    if (modoNube) {
      guardarEmpresaNube({ nombre: actualizada.nombre, sector: actualizada.sector }).catch((error) => {
        Alert.alert('No se pudo guardar en Supabase', `${error.message} El cambio quedó solo en este dispositivo.`);
      });
    }
    return { exito: true };
  };

  const crearPlanta = async ({ nombre, codigo }) => {
    if (!estaAutenticado || !puedeAdministrarEquipo(usuarioActual?.rol)) {
      return { exito: false, mensaje: 'Solo dueño o gerente pueden agregar plantas.' };
    }
    const res = agregarPlanta({ plantas, nombre, codigo });
    if (!res.exito) return res;

    if (modoNube) {
      try {
        const plantaNube = await crearPlantaNube({
          empresaId: empresaPrincipal.id,
          nombre: res.planta.nombre,
          codigo: res.planta.codigo,
          terminal: res.planta.terminal,
        });
        const plantasActualizadas = [...plantas, {
          id: plantaNube.id,
          nombre: plantaNube.nombre,
          codigo: plantaNube.codigo,
          terminal: plantaNube.terminal,
        }];
        setPlantas(plantasActualizadas);
        await storage.setItem(STORAGE_KEYS.PLANTAS, JSON.stringify(plantasActualizadas));
        return { exito: true, planta: plantasActualizadas[plantasActualizadas.length - 1] };
      } catch (error) {
        return { exito: false, mensaje: error.message };
      }
    }

    setPlantas(res.plantasActualizadas);
    storage.setItem(STORAGE_KEYS.PLANTAS, JSON.stringify(res.plantasActualizadas));
    return { exito: true, planta: res.planta };
  };

  const editarPlanta = async ({ id, nombre, codigo }) => {
    if (!estaAutenticado || !puedeAdministrarEquipo(usuarioActual?.rol)) {
      return { exito: false, mensaje: 'Solo dueño o gerente pueden editar plantas.' };
    }
    const res = actualizarPlanta({ plantas, id, nombre, codigo });
    if (!res.exito) return res;

    if (modoNube) {
      try {
        const planta = res.plantasActualizadas.find((item) => item.id === id);
        await editarPlantaNube(id, {
          nombre: planta.nombre,
          codigo: planta.codigo,
          terminal: planta.terminal,
        });
        setPlantas(res.plantasActualizadas);
        await storage.setItem(STORAGE_KEYS.PLANTAS, JSON.stringify(res.plantasActualizadas));
        return { exito: true };
      } catch (error) {
        return { exito: false, mensaje: error.message };
      }
    }

    setPlantas(res.plantasActualizadas);
    storage.setItem(STORAGE_KEYS.PLANTAS, JSON.stringify(res.plantasActualizadas));
    return { exito: true };
  };

  const borrarPlanta = async (id) => {
    if (!estaAutenticado || !puedeAdministrarEquipo(usuarioActual?.rol)) {
      return { exito: false, mensaje: 'Solo dueño o gerente pueden eliminar plantas.' };
    }
    const res = eliminarPlanta({ plantas, id });
    if (!res.exito) return res;

    if (modoNube) {
      try {
        await borrarPlantaNube(id);
      } catch (error) {
        return { exito: false, mensaje: error.message };
      }
    }

    setPlantas(res.plantasActualizadas);
    storage.setItem(STORAGE_KEYS.PLANTAS, JSON.stringify(res.plantasActualizadas));
    if (plantaSeleccionadaId === id) {
      const fallbackId = res.plantasActualizadas[0].id;
      setPlantaSeleccionadaId(fallbackId);
      storage.setItem(STORAGE_KEYS.EMPRESA, JSON.stringify({ id: fallbackId }));
    }
    return { exito: true };
  };

  // Modificar stock manualmente (+1, -1 o delta) y persistir
  const modificarStock = (maquinaId, piezaId, delta) => {
    if (!estaAutenticado) return;
    const piezaActual = maquinas
      .find((maquina) => maquina.id === maquinaId)
      ?.piezas.find((pieza) => pieza.id === piezaId);
    const stockObjetivo = piezaActual ? Math.max(0, piezaActual.stock + delta) : null;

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

    if (modoNube && stockObjetivo !== null) {
      guardarStockNube(piezaId, stockObjetivo).catch((error) => {
        Alert.alert(
          'Sin conexión con Supabase',
          `${error.message} El cambio quedó solo en este dispositivo; vuelve a sincronizar cuando recuperes la conexión.`
        );
      });
    }
  };

  const guardarEquipo = async (actualizado) => {
    const guardado = await storage.setItem(STORAGE_KEYS.EQUIPO, JSON.stringify(actualizado));
    if (!guardado) return false;
    const resultado = await storage.getItemResult(STORAGE_KEYS.EQUIPO);
    if (!resultado.exito || !resultado.valor) return false;
    setEquipo(JSON.parse(resultado.valor));
    return true;
  };

  const ejecutarResetDeAccesos = async () => {
    const result = await ejecutarLimpiezaDeAccesos(storage, {
      claveVersion: STORAGE_KEYS.AUTH_MIGRATION,
      version: AUTH_MIGRATION_VERSION,
      clavesAcceso: AUTH_KEYS_TO_RESET,
      forzar: true,
    });
    if (!result.exito && !result.limpiezaPendiente) return result;
    setAdminCreds(null);
    setEquipo([]);
    setEstaAutenticado(false);
    setUsuarioActual(null);
    setAuthMigrationReady(result.exito);
    setAuthMigrationError(result.exito ? '' : result.mensaje);
    return result;
  };

  const reintentarMigracionAccesos = () => {
    if (estaAutenticado || authMigrationReady) {
      return Promise.resolve({ exito: false, mensaje: 'La actualización de accesos no requiere reintento.' });
    }
    return (async () => {
      try {
        await initializeDatabase({ defaults: DEFAULT_DATABASE_STATE });
        const resultado = await ejecutarLimpiezaDeAccesos(storage, {
          claveVersion: STORAGE_KEYS.AUTH_MIGRATION,
          version: AUTH_MIGRATION_VERSION,
          clavesAcceso: AUTH_KEYS_TO_RESET,
        });
        if (!resultado.exito) {
          setAuthMigrationError(resultado.mensaje);
          return resultado;
        }

        const valores = Object.fromEntries(await storage.multiGet([
          STORAGE_KEYS.EMPRESA,
          STORAGE_KEYS.EMPRESA_INFO,
          STORAGE_KEYS.PLANTAS,
          STORAGE_KEYS.MAQUINAS,
          STORAGE_KEYS.MERMAS,
          STORAGE_KEYS.PEDIDOS,
          STORAGE_KEYS.MANTENIMIENTOS,
          STORAGE_KEYS.COSTOS_PIEZAS,
          STORAGE_KEYS.COSTOS_MAQUINAS,
        ]));
        if (valores[STORAGE_KEYS.EMPRESA_INFO]) {
          setEmpresaPrincipal(JSON.parse(valores[STORAGE_KEYS.EMPRESA_INFO]));
        }
        if (valores[STORAGE_KEYS.PLANTAS]) setPlantas(JSON.parse(valores[STORAGE_KEYS.PLANTAS]));
        if (valores[STORAGE_KEYS.EMPRESA]) {
          setPlantaSeleccionadaId(JSON.parse(valores[STORAGE_KEYS.EMPRESA]).id);
        }
        if (valores[STORAGE_KEYS.MAQUINAS]) setMaquinas(JSON.parse(valores[STORAGE_KEYS.MAQUINAS]));
        if (valores[STORAGE_KEYS.MERMAS]) setPiezasPerdidas(JSON.parse(valores[STORAGE_KEYS.MERMAS]));
        if (valores[STORAGE_KEYS.PEDIDOS]) {
          setPedidos(JSON.parse(valores[STORAGE_KEYS.PEDIDOS]).map((pedido) => ({
            ...pedido,
            estado: normalizarEstadoPedido(pedido.estado),
          })));
        }
        if (valores[STORAGE_KEYS.MANTENIMIENTOS]) {
          setMantenimientos(JSON.parse(valores[STORAGE_KEYS.MANTENIMIENTOS]));
        }
        if (valores[STORAGE_KEYS.COSTOS_PIEZAS]) {
          setCostosPiezas(JSON.parse(valores[STORAGE_KEYS.COSTOS_PIEZAS]));
        }
        if (valores[STORAGE_KEYS.COSTOS_MAQUINAS]) {
          setCostosMaquinas(JSON.parse(valores[STORAGE_KEYS.COSTOS_MAQUINAS]));
        }

        const accesosDisponibles = !resultado.limpiezaRealizada;
        if (accesosDisponibles) {
          const [adminResult, teamResult] = await Promise.all([
            storage.getItemResult(STORAGE_KEYS.ADMIN),
            storage.getItemResult(STORAGE_KEYS.EQUIPO),
          ]);
          if (!adminResult.exito || !teamResult.exito) {
            throw new Error('No se pudieron leer las cuentas guardadas.');
          }
          setAdminCreds(adminResult.valor ? JSON.parse(adminResult.valor) : null);
          setEquipo(teamResult.valor ? JSON.parse(teamResult.valor) : []);
        } else {
          setAdminCreds(null);
          setEquipo([]);
        }
        setAuthMigrationReady(true);
        setAuthMigrationError('');
        return { exito: true };
      } catch (error) {
        console.error('Error al reintentar la migración SQLite:', error);
        const mensaje = `No se pudo completar la migración en SQLite: ${error.message || 'error desconocido'}.`;
        setAuthMigrationError(mensaje);
        return { exito: false, mensaje };
      }
    })();
  };

  const restablecerAccesos = () => {
    if (!authMigrationReady || !estaAutenticado || usuarioActual?.rol !== 'owner') {
      return Promise.resolve({ exito: false, mensaje: 'Solo el dueño puede restablecer los accesos.' });
    }
    return ejecutarResetDeAccesos();
  };

  const crearUsuarioEquipo = async ({ nombre, rol, usuario, clave, pin, email }) => {
    if (modoNube) {
      try {
        await crearMiembroEquipo({ nombre, rol, usuario, clave, pin, email });
        const equipoNube = await cargarEquipoNube();
        setEquipo(equipoNube);
        return { exito: true };
      } catch (error) {
        return { exito: false, mensaje: error.message };
      }
    }

    const result = crearCuentaEquipo({
      equipo,
      rolActor: authMigrationReady && estaAutenticado ? usuarioActual?.rol : null,
      rol,
      nombre,
      usuario,
      clave,
      pin,
      usuarioDueño: adminCreds?.usuario,
    });
    if (!result.exito) return result;
    if (!await guardarEquipo(result.equipoActualizado)) {
      return { exito: false, mensaje: 'No se pudo guardar la cuenta en SQLite. Inténtalo de nuevo.' };
    }
    return { exito: true };
  };

  const eliminarUsuarioEquipo = async (id) => {
    if (modoNube) {
      try {
        await eliminarMiembroNube(id);
        const equipoNube = await cargarEquipoNube();
        setEquipo(equipoNube);
        return { exito: true };
      } catch (error) {
        return { exito: false, mensaje: error.message };
      }
    }

    const miembro = equipo.find((item) => item.id === id);
    if (!authMigrationReady || !estaAutenticado || !puedeAdministrarEquipo(usuarioActual?.rol)
      || (usuarioActual?.rol === 'manager' && miembro?.rol !== 'worker')) {
      return { exito: false, mensaje: 'No tienes permiso para eliminar esa cuenta.' };
    }
    if (!await guardarEquipo(equipo.filter((member) => member.id !== id))) {
      return { exito: false, mensaje: 'No se pudo eliminar la cuenta de SQLite.' };
    }
    return { exito: true };
  };

  // Reinicia los accesos en Supabase: elimina la cuenta dueña y todas las del
  // equipo. El inventario y el historial se conservan; la app vuelve al alta
  // inicial para poder registrar un dueño nuevo desde el APK.
  const eliminarCuentaDueno = async () => {
    if (!modoNube) {
      return { exito: false, mensaje: 'Esta acción necesita la sesión de Supabase.' };
    }
    if (usuarioActual?.rol !== 'owner') {
      return { exito: false, mensaje: 'Solo la cuenta dueña puede reiniciar los accesos.' };
    }
    try {
      const resultado = await reiniciarAccesosNube();
      cerrarSesion();
      setEquipo([]);
      setAdminCreds(null);
      await storage.multiRemove([STORAGE_KEYS.ADMIN, STORAGE_KEYS.EQUIPO]);
      return { exito: true, eliminados: resultado?.eliminados ?? 0 };
    } catch (error) {
      return { exito: false, mensaje: error.message };
    }
  };

  const clasificarPieza = (maquinaId, piezaId, tamano) => {
    if (!estaAutenticado) return false;
    if (!['pequena', 'mediana', 'grande'].includes(tamano)) return false;
    setMaquinas((prev) => {
      const actualizadas = prev.map((machine) => machine.id !== maquinaId ? machine : ({
        ...machine,
        piezas: machine.piezas.map((part) => part.id === piezaId ? { ...part, tamano } : part),
      }));
      storage.setItem(STORAGE_KEYS.MAQUINAS, JSON.stringify(actualizadas));
      return actualizadas;
    });
    if (modoNube) {
      actualizarTamanoPiezaNube(piezaId, tamano).catch((error) => {
        Alert.alert('No se pudo clasificar en Supabase', `${error.message} El cambio quedó solo en este dispositivo.`);
      });
    }
    return true;
  };

  const registrarMantenimiento = async ({
    maquinaId, piezaId, cantidadReemplazada = 0, horasDetenidas, piezasPerdidas = 0, causa,
  }) => {
    if (!estaAutenticado) return { exito: false, mensaje: 'Inicia sesión para registrar mantenimiento.' };
    const machine = maquinas.find((item) => item.id === maquinaId);
    const part = machine?.piezas.find((item) => item.id === piezaId);
    const quantity = Number(cantidadReemplazada) || 0;
    const downtime = typeof horasDetenidas === 'string' && !horasDetenidas.trim()
      ? Number.NaN
      : Number(horasDetenidas);
    const lostUnits = Number(piezasPerdidas) || 0;
    if (!machine || !Number.isFinite(downtime) || downtime < 0
      || !Number.isInteger(quantity) || quantity < 0
      || !Number.isInteger(lostUnits) || lostUnits < 0) {
      return { exito: false, mensaje: 'Revisa la máquina y las cantidades del mantenimiento.' };
    }
    if (quantity > 0 && (!part || quantity > part.stock)) {
      return { exito: false, mensaje: 'La cantidad a reemplazar supera el stock disponible.' };
    }
    if (piezaId && quantity === 0) {
      return { exito: false, mensaje: 'Indica la cantidad reemplazada o elige “sin pieza retirada”.' };
    }
    if (quantity > 0 && !causa?.trim()) {
      return { exito: false, mensaje: 'Indica el motivo del reemplazo.' };
    }
    const registro = {
      id: `mnt-${Date.now()}`,
      maquinaId,
      maquina: machine.nombre,
      maquinaTag: machine.tag,
      piezaId: quantity > 0 ? piezaId : null,
      pieza: quantity > 0 ? part.nombre : null,
      sku: quantity > 0 ? part.sku : null,
      cantidadReemplazada: quantity,
      horasDetenidas: downtime,
      piezasPerdidas: lostUnits,
      causa: causa?.trim() || 'Mantenimiento preventivo',
      fecha: new Date().toISOString(),
      registradoPor: usuarioActual?.nombre || usuarioActual?.usuario || 'Usuario',
    };

    if (modoNube) {
      try {
        await registrarMantenimientoNube({
          maquinaId,
          piezaId: registro.piezaId,
          cantidadReemplazada: quantity,
          horasDetenidas: downtime,
          piezasPerdidas: lostUnits,
          causa: registro.causa,
          registradoPor: usuarioActual?.id,
        });
        if (quantity > 0) {
          await guardarStockNube(piezaId, Math.max(0, part.stock - quantity));
        }
        const [mantenimientosNube, snapshot] = await Promise.all([
          cargarMantenimientosNube(maquinas),
          cargarCatalogoNube(),
        ]);
        setMantenimientos(mantenimientosNube);
        setMaquinas(snapshot.maquinas);
        await storage.setItems({
          [STORAGE_KEYS.MANTENIMIENTOS]: JSON.stringify(mantenimientosNube),
          [STORAGE_KEYS.MAQUINAS]: JSON.stringify(snapshot.maquinas),
        });
        return { exito: true };
      } catch (error) {
        return { exito: false, mensaje: error.message };
      }
    }

    const actualizados = [registro, ...mantenimientos];
    setMantenimientos(actualizados);
    storage.setItem(STORAGE_KEYS.MANTENIMIENTOS, JSON.stringify(actualizados));
    if (quantity > 0) modificarStock(maquinaId, piezaId, -quantity);
    return { exito: true };
  };

  const registrarMerma = async ({ categoria, maquinaId, piezaId, cantidad, causa }) => {
    if (!estaAutenticado) return { exito: false, mensaje: 'Inicia sesión para registrar merma.' };
    const maquina = maquinas.find((item) => item.id === maquinaId);
    const pieza = maquina?.piezas.find((item) => item.id === piezaId);

    if (modoNube) {
      const cantidadValidada = Number(cantidad);
      if (!CATEGORIAS_MERMA.includes(categoria) || !maquina || !pieza
        || !Number.isInteger(cantidadValidada) || cantidadValidada < 1
        || typeof causa !== 'string' || !causa.trim()) {
        return { exito: false, mensaje: 'Elige una pieza e indica una cantidad y un motivo válidos.' };
      }
      try {
        await registrarMermaNube({
          piezaId,
          categoria,
          cantidad: cantidadValidada,
          causa: causa.trim(),
          registradoPor: usuarioActual?.id,
        });
        const mermasNube = await cargarMermasNube(maquinas);
        setPiezasPerdidas(mermasNube);
        await storage.setItem(STORAGE_KEYS.MERMAS, JSON.stringify(mermasNube));
        return { exito: true };
      } catch (error) {
        return { exito: false, mensaje: error.message };
      }
    }

    const resultado = crearRegistroMerma({
      piezasPerdidas,
      categoria,
      maquina,
      pieza,
      cantidad,
      causa,
      id: `merma-${Date.now()}`,
      fecha: new Date().toISOString(),
      registradoPor: usuarioActual?.nombre || usuarioActual?.usuario || 'Usuario',
    });
    if (!resultado.exito) return resultado;

    const guardado = await storage.setItem(
      STORAGE_KEYS.MERMAS,
      JSON.stringify(resultado.piezasPerdidasActualizadas)
    );
    if (!guardado) {
      return { exito: false, mensaje: 'No se pudo guardar el registro. Inténtalo de nuevo.' };
    }

    setPiezasPerdidas(resultado.piezasPerdidasActualizadas);
    return { exito: true };
  };

  const actualizarCostoPieza = (piezaId, costo) => {
    if (!puedeVerCostos(usuarioActual?.rol)) return false;
    const parsed = costo === '' ? null : Number(costo);
    if (parsed !== null && (!Number.isFinite(parsed) || parsed < 0)) return false;
    const actualizados = { ...costosPiezas };
    if (parsed === null) delete actualizados[piezaId];
    else actualizados[piezaId] = parsed;
    setCostosPiezas(actualizados);
    storage.setItem(STORAGE_KEYS.COSTOS_PIEZAS, JSON.stringify(actualizados));
    if (modoNube) {
      guardarCostoPiezaNube(piezaId, parsed).catch((error) => {
        Alert.alert('No se pudo guardar en Supabase', `${error.message} El costo quedó solo en este dispositivo.`);
      });
    }
    return true;
  };

  const actualizarCostoProduccionHora = (maquinaId, costo) => {
    if (!puedeVerCostos(usuarioActual?.rol)) return false;
    const parsed = costo === '' ? null : Number(costo);
    if (parsed !== null && (!Number.isFinite(parsed) || parsed < 0)) return false;
    const actualizados = { ...costosMaquinas };
    if (parsed === null) delete actualizados[maquinaId];
    else actualizados[maquinaId] = parsed;
    setCostosMaquinas(actualizados);
    storage.setItem(STORAGE_KEYS.COSTOS_MAQUINAS, JSON.stringify(actualizados));
    if (modoNube) {
      guardarCostoMaquinaNube(maquinaId, parsed).catch((error) => {
        Alert.alert('No se pudo guardar en Supabase', `${error.message} El costo quedó solo en este dispositivo.`);
      });
    }
    return true;
  };

  // Crear un nuevo pedido y persistir
  const crearPedido = async ({ tamano, sku, nombre, cantidad, fechaLlegada }) => {
    if (!estaAutenticado) return false;
    const cantidadValidada = Number(cantidad);
    if (!['pequena', 'mediana', 'grande'].includes(tamano) || !sku?.trim()
      || !Number.isInteger(cantidadValidada) || cantidadValidada < 1) return false;
    const nuevoCodigo = `BS-2026-${Math.floor(100 + Math.random() * 900)}`;
    const llegadaFinal = typeof fechaLlegada === 'string' && /^\d{2}\/\d{2}\/\d{4}$/.test(fechaLlegada.trim())
      ? fechaLlegada.trim()
      : sumarDiasDMY(3).texto;

    // Si el SKU ya está catalogado se guarda también su id: así la recepción
    // identifica la pieza exacta sin tener que adivinar por nombre o SKU.
    const piezaCatalogada = buscarPiezaPorSku(maquinas, sku);

    const items = [
      {
        piezaId: piezaCatalogada?.pieza.id || null,
        sku: sku || 'SKU-AUTO',
        nombre: nombre || 'Repuesto Taller',
        cantidad: cantidadValidada,
        tamano,
      },
    ];

    if (modoNube) {
      try {
        await crearPedidoNube({
          plantaId: plantaSeleccionadaId,
          codigo: nuevoCodigo,
          proveedor: PROVEEDORES_POR_TAMANO[tamano],
          tamano,
          fechaLlegada: llegadaFinal,
          items,
        });
        const pedidosNube = await cargarPedidosNube();
        setPedidos(pedidosNube);
        await storage.setItem(STORAGE_KEYS.PEDIDOS, JSON.stringify(pedidosNube));
        return true;
      } catch (error) {
        Alert.alert('No se pudo crear el pedido', error.message);
        return false;
      }
    }

    const nuevoPedido = {
      id: `ped-${Date.now()}`,
      codigo: nuevoCodigo,
      fecha: formatearFechaDMY(new Date()),
      fechaLlegada: llegadaFinal,
      estado: 'En proceso',
      proveedor: PROVEEDORES_POR_TAMANO[tamano],
      tamano,
      items,
    };

    setPedidos((prev) => {
      const nuevosPedidos = [nuevoPedido, ...prev];
      storage.setItem(STORAGE_KEYS.PEDIDOS, JSON.stringify(nuevosPedidos));
      return nuevosPedidos;
    });
    return true;
  };

  // Recibir pedido e ingresar piezas al inventario persistente.
  // Usa recibirPedidoEnCatalogo (domain/businessRules.js): identifica la
  // pieza por id o, si no lo tiene (pedidos antiguos), por SKU -único en todo
  // el catálogo-; si el código no existe en ningún lado lo da de alta en vez
  // de perder las unidades recibidas (ver CP-MER-04). El pedido y el stock se
  // guardan juntos en una sola escritura (storage.setItems), así quedan
  // siempre coherentes entre sí aunque la app se cierre a mitad del proceso.
  // Si el pedido ya estaba confirmado/cancelado, no hace nada: es seguro
  // volver a llamarla (reintentos).
  const recibirPedido = async (pedidoId) => {
    if (!estaAutenticado) return { exito: false, mensaje: 'Inicia sesión para continuar.' };
    const pedido = pedidos.find((p) => p.id === pedidoId);
    if (!pedido) return { exito: false, mensaje: 'No se encontró el pedido indicado.' };

    if (modoNube) {
      try {
        await confirmarPedidoNube(pedidoId);
        const [pedidosNube, snapshot] = await Promise.all([
          cargarPedidosNube(),
          cargarCatalogoNube(),
        ]);
        setPedidos(pedidosNube);
        setMaquinas(snapshot.maquinas);
        await storage.setItems({
          [STORAGE_KEYS.PEDIDOS]: JSON.stringify(pedidosNube),
          [STORAGE_KEYS.MAQUINAS]: JSON.stringify(snapshot.maquinas),
        });
        return { exito: true };
      } catch (error) {
        return { exito: false, mensaje: error.message || 'No se pudo confirmar el pedido.' };
      }
    }

    const fechaHoy = formatearFechaDMY(new Date());
    const resultado = recibirPedidoEnCatalogo({ maquinas, pedido, fecha: fechaHoy });
    if (!resultado.exito) return resultado;
    if (!resultado.aplicado) return { exito: true };

    const pedidosActualizados = pedidos.map((p) => (
      p.id === pedidoId ? resultado.pedidoActualizado : p
    ));

    const guardado = await storage.setItems({
      [STORAGE_KEYS.PEDIDOS]: JSON.stringify(pedidosActualizados),
      [STORAGE_KEYS.MAQUINAS]: JSON.stringify(resultado.maquinasActualizadas),
    });
    if (!guardado) {
      return { exito: false, mensaje: 'No se pudo guardar la recepción del pedido. Inténtalo de nuevo.' };
    }

    setPedidos(pedidosActualizados);
    setMaquinas(resultado.maquinasActualizadas);
    return { exito: true };
  };

  const cancelarPedido = async (pedidoId) => {
    if (!estaAutenticado) return;
    if (modoNube) {
      try {
        await cancelarPedidoNube(pedidoId);
        const pedidosNube = await cargarPedidosNube();
        setPedidos(pedidosNube);
        await storage.setItem(STORAGE_KEYS.PEDIDOS, JSON.stringify(pedidosNube));
      } catch (error) {
        Alert.alert('No se pudo cancelar', error.message);
      }
      return;
    }
    const fechaCancelacion = formatearFechaDMY(new Date());
    setPedidos((prev) => {
      const actualizados = prev.map((order) => (
        order.id === pedidoId && ['En proceso', 'En Tránsito'].includes(order.estado)
          ? { ...order, estado: 'Cancelado', fechaCancelacion }
          : order
      ));
      storage.setItem(STORAGE_KEYS.PEDIDOS, JSON.stringify(actualizados));
      return actualizados;
    });
  };

  // Función para restablecer los datos originales de fábrica
  const restablecerDatosFabrica = async () => {
    if (usuarioActual?.rol !== 'owner') {
      return { exito: false, mensaje: 'Solo el dueño puede restablecer los datos.' };
    }
    try {
      const restaurado = await storage.resetOperationalData(DEFAULT_DATABASE_STATE);
      if (!restaurado) {
        return { exito: false, mensaje: 'No se pudieron restablecer los datos en SQLite.' };
      }
      setEmpresaPrincipal(EMPRESA_INICIAL);
      setPlantas(PLANTAS_INICIALES);
      setPlantaSeleccionadaId(PLANTAS_INICIALES[0].id);
      setMaquinas(MAQUINAS_INICIALES);
      setPiezasPerdidas(PIEZAS_PERDIDAS_INICIALES);
      setAdminCreds(null);
      setPedidos(PEDIDOS_INICIALES);
      setEquipo([]);
      setMantenimientos([]);
      setCostosPiezas({});
      setCostosMaquinas({});
      setEstaAutenticado(false);
      setUsuarioActual(null);
      return { exito: true };
    } catch (error) {
      console.error('Error al restablecer datos:', error);
      return { exito: false, mensaje: 'No se pudieron restablecer los datos en SQLite.' };
    }
  };

  // --- CONTROL DE ACCESO / SEGURIDAD INDUSTRIAL ---
  const iniciarSesionTrabajador = async (usuario, pin) => {
    if (!authMigrationReady) return { exito: false, mensaje: 'La actualización de accesos aún no está lista.' };
    if (!adminCreds) return { exito: false, mensaje: 'Primero debe configurarse la cuenta del dueño.' };
    const nombreUsuario = normalizarUsuario(usuario);
    const coincidencias = equipo.filter((member) => (
      member.rol === 'worker' && normalizarUsuario(member.usuario) === nombreUsuario
    ));
    if (coincidencias.length !== 1) {
      return { exito: false, mensaje: 'Usuario o PIN de trabajador incorrecto. Las cuentas antiguas deben actualizar su usuario.' };
    }
    try {
      const miembro = coincidencias[0];
      if (!await verifyCredential(miembro.credentialHash, pin)) {
        return { exito: false, mensaje: 'Usuario o PIN de trabajador incorrecto. Las cuentas antiguas deben actualizar su usuario.' };
      }
      setEstaAutenticado(true);
      setUsuarioActual({ id: miembro.id, nombre: miembro.nombre, rol: 'worker' });
      return { exito: true };
    } catch {
      return { exito: false, mensaje: 'No se pudo validar el acceso en SQLite. Inténtalo de nuevo.' };
    }
  };

  const crearCuentaDueño = async ({ nombre, usuario, clave }) => {
    if (!authMigrationReady) {
      return { exito: false, mensaje: 'Completa primero la actualización de accesos.' };
    }
    if (adminCreds) {
      return { exito: false, mensaje: 'La cuenta del dueño ya está configurada.' };
    }
    const nombreLimpio = typeof nombre === 'string' ? nombre.trim() : '';
    const usuarioLimpio = typeof usuario === 'string' ? usuario.trim() : '';
    const claveLimpia = typeof clave === 'string' ? clave.trim() : '';
    if (!nombreLimpio || !usuarioLimpio || !esClaveValida(claveLimpia)) {
      return { exito: false, mensaje: 'Ingresa nombre, usuario y contraseña de al menos 8 caracteres.' };
    }
    if (!usuarioDisponible(equipo, usuarioLimpio)) {
      return { exito: false, mensaje: 'Ese usuario ya está asignado a otra cuenta.' };
    }
    const dueño = { nombre: nombreLimpio, usuario: usuarioLimpio, clave: claveLimpia };
    const guardado = await storage.setItem(STORAGE_KEYS.ADMIN, JSON.stringify(dueño));
    if (!guardado) {
      return { exito: false, mensaje: 'No se pudo guardar la cuenta del dueño en SQLite. Inténtalo de nuevo.' };
    }
    const lectura = await storage.getItemResult(STORAGE_KEYS.ADMIN);
    if (!lectura.exito || !lectura.valor) {
      return { exito: false, mensaje: 'No se pudo verificar la cuenta del dueño guardada en SQLite.' };
    }
    const cuentaSegura = JSON.parse(lectura.valor);
    setAdminCreds(cuentaSegura);
    setUsuarioActual({ id: 'owner', nombre: dueño.nombre, usuario: dueño.usuario, rol: 'owner' });
    setEstaAutenticado(true);
    return { exito: true };
  };

  const iniciarSesionConCredenciales = async (usuario, clave) => {
    if (!authMigrationReady) return { exito: false, mensaje: 'La actualización de accesos aún no está lista.' };
    if (!adminCreds) return { exito: false, mensaje: 'Primero debe configurarse la cuenta del dueño.' };
    const nombreUsuario = normalizarUsuario(usuario);
    const isOwner = nombreUsuario === normalizarUsuario(adminCreds.usuario);
    const candidates = isOwner
      ? [adminCreds]
      : equipo.filter((member) => (
        member.rol === 'manager' && normalizarUsuario(member.usuario) === nombreUsuario
      ));
    if (candidates.length !== 1) return { exito: false, mensaje: 'Usuario o contraseña incorrectos.' };
    try {
      const account = candidates[0];
      if (!await verifyCredential(account.credentialHash, clave?.trim())) {
        return { exito: false, mensaje: 'Usuario o contraseña incorrectos.' };
      }
      setEstaAutenticado(true);
      setUsuarioActual({
        id: account.id || 'owner',
        nombre: account.nombre || 'Dueño',
        usuario: account.usuario,
        rol: isOwner ? 'owner' : 'manager',
      });
      return { exito: true };
    } catch {
      return { exito: false, mensaje: 'No se pudo validar el acceso en SQLite. Inténtalo de nuevo.' };
    }
  };

  const cerrarSesion = () => {
    setEstaAutenticado(false);
    setUsuarioActual(null);
    if (modoNube) {
      setModoNube(false);
      cerrarSesionNube();
    }
  };

  // Validar usuario y contraseña de administrador para cambiar clave
  const validarCredencialesAdmin = async (usuario, clave) => {
    if (!estaAutenticado || usuarioActual?.rol !== 'owner' || !adminCreds
      || typeof usuario !== 'string' || typeof clave !== 'string' || !usuario || !clave) return false;
    if (normalizarUsuario(usuario) !== normalizarUsuario(adminCreds.usuario)) return false;
    try {
      return await verifyCredential(adminCreds.credentialHash, clave.trim());
    } catch {
      return false;
    }
  };

  // Cambiar credenciales del administrador (opcional)  
  const cambiarCredencialesAdmin = async (nuevoUsuario, nuevaClave) => {
    if (!estaAutenticado || usuarioActual?.rol !== 'owner') {
      return { exito: false, mensaje: 'Solo el dueño puede cambiar estas credenciales.' };
    }
    const usuarioLimpio = typeof nuevoUsuario === 'string' ? nuevoUsuario.trim() : '';
    const claveLimpia = typeof nuevaClave === 'string' ? nuevaClave.trim() : '';
    if (!usuarioLimpio || !esClaveValida(claveLimpia)) {
      return {
        exito: false,
        mensaje: 'El usuario es obligatorio y la contraseña debe tener al menos 8 caracteres.',
      };
    }
    if (equipo.some((member) => normalizarUsuario(member.usuario) === normalizarUsuario(usuarioLimpio))) {
      return { exito: false, mensaje: 'Ese usuario ya está asignado a otra cuenta.' };
    }
    const nuevas = { ...(adminCreds || {}), usuario: usuarioLimpio, clave: claveLimpia };
    const guardado = await storage.setItem(STORAGE_KEYS.ADMIN, JSON.stringify(nuevas));
    if (!guardado) {
      return { exito: false, mensaje: 'No se pudieron guardar las credenciales en SQLite.' };
    }
    const lectura = await storage.getItemResult(STORAGE_KEYS.ADMIN);
    if (!lectura.exito || !lectura.valor) {
      return { exito: false, mensaje: 'No se pudieron verificar las credenciales guardadas en SQLite.' };
    }
    setAdminCreds(JSON.parse(lectura.valor));
    return { exito: true };
  };

  // --- MODO NUBE (SUPABASE) ---
  const aplicarCatalogoNube = async (snapshot) => {
    if (!snapshot.empresa || snapshot.plantas.length === 0) {
      throw new Error('Supabase no tiene empresa o plantas configuradas.');
    }
    const seleccionada = snapshot.plantas.some((p) => p.id === plantaSeleccionadaId)
      ? plantaSeleccionadaId
      : snapshot.plantas[0].id;

    setEmpresaPrincipal(snapshot.empresa);
    setPlantas(snapshot.plantas);
    setPlantaSeleccionadaId(seleccionada);
    setMaquinas(snapshot.maquinas);
    setCostosPiezas(snapshot.costosPiezas);
    setCostosMaquinas(snapshot.costosMaquinas);

    const guardado = await storage.setItems({
      [STORAGE_KEYS.EMPRESA]: JSON.stringify({ id: seleccionada }),
      [STORAGE_KEYS.EMPRESA_INFO]: JSON.stringify(snapshot.empresa),
      [STORAGE_KEYS.PLANTAS]: JSON.stringify(snapshot.plantas),
      [STORAGE_KEYS.MAQUINAS]: JSON.stringify(snapshot.maquinas),
      [STORAGE_KEYS.COSTOS_PIEZAS]: JSON.stringify(snapshot.costosPiezas),
      [STORAGE_KEYS.COSTOS_MAQUINAS]: JSON.stringify(snapshot.costosMaquinas),
    });
    if (!guardado) {
      // La cache local es solo una copia de la nube: si el telefono no puede
      // escribirla, seguimos operando con los datos ya leidos de Supabase en
      // vez de bloquear el inicio de sesion.
      console.warn('No se pudo guardar la cache local.');
    }
  };

  const aplicarOperacionesNube = async ({ pedidosNube, mermasNube, mantenimientosNube, equipoNube }) => {
    setPedidos(pedidosNube);
    setPiezasPerdidas(mermasNube);
    setMantenimientos(mantenimientosNube);
    setEquipo(equipoNube);

    const guardado = await storage.setItems({
      [STORAGE_KEYS.PEDIDOS]: JSON.stringify(pedidosNube),
      [STORAGE_KEYS.MERMAS]: JSON.stringify(mermasNube),
      [STORAGE_KEYS.MANTENIMIENTOS]: JSON.stringify(mantenimientosNube),
    });
    if (!guardado) {
      // La cache local es solo una copia de la nube: si el telefono no puede
      // escribirla, seguimos operando con los datos ya leidos de Supabase en
      // vez de bloquear el inicio de sesion.
      console.warn('No se pudo guardar la cache local.');
    }
    // El equipo de Supabase se mantiene en memoria: las cuentas locales
    // necesitan un hash de credencial que en la nube vive en Auth, no en SQLite.
  };

  const abrirSesionNube = async () => {
    const perfil = await cargarPerfil();
    if (!perfil || !perfil.activo) {
      throw new Error('Tu cuenta no tiene un perfil activo en Supabase.');
    }
    const snapshot = await cargarCatalogoNube();
    const [pedidosNube, mermasNube, mantenimientosNube, equipoNube] = await Promise.all([
      cargarPedidosNube(),
      cargarMermasNube(snapshot.maquinas),
      cargarMantenimientosNube(snapshot.maquinas),
      cargarEquipoNube(),
    ]);

    await aplicarCatalogoNube(snapshot);
    await aplicarOperacionesNube({ pedidosNube, mermasNube, mantenimientosNube, equipoNube });
    setModoNube(true);
    setUsuarioActual({
      id: perfil.id,
      nombre: perfil.nombre,
      usuario: perfil.nombre_usuario,
      rol: perfil.rol,
      plantaId: perfil.planta_id,
    });
    setEstaAutenticado(true);
    setUltimaSyncNube(new Date().toISOString());
    setErrorNube('');
  };

  // Restaura la sesión guardada al abrir la app y refresca el catálogo.
  useEffect(() => {
    if (!supabaseConfigurado) return undefined;
    let activo = true;
    (async () => {
      try {
        const sesion = await sesionActual();
        if (!sesion || !activo) return;
        await abrirSesionNube();
      } catch (error) {
        if (activo) setErrorNube(error.message || 'No se pudo restaurar la sesión de Supabase.');
      }
    })();
    return () => { activo = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const crearCuentaDueñoNube = async ({ nombre, email, usuario, clave }) => {
    try {
      await registrarDueno({ email, password: clave, nombre, usuario });
      await abrirSesionNube();
      return { exito: true };
    } catch (error) {
      return { exito: false, mensaje: error.message || 'No se pudo crear la cuenta.' };
    }
  };

  const iniciarSesionNubeConCredenciales = async (email, clave) => {
    try {
      await iniciarSesionEmail(email, clave);
      await abrirSesionNube();
      return { exito: true };
    } catch (error) {
      return { exito: false, mensaje: error.message || 'No se pudo iniciar sesión.' };
    }
  };

  const iniciarSesionTrabajadorConNube = async (usuario, pin) => {
    try {
      await iniciarSesionTrabajadorNube(usuario, pin);
      await abrirSesionNube();
      return { exito: true };
    } catch (error) {
      return { exito: false, mensaje: error.message || 'Usuario o PIN incorrecto.' };
    }
  };

  const sincronizarNube = async () => {
    if (!supabaseConfigurado) {
      return { exito: false, mensaje: 'Supabase no está configurado en esta instalación.' };
    }
    setSincronizandoNube(true);
    setErrorNube('');
    try {
      const sesion = await sesionActual();
      if (!sesion) throw new Error('Inicia sesión con tu cuenta de Supabase.');
      await abrirSesionNube();
      return { exito: true };
    } catch (error) {
      setErrorNube(error.message || 'No se pudo sincronizar.');
      return { exito: false, mensaje: error.message || 'No se pudo sincronizar.' };
    } finally {
      setSincronizandoNube(false);
    }
  };

  // Mantiene la sincronización con Realtime sin re-suscribirse en cada render.
  const sincronizarNubeRef = useRef(sincronizarNube);
  useEffect(() => {
    sincronizarNubeRef.current = sincronizarNube;
  });

  useEffect(() => {
    if (!modoNube || !supabase) return undefined;
    let temporizador = null;
    const canal = supabase
      .channel('boltstock-cambios')
      .on('postgres_changes', { event: '*', schema: 'public' }, () => {
        if (temporizador) clearTimeout(temporizador);
        temporizador = setTimeout(() => {
          sincronizarNubeRef.current();
        }, 800);
      })
      .subscribe();
    return () => {
      if (temporizador) clearTimeout(temporizador);
      supabase.removeChannel(canal);
    };
  }, [modoNube]);

  // --- CÁLCULO DE MÉTRICAS DINÁMICAS (Memoized) ---
  const metricas = useMemo(() => {
    let piezasCriticasCount = 0;
    let maquinasConAlertasCount = 0;
    let totalStockUnidades = 0;
    let totalPiezasRegistradas = 0;
    
    maquinas.forEach((m) => {
      let maquinaConAlerta = false;
      m.piezas.forEach((p) => {
        totalPiezasRegistradas += 1;
        totalStockUnidades += p.stock;
        if (p.stock <= p.stockMinimo) {
          piezasCriticasCount += 1;
          maquinaConAlerta = true;
        }
      });
      if (maquinaConAlerta) maquinasConAlertasCount += 1;
    });

    const totalMermaRegistrada = Object.values(piezasPerdidas).reduce(
      (acc, cat) => acc + cat.detalle.reduce((cAcc, item) => cAcc + item.cantidad, 0),
      0
    );

    const ordenesEnTransito = pedidos.filter((p) => normalizarEstadoPedido(p.estado) === 'En proceso').length;

    return {
      piezasCriticasCount,
      maquinasConAlertasCount,
      totalStockUnidades,
      totalPiezasRegistradas,
      totalMermaRegistrada,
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
        empresas: empresasCombinadas,
        empresaPrincipal,
        plantas,
        maxPlantas: MAX_PLANTAS,
        plantaSeleccionada,
        empresaSeleccionada,
        seleccionarEmpresa,
        seleccionarPlanta,
        actualizarEmpresaPrincipal,
        crearPlanta,
        editarPlanta,
        borrarPlanta,
        maquinas: estaAutenticado ? maquinas : [],
        piezasPerdidas: estaAutenticado ? piezasPerdidas : {},
        pedidos: estaAutenticado ? pedidos : [],
        crearPedido,
        recibirPedido,
        cancelarPedido,
        restablecerDatosFabrica,
        metricas: estaAutenticado ? metricas : {
          piezasCriticasCount: 0,
          maquinasConAlertasCount: 0,
          totalStockUnidades: 0,
          totalPiezasRegistradas: 0,
          totalMermaRegistrada: 0,
          ordenesEnTransito: 0,
        },
        adminCreds: estaAutenticado && puedeCrearGerentes(usuarioActual?.rol) ? adminCreds : null,
        ownerAccountConfigured: Boolean(adminCreds),
        authMigrationReady,
        authMigrationError,
        estaAutenticado,
        usuarioActual,
        equipo: estaAutenticado && puedeAdministrarEquipo(usuarioActual?.rol)
          ? equipo
            .filter((member) => usuarioActual?.rol === 'owner' || member.rol === 'worker')
            .map((member) => ({
              id: member.id,
              rol: member.rol,
              nombre: member.nombre,
              usuario: member.usuario,
            }))
          : [],
        mantenimientos: estaAutenticado ? mantenimientos : [],
        costosPiezas: estaAutenticado && puedeVerCostos(usuarioActual?.rol) ? costosPiezas : {},
        costosMaquinas: estaAutenticado && puedeVerCostos(usuarioActual?.rol) ? costosMaquinas : {},
        crearUsuarioEquipo,
        eliminarUsuarioEquipo,
        eliminarCuentaDueno,
        restablecerAccesos,
        reintentarMigracionAccesos,
        clasificarPieza,
        registrarMantenimiento,
        registrarMerma,
        categoriasMerma: CATEGORIAS_MERMA,
        actualizarCostoPieza,
        actualizarCostoProduccionHora,
        iniciarSesionTrabajador,
        crearCuentaDueño,
        iniciarSesionConCredenciales,
        cerrarSesion,
        validarCredencialesAdmin,
        cambiarCredencialesAdmin,
        supabaseConfigurado,
        modoNube,
        sincronizandoNube,
        errorNube,
        ultimaSyncNube,
        crearCuentaDueñoNube,
        iniciarSesionNubeConCredenciales,
        iniciarSesionTrabajadorConNube,
        sincronizarNube,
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

