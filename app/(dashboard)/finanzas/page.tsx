'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useInventario } from '@/context/InventarioContext';
import { ProveedoresProvider, useProveedores } from '@/context/ProveedoresContext';
import {
  TrendingUp,
  AlertTriangle,
  Award,
  ArrowUpRight,
  PackageCheck,
  Calculator,
  PlusCircle,
  Trash2,
  Receipt,
  Building2,
  FileSpreadsheet,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';

function FinanzasContent() {
  const { productos, pedidos, gastosFijos, setGastosFijos } = useInventario();
  const { proveedores } = useProveedores();

  const [mounted, setMounted] = useState(false);
  const [editandoGastos, setEditandoGastos] = useState(false);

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

  const registrarGastoOperativo = (e: React.FormEvent) => {
    e.preventDefault();
    if (montoOp <= 0 || !descOp.trim()) {
      alert('Por favor, completa el monto y la descripción.');
      return;
    }

    const nuevoGasto = {
      id: Date.now().toString(),
      tipo: tipoGastoOp,
      categoria: categoriaOp,
      monto: Number(montoOp),
      descripcion: descOp.trim(),
      creado_en: new Date().toISOString(),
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

    const nuevoPagoFijo = {
      id: Date.now().toString(),
      tipo: 'pago_fijo',
      categoria: categoriaFijo,
      monto: Number(montoFijo),
      descripcion: descFijo.trim(),
      creado_en: new Date().toISOString(),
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

    adelantosFijos.forEach((a) => {
      filasCSV.push([
        'Adelanto/Pago Fijo',
        a.categoria,
        a.descripcion,
        a.monto,
        new Date(a.creado_en).toLocaleDateString('es-AR'),
      ]);
    });

    gastosOperativos.forEach((g) => {
      filasCSV.push([
        g.tipo === 'restock' ? 'Re-stock' : 'Gasto Operativo',
        g.categoria,
        g.descripcion,
        g.monto,
        new Date(g.creado_en).toLocaleDateString('es-AR'),
      ]);
    });

    movimientosCaja.forEach((m) => {
      filasCSV.push([
        'Egreso Caja Diaria',
        m.categoria || m.medio_pago || 'Caja',
        m.descripcion || m.concepto || '',
        Math.abs(Number(m.monto || 0)),
        new Date(m.creado_en || m.fecha || Date.now()).toLocaleDateString(
          'es-AR'
        ),
      ]);
    });

    const contenidoCSV = filasCSV.map((e) => e.join(';')).join('\n');
    const blob = new Blob(['\ufeff' + contenidoCSV], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute(
      'download',
      `historico_financiero_${new Date().toISOString().slice(0, 10)}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  if (!mounted) {
    return null;
  }

  const mesAnioActual = new Date().toISOString().slice(0, 7);

  // 1. Facturación Total
  const ventasValidas = pedidos.filter((p: any) => p.estado !== 'Cancelado');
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

  const totalRestockOperativo = gastosOperativos
    .filter((g) => g.tipo === 'restock')
    .reduce((acc, g) => acc + Number(g.monto || 0), 0);

  const costoVariablesTotales = costoTotalVendido + totalRestockOperativo;

  // 3. Gastos Operativos Diarios
  const manualOpTotal = gastosOperativos
    .filter((g) => g.tipo === 'operativo')
    .reduce((acc, g) => acc + Number(g.monto || 0), 0);

  const cajaOpTotal = movimientosCaja.reduce(
    (acc, m) => acc + Math.abs(Number(m.monto || 0)),
    0
  );

  const totalGastosOperativosDiarios = manualOpTotal + cajaOpTotal;

  // 4. Adelantos del mes en curso
  const adelantosMesActual = adelantosFijos.filter((a) => {
    const fechaA = new Date(a.creado_en || Date.now())
      .toISOString()
      .slice(0, 7);
    return fechaA === mesAnioActual;
  });

  const totalAdelantosMes = adelantosMesActual.reduce(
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
            Control de gastos operativos, caja diaria, pagos fijos mensuales del 1
            al 10 y reposición.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={exportarExcelHistorico}
            className="bg-emerald-600 hover:bg-emerald-500 text-slate-950 px-4 py-2.5 rounded-xl text-xs font-extrabold flex items-center gap-2 transition cursor-pointer shadow-lg"
          >
            <FileSpreadsheet className="w-4 h-4" />
            Exportar Histórico (Excel)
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
                  ? 'El margen bruto cubre holgadamente los gastos fijos netos del mes y la operatividad.'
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
            Facturación Total
          </span>
          <div className="flex items-baseline justify-between">
            <h3 className="text-2xl font-black text-white">
              ${facturacionTotal.toLocaleString('es-AR')}
            </h3>
            <span className="text-xs font-semibold text-emerald-400 flex items-center">
              <ArrowUpRight className="w-3.5 h-3.5" /> Ventas
            </span>
          </div>
          <p className="text-[10px] text-slate-500">
            Suma total de pedidos activos.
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
            Fijos Netos (Mes) + Op. Diarios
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
              Movimientos recientes
            </h2>

            <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
              {[...gastosOperativos, ...adelantosFijos]
                .sort(
                  (a, b) =>
                    new Date(b.creado_en).getTime() -
                    new Date(a.creado_en).getTime()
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
                        {new Date(registro.creado_en).toLocaleDateString('es-AR')}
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

              {[...gastosOperativos, ...adelantosFijos].length === 0 && (
                <p className="text-xs text-slate-500 py-4 text-center">
                  Todavía no hay movimientos registrados.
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
