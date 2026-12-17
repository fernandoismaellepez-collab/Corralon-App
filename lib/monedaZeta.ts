import type { Cliente, MovimientoMonedaZeta } from '@/context/InventarioContext';

export type NivelCashbackZeta = 'basico' | 'intermedio' | 'alto_margen';

export type TipoAvisoWhatsAppZeta = 'por_vencer' | 'listo_para_canjear';

export type TipoBeneficioZeta =
  | 'descuento_ticket'
  | 'pack_terminacion'
  | 'flete_prioritario'
  | 'bono_obra';

export interface BeneficioMonedaZeta {
  id: string;
  nombre: string;
  descripcion: string;
  tipo: TipoBeneficioZeta;
  mzRequeridas: number;
  ticketMinimo: number;
  descuentoFijoPesos?: number;
  porcentajeDescuento?: number;
  soloEfectivo?: boolean;
  categoriasRequeridas?: string[];
  bloqueadoPorStockCritico?: boolean;
}

export interface ResultadoEvaluacionBeneficio {
  beneficio: BeneficioMonedaZeta;
  disponible: boolean;
  motivoBloqueo?: string;
  descuentoCalculado: number;
}

export interface ConfiguracionMonedaZeta {
  valorPuntoPesos: number; // 1 punto = $1 ARS
  diasVigencia: number; // 180 días para ciclo de obra y ferretería
  topeCoberturaTicket: number; // 25% máximo del ticket
  pesosPorBloqueBase: number; // $1.500 base = 10 MZ
  pesosPorBloqueEfectivo: number; // $1.000 efectivo / promo = 10 MZ
  puntosPorBloque: number; // 10 MZ por bloque
  diasAvisoVencimiento: number; // Avisar cuando faltan <= 20 días
  umbralSaldoCanjeSugerido: number; // Sugerir canje desde 500 MZ
  porcentajesNivel: Record<NivelCashbackZeta, number>;
}

export interface EstadoZetaCliente {
  saldo: number;
  proximoVencimiento: string | null;
  diasParaVencer: number | null;
  porVencer: boolean;
  listoParaCanjear: boolean;
}

export const CONFIG_MONEDA_ZETA: ConfiguracionMonedaZeta = {
  valorPuntoPesos: 1,
  diasVigencia: 180,
  topeCoberturaTicket: 0.25,
  pesosPorBloqueBase: 1500,
  pesosPorBloqueEfectivo: 1000,
  puntosPorBloque: 10,
  diasAvisoVencimiento: 20,
  umbralSaldoCanjeSugerido: 500,
  porcentajesNivel: {
    basico: 0.01,
    intermedio: 0.03,
    alto_margen: 0.05,
  },
};

export const BENEFICIOS_MONEDA_ZETA: BeneficioMonedaZeta[] = [
  {
    id: 'BEN-DESCUENTO-BASE',
    nombre: 'Canje Directo en Mostrador',
    descripcion: 'Usá tus MZ disponibles hasta cubrir el 25% del ticket.',
    tipo: 'descuento_ticket',
    mzRequeridas: 100,
    ticketMinimo: 2000,
    porcentajeDescuento: 0.25,
  },
  {
    id: 'BEN-PACK-TERMINACION',
    nombre: 'Pack Terminación / Pintura ($500 OFF)',
    descripcion: 'Canje de 500 MZ por $500 de descuento en pintura, ferretería o plomería.',
    tipo: 'pack_terminacion',
    mzRequeridas: 500,
    ticketMinimo: 5000,
    descuentoFijoPesos: 500,
    categoriasRequeridas: [
      'Pinturas y Impermeabilizantes',
      'Ferretería y Herramientas',
      'Plomería y Agua',
    ],
    bloqueadoPorStockCritico: true,
  },
  {
    id: 'BEN-FLETE-RUTA',
    nombre: 'Flete Prioritario / Bonificación Envío ($1.500)',
    descripcion: 'Canje de 1.200 MZ para bonificar envío en rutas programadas (Mié/Vie/Sáb).',
    tipo: 'flete_prioritario',
    mzRequeridas: 1200,
    ticketMinimo: 15000,
    descuentoFijoPesos: 1500,
  },
  {
    id: 'BEN-OBRA-ACTIVA',
    nombre: 'Bono Reposición de Obra ($3.000 OFF)',
    descripcion: 'Canje de 2.500 MZ para compras grandes pagando en efectivo.',
    tipo: 'bono_obra',
    mzRequeridas: 2500,
    ticketMinimo: 25000,
    descuentoFijoPesos: 3000,
    soloEfectivo: true,
    bloqueadoPorStockCritico: true,
  },
];

export function calcularPuntosAcumulados(
  montoCompra: number,
  nivel: NivelCashbackZeta = 'basico',
  esEfectivo: boolean = false
): number {
  const montoSeguro = Math.max(0, Number(montoCompra) || 0);
  if (montoSeguro <= 0) return 0;

  const bloque = esEfectivo
    ? CONFIG_MONEDA_ZETA.pesosPorBloqueEfectivo
    : CONFIG_MONEDA_ZETA.pesosPorBloqueBase;

  const puntosPorTramo =
    Math.floor(montoSeguro / bloque) * CONFIG_MONEDA_ZETA.puntosPorBloque;

  const factorNivel =
    nivel === 'alto_margen' ? 1.5 : nivel === 'intermedio' ? 1.25 : 1;

  return Math.round(
    puntosPorTramo * factorNivel * CONFIG_MONEDA_ZETA.valorPuntoPesos
  );
}

export function calcularMaximoCanjeTicket(
  totalTicket: number,
  saldoDisponible: number
): {
  maximoPermitidoTicket: number;
  maximoCanjeable: number;
} {
  const ticketSeguro = Math.max(0, Number(totalTicket) || 0);
  const saldoSeguro = Math.max(0, Math.floor(Number(saldoDisponible) || 0));
  const maximoPermitidoTicket = Math.floor(
    ticketSeguro * CONFIG_MONEDA_ZETA.topeCoberturaTicket
  );
  const maximoCanjeable = Math.min(saldoSeguro, maximoPermitidoTicket);

  return {
    maximoPermitidoTicket,
    maximoCanjeable,
  };
}

export function evaluarBeneficiosZeta(params: {
  saldoCliente: number;
  totalTicket: number;
  esEfectivo: boolean;
  categoriasEnCarrito: string[];
  hayStockCriticoEnCarrito: boolean;
}): ResultadoEvaluacionBeneficio[] {
  const {
    saldoCliente,
    totalTicket,
    esEfectivo,
    categoriasEnCarrito,
    hayStockCriticoEnCarrito,
  } = params;

  const { maximoCanjeable } = calcularMaximoCanjeTicket(totalTicket, saldoCliente);

  return BENEFICIOS_MONEDA_ZETA.map((ben) => {
    if (saldoCliente < ben.mzRequeridas) {
      return {
        beneficio: ben,
        disponible: false,
        motivoBloqueo: `Faltan ${(ben.mzRequeridas - saldoCliente).toLocaleString('es-AR')} MZ`,
        descuentoCalculado: 0,
      };
    }

    if (totalTicket < ben.ticketMinimo) {
      return {
        beneficio: ben,
        disponible: false,
        motivoBloqueo: `Ticket mín. $${ben.ticketMinimo.toLocaleString('es-AR')}`,
        descuentoCalculado: 0,
      };
    }

    if (ben.soloEfectivo && !esEfectivo) {
      return {
        beneficio: ben,
        disponible: false,
        motivoBloqueo: 'Solo pagando en efectivo',
        descuentoCalculado: 0,
      };
    }

    if (
      ben.categoriasRequeridas &&
      ben.categoriasRequeridas.length > 0 &&
      !categoriasEnCarrito.some((cat) => ben.categoriasRequeridas!.includes(cat))
    ) {
      return {
        beneficio: ben,
        disponible: false,
        motivoBloqueo: 'Requiere Pintura, Ferretería o Plomería',
        descuentoCalculado: 0,
      };
    }

    if (ben.bloqueadoPorStockCritico && hayStockCriticoEnCarrito) {
      return {
        beneficio: ben,
        disponible: false,
        motivoBloqueo: 'Bloqueado: ítem con stock crítico',
        descuentoCalculado: 0,
      };
    }

    const descuentoObjetivo = ben.descuentoFijoPesos
      ? Math.min(ben.descuentoFijoPesos, maximoCanjeable)
      : maximoCanjeable;

    if (descuentoObjetivo <= 0) {
      return {
        beneficio: ben,
        disponible: false,
        motivoBloqueo: 'Supera el tope del 25% del ticket',
        descuentoCalculado: 0,
      };
    }

    return {
      beneficio: ben,
      disponible: true,
      descuentoCalculado: descuentoObjetivo,
    };
  });
}

export function sumarDiasISO(dias: number, desdeFecha = new Date()): string {
  const fecha = new Date(desdeFecha);
  fecha.setDate(fecha.getDate() + dias);
  return fecha.toISOString().split('T')[0];
}

export function obtenerEstadoZetaCliente(cliente: Cliente): EstadoZetaCliente {
  const saldo = Math.max(0, Math.floor(Number(cliente.saldoMonedaZeta) || 0));
  const movimientos = Array.isArray(cliente.movimientosZeta)
    ? cliente.movimientosZeta
    : [];

  const hoyMs = new Date(new Date().toISOString().split('T')[0]).getTime();

  const vencimientosFuturosMs = movimientos
    .filter(
      (m) =>
        (m.tipo === 'acumulacion' || (m as any).tipo === 'acreditacion') &&
        Boolean(m.venceEn)
    )
    .map((m) => new Date(String(m.venceEn)).getTime())
    .filter((ts) => !Number.isNaN(ts) && ts >= hoyMs)
    .sort((a, b) => a - b);

  const proximoMs = vencimientosFuturosMs[0] ?? null;
  const diasParaVencer =
    proximoMs !== null
      ? Math.max(0, Math.ceil((proximoMs - hoyMs) / (1000 * 60 * 60 * 24)))
      : null;

  const porVencer =
    saldo > 0 &&
    diasParaVencer !== null &&
    diasParaVencer <= CONFIG_MONEDA_ZETA.diasAvisoVencimiento;

  const listoParaCanjear =
    saldo >= CONFIG_MONEDA_ZETA.umbralSaldoCanjeSugerido;

  return {
    saldo,
    proximoVencimiento: proximoMs
      ? new Date(proximoMs).toISOString().split('T')[0]
      : null,
    diasParaVencer,
    porVencer,
    listoParaCanjear,
  };
}

export function aplicarAcumulacionZeta(
  cliente: Cliente,
  montoCompra: number,
  nivel: NivelCashbackZeta,
  detalleExtra?: string,
  esEfectivo: boolean = false
): Cliente {
  const hoyISO = new Date().toISOString().split('T')[0];
  const venceEnISO = sumarDiasISO(CONFIG_MONEDA_ZETA.diasVigencia);
  const puntosGanados = calcularPuntosAcumulados(montoCompra, nivel, esEfectivo);
  const saldoActual = Math.max(0, Number(cliente.saldoMonedaZeta) || 0);

  const movimiento: MovimientoMonedaZeta = {
    id: `MZ-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    fecha: hoyISO,
    tipo: 'acumulacion',
    puntos: puntosGanados,
    montoTicket: montoCompra,
    venceEn: venceEnISO,
    descripcion:
      detalleExtra ||
      `Compra $${montoCompra.toLocaleString('es-AR')} (${nivel.replace('_', ' ')})`,
  };

  return {
    ...cliente,
    saldoMonedaZeta: saldoActual + puntosGanados,
    ultimaActualizacionZeta: hoyISO,
    movimientosZeta: [movimiento, ...(cliente.movimientosZeta || [])],
  };
}

export function aplicarCanjeZeta(
  cliente: Cliente,
  totalTicket: number,
  puntosSolicitados: number,
  detalleExtra?: string
): { clienteActualizado: Cliente; descuentoAplicado: number } {
  const hoyISO = new Date().toISOString().split('T')[0];
  const saldoActual = Math.max(0, Number(cliente.saldoMonedaZeta) || 0);
  const { maximoCanjeable } = calcularMaximoCanjeTicket(totalTicket, saldoActual);
  const puntosACanjear = Math.max(
    0,
    Math.min(Math.floor(Number(puntosSolicitados) || 0), maximoCanjeable)
  );
  const descuentoAplicado = puntosACanjear * CONFIG_MONEDA_ZETA.valorPuntoPesos;

  const movimiento: MovimientoMonedaZeta = {
    id: `MZ-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    fecha: hoyISO,
    tipo: 'canje',
    puntos: -puntosACanjear,
    montoTicket: totalTicket,
    descripcion:
      detalleExtra ||
      `Canje en ticket de $${totalTicket.toLocaleString('es-AR')} (tope 25%)`,
  };

  return {
    descuentoAplicado,
    clienteActualizado: {
      ...cliente,
      saldoMonedaZeta: Math.max(0, saldoActual - puntosACanjear),
      ultimaActualizacionZeta: hoyISO,
      movimientosZeta: [movimiento, ...(cliente.movimientosZeta || [])],
    },
  };
}

export function aplicarAjusteZeta(
  cliente: Cliente,
  nuevoSaldo: number,
  motivo: string = 'Ajuste manual de saldo'
): Cliente {
  const hoyISO = new Date().toISOString().split('T')[0];
  const saldoActual = Math.max(0, Math.floor(Number(cliente.saldoMonedaZeta) || 0));
  const saldoDestino = Math.max(0, Math.floor(Number(nuevoSaldo) || 0));
  const diferencia = saldoDestino - saldoActual;

  const movimiento: MovimientoMonedaZeta = {
    id: `MZ-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    fecha: hoyISO,
    tipo: diferencia >= 0 ? 'acumulacion' : 'canje',
    puntos: diferencia,
    montoTicket: 0,
    venceEn:
      diferencia > 0
        ? sumarDiasISO(CONFIG_MONEDA_ZETA.diasVigencia)
        : undefined,
    descripcion: `${motivo} (${diferencia >= 0 ? '+' : ''}${diferencia} MZ)`,
  };

  return {
    ...cliente,
    saldoMonedaZeta: saldoDestino,
    ultimaActualizacionZeta: hoyISO,
    movimientosZeta: [movimiento, ...(cliente.movimientosZeta || [])],
  };
}

export function procesarMonedaZetaEnVenta(
  clientes: Cliente[],
  clienteId: string,
  totalTicketOriginal: number,
  puntosACanjear: number,
  nivelCashback: NivelCashbackZeta,
  nroComprobante?: string,
  esEfectivo: boolean = false,
  nombreBeneficioAplicado?: string
): {
  clientesActualizados: Cliente[];
  descuentoAplicado: number;
  puntosGanados: number;
} {
  const clienteIndex = clientes.findIndex((c) => c.id === clienteId);
  if (clienteIndex === -1) {
    return {
      clientesActualizados: clientes,
      descuentoAplicado: 0,
      puntosGanados: 0,
    };
  }

  let clienteTrabajo: Cliente = { ...clientes[clienteIndex] };
  let descuentoAplicado = 0;

  if (puntosACanjear > 0) {
    const detalleCanje = nombreBeneficioAplicado
      ? `Beneficio "${nombreBeneficioAplicado}"${nroComprobante ? ` en ${nroComprobante}` : ''}`
      : nroComprobante
      ? `Canje en venta ${nroComprobante}`
      : undefined;

    const resCanje = aplicarCanjeZeta(
      clienteTrabajo,
      totalTicketOriginal,
      puntosACanjear,
      detalleCanje
    );
    clienteTrabajo = resCanje.clienteActualizado;
    descuentoAplicado = resCanje.descuentoAplicado;
  }

  const montoNetoCompra = Math.max(0, totalTicketOriginal - descuentoAplicado);
  const puntosGanados = calcularPuntosAcumulados(
    montoNetoCompra,
    nivelCashback,
    esEfectivo
  );

  if (montoNetoCompra > 0) {
    clienteTrabajo = aplicarAcumulacionZeta(
      clienteTrabajo,
      montoNetoCompra,
      nivelCashback,
      nroComprobante ? `Compra ${nroComprobante}` : undefined,
      esEfectivo
    );
  }

  const clientesActualizados = [...clientes];
  clientesActualizados[clienteIndex] = clienteTrabajo;

  return {
    clientesActualizados,
    descuentoAplicado,
    puntosGanados,
  };
}

export function construirMensajeWhatsAppZeta(
  cliente: Cliente,
  tipo: TipoAvisoWhatsAppZeta
): string {
  const estado = obtenerEstadoZetaCliente(cliente);
  const saldoFormateado = estado.saldo.toLocaleString('es-AR');
  const pesosFormateados = (
    estado.saldo * CONFIG_MONEDA_ZETA.valorPuntoPesos
  ).toLocaleString('es-AR');

  if (tipo === 'por_vencer') {
    const fechaTxt = estado.proximoVencimiento || 'próximamente';
    return (
      `Hola ${cliente.nombre}, te escribimos de *Corralón Zeta* 👋. ` +
      `Tenés *${saldoFormateado} Monedas Zeta* ($${pesosFormateados} ARS) disponibles ` +
      `y vencen el *${fechaTxt}*. ¡Pasate o escribinos para usarlas en tu próxima compra de materiales o ferretería!`
    );
  }

  return (
    `Hola ${cliente.nombre}, ¿cómo estás? De *Corralón Zeta* te avisamos que ya acumulaste ` +
    `*${saldoFormateado} Monedas Zeta* (*$${pesosFormateados} ARS*) 🎉. ` +
    `Podés canjearlas hasta el ${Math.round(CONFIG_MONEDA_ZETA.topeCoberturaTicket * 100)}% del ticket en tu próxima visita. ¡Te esperamos!`
  );
}

export function generarUrlWhatsAppZeta(
  telefono: string | undefined,
  mensaje: string
): string {
  const digitos = (telefono || '').replace(/\D/g, '');
  const encoded = encodeURIComponent(mensaje);
  if (!digitos) return `https://wa.me/?text=${encoded}`;
  if (digitos.startsWith('54')) return `https://wa.me/${digitos}?text=${encoded}`;
  if (digitos.startsWith('0')) return `https://wa.me/549${digitos.slice(1)}?text=${encoded}`;
  if (digitos.length === 10) return `https://wa.me/549${digitos}?text=${encoded}`;
  return `https://wa.me/${digitos}?text=${encoded}`;
}
export type EstadoVigenciaMovimientoZeta =
  | 'vigente'
  | 'por_vencer'
  | 'vencido'
  | 'canje_o_ajuste';

export interface FilaReporteMovimientoZeta {
  movimientoId: string;
  clienteId: string;
  clienteNombre: string;
  clienteTelefono: string;
  fecha: string;
  venceEn: string | null;
  diasRestantes: number | null;
  estadoVigencia: EstadoVigenciaMovimientoZeta;
  tipo: string;
  puntos: number;
  montoTicket: number;
  detalle: string;
}

export interface ResumenReporteZeta {
  totalMovimientos: number;
  totalAcreditado: number;
  totalCanjeadoAbs: number;
  totalVencidoEstimado: number;
  saldoNetoMovimientos: number;
}

export function generarReporteMovimientosZeta(
  clientes: any[],
  fechaReferencia = new Date()
): {
  filas: FilaReporteMovimientoZeta[];
  resumen: ResumenReporteZeta;
} {
  const hoyISO = fechaReferencia.toISOString().split('T')[0];
  const hoyMs = new Date(`${hoyISO}T00:00:00Z`).getTime();
  const msPorDia = 1000 * 60 * 60 * 24;

  const filas: FilaReporteMovimientoZeta[] = [];
  let totalAcreditado = 0;
  let totalCanjeadoAbs = 0;
  let totalVencidoEstimado = 0;
  let saldoNetoMovimientos = 0;

  for (const cliente of Array.isArray(clientes) ? clientes : []) {
    const movimientos = Array.isArray(cliente?.movimientosZeta)
      ? cliente.movimientosZeta
      : [];

    for (let i = 0; i < movimientos.length; i++) {
      const m = movimientos[i];
      const puntos = Number(m?.puntos) || 0;
      const fechaStr = m?.fecha
        ? String(m.fecha).split('T')[0]
        : hoyISO;
      const venceStr = m?.venceEn
        ? String(m.venceEn).split('T')[0]
        : null;

      let diasRestantes: number | null = null;
      let estadoVigencia: EstadoVigenciaMovimientoZeta = 'canje_o_ajuste';

      if (puntos > 0 && venceStr) {
        const venceMs = new Date(`${venceStr}T00:00:00Z`).getTime();
        if (!Number.isNaN(venceMs)) {
          diasRestantes = Math.ceil((venceMs - hoyMs) / msPorDia);
          if (diasRestantes < 0) {
            estadoVigencia = 'vencido';
            totalVencidoEstimado += puntos;
          } else if (diasRestantes <= CONFIG_MONEDA_ZETA.diasAvisoVencimiento) {
            estadoVigencia = 'por_vencer';
          } else {
            estadoVigencia = 'vigente';
          }
        }
      }

      if (puntos > 0) totalAcreditado += puntos;
      if (puntos < 0) totalCanjeadoAbs += Math.abs(puntos);
      saldoNetoMovimientos += puntos;

      filas.push({
        movimientoId: String(m?.id || `${cliente.id}-${i}`),
        clienteId: String(cliente.id || ''),
        clienteNombre: String(cliente.nombre || 'Sin nombre'),
        clienteTelefono: String(cliente.telefono || ''),
        fecha: fechaStr,
        venceEn: venceStr,
        diasRestantes,
        estadoVigencia,
        tipo: String(m?.tipo || (puntos >= 0 ? 'acumulacion' : 'canje')),
        puntos,
        montoTicket: Number(m?.montoTicket) || 0,
        detalle: String(m?.referencia || m?.descripcion || 'Movimiento Moneda Zeta'),
      });
    }
  }

  filas.sort((a, b) => b.fecha.localeCompare(a.fecha));

  return {
    filas,
    resumen: {
      totalMovimientos: filas.length,
      totalAcreditado,
      totalCanjeadoAbs,
      totalVencidoEstimado,
      saldoNetoMovimientos,
    },
  };
}

export function exportarReporteZetaCSV(
  filas: FilaReporteMovimientoZeta[],
  nombreArchivo = 'reporte-moneda-zeta.csv'
): void {
  const encabezados = [
    'ID Movimiento',
    'ID Cliente',
    'Cliente',
    'Telefono',
    'Fecha',
    'Vence En',
    'Dias Restantes',
    'Estado Vigencia',
    'Tipo',
    'Puntos MZ',
    'Monto Ticket',
    'Detalle',
  ];

  const escapar = (val: unknown) => {
    const str = String(val ?? '').replace(/"/g, '""');
    return `"${str}"`;
  };

  const lineas = [
    encabezados.map(escapar).join(';'),
    ...filas.map((f) =>
      [
        f.movimientoId,
        f.clienteId,
        f.clienteNombre,
        f.clienteTelefono,
        f.fecha,
        f.venceEn ?? '',
        f.diasRestantes ?? '',
        f.estadoVigencia,
        f.tipo,
        f.puntos,
        f.montoTicket,
        f.detalle,
      ]
        .map(escapar)
        .join(';')
    ),
  ];

  const blob = new Blob(['\uFEFF' + lineas.join('\n')], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nombreArchivo;
  a.click();
  URL.revokeObjectURL(url);
}