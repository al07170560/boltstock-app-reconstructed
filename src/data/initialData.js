// BoltStock Industrial - Datos Iniciales

export const EMPRESA_INICIAL = {
  id: 'emp-principal',
  nombre: 'Confecciones del Norte S.A.',
  sector: 'Manufactura e Industria',
};

export const PLANTAS_INICIALES = [
  {
    id: 'planta-1',
    nombre: 'Planta Industrial Norte (Nogales)',
    codigo: 'PLT-01-NOG',
    terminal: 'TERM-01-NOG',
  },
  {
    id: 'planta-2',
    nombre: 'Planta Bajío (Querétaro)',
    codigo: 'PLT-02-QRO',
    terminal: 'TERM-02-QRO',
  },
  {
    id: 'planta-3',
    nombre: 'Parque Industrial Tecnológico',
    codigo: 'PLT-03-TEC',
    terminal: 'TERM-03-TEC',
  },
];

export const EMPRESAS_DISPONIBLES = PLANTAS_INICIALES.map((planta) => ({
  id: planta.id,
  nombre: EMPRESA_INICIAL.nombre,
  sector: EMPRESA_INICIAL.sector,
  planta: planta.nombre,
  codigo: planta.codigo,
  terminal: planta.terminal,
}));

export const MAQUINAS_INICIALES = [
  {
    id: '1',
    tag: 'JUK-MO-6814',
    nombre: 'Overlock Industrial Juki MO-6800',
    detalles: '7,000 ppm | 4 Hilos | 1,840 h operación',
    piezas: [
      { id: 'p1', nombre: 'Cuchilla Superior e Inferior', sku: 'SKU-7742', stock: 12, stockMinimo: 8, unidad: 'Juegos' },
      { id: 'p2', nombre: 'Loopers de Hilo (Izq / Der)', sku: 'SKU-7743', stock: 4, stockMinimo: 6, unidad: 'Pares' },
      { id: 'p3', nombre: 'Agujas B-27 #14 (Paquete 10u)', sku: 'SKU-7744', stock: 35, stockMinimo: 15, unidad: 'Paquetes' },
      { id: 'p4', nombre: 'Placa de Aguja 4 Hilos', sku: 'SKU-7745', stock: 3, stockMinimo: 5, unidad: 'Piezas' },
    ]
  },
  {
    id: '2',
    tag: 'CNC-LSR-KUR',
    nombre: 'Cortadora Láser de Tela CNC Kuris',
    detalles: '150 W | 1600x1000 mm | 2,190 h operación',
    piezas: [
      { id: 'p5', nombre: 'Lente Focalizador Co2 (50.8mm)', sku: 'SKU-801', stock: 2, stockMinimo: 4, unidad: 'Piezas' },
      { id: 'p6', nombre: 'Espejo Reflector de Molibdeno', sku: 'SKU-802', stock: 6, stockMinimo: 5, unidad: 'Piezas' },
      { id: 'p7', nombre: 'Correa Dentada Eje X', sku: 'SKU-803', stock: 2, stockMinimo: 3, unidad: 'Tramos' },
      { id: 'p8', nombre: 'Boquilla de Asistencia de Aire', sku: 'SKU-804', stock: 8, stockMinimo: 4, unidad: 'Piezas' },
    ]
  },
  {
    id: '3',
    tag: 'CNC-FRES-HAAS',
    nombre: 'Centro de Maquinado Vertical VF-2',
    detalles: '10,000 RPM | 3 Ejes | 3,410 h operación',
    piezas: [
      { id: 'p9', nombre: 'Inserto de Carburo APMT1135', sku: 'SKU-910', stock: 45, stockMinimo: 20, unidad: 'Cajas' },
      { id: 'p10', nombre: 'Boquilla Portaherramientas ER32', sku: 'SKU-911', stock: 5, stockMinimo: 8, unidad: 'Piezas' },
      { id: 'p11', nombre: 'Sensor de Altura de Herramienta', sku: 'SKU-912', stock: 1, stockMinimo: 2, unidad: 'Sensores' },
    ]
  }
];

export const PIEZAS_PERDIDAS_INICIALES = {
  rotas: {
    titulo: 'Piezas que llegaron rotas o dañadas',
    descripcion: 'Piezas recibidas con daño físico, roturas o fracturas',
    detalle: [
      { id: 'l1', sku: 'SKU-7742', nombre: 'Cuchilla Superior Overlock', cantidad: 4, causa: 'Impacto con perno guía', fecha: '2026-11-12' },
      { id: 'l2', sku: 'SKU-802', nombre: 'Espejo Reflector Molibdeno', cantidad: 3, causa: 'Fisura por choque térmico', fecha: '2026-11-14' }
    ]
  },
  fueraDeMedida: {
    titulo: 'Medidas incorrectas o fuera de tolerancia',
    descripcion: 'No cumplen especificaciones técnicas de fábrica',
    detalle: [
      { id: 'l3', sku: 'SKU-7744', nombre: 'Agujas B-27 #14', cantidad: 4, causa: 'Calibre fuera de norma (desviación)', fecha: '2026-11-13' }
    ]
  },
  incompletas: {
    titulo: 'Faltantes o paquetes incompletos',
    descripcion: 'Inconsistencia en empaque o piezas de proveedor',
    detalle: [
      { id: 'l4', sku: 'SKU-803', nombre: 'Correa Dentada Eje X', cantidad: 2, causa: 'Faltó kit de tornillería', fecha: '2026-11-10' },
      { id: 'l5', sku: 'SKU-7743', nombre: 'Loopers de Hilo', cantidad: 4, causa: 'Caja recibida con conteo incompleto', fecha: '2026-11-11' }
    ]
  }
};

export const PEDIDOS_INICIALES = [
  {
    id: 'ped-1',
    codigo: 'BS-2026-098',
    fecha: '14/11/2026',
    fechaLlegada: '29/11/2026',
    estado: 'En proceso',
    proveedor: 'Juki Industrial Spares Co.',
    items: [
      { sku: 'SKU-7742', nombre: 'Cuchilla Superior e Inferior Overlock', cantidad: 12 },
      { sku: 'SKU-7743', nombre: 'Loopers de Hilo (Izq / Der)', cantidad: 10 }
    ]
  },
  {
    id: 'ped-2',
    codigo: 'BS-2026-104',
    fecha: '15/11/2026',
    fechaLlegada: '30/11/2026',
    estado: 'En proceso',
    proveedor: 'Optics & Laser Components Ltd.',
    items: [
      { sku: 'SKU-801', nombre: 'Lente Focalizador Co2 (50.8mm)', cantidad: 5 },
      { sku: 'SKU-803', nombre: 'Correa Dentada Eje X', cantidad: 6 }
    ]
  },
  {
    id: 'ped-3',
    codigo: 'BS-2026-089',
    fecha: '08/11/2026',
    fechaLlegada: '12/11/2026',
    fechaRecepcion: '12/11/2026',
    estado: 'Confirmado',
    proveedor: 'CNC Tooling Precision',
    items: [
      { sku: 'SKU-910', nombre: 'Inserto de Carburo APMT1135', cantidad: 50 }
    ]
  }
];
