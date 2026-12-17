'use client';

import { useState, useEffect, useMemo } from 'react';
import { useInventario, Pedido } from '@/context/InventarioContext';
import {
  CONFIG_MONEDA_ZETA,
  type NivelCashbackZeta,
  calcularMaximoCanjeTicket,
  calcularPuntosAcumulados,
  procesarMonedaZetaEnVenta,
} from '@/lib/monedaZeta';
import {
  CheckCircle2,
  Search,
  Truck,
  Eye,
  FileText,
  Printer,
  X,
  DollarSign,
  MessageCircle,
  Coins,
} from 'lucide-react';

export default function VentasPage() {
  const { pedidos, clientes, guardarClientesZeta, rolUsuario } = useInventario();
  const [montado, setMontado] = useState(false);

  useEffect(() => {
    setMontado(true);
  }, []);

  const [busqueda, setBusqueda] = useState('');
  const [modalDetalleAbierto, setModalDetalleAbierto] = useState(false);
  const [pedidoSeleccionado, setPedidoSeleccionado] = useState<Pedido | null>(null);

  // Estado Moneda Zeta en el modal de la venta
  const [nivelCashback, setNivelCashback] = useState<NivelCashbackZeta>('basico');
  const [puntosCanjeInput, setPuntosCanjeInput] = useState<string>('0');
  const [procesandoZeta, setProcesandoZeta] = useState(false);
  const [mensajeZeta, setMensajeZeta] = useState('');

  const buscarClienteDePedido = (ped: Pedido | null) => {
    if (!ped) return undefined;
    return clientes.find(
      (c) =>
        (ped.clienteId && c.id === ped.clienteId) ||
        (ped.nombreCliente &&
          c.nombre.trim().toLowerCase() === ped.nombreCliente.trim().toLowerCase())
    );
  };

  const clienteVenta = useMemo(
    () => buscarClienteDePedido(pedidoSeleccionado),
    [clientes, pedidoSeleccionado]
  );

  const saldoClienteVenta = Number(clienteVenta?.saldoMonedaZeta) || 0;
  const totalVentaActual = Number(pedidoSeleccionado?.total) || 0;

  const { maximoPermitidoTicket, maximoCanjeable } = calcularMaximoCanjeTicket(
    totalVentaActual,
    saldoClienteVenta
  );

  const puntosACanjearValidos = Math.max(
    0,
    Math.min(Math.floor(Number(puntosCanjeInput) || 0), maximoCanjeable)
  );
  const montoNetoEstimado = Math.max(0, totalVentaActual - puntosACanjearValidos);
  const puntosAAcreditarEstimados = calcularPuntosAcumulados(
    montoNetoEstimado,
    nivelCashback
  );

  const handleAplicarMonedaZetaEnVenta = async () => {
    if (!pedidoSeleccionado || !clienteVenta) return;

    setProcesandoZeta(true);
    setMensajeZeta('');
    try {
      const { clientesActualizados, descuentoAplicado, puntosGanados } =
        procesarMonedaZetaEnVenta(
          clientes,
          clienteVenta.id,
          totalVentaActual,
          puntosACanjearValidos,
          nivelCashback,
          pedidoSeleccionado.nroPedido
        );

      await guardarClientesZeta(clientesActualizados);
      setPuntosCanjeInput('0');
      setMensajeZeta(
        `Listo: se aplicaron $${descuentoAplicado.toLocaleString('es-AR')} de canje y se acreditaron +${puntosGanados.toLocaleString('es-AR')} MZ (vigencia ${CONFIG_MONEDA_ZETA.diasVigencia} días) a ${clienteVenta.nombre}.`
      );
    } finally {
      setProcesandoZeta(false);
    }
  };

  const handleImprimirRemito = (pedido: Pedido) => {
    const ventanaImpresion = window.open('', '_blank');
    if (!ventanaImpresion) return;

    const contenidoHtml = `
      <!DOCTYPE html>
      <html>
      <head>
        <title>Comprobante de Venta - ZETA CORRALÓN (${pedido.nroPedido})</title>
        <meta charset="utf-8" />
        <style>
          body { font-family: Arial, sans-serif; color: #111; margin: 0; padding: 20px; font-size: 14px; }
          .header { display: flex; justify-content: space-between; border-bottom: 2px solid #ea580c; padding-bottom: 15px; margin-bottom: 20px; }
          .logo-area h1 { margin: 0; font-size: 26px; color: #ea580c; font-weight: 900; letter-spacing: 0.5px; }
          .logo-area p { margin: 3px 0; font-size: 11px; color: #444; }
          .invoice-info { text-align: right; }
          .invoice-info h2 { margin: 0; font-size: 16px; color: #333; }
          .invoice-info p { margin: 3px 0; font-size: 12px; color: #666; }
          .section { margin-bottom: 20px; }
          .section-title { font-size: 13px; font-weight: bold; background: #f3f4f6; padding: 6px 10px; margin-top: 15px; margin-bottom: 10px; border-left: 4px solid #ea580c; text-transform: uppercase; }
          .info-grid { font-size: 12px; margin-bottom: 15px; line-height: 1.5; }
          .info-grid p { margin: 3px 0; }
          table { width: 100%; border-collapse: collapse; margin-top: 10px; margin-bottom: 20px; font-size: 12px; }
          th, td { border: 1px solid #d1d5db; padding: 8px 10px; text-align: left; }
          th { background-color: #f9fafb; font-weight: bold; color: #374151; }
          .text-right { text-align: right; }
          .text-center { text-align: center; }
          .total-box { text-align: right; font-size: 16px; font-weight: bold; margin-top: 15px; color: #111; }
          .footer { margin-top: 60px; display: flex; justify-content: space-between; font-size: 11px; }
          .signature-box { width: 40%; border-top: 1px solid #333; text-align: center; padding-top: 5px; }
          @media print { body { padding: 0; } }
        </style>
      </head>
      <body>
        <div class="header">
          <div class="logo-area">
            <h1>ZETA CORRALÓN</h1>
            <p><strong>Dirección:</strong> Av. Pres. Juan Domingo Perón 4275, Derqui</p>
            <p><strong>WhatsApp / Tel:</strong> 11 6830 4581</p>
            <p><strong>Medios de pago:</strong> Efectivo, Transferencia, Mercado Pago, MODO, Tarjetas</p>
          </div>
          <div class="invoice-info">
            <h2>COMPROBANTE DE VENTA</h2>
            <p><strong>N° Pedido:</strong> ${pedido.nroPedido}</p>
            <p><strong>Fecha/Hora:</strong> ${pedido.fecha}</p>
          </div>
        </div>

        <div class="section-title">Datos del Cliente</div>
        <div class="info-grid">
          <p><strong>Cliente:</strong> ${pedido.nombreCliente || 'Consumidor Final'}</p>
          <p><strong>Teléfono:</strong> ${pedido.telefonoCliente || 'No especificado'}</p>
          <p><strong>Dirección de Entrega:</strong> ${pedido.direccionEntrega || 'Retiro en local'}</p>
          <p><strong>Camión con Grúa:</strong> ${pedido.requiereGrua === 'SI' ? 'SÍ' : 'NO'}</p>
          <p><strong>Estado:</strong> FINALIZADO</p>
        </div>

        <div class="section-title">Detalle de Productos Entregados</div>
        <table>
          <thead>
            <tr>
              <th>Código</th>
              <th>Producto</th>
              <th class="text-center">Cant.</th>
              <th class="text-right">Precio Unit.</th>
              <th class="text-right">Subtotal</th>
            </tr>
          </thead>
          <tbody>
            ${pedido.items.map(item => `
              <tr>
                <td>${item.codigo || 'PRD'}</td>
                <td>${item.nombre}</td>
                <td class="text-center">${item.cantidad}</td>
                <td class="text-right">$${(item.precioUnitario || 0).toLocaleString('es-AR', { minimumFractionDigits: 2 })}</td>
                <td class="text-right">$${((item.precioUnitario || 0) * item.cantidad).toLocaleString('es-AR', { minimumFractionDigits: 2 })}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>

        <div class="total-box">
          Monto Total Facturado: $${pedido.total.toLocaleString('es-AR', { minimumFractionDigits: 2 })}
        </div>

        <div class="footer">
          <div class="signature-box">Firma y Aclaración (Caja / Administración)</div>
          <div class="signature-box">Firma del Cliente</div>
        </div>

        <script>
          window.onload = function() { window.print(); }
        </script>
      </body>
      </html>
    `;

    ventanaImpresion.document.write(contenidoHtml);
    ventanaImpresion.document.close();
  };

  const handleEnviarWhatsApp = (pedido: Pedido) => {
    let telefonoLimpio = (pedido.telefonoCliente || '').replace(/\D/g, '');
    if (telefonoLimpio && !telefonoLimpio.startsWith('54')) {
      telefonoLimpio = `549${telefonoLimpio}`;
    }

    let mensaje = `*ZETA CORRALÓN* 🏗️\n` +
      `Av. Pres. Juan Domingo Perón 4275, Derqui\n` +
      `Tel: 11 6830 4581\n\n` +
      `*COMPROBANTE DE VENTA - ${pedido.nroPedido}*\n` +
      `Fecha: ${pedido.fecha}\n` +
      `Cliente: ${pedido.nombreCliente}\n` +
      `Dirección: ${pedido.direccionEntrega}\n\n` +
      `*Detalle:* \n`;

    pedido.items.forEach(i => {
      mensaje += `- ${i.cantidad}x ${i.nombre} ($${(i.precioUnitario * i.cantidad).toLocaleString('es-AR')})\n`;
    });

    mensaje += `\n*TOTAL FACTURADO: $${pedido.total.toLocaleString('es-AR')}*\n\n` +
      `¡Muchísimas gracias por tu compra en Zeta Corralón! 🙌`;

    const url = `https://api.whatsapp.com/send?phone=${telefonoLimpio}&text=${encodeURIComponent(mensaje)}`;
    window.open(url, '_blank');
  };

  const hoyStr = new Date().toISOString().split('T')[0];

  const pedidosFiltrados = montado ? pedidos.filter(p => {
    const estadoLimpio = (p.estado || '').trim().toLowerCase();
    const esFinalizado = estadoLimpio === 'entregado' || estadoLimpio === 'finalizado';

    const coincideTexto =
      (p.nombreCliente || '').toLowerCase().includes(busqueda.toLowerCase()) ||
      (p.nroPedido || '').toLowerCase().includes(busqueda.toLowerCase()) ||
      (p.direccionEntrega || '').toLowerCase().includes(busqueda.toLowerCase());

    const esDelDia = rolUsuario === 'operador' ? (p.fecha === hoyStr) : true;

    return esFinalizado && coincideTexto && esDelDia;
  }) : [];

  const montoTotalVentas = pedidosFiltrados.reduce((acc, p) => acc + p.total, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-100 flex items-center gap-3">
            <DollarSign className="w-8 h-8 text-emerald-500" />
            {rolUsuario === 'operador' ? 'Cierre de Caja Diario (Ventas de Hoy)' : 'Historial de Ventas y Facturación'}
          </h1>
          <p className="text-slate-400 mt-1">
            {rolUsuario === 'operador'
              ? 'Control de operaciones realizadas en la jornada actual. Se reinicia automáticamente cada día.'
              : 'Registro y control de todas las operaciones y pedidos completados exitosamente.'
            }
          </p>
        </div>

        <div className="bg-slate-900 border border-slate-800 px-4 py-2 rounded-xl flex items-center gap-4 shadow-md">
          <div className="text-xs text-slate-400 whitespace-nowrap">
            {rolUsuario === 'operador' ? 'Ventas hoy:' : 'Total finalizadas:'} <strong className="text-emerald-400 font-mono">{montado ? pedidosFiltrados.length : 0}</strong>
          </div>
          <div className="h-4 w-px bg-slate-800"></div>
          <div className="text-xs text-slate-400 whitespace-nowrap">
            {rolUsuario === 'operador' ? 'Total Vendido Hoy (Caja):' : 'Facturación Total:'} <strong className="text-emerald-400 font-mono">${montado ? montoTotalVentas.toLocaleString('es-AR', { minimumFractionDigits: 2 }) : '0,00'}</strong>
          </div>
        </div>
      </div>

      <div className="bg-slate-900 border border-slate-800 p-4 rounded-xl shadow-md">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Buscar por número de pedido, cliente o dirección..."
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            className="w-full pl-9 pr-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-slate-100 text-xs focus:outline-none focus:border-emerald-500"
          />
        </div>
      </div>

      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-300">
            <thead className="bg-slate-950 text-slate-400 text-xs uppercase tracking-wider border-b border-slate-800">
              <tr>
                <th className="px-6 py-4">N° Pedido / Fecha</th>
                <th className="px-6 py-4">Cliente y Dirección</th>
                <th className="px-6 py-4 text-center">Camión con Grúa</th>
                <th className="px-6 py-4 text-center">Estado</th>
                <th className="px-6 py-4 text-right">Monto Total</th>
                <th className="px-6 py-4 text-center">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {!montado ? (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-slate-500">
                    Cargando ventas...
                  </td>
                </tr>
              ) : pedidosFiltrados.length > 0 ? (
                pedidosFiltrados.map((ped) => {
                  const cliFila = buscarClienteDePedido(ped);
                  const saldoFila = Number(cliFila?.saldoMonedaZeta) || 0;

                  return (
                    <tr key={ped.nroPedido} className="hover:bg-slate-800/40 transition-colors">
                      <td className="px-6 py-4">
                        <div className="font-mono font-bold text-emerald-400">{ped.nroPedido}</div>
                        <div className="text-xs text-slate-400">{ped.fecha}</div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="font-semibold text-slate-100 flex items-center gap-2 flex-wrap">
                          <span>{ped.nombreCliente}</span>
                          {cliFila && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30">
                              <Coins className="w-3 h-3" />
                              {saldoFila.toLocaleString('es-AR')} MZ
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-400">{ped.direccionEntrega} {ped.telefonoCliente && `• Tel: ${ped.telefonoCliente}`}</div>
                      </td>
                      <td className="px-6 py-4 text-center">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold ${
                          ped.requiereGrua === 'SI'
                            ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30'
                            : 'bg-slate-800 text-slate-400 border border-slate-700'
                        }`}>
                          <Truck className="w-3.5 h-3.5" />
                          {ped.requiereGrua === 'SI' ? 'Sí' : 'No'}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-center">
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          {ped.estado}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right font-mono font-bold text-slate-100">
                        ${ped.total.toLocaleString('es-AR', { minimumFractionDigits: 2 })}
                      </td>
                      <td className="px-6 py-4 text-center">
                        <div className="flex items-center justify-center gap-2">
                          <button
                            onClick={() => {
                              setPedidoSeleccionado(ped);
                              setPuntosCanjeInput('0');
                              setMensajeZeta('');
                              setModalDetalleAbierto(true);
                            }}
                            className="p-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white rounded-lg transition-colors border border-slate-700 cursor-pointer"
                            title="Ver Detalle y Moneda Zeta"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleImprimirRemito(ped)}
                            className="p-1.5 bg-slate-800 hover:bg-slate-700 text-emerald-400 hover:text-emerald-300 rounded-lg transition-colors border border-slate-700 cursor-pointer"
                            title="Imprimir Comprobante"
                          >
                            <Printer className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleEnviarWhatsApp(ped)}
                            className="p-1.5 bg-emerald-600/20 hover:bg-emerald-600 text-emerald-400 hover:text-white rounded-lg transition-colors border border-emerald-500/30 cursor-pointer"
                            title="Enviar por WhatsApp"
                          >
                            <MessageCircle className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-slate-500">
                    {rolUsuario === 'operador'
                      ? 'No hay ventas registradas en el día de hoy para el cierre de caja.'
                      : 'No hay ventas finalizadas registradas todavía.'
                    }
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {modalDetalleAbierto && pedidoSeleccionado && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 w-full max-w-3xl rounded-2xl p-6 shadow-2xl relative max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-4 border-b border-slate-800">
              <div>
                <h2 className="text-xl font-bold text-slate-100 flex items-center gap-2">
                  <FileText className="w-6 h-6 text-emerald-500" />
                  Detalle de Venta: {pedidoSeleccionado.nroPedido}
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">Cliente: <strong className="text-slate-200">{pedidoSeleccionado.nombreCliente}</strong> ({pedidoSeleccionado.direccionEntrega})</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => handleImprimirRemito(pedidoSeleccionado)}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-emerald-400 hover:text-emerald-300 text-xs font-semibold rounded-lg transition-colors border border-slate-700 cursor-pointer"
                  title="Imprimir Comprobante"
                >
                  <Printer className="w-4 h-4" />
                  Imprimir
                </button>
                <button
                  onClick={() => handleEnviarWhatsApp(pedidoSeleccionado)}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600/20 hover:bg-emerald-600 text-emerald-400 hover:text-white text-xs font-semibold rounded-lg transition-colors border border-emerald-500/30 cursor-pointer"
                  title="Enviar Comprobante por WhatsApp"
                >
                  <MessageCircle className="w-4 h-4" />
                  WhatsApp
                </button>
                <button onClick={() => setModalDetalleAbierto(false)} className="text-slate-400 hover:text-white cursor-pointer">
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="space-y-4 mt-4">
              <div className="flex items-center justify-between bg-slate-950 p-3 rounded-xl border border-slate-800 text-xs">
                <div>
                  <span className="text-slate-400">Grúa:</span> <strong className="text-emerald-400 uppercase">{pedidoSeleccionado.requiereGrua}</strong>
                </div>
                <div>
                  <span className="text-slate-400">Estado:</span> <strong className="text-emerald-400 uppercase">{pedidoSeleccionado.estado}</strong>
                </div>
                <div>
                  <span className="text-slate-400">Total Facturado:</span> <strong className="text-slate-100 font-mono">${pedidoSeleccionado.total.toLocaleString('es-AR')}</strong>
                </div>
              </div>

              {/* Bloque rápido Moneda Zeta sobre esta venta */}
              <div className="bg-slate-950/90 border border-amber-500/25 rounded-xl p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-amber-400 uppercase tracking-wider">
                    <Coins className="w-4 h-4" />
                    <span>Moneda Zeta en este comprobante</span>
                  </div>
                  {clienteVenta ? (
                    <span className="text-xs font-semibold text-amber-300">
                      Saldo cliente: {saldoClienteVenta.toLocaleString('es-AR')} MZ (${saldoClienteVenta.toLocaleString('es-AR')} ARS)
                    </span>
                  ) : (
                    <span className="text-xs text-slate-500">
                      Cliente no vinculado en agenda
                    </span>
                  )}
                </div>

                {clienteVenta && (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      <div>
                        <label className="block text-slate-400 mb-1">Nivel cashback</label>
                        <select
                          value={nivelCashback}
                          onChange={(e) => setNivelCashback(e.target.value as NivelCashbackZeta)}
                          className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-slate-100"
                        >
                          <option value="basico">Básico (1%)</option>
                          <option value="intermedio">Intermedio (3%)</option>
                          <option value="alto_margen">Alto margen (5%)</option>
                        </select>
                      </div>

                      <div>
                        <div className="flex items-center justify-between text-slate-400 mb-1">
                          <span>Canjear puntos (máx. {maximoCanjeable.toLocaleString('es-AR')})</span>
                          <button
                            type="button"
                            onClick={() => setPuntosCanjeInput(String(maximoCanjeable))}
                            className="text-amber-400 hover:underline cursor-pointer"
                          >
                            Máx 25% (${maximoPermitidoTicket.toLocaleString('es-AR')})
                          </button>
                        </div>
                        <input
                          type="number"
                          min={0}
                          max={maximoCanjeable}
                          value={puntosCanjeInput}
                          onChange={(e) => setPuntosCanjeInput(e.target.value)}
                          className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-slate-100"
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800/80 text-xs">
                      <div className="space-x-3">
                        <span className="text-slate-400">
                          Canje: <strong className="text-amber-400">-{puntosACanjearValidos.toLocaleString('es-AR')} MZ</strong>
                        </span>
                        <span className="text-slate-400">
                          Acredita: <strong className="text-emerald-400">+{puntosAAcreditarEstimados.toLocaleString('es-AR')} MZ</strong>
                        </span>
                      </div>

                      <button
                        type="button"
                        disabled={procesandoZeta || (puntosACanjearValidos <= 0 && puntosAAcreditarEstimados <= 0)}
                        onClick={handleAplicarMonedaZetaEnVenta}
                        className="px-3.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold transition cursor-pointer disabled:opacity-40"
                      >
                        {procesandoZeta ? 'Guardando...' : 'Registrar en Moneda Zeta'}
                      </button>
                    </div>
                  </>
                )}

                {mensajeZeta && (
                  <div className="text-xs text-emerald-300 bg-emerald-500/10 border border-emerald-500/25 rounded-lg px-3 py-2">
                    {mensajeZeta}
                  </div>
                )}
              </div>

              <h3 className="text-xs font-bold text-slate-300 uppercase tracking-wider">Productos Facturados en esta Venta</h3>

              <div className="space-y-2">
                {pedidoSeleccionado.items.map((item) => (
                  <div key={item.productoId || item.codigo} className="bg-slate-950 border border-slate-800 p-3 rounded-xl flex items-center justify-between">
                    <div>
                      <div className="font-semibold text-slate-100 text-sm">{item.nombre} <span className="text-xs font-mono text-slate-400">({item.codigo})</span></div>
                      <div className="text-xs text-slate-400">Cantidad: <strong className="text-slate-200">{item.cantidad} un.</strong> • Subtotal: <strong className="text-emerald-400">${(item.precioUnitario * item.cantidad).toLocaleString('es-AR')}</strong></div>
                    </div>
                    <div>
                      <span className="px-2.5 py-1 bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 rounded-md text-xs font-semibold uppercase">
                        {item.cantidad} un.
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
