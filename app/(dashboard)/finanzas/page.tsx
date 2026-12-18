'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useInventario } from '@/context/InventarioContext';
import { ProveedoresProvider, useProveedores } from '@/context/ProveedoresContext';
import {
  TrendingUp,
  AlertTriangle,
  Award,
  ArrowUpRight,
  PackageCheck,
  Calculator,
  Trash2,
  Receipt,
  Building2,
  FileSpreadsheet,
  Calendar,
  RotateCcw,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';

function obtenerFechaISO(registro: any): Date | null {
  const raw =
    registro?.creado_en ||
    registro?.fecha ||
    registro?.created_at ||
    registro?.timestamp ||
    registro?.fechaCreacion;
  if (!raw) return null;
  const parsed = new Date(raw);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function obtenerClaveMes(registro: any): string | null {
  const fecha = obtenerFechaISO(registro);
  if (!fecha) return null;
  const y = fecha.getFullYear();
  const m = String(fecha.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

function FinanzasContent() {
  const { productos, pedidos, gastosFijos, setGastosFijos } = useInventario();
  const { proveedores } = useProveedores();

  const [mounted, setMounted] = useState(false);
  const [editandoGastos, setEditandoGastos] = useState(false);

  // Filtro de período: por defecto el mes en curso (ej. 2026-12)
  const mesActualDefault = useMemo(() => {
    const hoy = new Date();
    return `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}`;
  }, []);

  const [modoFiltro, setModoFiltro] = useState<'mes' | 'rango' | 'todo'>('mes');
  const [mesSeleccionado, setMesSeleccionado] = useState<string>(mesActualDefault);
  const [fechaDesde, setFechaDesde] = useState<string>(`${mesActualDefault}-01`);
  const [fechaHasta, setFechaHasta] = useState<string>(() =>
    new Date().toISOString().slice(0, 10)
  );

  const [gastosFijosBase, setGastosFijosBase] = useState<number>(() => {
    return Number(gastosFijos) > 5000000 ? Number(gastosFijos) : 8150000;
  });
  const [tempGastosFijos, setTempGastosFijos] = useState(gastosFijosBase);

  const [gastosOperativos, setGastosOperativos] = useState<any[]>(() => {
    if (typeof window !== 'undefined') {
      const guardados = localStorage.getItem('zeta_gastos_operativos');
      return guardados ? JSON.parse(guardados) : [];
    }
    return [];
  });

  const [adelantosFijos, setAdelantosFijos] = useState<any[]>(() => {
    if (typeof window !== 'undefined') {
      const guardados = localStorage.getItem('zeta_adelantos_fijos');
      return guardados ? JSON.parse(guardados) : [];
    }
    return [];
  });

  const [movimientosCaja, setMovimientosCaja] = useState<any[]>([]);
  const [seccionRegistro, setSeccionRegistro] = useState<'operativo' | 'fijo'>(
    'operativo'
  );

  // Formulario Operativo / Restock
  const [tipoGastoOp, setTipoGastoOp] = useState<'operativo' | 'restock'>(
    'operativo'
  );
  const [categoriaOp, setCategoriaOp] = useState('Gasoil / Combustible');
  const [montoOp, setMontoOp] = useState<number>(0);
  const [descOp, setDescOp] = useState('');

  // Formulario Pagos / Adelantos Fijos
  const [categoriaFijo, setCategoriaFijo] = useState('Pago Alquiler del Mes');
  const [montoFijo, setMontoFijo] = useState<number>(0);
  const [descFijo, setDescFijo] = useState('');

  const cargarMovimientosCajaDiaria = useCallback(async () => {
    try {
      const { data: cajaRows, error: errCaja } = await supabase
        .from('caja_movimientos')
        .select('*');

      if (!errCaja && cajaRows && cajaRows.length > 0) {
        const egresosSupabase = cajaRows.filter(
          (m: any) => m.tipo?.toLowerCase() === 'egreso' || Number(m.monto) < 0
        );
        if (egresosSupabase.length > 0) {
          setMovimientosCaja(egresosSupabase);
          return;
        }
      }

      const { data: appData } = await supabase
        .from('app_data')
        .select('id, payload');

      if (appData) {
        let extraidos: any[] = [];
        appData.forEach((row: { id?: string; payload?: any }) => {
          if (Array.isArray(row.payload)) {
            const matches = row.payload.filter(
              (m: any) =>
                m.tipo?.toLowerCase() === 'egreso' ||
                row.id?.toLowerCase().includes('caja')
            );
            extraidos = [...extraidos, ...matches];
          }
        });
        if (extraidos.length > 0) {
          setMovimientosCaja(extraidos);
          return;
        }
      }

      if (typeof window !== 'undefined') {
        const keys = Object.keys(localStorage);
        let encontrados: any[] = [];
        keys.forEach((k) => {
          if (
            k.toLowerCase().includes('caja') ||
            k.toLowerCase().includes('movimiento')
          ) {
            try {
              const parsed = JSON.parse(localStorage.getItem(k) || '[]');
              if (Array.isArray(parsed)) {
                const egresos = parsed.filter(
                  (m: any) =>
                    m.tipo?.toLowerCase() === 'egreso' || Number(m.monto) < 0
                );
                encontrados = [...encontrados, ...egresos];
              }
            } catch {
              // Ignorar entradas no JSON
            }
          }
        });
        if (encontrados.length > 0) {
          setMovimientosCaja(encontrados);
        }
      }
    } catch (err) {
      console.error('Error al cargar caja diaria:', err);
    }
  }, []);

  useEffect(() => {
    setMounted(true);
    cargarMovimientosCajaDiaria();
  }, [cargarMovimientosCajaDiaria]);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      localStorage.setItem(
        'zeta_gastos_operativos',
        JSON.stringify(gastosOperativos)
      );
    }
  }, [gastosOperativos]);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      localStorage.setItem(
        'zeta_adelantos_fijos',
        JSON.stringify(adelantosFijos)
      );
    }
  }, [adelantosFijos]);

  const estaEnPeriodo = useCallback(
    (registro: any): boolean => {
      if (modoFiltro === 'todo') return true;

      const fecha = obtenerFechaISO(registro);
      if (!fecha) return modoFiltro === 'mes' && mesSeleccionado === mesActualDefault;

      if (modoFiltro === 'mes') {
        const clave = `${fecha.getFullYear()}-${String(
          fecha.getMonth() + 1
        ).padStart(2, '0')}`;
        return clave === mesSeleccionado;
      }

      const isoDia = fecha.toISOString().slice(0, 10);
      if (fechaDesde && isoDia < fechaDesde) return false;
      if (fechaHasta && isoDia > fechaHasta) return false;
      return true;
    },
    [modoFiltro, mesSeleccionado, mesActualDefault, fechaDesde, fechaHasta]
  );

  // Meses disponibles en pedidos/movimientos para selector rápido
  const mesesDisponibles = useMemo(() => {
    const setMeses = new Set<string>([mesActualDefault]);
    [...pedidos, ...gastosOperativos, ...adelantosFijos, ...movimientosCaja].forEach(
      (r) => {
        const clave = obtenerClaveMes(r);
        if (clave) setMeses.add(clave);
      }
    );
    return Array.from(setMeses).sort((a, b) => b.localeCompare(a));
  }, [
    pedidos,
    gastosOperativos,
    adelantosFijos,
    movimientosCaja,
    mesActualDefault,
  ]);

  const pedidosFiltrados = useMemo(
    () => pedidos.filter((p: any) => estaEnPeriodo(p)),
    [pedidos, estaEnPeriodo]
  );
  const gastosOperativosFiltrados = useMemo(
    () => gastosOperativos.filter((g: any) => estaEnPeriodo(g)),
    [gastosOperativos, estaEnPeriodo]
  );
  const adelantosFijosFiltrados = useMemo(
    () => adelantosFijos.filter((a: any) => estaEnPeriodo(a)),
    [adelantosFijos, estaEnPeriodo]
  );
  const movimientosCajaFiltrados = useMemo(
    () => movimientosCaja.filter((m: any) => estaEnPeriodo(m)),
    [movimientosCaja, estaEnPeriodo]
  );

  const registrarGastoOperativo = (e: React.FormEvent) => {
    e.preventDefault();
    if (montoOp <= 0 || !descOp.trim()) {
      alert('Por favor, completa el monto y la descripción.');
      return;
    }

    const fechaBase =
      modoFiltro === 'mes' && mesSeleccionado !== mesActualDefault
        ? `${mesSeleccionado}-15T12:00:00.000Z`
        : new Date().toISOString();

    const nuevoGasto = {
      id: Date.now().toString(),
      tipo: tipoGastoOp,
      categoria: categoriaOp,
      monto: Number(montoOp),
      descripcion: descOp.trim(),
      creado_en: fechaBase,
    };

    setGastosOperativos([nuevoGasto, ...gastosOperativos]);
    setMontoOp(0);
    setDescOp('');
    alert('¡Gasto operativo registrado con éxito!');
  };

  const registrarAdelantoFijo = (e: React.FormEvent) => {
    e.preventDefault();
    if (montoFijo <= 0 || !descFijo.trim()) {
      alert('Por favor, completa el monto y el detalle.');
      return;
    }

    const fechaBase =
      modoFiltro === 'mes' && mesSeleccionado !== mesActualDefault
        ? `${mesSeleccionado}-15T12:00:00.000Z`
        : new Date().toISOString();

    const nuevoPagoFijo = {
      id: Date.now().toString(),
      tipo: 'pago_fijo',
      categoria: categoriaFijo,
      monto: Number(montoFijo),
      descripcion: descFijo.trim(),
      creado_en: fechaBase,
    };

    setAdelantosFijos([nuevoPagoFijo, ...adelantosFijos]);
    setMontoFijo(0);
    setDescFijo('');
    alert('¡Pago / Adelanto fijo registrado con éxito!');
  };

  const eliminarRegistro = (id: string, esFijo: boolean) => {
    if (!confirm('¿Estás seguro de eliminar este registro?')) return;
    if (esFijo) {
      setAdelantosFijos(adelantosFijos.filter((a) => a.id !== id));
    } else {
      setGastosOperativos(gastosOperativos.filter((g) => g.id !== id));
    }
  };

  const exportarExcelHistorico = () => {
    const filasCSV = [['Tipo', 'Categoría', 'Descripción', 'Monto', 'Fecha']];

    adelantosFijosFiltrados.forEach((a) => {
      filasCSV.push([
        'Adelanto/Pago Fijo',
        a.categoria,
        a.descripcion,
        a.monto,
        (obtenerFechaISO(a) || new Date()).toLocaleDateString('es-AR'),
      ]);
    });

    gastosOperativosFiltrados.forEach((g) => {
      filasCSV.push([
        g.tipo === 'restock' ? 'Re-stock' : 'Gasto Operativo',
        g.categoria,
        g.descripcion,
        g.monto,
        (obtenerFechaISO(g) || new Date()).toLocaleDateString('es-AR'),
      ]);
    });

    movimientosCajaFiltrados.forEach((m) => {
      filasCSV.push([
        'Egreso Caja Diaria',
        m.categoria || m.medio_pago || 'Caja',
        m.descripcion || m.concepto || '',
        Math.abs(Number(m.monto || 0)),
        (obtenerFechaISO(m) || new Date()).toLocaleDateString('es-AR'),
      ]);
    });

    const contenidoCSV = filasCSV.map((e) => e.join(';')).join('\n');
    const blob = new Blob(['\ufeff' + contenidoCSV], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const sufijo =
      modoFiltro === 'mes'
        ? mesSeleccionado
        : modoFiltro === 'rango'
        ? `${fechaDesde}_${fechaHasta}`
        : 'historico';
    link.setAttribute('href', url);
    link.setAttribute('download', `historico_financiero_${sufijo}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  if (!mounted) {
    return null;
  }

  // 1. Facturación del período seleccionado
  const ventasValidas = pedidosFiltrados.filter(
    (p: any) => p.estado !== 'Cancelado'
  );
  const facturacionTotal = ventasValidas.reduce(
    (acc: number, p: any) => acc + Number(p.total || 0),
    0
  );

  // 2. Costos Variables / Mercadería Vendida
  let costoTotalVendido = 0;
  ventasValidas.forEach((pedido: any) => {
    if (pedido.items && Array.isArray(pedido.items)) {
      pedido.items.forEach((item: any) => {
        let costoUnitario = 0;
        for (const prov of proveedores) {
          if (prov.productosOfrecidos) {
            const articuloProv = prov.productosOfrecidos.find(
              (ap: any) =>
                ap.codigoProducto === item.codigo ||
                ap.nombreProducto?.toLowerCase() === item.nombre?.toLowerCase()
            );
            if (articuloProv && articuloProv.precioUnitarioActual) {
              costoUnitario = articuloProv.precioUnitarioActual;
              break;
            }
          }
        }
        if (costoUnitario === 0) {
          costoUnitario = (item.precioUnitario || 0) * 0.7;
        }
        costoTotalVendido += costoUnitario * (item.cantidad || 0);
      });
    }
  });

  const totalRestockOperativo = gastosOperativosFiltrados
    .filter((g) => g.tipo === 'restock')
    .reduce((acc, g) => acc + Number(g.monto || 0), 0);

  const costoVariablesTotales = costoTotalVendido + totalRestockOperativo;

  // 3. Gastos Operativos Diarios
  const manualOpTotal = gastosOperativosFiltrados
    .filter((g) => g.tipo === 'operativo')
    .reduce((acc, g) => acc + Number(g.monto || 0), 0);

  const cajaOpTotal = movimientosCajaFiltrados.reduce(
    (acc, m) => acc + Math.abs(Number(m.monto || 0)),
    0
  );

  const totalGastosOperativosDiarios = manualOpTotal + cajaOpTotal;

  // 4. Adelantos del período
  const totalAdelantosMes = adelantosFijosFiltrados.reduce(
    (acc, a) => acc + Number(a.monto || 0),
    0
  );
  const gastosFijosNetos = Math.max(
    0,
    Number(gastosFijosBase) - totalAdelantosMes
  );

  // 5. Márgenes y Utilidad
  const margenBruto = facturacionTotal - costoVariablesTotales;
  const egresosTotalesMes = gastosFijosNetos + totalGastosOperativosDiarios;
  const utilidadNeta = margenBruto - egresosTotalesMes;

  const porcentajeGastosCubiertos =
    egresosTotalesMes > 0
      ? Math.min(100, (margenBruto / egresosTotalesMes) * 100)
      : 100;
  const gastosCubiertos = margenBruto >= egresosTotalesMes;

  const productosCriticos = productos.filter(
    (p: any) => Number(p.stockActual) <= Number(p.stockMinimo)
  );

  const guardarGastosFijos = (e: React.FormEvent) => {
    e.preventDefault();
    setGastosFijosBase(Number(tempGastosFijos));
    setGastosFijos(Number(tempGastosFijos));
    setEditandoGastos(false);
  };

  const etiquetaPeriodo =
    modoFiltro === 'mes'
      ? `Mes: ${mesSeleccionado}`
      : modoFiltro === 'rango'
      ? `Del ${fechaDesde} al ${fechaHasta}`
      : 'Histórico completo';

  return (
    <div className="space-y-8 pb-12 text-slate-100 p-6 sm:p-10 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-slate-800 pb-6">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-3 text-white">
            <TrendingUp className="w-8 h-8 text-amber-500" />
            Finanzas, Operatividad y Previsibilidad
          </h1>
          <p className="text-slate-400 mt-1 text-xs sm:text-sm">
            Control por período ({etiquetaPeriodo}) · Caja diaria, pagos fijos y
            reposición.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={exportarExcelHistorico}
            className="bg-emerald-600 hover:bg-emerald-500 text-slate-950 px-4 py-2.5 rounded-xl text-xs font-extrabold flex items-center gap-2 transition cursor-pointer shadow-lg"
          >
            <FileSpreadsheet className="w-4 h-4" />
            Exportar Período (CSV)
          </button>

          <button
            onClick={() => setEditandoGastos(!editandoGastos)}
            className="bg-slate-900 border border-slate-800 hover:border-amber-500/50 px-4 py-2.5 rounded-xl text-xs font-semibold text-slate-200 flex items-center gap-2 transition cursor-pointer shadow-lg"
          >
            <Calculator className="w-4 h-4 text-amber-500" />
            Fijos Base (${Number(gastosFijosBase).toLocaleString('es-AR')})
          </button>
        </div>
      </div>

      {/* BARRA DE FILTRO POR MES / FECHAS */}
      <div className="bg-slate-900 border border-slate-800 p-4 rounded-2xl shadow-lg flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold text-slate-300 flex items-center gap-1.5 mr-2">
            <Calendar className="w-4 h-4 text-amber-500" />
            Período:
          </span>

          <button
            type="button"
            onClick={() => setModoFiltro('mes')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer transition ${
              modoFiltro === 'mes'
                ? 'bg-amber-500 text-slate-950 border-amber-400'
                : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-white'
            }`}
          >
            Por Mes
          </button>
          <button
            type="button"
            onClick={() => setModoFiltro('rango')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer transition ${
              modoFiltro === 'rango'
                ? 'bg-amber-500 text-slate-950 border-amber-400'
                : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-white'
            }`}
          >
            Rango Date
          </button>
          <button
            type="button"
            onClick={() => setModoFiltro('todo')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer transition ${
              modoFiltro === 'todo'
                ? 'bg-amber-500 text-slate-950 border-amber-400'
                : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-white'
            }`}
          >
            Todo (desde Sep)
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {modoFiltro === 'mes' && (
            <>
              <input
                type="month"
                value={mesSeleccionado}
                onChange={(e) => setMesSeleccionado(e.target.value)}
                className="bg-slate-950 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-amber-400 font-mono font-bold focus:outline-none focus:border-amber-500"
              />
              {mesesDisponibles.length > 1 && (
                <select
                  value={mesSeleccionado}
                  onChange={(e) => setMesSeleccionado(e.target.value)}
                  className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-slate-200"
                >
                  {mesesDisponibles.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              )}
            </>
          )}

          {modoFiltro === 'rango' && (
            <div className="flex items-center gap-2 text-xs">
              <label className="text-slate-400">Desde:</label>
              <input
                type="date"
                value={fechaDesde}
                onChange={(e) => setFechaDesde(e.target.value)}
                className="bg-slate-950 border border-slate-700 rounded-xl px-2.5 py-1.5 text-xs text-white font-mono"
              />
              <label className="text-slate-400">Hasta:</label>
              <input
                type="date"
                value={fechaHasta}
                onChange={(e) => setFechaHasta(e.target.value)}
                className="bg-slate-950 border border-slate-700 rounded-xl px-2.5 py-1.5 text-xs text-white font-mono"
              />
            </div>
          )}

          {(modoFiltro !== 'mes' || mesSeleccionado !== mesActualDefault) && (
            <button
              type="button"
              onClick={() => {
                setModoFiltro('mes');
                setMesSeleccionado(mesActualDefault);
              }}
              className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Mes actual
            </button>
          )}
        </div>
      </div>

      {editandoGastos && (
        <form
          onSubmit={guardarGastosFijos}
          className="bg-slate-900 border border-amber-500/30 p-6 rounded-2xl shadow-xl max-w-md space-y-4"
        >
          <h3 className="text-md font-bold text-slate-100 flex items-center gap-2">
            <Building2 className="w-4 h-4 text-amber-500" /> Actualizar Gastos
            Fijos Base Mensuales
          </h3>
          <p className="text-xs text-slate-400">
            Suma total de alquileres, sueldos base e internet antes de
            adelantos.
          </p>
          <input
            type="number"
            value={tempGastosFijos}
            onChange={(e) => setTempGastosFijos(Number(e.target.value))}
            className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-amber-400 font-mono font-bold focus:outline-none focus:border-amber-500"
            required
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditandoGastos(false)}
              className="px-4 py-2 text-xs font-semibold text-slate-400 hover:text-slate-200 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold px-4 py-2 rounded-xl text-xs cursor-pointer"
            >
              Guardar
            </button>
          </div>
        </form>
      )}

      {/* SECCIÓN DE LOGROS Y COBERTURA */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-900 to-amber-950/30 border border-slate-800 p-6 rounded-2xl shadow-xl space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div
              className={`p-3 rounded-xl border ${
                gastosCubiertos
                  ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                  : 'bg-amber-500/10 text-amber-400 border-amber-500/30'
              }`}
            >
              <Award className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-100">
                {gastosCubiertos
                  ? '🚀 ¡Punto de Equilibrio Superado!'
                  : '⚡ En Camino al Punto de Equilibrio'}
              </h2>
              <p className="text-xs text-slate-400">
                {gastosCubiertos
                  ? 'El margen bruto cubre holgadamente los gastos fijos netos del período y la operatividad.'
                  : `Te faltan $${Math.max(
                      0,
                      egresosTotalesMes - margenBruto
                    ).toLocaleString(
                      'es-AR'
                    )} en margen bruto para cubrir todos los egresos.`}
              </p>
            </div>
          </div>
          <span className="text-xl font-black font-mono text-amber-400">
            {porcentajeGastosCubiertos.toFixed(1)}%
          </span>
        </div>

        <div className="w-full bg-slate-950 rounded-full h-3.5 border border-slate-800 overflow-hidden p-0.5">
          <div
            className={`h-full rounded-full transition-all duration-500 ${
              gastosCubiertos
                ? 'bg-emerald-500 shadow-lg shadow-emerald-500/20'
                : 'bg-amber-500'
            }`}
            style={{ width: `${porcentajeGastosCubiertos}%` }}
          ></div>
        </div>
      </div>

      {/* TARJETAS DE INDICADORES FINANCIEROS */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="bg-slate-900 border border-slate-800 p-6 rounded-2xl shadow-xl space-y-2">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
            Facturación ({etiquetaPeriodo})
          </span>
          <div className="flex items-baseline justify-between">
            <h3 className="text-2xl font-black text-white">
              ${facturacionTotal.toLocaleString('es-AR')}
            </h3>
            <span className="text-xs font-semibold text-emerald-400 flex items-center">
              <ArrowUpRight className="w-3.5 h-3.5" /> {ventasValidas.length} ped.
            </span>
          </div>
          <p className="text-[10px] text-slate-500">
            Pedidos activos en el período filtrado.
          </p>
        </div>

        <div className="bg-slate-900 border border-slate-800 p-6 rounded-2xl shadow-xl space-y-2">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
            Costos Variables / Mercadería
          </span>
          <div className="flex items-baseline justify-between">
            <h3 className="text-2xl font-black text-rose-400">
              ${costoVariablesTotales.toLocaleString('es-AR')}
            </h3>
          </div>
          <p className="text-[10px] text-slate-500">
            CMV + Restock de proveedores.
          </p>
        </div>

        <div className="bg-slate-900 border border-slate-800 p-6 rounded-2xl shadow-xl space-y-2">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
            Fijos Netos + Op. Diarios
          </span>
          <div className="flex items-baseline justify-between">
            <h3 className="text-2xl font-black text-amber-400">
              ${egresosTotalesMes.toLocaleString('es-AR')}
            </h3>
          </div>
          <p className="text-[10px] text-slate-500">
            Fijos Netos (${gastosFijosNetos.toLocaleString('es-AR')}) + Op. ($
            {totalGastosOperativosDiarios.toLocaleString('es-AR')}).
          </p>
        </div>

        <div className="bg-slate-900 border border-slate-800 p-6 rounded-2xl shadow-xl space-y-2">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
            Utilidad Neta Estimada
          </span>
          <div className="flex items-baseline justify-between">
            <h3
              className={`text-2xl font-black ${
                utilidadNeta >= 0 ? 'text-emerald-400' : 'text-rose-500'
              }`}
            >
              ${utilidadNeta.toLocaleString('es-AR')}
            </h3>
          </div>
          <p className="text-[10px] text-slate-500">
            Margen bruto menos todos los egresos.
          </p>
        </div>
      </div>

      {/* ÁREAS DE REGISTRO SEPARADAS */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-5 bg-slate-900 border border-slate-800 p-6 rounded-2xl shadow-xl space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
            <button
              onClick={() => setSeccionRegistro('operativo')}
              className={`flex-1 pb-1 text-xs font-bold uppercase transition-colors cursor-pointer ${
                seccionRegistro === 'operativo'
                  ? 'text-amber-400 border-b-2 border-amber-400'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              1. Gastos Operativos
            </button>
            <button
              onClick={() => setSeccionRegistro('fijo')}
              className={`flex-1 pb-1 text-xs font-bold uppercase transition-colors cursor-pointer ${
                seccionRegistro === 'fijo'
                  ? 'text-amber-400 border-b-2 border-amber-400'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              2. Pagos / Adelantos Fijos
            </button>
          </div>

          {seccionRegistro === 'operativo' ? (
            <form onSubmit={registrarGastoOperativo} className="space-y-3 pt-2">
              <p className="text-[11px] text-slate-400">
                Control de operatividad (gasoil, aceite, librería) y compras de
                stock.
              </p>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setTipoGastoOp('operativo')}
                  className={`p-2 rounded-xl text-xs font-bold border cursor-pointer ${
                    tipoGastoOp === 'operativo'
                      ? 'bg-amber-500 text-slate-950 border-amber-400'
                      : 'bg-slate-950 text-slate-400 border-slate-800'
                  }`}
                >
                  Gasto Operativo
                </button>
                <button
                  type="button"
                  onClick={() => setTipoGastoOp('restock')}
                  className={`p-2 rounded-xl text-xs font-bold border cursor-pointer ${
                    tipoGastoOp === 'restock'
                      ? 'bg-sky-500 text-slate-950 border-sky-400'
                      : 'bg-slate-950 text-slate-400 border-slate-800'
                  }`}
                >
                  Compra / Re-stock
                </button>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Categoría
                </label>
                <select
                  value={categoriaOp}
                  onChange={(e) => setCategoriaOp(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
                >
                  <option value="Gasoil / Combustible">
                    Gasoil / Combustible
                  </option>
                  <option value="Aceite / Lubricantes">
                    Aceite / Lubricantes
                  </option>
                  <option value="Librería / Insumos">
                    Librería / Insumos
                  </option>
                  <option value="Mantenimiento / Reparaciones">
                    Mantenimiento / Reparaciones
                  </option>
                  <option value="Re-stock Mercadería">
                    Re-stock Mercadería
                  </option>
                  <option value="Varios / Otros">Varios / Otros</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Monto ($)
                  </label>
                  <input
                    type="number"
                    value={montoOp || ''}
                    onChange={(e) => setMontoOp(Number(e.target.value))}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white font-mono"
                    placeholder="0.00"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Detalle
                  </label>
                  <input
                    type="text"
                    value={descOp}
                    onChange={(e) => setDescOp(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
                    placeholder="Ej. Carga YPF"
                    required
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full bg-slate-800 hover:bg-slate-700 text-amber-400 font-bold px-4 py-2.5 rounded-xl text-xs cursor-pointer transition-colors"
              >
                Registrar gasto operativo
              </button>
            </form>
          ) : (
            <form onSubmit={registrarAdelantoFijo} className="space-y-3 pt-2">
              <p className="text-[11px] text-slate-400">
                Registrá los pagos realizados contra el presupuesto fijo mensual.
              </p>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Concepto fijo
                </label>
                <select
                  value={categoriaFijo}
                  onChange={(e) => setCategoriaFijo(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
                >
                  <option value="Pago Alquiler del Mes">Pago Alquiler del Mes</option>
                  <option value="Sueldo / Adelanto">Sueldo / Adelanto</option>
                  <option value="Internet / Servicios">Internet / Servicios</option>
                  <option value="Impuestos / Tasas">Impuestos / Tasas</option>
                  <option value="Varios / Otros">Varios / Otros</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Monto ($)
                  </label>
                  <input
                    type="number"
                    value={montoFijo || ''}
                    onChange={(e) => setMontoFijo(Number(e.target.value))}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white font-mono"
                    placeholder="0.00"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Detalle
                  </label>
                  <input
                    type="text"
                    value={descFijo}
                    onChange={(e) => setDescFijo(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
                    placeholder="Ej. Alquiler mayo"
                    required
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold px-4 py-2.5 rounded-xl text-xs cursor-pointer transition-colors"
              >
                Registrar pago fijo
              </button>
            </form>
          )}
        </div>

        <div className="lg:col-span-7 space-y-6">
          <div className="bg-slate-900 border border-slate-800 p-6 rounded-2xl shadow-xl">
            <h2 className="text-sm font-bold text-slate-100 flex items-center gap-2 mb-4">
              <Receipt className="w-4 h-4 text-amber-500" />
              Movimientos del período ({etiquetaPeriodo})
            </h2>

            <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
              {[...gastosOperativosFiltrados, ...adelantosFijosFiltrados]
                .sort(
                  (a, b) =>
                    (obtenerFechaISO(b)?.getTime() || 0) -
                    (obtenerFechaISO(a)?.getTime() || 0)
                )
                .map((registro) => (
                  <div
                    key={registro.id}
                    className="flex items-center justify-between gap-3 bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-200 truncate">
                        {registro.descripcion}
                      </p>
                      <p className="text-[10px] text-slate-500 truncate">
                        {registro.categoria} ·{' '}
                        {(
                          obtenerFechaISO(registro) || new Date()
                        ).toLocaleDateString('es-AR')}
                      </p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="text-xs font-bold font-mono text-amber-400">
                        ${Number(registro.monto).toLocaleString('es-AR')}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          eliminarRegistro(
                            registro.id,
                            registro.tipo === 'pago_fijo'
                          )
                        }
                        className="text-slate-500 hover:text-rose-400 cursor-pointer transition-colors"
                        aria-label="Eliminar registro"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}

              {[...gastosOperativosFiltrados, ...adelantosFijosFiltrados]
                .length === 0 && (
                <p className="text-xs text-slate-500 py-4 text-center">
                  No hay movimientos registrados en este período.
                </p>
              )}
            </div>
          </div>

          <div className="bg-slate-900 border border-slate-800 p-6 rounded-2xl shadow-xl">
            <h2 className="text-sm font-bold text-slate-100 flex items-center gap-2 mb-4">
              <AlertTriangle className="w-4 h-4 text-rose-400" />
              Productos críticos
            </h2>

            {productosCriticos.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {productosCriticos.map((producto: any) => (
                  <div
                    key={producto.id}
                    className="flex items-center justify-between bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5"
                  >
                    <span className="text-xs text-slate-300 truncate pr-2">
                      {producto.nombre}
                    </span>
                    <span className="text-xs font-bold font-mono text-rose-400 shrink-0">
                      {Number(producto.stockActual)} /{' '}
                      {Number(producto.stockMinimo)}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-emerald-400 flex items-center gap-2">
                <PackageCheck className="w-4 h-4" />
                No hay productos por debajo del stock mínimo.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function FinanzasPage() {
  return (
    <ProveedoresProvider>
      <FinanzasContent />
    </ProveedoresProvider>
  );
}
