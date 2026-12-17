'use client';
export const dynamic = 'force-dynamic';

import { useState, useMemo, useEffect } from 'react';
import {
  Search,
  Coins,
  PlusCircle,
  ArrowDownCircle,
  UserPlus,
  Edit3,
  Trash2,
  ShieldCheck,
  MessageCircle,
  Copy,
  Check,
  Clock,
  Gift,
  X,
  CheckCircle2,
  Lock,
  Download,
  FileSpreadsheet,
  Sparkles,
} from 'lucide-react';
import { useInventario } from '@/context/InventarioContext';
import {
  BENEFICIOS_MONEDA_ZETA,
  CONFIG_MONEDA_ZETA,
  type NivelCashbackZeta,
  type EstadoVigenciaMovimientoZeta,
  calcularPuntosAcumulados,
  calcularMaximoCanjeTicket,
  construirMensajeWhatsAppZeta,
  evaluarBeneficiosZeta,
  exportarReporteZetaCSV,
  generarReporteMovimientosZeta,
  generarUrlWhatsAppZeta,
  obtenerEstadoZetaCliente,
} from '@/lib/monedaZeta';

const acreditarPuntosCliente = (
  clientes: any[],
  clienteId: string,
  montoCompra: number,
  nivelCashback: NivelCashbackZeta,
  referencia: string,
  esPagoEfectivo: boolean
) => {
  const puntosGanados = calcularPuntosAcumulados(
    montoCompra,
    nivelCashback,
    esPagoEfectivo
  );
  const fecha = new Date();
  const vencimiento = new Date(fecha);
  vencimiento.setDate(vencimiento.getDate() + CONFIG_MONEDA_ZETA.diasVigencia);

  const movimiento = {
    id: `MZ-${fecha.getTime()}-${clienteId}`,
    fecha: fecha.toISOString(),
    venceEn: vencimiento.toISOString(),
    puntos: puntosGanados,
    referencia,
  };

  const clientesActualizados = clientes.map((cliente) => {
    if (cliente.id !== clienteId) return cliente;
    const movimientosZeta = Array.isArray(cliente.movimientosZeta)
      ? cliente.movimientosZeta
      : [];
    const saldoActual = obtenerEstadoZetaCliente(cliente).saldo;
    return {
      ...cliente,
      saldoMonedaZeta: saldoActual + puntosGanados,
      movimientosZeta: [movimiento, ...movimientosZeta],
    };
  });

  return { clientesActualizados, puntosGanados };
};

const canjearPuntosCliente = (
  clientes: any[],
  clienteId: string,
  _totalTicket: number,
  puntosACanjear: number,
  referencia: string
) => {
  const puntosSolicitados = Math.max(0, Math.floor(puntosACanjear));
  let descuentoAplicado = 0;

  const clientesActualizados = clientes.map((cliente) => {
    if (cliente.id !== clienteId) return cliente;
    const saldoActual = obtenerEstadoZetaCliente(cliente).saldo;
    descuentoAplicado = Math.min(puntosSolicitados, saldoActual);
    if (descuentoAplicado <= 0) return cliente;

    const movimientosZeta = Array.isArray(cliente.movimientosZeta)
      ? cliente.movimientosZeta
      : [];
    const movimiento = {
      id: `MZ-${Date.now()}-${clienteId}`,
      fecha: new Date().toISOString(),
      puntos: -descuentoAplicado,
      referencia,
    };

    return {
      ...cliente,
      saldoMonedaZeta: saldoActual - descuentoAplicado,
      movimientosZeta: [movimiento, ...movimientosZeta],
    };
  });

  return { clientesActualizados, descuentoAplicado };
};

const formatearFechaCorta = (iso?: string | null) => {
  if (!iso) return 'Sin vencimiento';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return 'Sin vencimiento';
  return d.toLocaleDateString('es-AR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
};

function ReporteMovimientosZetaSection() {
  const { clientes } = useInventario() as any;
  const [buscar, setBuscar] = useState('');
  const [estadoFiltro, setEstadoFiltro] = useState<
    'todos' | EstadoVigenciaMovimientoZeta
  >('todos');

  const { filas, resumen } = useMemo(
    () => generarReporteMovimientosZeta(Array.isArray(clientes) ? clientes : []),
    [clientes]
  );

  const filasFiltradas = useMemo(() => {
    const q = buscar.trim().toLowerCase();
    return filas.filter((f) => {
      if (estadoFiltro !== 'todos' && f.estadoVigencia !== estadoFiltro) return false;
      if (!q) return true;
      return (
        f.clienteNombre.toLowerCase().includes(q) ||
        f.detalle.toLowerCase().includes(q) ||
        f.fecha.includes(q)
      );
    });
  }, [filas, buscar, estadoFiltro]);

  return (
    <section className="bg-slate-900/90 border border-slate-800 rounded-3xl p-5 space-y-4 shadow-xl">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-800 pb-4">
        <div>
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <FileSpreadsheet className="w-4 h-4 text-amber-400" />
            Reporte Global de Movimientos
          </h3>
          <p className="text-[11px] text-slate-400">
            Acreditaciones, canjes, ajustes y vigencia a {CONFIG_MONEDA_ZETA.diasVigencia} días.
          </p>
        </div>

        <button
          type="button"
          onClick={() => exportarReporteZetaCSV(filasFiltradas)}
          disabled={filasFiltradas.length === 0}
          className="inline-flex items-center gap-1.5 bg-amber-500 hover:bg-amber-600 disabled:opacity-40 text-slate-950 font-extrabold text-xs px-3.5 py-2 rounded-xl cursor-pointer shrink-0"
        >
          <Download className="w-3.5 h-3.5" />
          Exportar CSV ({filasFiltradas.length})
        </button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
        <div className="bg-slate-950 border border-slate-800 rounded-2xl p-3">
          <span className="text-[11px] text-slate-400 block">Acreditado</span>
          <span className="font-mono font-extrabold text-sm text-emerald-400">
            +{resumen.totalAcreditado.toLocaleString('es-AR')} MZ
          </span>
        </div>
        <div className="bg-slate-950 border border-slate-800 rounded-2xl p-3">
          <span className="text-[11px] text-slate-400 block">Canjeado</span>
          <span className="font-mono font-extrabold text-sm text-amber-400">
            -{resumen.totalCanjeadoAbs.toLocaleString('es-AR')} MZ
          </span>
        </div>
        <div className="bg-slate-950 border border-slate-800 rounded-2xl p-3">
          <span className="text-[11px] text-slate-400 block">Vencido (&gt;{CONFIG_MONEDA_ZETA.diasVigencia}d)</span>
          <span className="font-mono font-extrabold text-sm text-rose-400">
            {resumen.totalVencidoEstimado.toLocaleString('es-AR')} MZ
          </span>
        </div>
        <div className="bg-slate-950 border border-slate-800 rounded-2xl p-3">
          <span className="text-[11px] text-slate-400 block">Movimientos</span>
          <span className="font-mono font-extrabold text-sm text-white">
            {resumen.totalMovimientos.toLocaleString('es-AR')}
          </span>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-2.5 justify-between text-xs">
        <div className="relative w-full sm:w-72">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Filtrar por cliente, detalle o fecha..."
            value={buscar}
            onChange={(e) => setBuscar(e.target.value)}
            className="w-full pl-9 pr-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white focus:outline-none focus:border-amber-500"
          />
        </div>

        <select
          value={estadoFiltro}
          onChange={(e) => setEstadoFiltro(e.target.value as any)}
          className="px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white focus:outline-none focus:border-amber-500"
        >
          <option value="todos">Todos los estados</option>
          <option value="vigente">Vigentes</option>
          <option value="por_vencer">Por vencer</option>
          <option value="vencido">Vencidos (&gt;180 días)</option>
          <option value="canje_o_ajuste">Canjes / Ajustes</option>
        </select>
      </div>

      <div className="overflow-x-auto border border-slate-800 rounded-2xl max-h-80 overflow-y-auto">
        <table className="w-full text-left text-xs text-slate-300">
          <thead className="bg-slate-950 text-slate-400 uppercase text-[10px] border-b border-slate-800 sticky top-0">
            <tr>
              <th className="px-3.5 py-2.5">Fecha</th>
              <th className="px-3.5 py-2.5">Cliente</th>
              <th className="px-3.5 py-2.5">Detalle</th>
              <th className="px-3.5 py-2.5">Vence</th>
              <th className="px-3.5 py-2.5">Estado</th>
              <th className="px-3.5 py-2.5 text-right">Puntos</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/80">
            {filasFiltradas.length > 0 ? (
              filasFiltradas.map((f) => (
                <tr key={f.movimientoId} className="hover:bg-slate-800/30">
                  <td className="px-3.5 py-2 font-mono whitespace-nowrap">{f.fecha}</td>
                  <td className="px-3.5 py-2 font-semibold text-white whitespace-nowrap">
                    {f.clienteNombre}
                  </td>
                  <td className="px-3.5 py-2 text-slate-300">{f.detalle}</td>
                  <td className="px-3.5 py-2 font-mono whitespace-nowrap">
                    {f.venceEn || '—'}
                  </td>
                  <td className="px-3.5 py-2 whitespace-nowrap">
                    {f.estadoVigencia === 'vencido' && (
                      <span className="bg-rose-500/20 text-rose-300 px-2 py-0.5 rounded font-bold text-[10px]">
                        Vencido
                      </span>
                    )}
                    {f.estadoVigencia === 'por_vencer' && (
                      <span className="bg-amber-500/20 text-amber-300 px-2 py-0.5 rounded font-bold text-[10px]">
                        Por vencer ({f.diasRestantes}d)
                      </span>
                    )}
                    {f.estadoVigencia === 'vigente' && (
                      <span className="bg-emerald-500/20 text-emerald-300 px-2 py-0.5 rounded font-bold text-[10px]">
                        Vigente
                      </span>
                    )}
                    {f.estadoVigencia === 'canje_o_ajuste' && (
                      <span className="bg-slate-800 text-slate-400 px-2 py-0.5 rounded text-[10px]">
                        {f.puntos < 0 ? 'Canje' : 'Ajuste'}
                      </span>
                    )}
                  </td>
                  <td
                    className={`px-3.5 py-2 text-right font-mono font-bold whitespace-nowrap ${
                      f.puntos >= 0 ? 'text-emerald-400' : 'text-amber-400'
                    }`}
                  >
                    {f.puntos >= 0
                      ? `+${f.puntos.toLocaleString('es-AR')}`
                      : f.puntos.toLocaleString('es-AR')}{' '}
                    MZ
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                  No hay movimientos para mostrar con ese filtro.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export default function FidelizacionPage() {
  const { clientes, guardarClientesZeta } = useInventario() as any;

  const [pestanaActiva, setPestanaActiva] = useState<
    'operar' | 'beneficios' | 'reportes'
  >('operar');
  const [busqueda, setBusqueda] = useState('');
  const [filtroAlerta, setFiltroAlerta] = useState<
    'todos' | 'por_vencer' | 'canjeables'
  >('todos');
  const [clienteSeleccionadoId, setClienteSeleccionadoId] = useState<string>('');
  const [mostrarModalAlta, setMostrarModalAlta] = useState(false);

  // Acreditación
  const [montoCompra, setMontoCompra] = useState('');
  const [nivelCashback, setNivelCashback] = useState<NivelCashbackZeta>('basico');
  const [esPagoEfectivo, setEsPagoEfectivo] = useState(true);

  // Canje y beneficios
  const [totalTicketCanje, setTotalTicketCanje] = useState('');
  const [puntosACanjearInput, setPuntosACanjearInput] = useState('0');
  const [beneficioAplicadoId, setBeneficioAplicadoId] = useState<string>('');

  // Alta rápida
  const [nuevoNombre, setNuevoNombre] = useState('');
  const [nuevoTelefono, setNuevoTelefono] = useState('');
  const [nuevaDireccion, setNuevaDireccion] = useState('');

  // Edición rápida
  const [editandoCliente, setEditandoCliente] = useState<any | null>(null);
  const [editNombre, setEditNombre] = useState('');
  const [editTelefono, setEditTelefono] = useState('');
  const [editDireccion, setEditDireccion] = useState('');

  // Feedback y WhatsApp
  const [guardando, setGuardando] = useState(false);
  const [mensajeFeedback, setMensajeFeedback] = useState<string | null>(null);
  const [copiadoTipo, setCopiadoTipo] = useState<'vencimiento' | 'canje' | null>(
    null
  );

  const listaClientes = Array.isArray(clientes) ? clientes : [];

  useEffect(() => {
    if (!clienteSeleccionadoId && listaClientes.length > 0) {
      setClienteSeleccionadoId(listaClientes[0].id);
    }
  }, [listaClientes, clienteSeleccionadoId]);

  const clientesFiltrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return listaClientes.filter((c: any) => {
      const estado = obtenerEstadoZetaCliente(c);
      if (filtroAlerta === 'por_vencer' && !estado.porVencer) return false;
      if (filtroAlerta === 'canjeables' && !estado.listoParaCanjear) return false;
      if (!q) return true;
      const nombre = String(c.nombre || '').toLowerCase();
      const tel = String(c.telefono || '').toLowerCase();
      const id = String(c.id || '').toLowerCase();
      return nombre.includes(q) || tel.includes(q) || id.includes(q);
    });
  }, [listaClientes, busqueda, filtroAlerta]);

  const conteoAlertas = useMemo(() => {
    let porVencer = 0;
    let canjeables = 0;
    listaClientes.forEach((c: any) => {
      const st = obtenerEstadoZetaCliente(c);
      if (st.porVencer) porVencer += 1;
      if (st.listoParaCanjear) canjeables += 1;
    });
    return { porVencer, canjeables };
  }, [listaClientes]);

  const clienteActivo = useMemo(
    () =>
      listaClientes.find((c: any) => c.id === clienteSeleccionadoId) ||
      listaClientes[0] ||
      null,
    [listaClientes, clienteSeleccionadoId]
  );

  const estadoClienteActivo = useMemo(
    () =>
      clienteActivo
        ? obtenerEstadoZetaCliente(clienteActivo)
        : {
            saldo: 0,
            proximoVencimiento: null,
            diasParaVencer: null,
            porVencer: false,
            listoParaCanjear: false,
          },
    [clienteActivo]
  );

  const saldoActivo = estadoClienteActivo.saldo;
  const montoCompraNum = Math.max(0, Number(montoCompra) || 0);
  const puntosEstimados = calcularPuntosAcumulados(
    montoCompraNum,
    nivelCashback,
    esPagoEfectivo
  );

  const ticketNum = Math.max(0, Number(totalTicketCanje) || 0);
  const { maximoPermitidoTicket, maximoCanjeable } = calcularMaximoCanjeTicket(
    ticketNum,
    saldoActivo
  );
  const puntosSolicitadosNum = Math.max(
    0,
    Math.floor(Number(puntosACanjearInput) || 0)
  );
  const puntosEfectivosCanje = Math.min(puntosSolicitadosNum, maximoCanjeable);

  const categoriasSimuladasPorNivel = useMemo(() => {
    if (nivelCashback === 'alto_margen') return ['Pinturas y Impermeabilizantes'];
    if (nivelCashback === 'intermedio') return ['Ferretería y Herramientas'];
    return ['Cementos y Cal'];
  }, [nivelCashback]);

  const beneficiosEvaluados = useMemo(
    () =>
      evaluarBeneficiosZeta({
        saldoCliente: saldoActivo,
        totalTicket: ticketNum,
        esEfectivo: esPagoEfectivo,
        categoriasEnCarrito: categoriasSimuladasPorNivel,
        hayStockCriticoEnCarrito: false,
      }),
    [saldoActivo, ticketNum, esPagoEfectivo, categoriasSimuladasPorNivel]
  );

  const beneficiosDisponibles = useMemo(
    () => beneficiosEvaluados.filter((b) => b.disponible),
    [beneficiosEvaluados]
  );

  const beneficioSeleccionado = useMemo(
    () =>
      beneficiosDisponibles.find((b) => b.beneficio.id === beneficioAplicadoId) ||
      null,
    [beneficiosDisponibles, beneficioAplicadoId]
  );

  const mostrarAviso = (texto: string) => {
    setMensajeFeedback(texto);
    setTimeout(() => setMensajeFeedback(null), 5000);
  };

  const handleConfirmarAcreditacion = async () => {
    if (!clienteActivo || puntosEstimados <= 0 || guardando) return;
    setGuardando(true);
    try {
      const { clientesActualizados, puntosGanados } = acreditarPuntosCliente(
        listaClientes,
        clienteActivo.id,
        montoCompraNum,
        nivelCashback,
        `Acreditación manual ($${montoCompraNum.toLocaleString('es-AR')})`,
        esPagoEfectivo
      );
      await guardarClientesZeta(clientesActualizados);
      setMontoCompra('');
      mostrarAviso(
        `Se acreditaron +${puntosGanados.toLocaleString('es-AR')} MZ a ${clienteActivo.nombre}.`
      );
    } finally {
      setGuardando(false);
    }
  };

  const handleAplicarCanje = async () => {
    if (!clienteActivo || puntosEfectivosCanje <= 0 || guardando) return;
    setGuardando(true);
    try {
      const referenciaCanje = beneficioSeleccionado
        ? `Beneficio "${beneficioSeleccionado.beneficio.nombre}" ($${ticketNum.toLocaleString('es-AR')})`
        : `Canje en ticket ($${ticketNum.toLocaleString('es-AR')})`;

      const { clientesActualizados, descuentoAplicado } = canjearPuntosCliente(
        listaClientes,
        clienteActivo.id,
        ticketNum,
        puntosEfectivosCanje,
        referenciaCanje
      );
      await guardarClientesZeta(clientesActualizados);
      setTotalTicketCanje('');
      setPuntosACanjearInput('0');
      setBeneficioAplicadoId('');
      mostrarAviso(
        `Se canjearon ${descuentoAplicado.toLocaleString('es-AR')} MZ (-$${descuentoAplicado.toLocaleString('es-AR')} ARS) para ${clienteActivo.nombre}.`
      );
    } finally {
      setGuardando(false);
    }
  };

  const handleAgregarCliente = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nuevoNombre.trim() || guardando) return;
    setGuardando(true);
    try {
      const nuevoId = `CLI-${Math.floor(1000 + Math.random() * 9000)}`;
      const nuevoCliente = {
        id: nuevoId,
        nombre: nuevoNombre.trim(),
        telefono: nuevoTelefono.trim(),
        direccion: nuevaDireccion.trim(),
        saldoMonedaZeta: 0,
        movimientosZeta: [],
      };
      const actualizados = [nuevoCliente, ...listaClientes];
      await guardarClientesZeta(actualizados);
      setClienteSeleccionadoId(nuevoId);
      setNuevoNombre('');
      setNuevoTelefono('');
      setNuevaDireccion('');
      setMostrarModalAlta(false);
      mostrarAviso(`Cliente ${nuevoCliente.nombre} agregado.`);
    } finally {
      setGuardando(false);
    }
  };

  const abrirEdicionCliente = (c: any) => {
    setEditandoCliente(c);
    setEditNombre(c.nombre || '');
    setEditTelefono(c.telefono || '');
    setEditDireccion(c.direccion || '');
  };

  const handleGuardarEdicionCliente = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editandoCliente || !editNombre.trim() || guardando) return;
    setGuardando(true);
    try {
      const actualizados = listaClientes.map((c: any) =>
        c.id === editandoCliente.id
          ? {
              ...c,
              nombre: editNombre.trim(),
              telefono: editTelefono.trim(),
              direccion: editDireccion.trim(),
            }
          : c
      );
      await guardarClientesZeta(actualizados);
      setEditandoCliente(null);
      mostrarAviso('Datos del cliente actualizados.');
    } finally {
      setGuardando(false);
    }
  };

  const handleEliminarCliente = async (c: any) => {
    if (guardando) return;
    if (!confirm(`¿Eliminar a "${c.nombre}" de la lista de clientes?`)) return;
    setGuardando(true);
    try {
      const actualizados = listaClientes.filter((item: any) => item.id !== c.id);
      await guardarClientesZeta(actualizados);
      if (clienteSeleccionadoId === c.id) {
        setClienteSeleccionadoId(actualizados[0]?.id || '');
      }
      mostrarAviso(`Cliente ${c.nombre} eliminado.`);
    } finally {
      setGuardando(false);
    }
  };

  const mensajeWhatsAppVencimiento = useMemo(() => {
    if (!clienteActivo) return '';
    return construirMensajeWhatsAppZeta(clienteActivo, 'por_vencer');
  }, [clienteActivo]);

  const mensajeWhatsAppCanje = useMemo(() => {
    if (!clienteActivo) return '';
    return construirMensajeWhatsAppZeta(clienteActivo, 'listo_para_canjear');
  }, [clienteActivo]);

  const abrirWhatsApp = (texto: string) => {
    if (!clienteActivo) return;
    const url = generarUrlWhatsAppZeta(clienteActivo.telefono, texto);
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const copiarTexto = async (
    texto: string,
    tipo: 'vencimiento' | 'canje'
  ) => {
    try {
      await navigator.clipboard.writeText(texto);
      setCopiadoTipo(tipo);
      setTimeout(() => setCopiadoTipo(null), 2500);
    } catch {
      mostrarAviso('No se pudo copiar automáticamente al portapapeles.');
    }
  };

  const movimientosClienteActivo = Array.isArray(clienteActivo?.movimientosZeta)
    ? clienteActivo.movimientosZeta
    : [];

  return (
    <div className="p-5 md:p-7 space-y-5 min-h-screen text-slate-100">
      {/* FEEDBACK */}
      {mensajeFeedback && (
        <div className="bg-emerald-950/90 border border-emerald-500/40 text-emerald-200 px-4 py-3 rounded-2xl text-sm font-medium shadow-lg flex items-center justify-between">
          <span>{mensajeFeedback}</span>
          <button
            type="button"
            onClick={() => setMensajeFeedback(null)}
            className="text-emerald-300 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* COLUMNA IZQUIERDA: PADRÓN DE CLIENTES */}
        <aside className="lg:col-span-4 bg-slate-900/90 border border-slate-800 rounded-3xl p-4 space-y-3.5 shadow-xl lg:sticky lg:top-6">
          <div className="flex items-center justify-between gap-2">
            <h1 className="text-base font-extrabold text-white flex items-center gap-2">
              <Coins className="w-5 h-5 text-amber-400" /> Moneda Zeta
            </h1>
            <button
              type="button"
              onClick={() => setMostrarModalAlta(true)}
              className="inline-flex items-center gap-1 bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-extrabold px-3 py-1.5 rounded-xl cursor-pointer transition-colors"
            >
              <UserPlus className="w-3.5 h-3.5" /> Nuevo
            </button>
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Buscar cliente, tel o ID..."
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-sm text-white focus:outline-none focus:border-amber-500"
            />
          </div>

          <div className="grid grid-cols-3 gap-1.5 text-[11px]">
            <button
              type="button"
              onClick={() => setFiltroAlerta('todos')}
              className={`py-1.5 px-2 rounded-lg font-bold border transition-colors cursor-pointer ${
                filtroAlerta === 'todos'
                  ? 'bg-amber-500 text-slate-950 border-amber-400'
                  : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-white'
              }`}
            >
              Todos ({listaClientes.length})
            </button>
            <button
              type="button"
              onClick={() => setFiltroAlerta('por_vencer')}
              className={`py-1.5 px-2 rounded-lg font-bold border transition-colors cursor-pointer ${
                filtroAlerta === 'por_vencer'
                  ? 'bg-rose-500 text-white border-rose-400'
                  : 'bg-slate-950 text-rose-300 border-slate-800 hover:border-rose-500/40'
              }`}
            >
              Vencen ({conteoAlertas.porVencer})
            </button>
            <button
              type="button"
              onClick={() => setFiltroAlerta('canjeables')}
              className={`py-1.5 px-2 rounded-lg font-bold border transition-colors cursor-pointer ${
                filtroAlerta === 'canjeables'
                  ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                  : 'bg-slate-950 text-emerald-300 border-slate-800 hover:border-emerald-500/40'
              }`}
            >
              Canje ({conteoAlertas.canjeables})
            </button>
          </div>

          <div className="max-h-[calc(100vh-250px)] overflow-y-auto space-y-2 pr-1">
            {clientesFiltrados.length > 0 ? (
              clientesFiltrados.map((c: any) => {
                const seleccionado = clienteActivo?.id === c.id;
                const st = obtenerEstadoZetaCliente(c);
                return (
                  <div
                    key={c.id}
                    onClick={() => {
                      setClienteSeleccionadoId(c.id);
                      setBeneficioAplicadoId('');
                      setPuntosACanjearInput('0');
                    }}
                    className={`p-3 rounded-2xl border transition-all cursor-pointer flex items-center justify-between gap-2 ${
                      seleccionado
                        ? 'bg-amber-500/15 border-amber-500/60'
                        : 'bg-slate-950/70 border-slate-800/80 hover:border-slate-700'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="font-bold text-sm text-white truncate">
                          {c.nombre}
                        </span>
                        {st.porVencer && (
                          <span className="bg-rose-500/20 text-rose-300 text-[9px] px-1.5 py-0.5 rounded font-bold shrink-0">
                            Vence
                          </span>
                        )}
                        {!st.porVencer && st.listoParaCanjear && (
                          <span className="bg-emerald-500/20 text-emerald-300 text-[9px] px-1.5 py-0.5 rounded font-bold shrink-0">
                            Canje
                          </span>
                        )}
                      </div>
                      <span className="text-xs text-slate-400 block truncate">
                        {c.telefono || 'Sin teléfono'}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="font-mono font-extrabold text-sm text-amber-400">
                        {st.saldo.toLocaleString('es-AR')}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          abrirEdicionCliente(c);
                        }}
                        className="p-1 text-slate-500 hover:text-amber-400 cursor-pointer"
                        title="Editar cliente"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleEliminarCliente(c);
                        }}
                        className="p-1 text-slate-500 hover:text-rose-400 cursor-pointer"
                        title="Eliminar cliente"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="text-center py-10 text-xs text-slate-500">
                No se encontraron clientes.
              </div>
            )}
          </div>
        </aside>

        {/* COLUMNA DERECHA: FICHA + PESTAÑAS */}
        <main className="lg:col-span-8 space-y-5">
          {/* FICHA RESUMEN DEL CLIENTE */}
          <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xl">
            <div className="space-y-1">
              <span className="text-[11px] uppercase tracking-wider font-bold text-slate-400">
                Cliente seleccionado
              </span>
              <h2 className="text-2xl font-extrabold text-white">
                {clienteActivo?.nombre || 'Elegí un cliente'}
              </h2>
              <p className="text-xs text-slate-400">
                {clienteActivo?.telefono || 'Sin teléfono'} ·{' '}
                {clienteActivo?.direccion || 'Sin dirección'} · Próx. vto.:{' '}
                <strong className="text-slate-200">
                  {formatearFechaCorta(estadoClienteActivo.proximoVencimiento)}
                </strong>
                {estadoClienteActivo.diasParaVencer !== null &&
                  ` (${estadoClienteActivo.diasParaVencer}d)`}
              </p>
            </div>

            <div className="bg-amber-500/10 border border-amber-500/30 rounded-2xl px-5 py-3 text-right shrink-0">
              <span className="text-[11px] font-bold text-amber-300 block">
                Saldo disponible
              </span>
              <span className="text-3xl font-black font-mono text-amber-400 block leading-tight">
                {saldoActivo.toLocaleString('es-AR')} MZ
              </span>
              <span className="text-xs text-slate-300">
                ≈ ${saldoActivo.toLocaleString('es-AR')} ARS
              </span>
            </div>
          </div>

          {/* NAVEGACIÓN POR PESTAÑAS */}
          <div className="bg-slate-900/90 border border-slate-800 p-1.5 rounded-2xl grid grid-cols-3 gap-1.5 text-xs">
            <button
              type="button"
              onClick={() => setPestanaActiva('operar')}
              className={`py-2.5 px-3 rounded-xl font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                pestanaActiva === 'operar'
                  ? 'bg-amber-500 text-slate-950 shadow'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Coins className="w-4 h-4" /> Operar
            </button>
            <button
              type="button"
              onClick={() => setPestanaActiva('beneficios')}
              className={`py-2.5 px-3 rounded-xl font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                pestanaActiva === 'beneficios'
                  ? 'bg-amber-500 text-slate-950 shadow'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Gift className="w-4 h-4" /> Beneficios y WhatsApp
            </button>
            <button
              type="button"
              onClick={() => setPestanaActiva('reportes')}
              className={`py-2.5 px-3 rounded-xl font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                pestanaActiva === 'reportes'
                  ? 'bg-amber-500 text-slate-950 shadow'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <FileSpreadsheet className="w-4 h-4" /> Historial y Reporte
            </button>
          </div>

          {/* PESTAÑA 1: OPERAR (ACREDITAR / CANJEAR) */}
          {pestanaActiva === 'operar' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {/* ACREDITAR PUNTOS */}
              <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-5 space-y-4 shadow-xl">
                <h3 className="text-base font-bold text-emerald-400 flex items-center gap-2">
                  <PlusCircle className="w-5 h-5" /> Sumar puntos
                </h3>
                <div className="space-y-3 text-xs">
                  <div>
                    <label className="block text-slate-400 mb-1">
                      Monto de compra ($ ARS)
                    </label>
                    <input
                      type="number"
                      min={0}
                      placeholder="Ej: 15000"
                      value={montoCompra}
                      onChange={(e) => setMontoCompra(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-white font-mono text-sm focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-slate-400 mb-1">Pago</label>
                      <select
                        value={esPagoEfectivo ? 'efectivo' : 'base'}
                        onChange={(e) =>
                          setEsPagoEfectivo(e.target.value === 'efectivo')
                        }
                        className="w-full px-3 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-white focus:outline-none focus:border-emerald-500"
                      >
                        <option value="efectivo">Efectivo ($1.000 = 10)</option>
                        <option value="base">Base ($1.500 = 10)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-slate-400 mb-1">Rubro</label>
                      <select
                        value={nivelCashback}
                        onChange={(e) =>
                          setNivelCashback(e.target.value as NivelCashbackZeta)
                        }
                        className="w-full px-3 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-white focus:outline-none focus:border-emerald-500"
                      >
                        <option value="basico">Corralón (1x)</option>
                        <option value="intermedio">Ferretería (1.25x)</option>
                        <option value="alto_margen">Pintura (1.5x)</option>
                      </select>
                    </div>
                  </div>
                  <div className="bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 flex items-center justify-between">
                    <span className="text-slate-400">Se acreditarán:</span>
                    <span className="font-mono font-extrabold text-base text-emerald-400">
                      +{puntosEstimados.toLocaleString('es-AR')} MZ
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleConfirmarAcreditacion}
                    disabled={!clienteActivo || puntosEstimados <= 0 || guardando}
                    className="w-full bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white font-extrabold py-3 rounded-xl transition-colors cursor-pointer"
                  >
                    Confirmar acreditación
                  </button>
                </div>
              </div>

              {/* CANJEAR PUNTOS */}
              <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-5 space-y-4 shadow-xl">
                <h3 className="text-base font-bold text-amber-400 flex items-center gap-2">
                  <ArrowDownCircle className="w-5 h-5" /> Canjear en ticket
                </h3>
                <div className="space-y-3 text-xs">
                  <div>
                    <label className="block text-slate-400 mb-1">
                      Total del ticket ($ ARS)
                    </label>
                    <input
                      type="number"
                      min={0}
                      placeholder="Ej: 10000"
                      value={totalTicketCanje}
                      onChange={(e) => {
                        setTotalTicketCanje(e.target.value);
                        setBeneficioAplicadoId('');
                      }}
                      className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-white font-mono text-sm focus:outline-none focus:border-amber-500"
                    />
                  </div>

                  {/* ATAJOS RÁPIDOS DE BENEFICIOS DISPONIBLES */}
                  {ticketNum > 0 && beneficiosDisponibles.length > 0 && (
                    <div className="space-y-1.5">
                      <span className="text-[11px] text-emerald-400 font-semibold flex items-center gap-1">
                        <Sparkles className="w-3.5 h-3.5" /> Beneficios listos para este ticket:
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {beneficiosDisponibles.map(
                          ({ beneficio, descuentoCalculado }) => {
                            const activo = beneficioAplicadoId === beneficio.id;
                            return (
                              <button
                                key={beneficio.id}
                                type="button"
                                onClick={() => {
                                  if (activo) {
                                    setBeneficioAplicadoId('');
                                    setPuntosACanjearInput('0');
                                  } else {
                                    setBeneficioAplicadoId(beneficio.id);
                                    setPuntosACanjearInput(
                                      String(descuentoCalculado)
                                    );
                                  }
                                }}
                                className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold cursor-pointer transition-colors ${
                                  activo
                                    ? 'bg-amber-500 text-slate-950 border-amber-400'
                                    : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30 hover:bg-emerald-500/25'
                                }`}
                              >
                                {beneficio.nombre} (-$
                                {descuentoCalculado.toLocaleString('es-AR')})
                              </button>
                            );
                          }
                        )}
                      </div>
                    </div>
                  )}

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-slate-400">Puntos a canjear</label>
                      <button
                        type="button"
                        onClick={() => {
                          setBeneficioAplicadoId('');
                          setPuntosACanjearInput(String(maximoCanjeable));
                        }}
                        className="text-amber-400 hover:underline font-bold cursor-pointer"
                      >
                        Usar máximo ({maximoCanjeable.toLocaleString('es-AR')})
                      </button>
                    </div>
                    <input
                      type="number"
                      min={0}
                      max={maximoCanjeable}
                      value={puntosACanjearInput}
                      onChange={(e) => {
                        setBeneficioAplicadoId('');
                        setPuntosACanjearInput(e.target.value);
                      }}
                      className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-white font-mono text-sm focus:outline-none focus:border-amber-500"
                    />
                  </div>

                  <div className="bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 flex items-center justify-between">
                    <span className="text-slate-400">
                      Descuento (tope 25%: $
                      {maximoPermitidoTicket.toLocaleString('es-AR')})
                    </span>
                    <span className="font-mono font-extrabold text-base text-amber-400">
                      -${puntosEfectivosCanje.toLocaleString('es-AR')}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={handleAplicarCanje}
                    disabled={
                      !clienteActivo || puntosEfectivosCanje <= 0 || guardando
                    }
                    className="w-full bg-amber-500 hover:bg-amber-600 disabled:opacity-40 text-slate-950 font-extrabold py-3 rounded-xl transition-colors cursor-pointer"
                  >
                    Aplicar canje
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* PESTAÑA 2: BENEFICIOS Y WHATSAPP */}
          {pestanaActiva === 'beneficios' && (
            <div className="space-y-5">
              {/* CATÁLOGO CON PROGRESO */}
              <section className="bg-slate-900/90 border border-slate-800 rounded-3xl p-5 space-y-4 shadow-xl">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-amber-400 flex items-center gap-2">
                      <Gift className="w-4 h-4" /> Catálogo de Beneficios
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      Progreso de {clienteActivo?.nombre || 'este cliente'} (
                      {saldoActivo.toLocaleString('es-AR')} MZ) · Ticket evaluado: $
                      {ticketNum.toLocaleString('es-AR')}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                  {beneficiosEvaluados.map(
                    ({
                      beneficio,
                      disponible,
                      motivoBloqueo,
                      descuentoCalculado,
                    }) => {
                      const progreso = Math.min(
                        100,
                        Math.round(
                          (saldoActivo / Math.max(1, beneficio.mzRequeridas)) * 100
                        )
                      );
                      return (
                        <div
                          key={beneficio.id}
                          className={`rounded-2xl p-4 border flex flex-col justify-between gap-3 ${
                            disponible
                              ? 'bg-slate-950 border-emerald-500/40'
                              : 'bg-slate-950/60 border-slate-800'
                          }`}
                        >
                          <div className="space-y-1.5">
                            <div className="flex items-start justify-between gap-2">
                              <span className="font-bold text-white">
                                {beneficio.nombre}
                              </span>
                              {disponible ? (
                                <span className="inline-flex items-center gap-1 bg-emerald-500/20 text-emerald-300 text-[10px] font-bold px-2 py-0.5 rounded shrink-0">
                                  <CheckCircle2 className="w-3 h-3" /> Disponible
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 bg-slate-800 text-slate-400 text-[10px] px-2 py-0.5 rounded shrink-0">
                                  <Lock className="w-3 h-3" /> {motivoBloqueo}
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-slate-400">
                              {beneficio.descripcion}
                            </p>
                          </div>

                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between text-[11px] font-mono">
                              <span className="text-amber-400">
                                {Math.min(
                                  saldoActivo,
                                  beneficio.mzRequeridas
                                ).toLocaleString('es-AR')}{' '}
                                / {beneficio.mzRequeridas.toLocaleString('es-AR')}{' '}
                                MZ
                              </span>
                              <span className="text-slate-400">
                                Mín. ${beneficio.ticketMinimo.toLocaleString('es-AR')}
                                {BENEFICIOS_MONEDA_ZETA.find(
                                  (b) => b.id === beneficio.id
                                )?.soloEfectivo
                                  ? ' · Efectivo'
                                  : ''}
                              </span>
                            </div>
                            <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                              <div
                                className={`h-full rounded-full transition-all ${
                                  disponible ? 'bg-emerald-400' : 'bg-amber-500/80'
                                }`}
                                style={{ width: `${progreso}%` }}
                              />
                            </div>
                          </div>

                          {disponible && (
                            <button
                              type="button"
                              onClick={() => {
                                setBeneficioAplicadoId(beneficio.id);
                                setPuntosACanjearInput(String(descuentoCalculado));
                                setPestanaActiva('operar');
                              }}
                              className="w-full bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold py-2 rounded-xl cursor-pointer text-[11px]"
                            >
                              Ir a canjear (-$
                              {descuentoCalculado.toLocaleString('es-AR')})
                            </button>
                          )}
                        </div>
                      );
                    }
                  )}
                </div>
              </section>

              {/* WHATSAPP */}
              {clienteActivo && (
                <section className="bg-slate-900/90 border border-emerald-500/25 rounded-3xl p-5 space-y-3 shadow-xl">
                  <h3 className="text-sm font-bold text-emerald-400 flex items-center gap-2">
                    <MessageCircle className="w-4 h-4" /> Avisos por WhatsApp
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                    <div className="bg-slate-950 border border-slate-800 rounded-2xl p-3.5 space-y-2.5">
                      <span className="font-bold text-rose-300 flex items-center gap-1.5">
                        <Clock className="w-4 h-4" /> Puntos por vencer
                      </span>
                      <p className="text-[11px] text-slate-400 leading-relaxed">
                        {mensajeWhatsAppVencimiento}
                      </p>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => abrirWhatsApp(mensajeWhatsAppVencimiento)}
                          className="flex-1 bg-emerald-600 hover:bg-emerald-500 text-white font-bold py-2 rounded-xl cursor-pointer flex items-center justify-center gap-1.5"
                        >
                          <MessageCircle className="w-3.5 h-3.5" /> Enviar
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            copiarTexto(mensajeWhatsAppVencimiento, 'vencimiento')
                          }
                          className="px-3 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl cursor-pointer"
                          title="Copiar"
                        >
                          {copiadoTipo === 'vencimiento' ? (
                            <Check className="w-4 h-4 text-emerald-400" />
                          ) : (
                            <Copy className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                    </div>

                    <div className="bg-slate-950 border border-slate-800 rounded-2xl p-3.5 space-y-2.5">
                      <span className="font-bold text-amber-300 flex items-center gap-1.5">
                        <Gift className="w-4 h-4" /> Saldo listo para canjear
                      </span>
                      <p className="text-[11px] text-slate-400 leading-relaxed">
                        {mensajeWhatsAppCanje}
                      </p>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => abrirWhatsApp(mensajeWhatsAppCanje)}
                          className="flex-1 bg-amber-500 hover:bg-amber-600 text-slate-950 font-extrabold py-2 rounded-xl cursor-pointer flex items-center justify-center gap-1.5"
                        >
                          <MessageCircle className="w-3.5 h-3.5" /> Enviar
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            copiarTexto(mensajeWhatsAppCanje, 'canje')
                          }
                          className="px-3 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl cursor-pointer"
                          title="Copiar"
                        >
                          {copiadoTipo === 'canje' ? (
                            <Check className="w-4 h-4 text-emerald-400" />
                          ) : (
                            <Copy className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                </section>
              )}
            </div>
          )}

          {/* PESTAÑA 3: HISTORIAL Y REPORTE */}
          {pestanaActiva === 'reportes' && (
            <div className="space-y-5">
              <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-5 space-y-3 shadow-xl">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-white flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-amber-400" /> Movimientos
                    de {clienteActivo?.nombre || 'cliente'}
                  </h3>
                  <span className="text-xs text-slate-400">
                    Vigencia: {CONFIG_MONEDA_ZETA.diasVigencia} días
                  </span>
                </div>

                {movimientosClienteActivo.length > 0 ? (
                  <div className="divide-y divide-slate-800 max-h-60 overflow-y-auto">
                    {movimientosClienteActivo.map((m: any, idx: number) => {
                      const esPositivo = Number(m.puntos || 0) >= 0;
                      return (
                        <div
                          key={m.id || idx}
                          className="py-2.5 flex items-center justify-between text-xs gap-3"
                        >
                          <div>
                            <span className="text-white font-medium block">
                              {m.referencia ||
                                m.descripcion ||
                                'Movimiento Moneda Zeta'}
                            </span>
                            <span className="text-[11px] text-slate-400">
                              {formatearFechaCorta(m.fecha)}
                              {m.venceEn
                                ? ` · Vence: ${formatearFechaCorta(m.venceEn)}`
                                : ''}
                            </span>
                          </div>
                          <span
                            className={`font-mono font-extrabold text-sm ${
                              esPositivo ? 'text-emerald-400' : 'text-amber-400'
                            }`}
                          >
                            {esPositivo ? '+' : ''}
                            {Number(m.puntos || 0).toLocaleString('es-AR')} MZ
                          </span>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-xs text-slate-500 py-3">
                    Sin movimientos registrados para este cliente.
                  </p>
                )}
              </div>

              <ReporteMovimientosZetaSection />
            </div>
          )}
        </main>
      </div>

      {/* MODAL ALTA RÁPIDA DE CLIENTE */}
      {mostrarModalAlta && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 w-full max-w-md rounded-2xl p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <UserPlus className="w-4 h-4 text-amber-400" /> Nuevo Cliente
              </h3>
              <button
                type="button"
                onClick={() => setMostrarModalAlta(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleAgregarCliente} className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-400 mb-1">Nombre y apellido</label>
                <input
                  type="text"
                  required
                  value={nuevoNombre}
                  onChange={(e) => setNuevoNombre(e.target.value)}
                  className="w-full px-3 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-white focus:outline-none focus:border-amber-500"
                />
              </div>
              <div>
                <label className="block text-slate-400 mb-1">Teléfono</label>
                <input
                  type="text"
                  value={nuevoTelefono}
                  onChange={(e) => setNuevoTelefono(e.target.value)}
                  className="w-full px-3 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-white focus:outline-none focus:border-amber-500"
                />
              </div>
              <div>
                <label className="block text-slate-400 mb-1">Dirección</label>
                <input
                  type="text"
                  value={nuevaDireccion}
                  onChange={(e) => setNuevaDireccion(e.target.value)}
                  className="w-full px-3 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-white focus:outline-none focus:border-amber-500"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setMostrarModalAlta(false)}
                  className="px-4 py-2 bg-slate-800 text-slate-300 rounded-xl font-bold cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={!nuevoNombre.trim() || guardando}
                  className="px-4 py-2 bg-amber-500 hover:bg-amber-600 text-slate-950 rounded-xl font-extrabold cursor-pointer disabled:opacity-40"
                >
                  Guardar cliente
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL EDICIÓN RÁPIDA DE CLIENTE */}
      {editandoCliente && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 w-full max-w-md rounded-2xl p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-base font-bold text-white">Editar Cliente</h3>
              <button
                type="button"
                onClick={() => setEditandoCliente(null)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form
              onSubmit={handleGuardarEdicionCliente}
              className="space-y-3 text-xs"
            >
              <div>
                <label className="block text-slate-400 mb-1">Nombre</label>
                <input
                  type="text"
                  required
                  value={editNombre}
                  onChange={(e) => setEditNombre(e.target.value)}
                  className="w-full px-3 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-white"
                />
              </div>
              <div>
                <label className="block text-slate-400 mb-1">Teléfono</label>
                <input
                  type="text"
                  value={editTelefono}
                  onChange={(e) => setEditTelefono(e.target.value)}
                  className="w-full px-3 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-white"
                />
              </div>
              <div>
                <label className="block text-slate-400 mb-1">Dirección</label>
                <input
                  type="text"
                  value={editDireccion}
                  onChange={(e) => setEditDireccion(e.target.value)}
                  className="w-full px-3 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-white"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditandoCliente(null)}
                  className="px-4 py-2 bg-slate-800 text-slate-300 rounded-xl font-bold cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={guardando}
                  className="px-4 py-2 bg-amber-500 text-slate-950 rounded-xl font-bold cursor-pointer"
                >
                  Guardar cambios
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
