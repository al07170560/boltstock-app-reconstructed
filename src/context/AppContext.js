import React, { createContext, useContext, useState, useEffect, useMemo } from 'react';
import { View, ActivityIndicator, Text, StyleSheet } from 'react-native';
import { storage } from '../services/storage';
import { ejecutarLimpiezaDeAccesos } from '../services/accessMigration';
import { COLORS } from '../constants/colors';
import {
  normalizarEstadoPedido,
  crearRegistroMerma,
  CATEGORIAS_MERMA,
  puedeAdministrarEquipo,
  puedeCrearGerentes,
  puedeVerCostos,
  PROVEEDORES_POR_TAMANO,
  esClaveValida,
  normalizarUsuario,
  usuarioDisponible,
  esPinTrabajadorValido,
  crearCuentaEquipo,
  autenticarTrabajador,
} from '../domain/businessRules';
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
  ADMIN: '@boltstock_admin_creds',
  EQUIPO: '@boltstock_equipo_v1',
  AUTH_MIGRATION: '@boltstock_auth_migration_version',
  MANTENIMIENTOS: '@boltstock_mantenimientos_v1',
  COSTOS_PIEZAS: '@boltstock_costos_piezas_v1',
  COSTOS_MAQUINAS: '@boltstock_costos_maquinas_v1',
};
const AUTH_MIGRATION_VERSION = '1';
const AUTH_KEYS_TO_RESET = [STORAGE_KEYS.ADMIN, STORAGE_KEYS.EQUIPO];

const AppContext = createContext();

export function AppProvider({ children }) {
  const [cargandoDatos, setCargandoDatos] = useState(true);

  // Estados locales en memoria
  const [empresaSeleccionada, setEmpresaSeleccionada] = useState(EMPRESAS_DISPONIBLES[0]);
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

  // 1. CARGA INICIAL DESDE ALMACENAMIENTO LOCAL
  useEffect(() => {
    let montado = true;

    const cargarDatosGuardados = async () => {
      try {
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
          [, maquinasVal],
          [, mermasVal],
          [, pedidosVal],
          [, mantenimientosVal],
          [, costosPiezasVal],
          [, costosMaquinasVal],
        ] = valores;

        if (empresaVal) {
          try {
            setEmpresaSeleccionada(JSON.parse(empresaVal));
          } catch (e) {}
        }
        if (maquinasVal) {
          try {
            const saved = JSON.parse(maquinasVal);
            if (Array.isArray(saved)) setMaquinas(saved);
          } catch (e) {}
        }
        if (mermasVal) {
          try {
            setPiezasPerdidas(JSON.parse(mermasVal));
          } catch (e) {}
        }
        if (pedidosVal) {
          try {
            const saved = JSON.parse(pedidosVal);
            if (Array.isArray(saved)) setPedidos(saved.map((pedido) => ({
              ...pedido,
              estado: normalizarEstadoPedido(pedido.estado),
            })));
          } catch (e) {}
        }
        if (accesosDisponibles) {
          const [adminVal, equipoVal] = await Promise.all([
            storage.getItemResult(STORAGE_KEYS.ADMIN),
            storage.getItemResult(STORAGE_KEYS.EQUIPO),
          ]);
          if (!montado) return;

          if (!adminVal.exito || !equipoVal.exito) {
            setAuthMigrationReady(false);
            setAuthMigrationError('No se pudieron leer las cuentas guardadas. Reintenta para continuar.');
          } else {
            if (adminVal.valor) {
              try {
                const savedOwner = JSON.parse(adminVal.valor);
                if (typeof savedOwner?.usuario === 'string' && savedOwner.usuario.trim()
                  && typeof savedOwner?.clave === 'string' && savedOwner.clave.trim()) {
                  setAdminCreds(savedOwner);
                }
              } catch (e) {}
            }
            if (equipoVal.valor) {
              try {
                const saved = JSON.parse(equipoVal.valor);
                if (Array.isArray(saved)) {
                  const miembrosValidos = saved.filter((member) => (
                    member
                    && typeof member.id === 'string'
                    && typeof member.nombre === 'string'
                    && member.nombre.trim()
                    && ((member.rol === 'worker' && esPinTrabajadorValido(member.pin))
                      || (member.rol === 'manager'
                        && normalizarUsuario(member.usuario)
                        && esClaveValida(member.clave)))
                    && normalizarUsuario(member.usuario)
                  ));
                  const normalizado = miembrosValidos.map((member) => ({
                    ...member,
                    usuario: member.usuario.trim(),
                  }));
                  setEquipo(normalizado);
                  if (JSON.stringify(normalizado) !== JSON.stringify(saved)) {
                    storage.setItem(STORAGE_KEYS.EQUIPO, JSON.stringify(normalizado));
                  }
                }
              } catch (e) {}
            }
          }
        }
        if (mantenimientosVal) {
          try {
            const saved = JSON.parse(mantenimientosVal);
            if (Array.isArray(saved)) setMantenimientos(saved);
          } catch (e) {}
        }
        if (costosPiezasVal) {
          try { setCostosPiezas(JSON.parse(costosPiezasVal)); } catch (e) {}
        }
        if (costosMaquinasVal) {
          try { setCostosMaquinas(JSON.parse(costosMaquinasVal)); } catch (e) {}
        }
      } catch (error) {
        console.warn('Advertencia al inicializar datos:', error);
        if (montado) {
          setAuthMigrationReady(false);
          setAuthMigrationError('No se pudo completar la actualización de accesos. Reintenta para continuar.');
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
    };
  }, []);

  // --- ACCIONES PERSISTENTES ---

  // Guardar empresa seleccionada
  const seleccionarEmpresa = (empresa) => {
    if (!estaAutenticado) return false;
    setEmpresaSeleccionada(empresa);
    storage.setItem(STORAGE_KEYS.EMPRESA, JSON.stringify(empresa));
    return true;
  };

  // Modificar stock manualmente (+1, -1 o delta) y persistir
  const modificarStock = (maquinaId, piezaId, delta) => {
    if (!estaAutenticado) return;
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

  const guardarEquipo = (actualizado) => {
    setEquipo(actualizado);
    storage.setItem(STORAGE_KEYS.EQUIPO, JSON.stringify(actualizado));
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
    return ejecutarResetDeAccesos();
  };

  const restablecerAccesos = () => {
    if (!authMigrationReady || !estaAutenticado || usuarioActual?.rol !== 'owner') {
      return Promise.resolve({ exito: false, mensaje: 'Solo el dueño puede restablecer los accesos.' });
    }
    return ejecutarResetDeAccesos();
  };

  const crearUsuarioEquipo = ({ nombre, rol, usuario, clave, pin }) => {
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
    guardarEquipo(result.equipoActualizado);
    return { exito: true };
  };

  const eliminarUsuarioEquipo = (id) => {
    const miembro = equipo.find((item) => item.id === id);
    if (!authMigrationReady || !estaAutenticado || !puedeAdministrarEquipo(usuarioActual?.rol)
      || (usuarioActual?.rol === 'manager' && miembro?.rol !== 'worker')) {
      return { exito: false, mensaje: 'No tienes permiso para eliminar esa cuenta.' };
    }
    guardarEquipo(equipo.filter((member) => member.id !== id));
    return { exito: true };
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
    return true;
  };

  const registrarMantenimiento = ({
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
    return true;
  };

  // Crear un nuevo pedido y persistir
  const crearPedido = ({ tamano, sku, nombre, cantidad }) => {
    if (!estaAutenticado) return false;
    const cantidadValidada = Number(cantidad);
    if (!['pequena', 'mediana', 'grande'].includes(tamano) || !sku?.trim()
      || !Number.isInteger(cantidadValidada) || cantidadValidada < 1) return false;
    const nuevoCodigo = `BS-2026-${Math.floor(100 + Math.random() * 900)}`;
    const nuevoPedido = {
      id: `ped-${Date.now()}`,
      codigo: nuevoCodigo,
      fecha: 'Hoy',
      estado: 'En proceso',
      proveedor: PROVEEDORES_POR_TAMANO[tamano],
      tamano,
      items: [
        {
          sku: sku || 'SKU-AUTO',
          nombre: nombre || 'Repuesto Taller',
          cantidad: cantidadValidada,
        },
      ],
    };

    setPedidos((prev) => {
      const nuevosPedidos = [nuevoPedido, ...prev];
      storage.setItem(STORAGE_KEYS.PEDIDOS, JSON.stringify(nuevosPedidos));
      return nuevosPedidos;
    });
    return true;
  };

  // Recibir pedido e ingresar piezas al inventario persistente
  const recibirPedido = (pedidoId) => {
    if (!estaAutenticado) return;
    setPedidos((prevPedidos) => {
      const pedidosActualizados = prevPedidos.map((ped) => {
        if (ped.id !== pedidoId) return ped;
        if (['Confirmado', 'Recibido', 'Cancelado'].includes(ped.estado)) return ped;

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

        return { ...ped, estado: 'Confirmado' };
      });

      storage.setItem(STORAGE_KEYS.PEDIDOS, JSON.stringify(pedidosActualizados));
      return pedidosActualizados;
    });
  };

  const cancelarPedido = (pedidoId) => {
    if (!estaAutenticado) return;
    setPedidos((prev) => {
      const actualizados = prev.map((order) => (
        order.id === pedidoId && ['En proceso', 'En Tránsito'].includes(order.estado)
          ? { ...order, estado: 'Cancelado' }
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
      await storage.multiRemove([
        STORAGE_KEYS.EMPRESA,
        STORAGE_KEYS.MAQUINAS,
        STORAGE_KEYS.MERMAS,
        STORAGE_KEYS.PEDIDOS,
        STORAGE_KEYS.ADMIN,
        STORAGE_KEYS.EQUIPO,
        STORAGE_KEYS.MANTENIMIENTOS,
        STORAGE_KEYS.COSTOS_PIEZAS,
        STORAGE_KEYS.COSTOS_MAQUINAS,
      ]);
      setEmpresaSeleccionada(EMPRESAS_DISPONIBLES[0]);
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
    } catch (error) {
      console.error('Error al restablecer datos:', error);
    }
  };

  // --- CONTROL DE ACCESO / SEGURIDAD INDUSTRIAL ---
  const iniciarSesionTrabajador = (usuario, pin) => {
    if (!authMigrationReady) return { exito: false, mensaje: 'La actualización de accesos aún no está lista.' };
    if (!adminCreds) return { exito: false, mensaje: 'Primero debe configurarse la cuenta del dueño.' };
    const miembro = autenticarTrabajador(equipo, usuario, pin);
    if (miembro) {
      setEstaAutenticado(true);
      setUsuarioActual({ id: miembro.id, nombre: miembro.nombre, rol: 'worker' });
      return { exito: true };
    }
    return { exito: false, mensaje: 'Usuario o PIN de trabajador incorrecto. Las cuentas antiguas deben actualizar su usuario.' };
  };

  const crearCuentaDueño = ({ nombre, usuario, clave }) => {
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
    setAdminCreds(dueño);
    storage.setItem(STORAGE_KEYS.ADMIN, JSON.stringify(dueño));
    setUsuarioActual({ id: 'owner', nombre: dueño.nombre, usuario: dueño.usuario, rol: 'owner' });
    setEstaAutenticado(true);
    return { exito: true };
  };

  const iniciarSesionConCredenciales = (usuario, clave) => {
    if (!authMigrationReady) return { exito: false, mensaje: 'La actualización de accesos aún no está lista.' };
    if (!adminCreds) return { exito: false, mensaje: 'Primero debe configurarse la cuenta del dueño.' };
    const nombreUsuario = normalizarUsuario(usuario);
    if (adminCreds
      && nombreUsuario === normalizarUsuario(adminCreds.usuario)
      && typeof clave === 'string'
      && clave.trim() === adminCreds.clave) {
      setEstaAutenticado(true);
      setUsuarioActual({ id: 'owner', nombre: adminCreds.nombre || 'Dueño', usuario: adminCreds.usuario, rol: 'owner' });
      return { exito: true };
    }
    const cuentasConUsuario = equipo.filter((member) => normalizarUsuario(member.usuario) === nombreUsuario);
    const gerente = cuentasConUsuario.length === 1
      && cuentasConUsuario[0].rol === 'manager'
      && typeof clave === 'string'
      && cuentasConUsuario[0].clave === clave.trim()
      ? cuentasConUsuario[0]
      : null;
    if (gerente) {
      setEstaAutenticado(true);
      setUsuarioActual({ id: gerente.id, nombre: gerente.nombre, usuario: gerente.usuario, rol: 'manager' });
      return { exito: true };
    }
    return { exito: false, mensaje: 'Usuario o contraseña incorrectos.' };
  };

  const cerrarSesion = () => {
    setEstaAutenticado(false);
    setUsuarioActual(null);
  };

  // Validar usuario y contraseña de administrador para cambiar clave
  const validarCredencialesAdmin = (usuario, clave) => {
    if (!estaAutenticado || usuarioActual?.rol !== 'owner' || !adminCreds
      || typeof usuario !== 'string' || typeof clave !== 'string' || !usuario || !clave) return false;
    return (
      normalizarUsuario(usuario) === normalizarUsuario(adminCreds.usuario) &&
      clave.trim() === adminCreds.clave
    );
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
    setAdminCreds(nuevas);
    await storage.setItem(STORAGE_KEYS.ADMIN, JSON.stringify(nuevas));
    return { exito: true };
  };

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
        empresas: EMPRESAS_DISPONIBLES,
        empresaSeleccionada,
        seleccionarEmpresa,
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

