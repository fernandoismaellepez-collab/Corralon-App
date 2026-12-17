'use client';

import { useState, useMemo } from 'react';
import {
  FileText,
  Plus,
  Trash2,
  Printer,
  Send,
  Search,
  Coins,
  Tag,
} from 'lucide-react';
import { useInventario } from '@/context/InventarioContext';
import {
  CONFIG_MONEDA_ZETA,
  type NivelCashbackZeta,
  calcularPuntosAcumulados,
} from '@/lib/monedaZeta';

export default function PresupuestosPage() {
  const { productos } = useInventario();
  const [nombreCliente, setNombreCliente] = useState('');
  const [telefonoCliente, setTelefonoCliente] = useState('');

  // Promoción Zeta desactivada por defecto para que no moleste cuando no hay promo
  const [incluirPromocionZeta, setIncluirPromocionZeta] = useState(false);
  const [nivelCashbackPresupuesto, setNivelCashbackPresupuesto] =
    useState<NivelCashbackZeta>('basico');

  const [itemsPresupuesto, setItemsPresupuesto] = useState<
    {
      productoId: string;
      nombre: string;
      precio: number;
      precioPromocion: number;
      cantidad: number;
    }[]
  >([]);
  const [productoSeleccionado, setProductoSeleccionado] = useState('');
  const [cantidad, setCantidad] = useState(1);
  const [busquedaProducto, setBusquedaProducto] = useState('');

  const productosFiltradosBusqueda = productos.filter((p: any) => {
    const textoBusqueda = busquedaProducto.trim().toLowerCase();
    const nombreProd = String(p.nombre || '').toLowerCase();
    const codigoProd = String(p.codigo || '').toLowerCase();
    return (
      textoBusqueda === '' ||
      nombreProd.includes(textoBusqueda) ||
      codigoProd.includes(textoBusqueda)
    );
  });

  const agregarItem = () => {
    if (!productoSeleccionado) return;
    const prod = productos.find((p: any) => p.id === productoSeleccionado);
    if (!prod) return;

    const cant = Number(cantidad) || 1;
    const existeIndex = itemsPresupuesto.findIndex(
      (i) => i.productoId === prod.id
    );

    if (existeIndex >= 0) {
      const nuevos = [...itemsPresupuesto];
      nuevos[existeIndex].cantidad += cant;
      setItemsPresupuesto(nuevos);
    } else {
      setItemsPresupuesto((prev) => [
        ...prev,
        {
          productoId: prod.id,
          nombre: prod.nombre,
          precio: prod.precio,
          precioPromocion: prod.precio,
          cantidad: cant,
        },
      ]);
    }
    setProductoSeleccionado('');
    setCantidad(1);
    setBusquedaProducto('');
  };

  const eliminarItem = (index: number) => {
    setItemsPresupuesto((prev) => prev.filter((_, i) => i !== index));
  };

  const cambiarPrecioPromocion = (index: number, valor: string) => {
    const nuevos = [...itemsPresupuesto];
    const num = parseFloat(valor.replace(',', '.')) || 0;
    nuevos[index].precioPromocion = num;
    setItemsPresupuesto(nuevos);
  };

  const totalPresupuestoLista = itemsPresupuesto.reduce(
    (acc, item) => acc + item.precio * item.cantidad,
    0
  );

  const totalPresupuestoPromocion = itemsPresupuesto.reduce(
    (acc, item) => acc + item.precioPromocion * item.cantidad,
    0
  );

  const totalFinalVigente = incluirPromocionZeta
    ? totalPresupuestoPromocion
    : totalPresupuestoLista;

  const puntosEstimadosPromo = useMemo(
    () =>
      incluirPromocionZeta
        ? calcularPuntosAcumulados(
            totalPresupuestoPromocion,
            nivelCashbackPresupuesto
          )
        : 0,
    [incluirPromocionZeta, totalPresupuestoPromocion, nivelCashbackPresupuesto]
  );

  const imprimirBoletaPresupuesto = () => {
    if (itemsPresupuesto.length === 0) {
      alert('Agrega al menos un producto para imprimir la boleta.');
      return;
    }

    const ventanaImpresion = window.open('', '_blank');
    if (!ventanaImpresion) return;

    const fechaHoy = new Date().toLocaleDateString('es-AR');
    const clienteTexto = nombreCliente.trim() || 'Consumidor Final';
    const telefonoTexto = telefonoCliente.trim() || 'No especificado';

    const filasHtml = itemsPresupuesto
      .map((item) => {
        const precioUnitarioMostrar = incluirPromocionZeta
          ? item.precioPromocion
          : item.precio;
        const subtotalMostrar = precioUnitarioMostrar * item.cantidad;

        return `
          <tr>
            <td>${item.nombre}</td>
            <td class="text-center">${item.cantidad}</td>
            <td class="text-right">$${item.precio.toLocaleString('es-AR')}</td>
            ${
              incluirPromocionZeta
                ? `<td class="text-right">$${item.precioPromocion.toLocaleString('es-AR')}</td>`
                : ''
            }
            <td class="text-right font-bold">$${subtotalMostrar.toLocaleString('es-AR')}</td>
          </tr>
        `;
      })
      .join('');

    const html = `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8" />
          <title>Presupuesto - ZETA CORRALÓN</title>
          <style>
            @page { size: A4 portrait; margin: 14mm; }
            * { box-sizing: border-box; }
            body {
              font-family: Arial, Helvetica, sans-serif;
              margin: 0;
              padding: 0;
              color: #111827;
              background: #fff;
              font-size: 12px;
            }
            .sheet {
              width: 100%;
              max-width: 760px;
              margin: 0 auto;
              page-break-inside: avoid;
              break-inside: avoid;
            }
            .header {
              display: flex;
              justify-content: space-between;
              align-items: flex-start;
              border-bottom: 3px solid #ea580c;
              padding-bottom: 12px;
              margin-bottom: 16px;
            }
            .brand h1 {
              margin: 0;
              font-size: 24px;
              font-weight: 900;
              color: #ea580c;
              letter-spacing: 0.4px;
            }
            .brand p {
              margin: 3px 0 0;
              font-size: 11px;
              color: #4b5563;
            }
            .doc-box {
              text-align: right;
            }
            .doc-box h2 {
              margin: 0;
              font-size: 16px;
              font-weight: 800;
              color: #111827;
            }
            .doc-box p {
              margin: 3px 0 0;
              font-size: 11px;
              color: #4b5563;
            }
            .client-card {
              background: #f9fafb;
              border: 1px solid #e5e7eb;
              border-left: 4px solid #ea580c;
              padding: 10px 14px;
              border-radius: 6px;
              margin-bottom: 16px;
              display: flex;
              justify-content: space-between;
              gap: 12px;
            }
            .client-card p {
              margin: 2px 0;
            }
            table {
              width: 100%;
              border-collapse: collapse;
              margin-bottom: 16px;
            }
            th, td {
              border: 1px solid #d1d5db;
              padding: 8px 10px;
            }
            th {
              background: #f3f4f6;
              color: #1f2937;
              font-size: 11px;
              text-transform: uppercase;
            }
            tr {
              page-break-inside: avoid;
              break-inside: avoid;
            }
            .text-right { text-align: right; }
            .text-center { text-align: center; }
            .font-bold { font-weight: 700; }
            .totals {
              margin-left: auto;
              width: 310px;
              border: 1px solid #e5e7eb;
              border-radius: 8px;
              padding: 12px 14px;
              background: #fafafa;
            }
            .total-row {
              display: flex;
              justify-content: space-between;
              margin-bottom: 6px;
              font-size: 12px;
            }
            .total-main {
              display: flex;
              justify-content: space-between;
              border-top: 2px solid #111827;
              padding-top: 8px;
              margin-top: 6px;
              font-size: 16px;
              font-weight: 900;
              color: #111827;
            }
            .promo-note {
              margin-top: 6px;
              padding-top: 6px;
              border-top: 1px dashed #d1d5db;
              font-size: 11px;
              color: #b45309;
              font-weight: 600;
            }
            .footer-note {
              margin-top: 22px;
              padding-top: 10px;
              border-top: 1px solid #e5e7eb;
              font-size: 11px;
              color: #6b7280;
              text-align: center;
            }
          </style>
        </head>
        <body>
          <div class="sheet">
            <div class="header">
              <div class="brand">
                <h1>ZETA CORRALÓN</h1>
                <p>Av. Pres. Juan Domingo Perón 4275, Presidente Derqui</p>
                <p>WhatsApp / Tel: 11 6830 4581</p>
              </div>
              <div class="doc-box">
                <h2>PRESUPUESTO</h2>
                <p><strong>Fecha:</strong> ${fechaHoy}</p>
                <p><strong>Validez:</strong> 7 días</p>
              </div>
            </div>

            <div class="client-card">
              <div>
                <p><strong>Cliente:</strong> ${clienteTexto}</p>
                <p><strong>Teléfono:</strong> ${telefonoTexto}</p>
              </div>
              <div class="text-right">
                <p><strong>Modalidad:</strong> Cotización informativa</p>
                <p><strong>Stock:</strong> Sujeto a disponibilidad</p>
              </div>
            </div>

            <table>
              <thead>
                <tr>
                  <th>Producto</th>
                  <th class="text-center">Cant.</th>
                  <th class="text-right">Precio Lista</th>
                  ${
                    incluirPromocionZeta
                      ? '<th class="text-right">Promo Z</th>'
                      : ''
                  }
                  <th class="text-right">Subtotal</th>
                </tr>
              </thead>
              <tbody>
                ${filasHtml}
              </tbody>
            </table>

            <div class="totals">
              <div class="total-row">
                <span>Total Precio Lista:</span>
                <span>$${totalPresupuestoLista.toLocaleString('es-AR')}</span>
              </div>
              ${
                incluirPromocionZeta
                  ? `
                    <div class="total-row">
                      <span>Total Promoción Z:</span>
                      <span>$${totalPresupuestoPromocion.toLocaleString('es-AR')}</span>
                    </div>
                    <div class="promo-note">
                      Moneda Zeta estimada: +${puntosEstimadosPromo.toLocaleString('es-AR')} pts
                      (vigencia ${CONFIG_MONEDA_ZETA.diasVigencia} días, canje hasta ${CONFIG_MONEDA_ZETA.topeCoberturaTicket * 100}%)
                    </div>
                  `
                  : ''
              }
              <div class="total-main">
                <span>TOTAL:</span>
                <span>$${totalFinalVigente.toLocaleString('es-AR')}</span>
              </div>
            </div>

            <div class="footer-note">
              Presupuesto de carácter informativo. No implica reserva de mercadería ni comprobante fiscal.
            </div>
          </div>
        </body>
      </html>
    `;

    ventanaImpresion.document.write(html);
    ventanaImpresion.document.close();
    ventanaImpresion.focus();
    setTimeout(() => {
      ventanaImpresion.print();
    }, 250);
  };

  const generarImagenPresupuestoBlob = async (): Promise<Blob | null> => {
    const ancho = 900;
    const alturaFila = 54;
    const alturaBase = incluirPromocionZeta ? 520 : 450;
    const alto = Math.max(640, alturaBase + itemsPresupuesto.length * alturaFila);

    const canvas = document.createElement('canvas');
    canvas.width = ancho;
    canvas.height = alto;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    // Fondo limpio tipo tarjeta de presupuesto
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, ancho, alto);

    ctx.fillStyle = '#111827';
    ctx.fillRect(28, 28, ancho - 56, alto - 56);

    ctx.strokeStyle = '#ea580c';
    ctx.lineWidth = 3;
    ctx.strokeRect(28, 28, ancho - 56, alto - 56);

    // Encabezado marca
    ctx.fillStyle = '#f97316';
    ctx.font = '900 32px Arial, sans-serif';
    ctx.fillText('ZETA CORRALÓN', 56, 82);

    ctx.fillStyle = '#9ca3af';
    ctx.font = '15px Arial, sans-serif';
    ctx.fillText('Presupuesto de Materiales · Presidente Derqui', 56, 108);

    ctx.fillStyle = '#f3f4f6';
    ctx.font = 'bold 16px Arial, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(`Fecha: ${new Date().toLocaleDateString('es-AR')}`, ancho - 56, 78);
    ctx.fillStyle = '#d1d5db';
    ctx.font = '14px Arial, sans-serif';
    ctx.fillText('Válido por 7 días', ancho - 56, 104);
    ctx.textAlign = 'left';

    // Datos del cliente
    ctx.fillStyle = '#1f2937';
    ctx.fillRect(56, 130, ancho - 112, 66);
    ctx.fillStyle = '#f9fafb';
    ctx.font = 'bold 16px Arial, sans-serif';
    ctx.fillText(
      `Cliente: ${nombreCliente.trim() || 'Consumidor Final'}`,
      74,
      158
    );
    ctx.fillStyle = '#d1d5db';
    ctx.font = '14px Arial, sans-serif';
    ctx.fillText(
      `Teléfono: ${telefonoCliente.trim() || 'No especificado'}`,
      74,
      182
    );

    // Cabecera de tabla
    let y = 228;
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(56, y, ancho - 112, 40);

    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 13px Arial, sans-serif';
    ctx.fillText('PRODUCTO', 72, y + 25);
    ctx.textAlign = 'center';
    ctx.fillText('CANT.', 535, y + 25);
    ctx.textAlign = 'right';
    if (incluirPromocionZeta) {
      ctx.fillText('LISTA', 665, y + 25);
      ctx.fillText('PROMO Z', 750, y + 25);
    } else {
      ctx.fillText('UNITARIO', 685, y + 25);
    }
    ctx.fillText('SUBTOTAL', ancho - 72, y + 25);
    ctx.textAlign = 'left';

    y += 40;

    // Filas de productos
    itemsPresupuesto.forEach((item, idx) => {
      const filaY = y + idx * alturaFila;
      ctx.fillStyle = idx % 2 === 0 ? '#111827' : '#161f30';
      ctx.fillRect(56, filaY, ancho - 112, alturaFila);

      ctx.strokeStyle = '#1f2937';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(56, filaY + alturaFila);
      ctx.lineTo(ancho - 56, filaY + alturaFila);
      ctx.stroke();

      const nombreCorto =
        item.nombre.length > 36
          ? `${item.nombre.slice(0, 36)}...`
          : item.nombre;
      const unitario = incluirPromocionZeta ? item.precioPromocion : item.precio;
      const subtotal = unitario * item.cantidad;

      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 15px Arial, sans-serif';
      ctx.fillText(nombreCorto, 72, filaY + 32);

      ctx.textAlign = 'center';
      ctx.fillStyle = '#cbd5e1';
      ctx.fillText(String(item.cantidad), 535, filaY + 32);

      ctx.textAlign = 'right';
      if (incluirPromocionZeta) {
        ctx.fillStyle = '#94a3b8';
        ctx.fillText(`$${item.precio.toLocaleString('es-AR')}`, 665, filaY + 32);
        ctx.fillStyle = '#fbbf24';
        ctx.fillText(
          `$${item.precioPromocion.toLocaleString('es-AR')}`,
          750,
          filaY + 32
        );
      } else {
        ctx.fillStyle = '#cbd5e1';
        ctx.fillText(`$${item.precio.toLocaleString('es-AR')}`, 685, filaY + 32);
      }

      ctx.fillStyle = '#34d399';
      ctx.font = 'bold 15px Arial, sans-serif';
      ctx.fillText(`$${subtotal.toLocaleString('es-AR')}`, ancho - 72, filaY + 32);
      ctx.textAlign = 'left';
    });

    const totalY = y + itemsPresupuesto.length * alturaFila + 28;

    if (incluirPromocionZeta) {
      ctx.fillStyle = '#9ca3af';
      ctx.font = '15px Arial, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(
        `Total Lista: $${totalPresupuestoLista.toLocaleString('es-AR')}`,
        ancho - 56,
        totalY
      );
      ctx.fillStyle = '#34d399';
      ctx.font = '14px Arial, sans-serif';
      ctx.fillText(
        `Moneda Zeta estimada: +${puntosEstimadosPromo.toLocaleString('es-AR')} pts`,
        ancho - 56,
        totalY + 24
      );
      ctx.fillStyle = '#fbbf24';
      ctx.font = '900 24px Arial, sans-serif';
      ctx.fillText(
        `TOTAL PROMO Z: $${totalPresupuestoPromocion.toLocaleString('es-AR')}`,
        ancho - 56,
        totalY + 58
      );
    } else {
      ctx.fillStyle = '#34d399';
      ctx.font = '900 24px Arial, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(
        `TOTAL: $${totalPresupuestoLista.toLocaleString('es-AR')}`,
        ancho - 56,
        totalY + 12
      );
    }
    ctx.textAlign = 'left';

    ctx.fillStyle = '#6b7280';
    ctx.font = '13px Arial, sans-serif';
    ctx.fillText(
      'Presupuesto informativo · No reserva stock · Consultas: 11 6830 4581',
      56,
      alto - 46
    );

    return new Promise((resolve) => {
      canvas.toBlob((blob) => resolve(blob), 'image/png');
    });
  };

    const enviarWhatsAppPresupuesto = async () => {
    if (!telefonoCliente || itemsPresupuesto.length === 0) {
      alert(
        'Por favor, ingresa el teléfono del cliente y al menos un producto para enviar el presupuesto.'
      );
      return;
    }

    let telefonoLimpio = telefonoCliente.replace(/\D/g, '');
    if (telefonoLimpio && !telefonoLimpio.startsWith('54')) {
      telefonoLimpio = `549${telefonoLimpio}`;
    }

    const clienteTexto = nombreCliente.trim() || 'Consumidor Final';
    let mensaje = `*PRESUPUESTO - ZETA CORRALÓN*\nCliente: ${clienteTexto}\n\n*Detalle:*\n`;

    itemsPresupuesto.forEach((i) => {
      const unitario = incluirPromocionZeta ? i.precioPromocion : i.precio;
      mensaje += `- ${i.cantidad}x ${i.nombre}: $${(
        unitario * i.cantidad
      ).toLocaleString('es-AR')}\n`;
    });

    if (incluirPromocionZeta) {
      mensaje += `\nTotal Lista: $${totalPresupuestoLista.toLocaleString('es-AR')}`;
      mensaje += `\n*TOTAL PROMO Z: $${totalPresupuestoPromocion.toLocaleString('es-AR')}*`;
      mensaje += `\n*Moneda Zeta:* +${puntosEstimadosPromo.toLocaleString('es-AR')} pts`;
    } else {
      mensaje += `\n*TOTAL: $${totalPresupuestoLista.toLocaleString('es-AR')}*`;
    }

    mensaje += `\n\n_Presupuesto informativo, válido por 7 días. No reserva stock._`;

    const blobImagen = await generarImagenPresupuestoBlob();

    // Solo usar el menú nativo "Compartir" en celulares (en Windows abre el panel de la PC y no WhatsApp)
    const esMovil =
      typeof navigator !== 'undefined' &&
      /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

    if (blobImagen) {
      const archivoImagen = new File(
        [blobImagen],
        `presupuesto-${clienteTexto.toLowerCase().replace(/\s+/g, '-')}.png`,
        { type: 'image/png' }
      );

      if (
        esMovil &&
        typeof navigator.canShare === 'function' &&
        navigator.canShare({ files: [archivoImagen] })
      ) {
        try {
          await navigator.share({
            files: [archivoImagen],
            title: 'Presupuesto - Zeta Corralón',
            text: mensaje,
          });
          return;
        } catch (err: any) {
          if (err?.name === 'AbortError') return;
        }
      }

      // En PC: copia la imagen al portapapeles (para solo hacer Ctrl+V en WhatsApp) y además la descarga
      try {
        if (navigator.clipboard && typeof ClipboardItem !== 'undefined') {
          await navigator.clipboard.write([
            new ClipboardItem({ 'image/png': blobImagen }),
          ]);
        }
      } catch {
        // Si el navegador bloquea el portapapeles, sigue con la descarga normal
      }

      const urlDescarga = URL.createObjectURL(blobImagen);
      const link = document.createElement('a');
      link.href = urlDescarga;
      link.download = archivoImagen.name;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(urlDescarga), 4000);
    }

    const urlWhatsApp = `https://api.whatsapp.com/send?phone=${telefonoLimpio}&text=${encodeURIComponent(
      mensaje
    )}`;
    window.open(urlWhatsApp, '_blank');
  };


  return (
    <div className="p-8 space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-slate-100 flex items-center gap-3">
            <FileText className="w-8 h-8 text-amber-500" /> Presupuestos Rápidos
          </h1>
          <p className="text-slate-400 text-sm mt-1">
            Herramienta informativa para cotizar a clientes sin descontar stock ni generar registros en el sistema.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* FORMULARIO DE CLIENTE Y PRODUCTOS */}
        <div className="lg:col-span-1 bg-slate-900 border border-slate-800 p-6 rounded-2xl space-y-4 shadow-xl">
          <h2 className="text-lg font-bold text-white border-b border-slate-800 pb-3">
            Datos del Cliente
          </h2>
          <div>
            <label className="block text-xs text-slate-400 mb-1">
              Nombre del Cliente
            </label>
            <input
              type="text"
              value={nombreCliente}
              onChange={(e) => setNombreCliente(e.target.value)}
              className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm text-white focus:outline-none focus:border-amber-500"
              placeholder="Ej. Juan Pérez"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">
              Teléfono (WhatsApp)
            </label>
            <input
              type="text"
              value={telefonoCliente}
              onChange={(e) => setTelefonoCliente(e.target.value)}
              className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm text-white focus:outline-none focus:border-amber-500"
              placeholder="Ej. 11 2345-6789"
            />
          </div>

          {/* PROMOCIÓN ZETA OPCIONAL */}
          <div className="bg-slate-950 border border-slate-800 rounded-xl p-3.5 space-y-3">
            <label className="flex items-center justify-between cursor-pointer select-none">
              <span className="text-xs font-bold text-slate-200 flex items-center gap-2">
                <Tag className="w-4 h-4 text-amber-400" />
                Aplicar Promoción Zeta
              </span>
              <input
                type="checkbox"
                checked={incluirPromocionZeta}
                onChange={(e) => setIncluirPromocionZeta(e.target.checked)}
                className="w-4 h-4 rounded bg-slate-900 border-slate-700 text-amber-500 focus:ring-amber-500 cursor-pointer"
              />
            </label>

            {incluirPromocionZeta && (
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">
                  Cashback Moneda Zeta (referencia)
                </label>
                <select
                  value={nivelCashbackPresupuesto}
                  onChange={(e) =>
                    setNivelCashbackPresupuesto(
                      e.target.value as NivelCashbackZeta
                    )
                  }
                  className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg text-xs text-white focus:outline-none focus:border-amber-500"
                >
                  <option value="basico">Básico (1%)</option>
                  <option value="intermedio">Intermedio (3%)</option>
                  <option value="alto_margen">Alto margen (5%)</option>
                </select>
              </div>
            )}
          </div>

          <h2 className="text-lg font-bold text-white border-b border-slate-800 pb-3 pt-2">
            Agregar Productos
          </h2>

          <div>
            <label className="block text-xs text-slate-400 mb-1">
              Filtrar Productos
            </label>
            <div className="relative mb-2">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Buscar por palabra (ej. arena)..."
                value={busquedaProducto}
                onChange={(e) => setBusquedaProducto(e.target.value)}
                className="w-full pl-9 pr-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-100 focus:outline-none focus:border-amber-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1">
              Seleccionar Producto
            </label>
            <select
              value={productoSeleccionado}
              onChange={(e) => setProductoSeleccionado(e.target.value)}
              className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm text-white focus:outline-none focus:border-amber-500"
            >
              <option value="">-- Seleccionar producto --</option>
              {productosFiltradosBusqueda.map((p: any) => (
                <option key={p.id} value={p.id}>
                  {p.nombre} (${p.precio.toLocaleString('es-AR')})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Cantidad</label>
            <input
              type="number"
              min="1"
              value={cantidad}
              onChange={(e) => setCantidad(Number(e.target.value))}
              className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm text-white focus:outline-none focus:border-amber-500"
            />
          </div>
          <button
            onClick={agregarItem}
            className="w-full py-2.5 bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold rounded-lg text-sm flex items-center justify-center gap-2 cursor-pointer transition-colors"
          >
            <Plus className="w-4 h-4" /> Agregar al Presupuesto
          </button>
        </div>

        {/* VISTA PREVIA DEL PRESUPUESTO */}
        <div className="lg:col-span-2 bg-slate-900 border border-slate-800 p-6 rounded-2xl flex flex-col justify-between shadow-xl">
          <div>
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center border-b border-slate-800 pb-4 mb-4 gap-4">
              <div>
                <h3 className="text-xl font-bold text-white">
                  Vista Previa de Cotización
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Cliente:{' '}
                  <strong className="text-slate-200">
                    {nombreCliente || 'Consumidor Final'}
                  </strong>
                </p>
              </div>

              <div className="flex flex-wrap gap-4">
                <div className="text-right">
                  <span className="text-[11px] text-slate-400 block">
                    Total Precio Lista
                  </span>
                  <span
                    className={`font-bold font-mono ${
                      incluirPromocionZeta
                        ? 'text-lg text-slate-300'
                        : 'text-2xl text-emerald-400'
                    }`}
                  >
                    $
                    {totalPresupuestoLista.toLocaleString('es-AR', {
                      minimumFractionDigits: 2,
                    })}
                  </span>
                </div>

                {incluirPromocionZeta && (
                  <>
                    <div className="text-right border-l border-slate-800 pl-4">
                      <span className="text-[11px] text-amber-400 block font-semibold">
                        Total Beneficio Z
                      </span>
                      <span className="text-xl font-black text-amber-400 font-mono">
                        $
                        {totalPresupuestoPromocion.toLocaleString('es-AR', {
                          minimumFractionDigits: 2,
                        })}
                      </span>
                    </div>
                    <div className="text-right border-l border-slate-800 pl-4">
                      <span className="text-[11px] text-emerald-400 block font-semibold inline-flex items-center gap-1 justify-end">
                        <Coins className="w-3 h-3" /> Moneda Zeta
                      </span>
                      <span className="text-sm font-bold text-emerald-400 font-mono">
                        +{puntosEstimadosPromo.toLocaleString('es-AR')} pts
                      </span>
                    </div>
                  </>
                )}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm text-slate-300">
                <thead className="bg-slate-950 text-slate-400 text-xs uppercase border-b border-slate-800">
                  <tr>
                    <th className="px-4 py-3">Producto</th>
                    <th className="px-4 py-3 text-center">Cant.</th>
                    <th className="px-4 py-3 text-right">Precio Lista</th>
                    {incluirPromocionZeta && (
                      <th className="px-4 py-3 text-right">Precio Promo Z</th>
                    )}
                    <th className="px-4 py-3 text-right">
                      {incluirPromocionZeta ? 'Subtotal Promo Z' : 'Subtotal'}
                    </th>
                    <th className="px-4 py-3 text-right">Acción</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {itemsPresupuesto.length > 0 ? (
                    itemsPresupuesto.map((item, index) => {
                      const subtotalItem = incluirPromocionZeta
                        ? item.precioPromocion * item.cantidad
                        : item.precio * item.cantidad;

                      return (
                        <tr key={index} className="hover:bg-slate-800/40">
                          <td className="px-4 py-3 font-medium text-white">
                            {item.nombre}
                          </td>
                          <td className="px-4 py-3 text-center">
                            {item.cantidad}
                          </td>
                          <td className="px-4 py-3 text-right text-slate-400 font-mono">
                            ${item.precio.toLocaleString('es-AR')}
                          </td>
                          {incluirPromocionZeta && (
                            <td className="px-4 py-3 text-right">
                              <input
                                type="text"
                                inputMode="decimal"
                                value={item.precioPromocion}
                                onChange={(e) =>
                                  cambiarPrecioPromocion(index, e.target.value)
                                }
                                className="w-24 bg-slate-950 border border-amber-500/40 focus:border-amber-500 text-amber-300 font-bold text-right rounded px-2 py-1 text-xs focus:outline-none font-mono"
                              />
                            </td>
                          )}
                          <td className="px-4 py-3 text-right font-bold text-emerald-400 font-mono">
                            ${subtotalItem.toLocaleString('es-AR')}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <button
                              onClick={() => eliminarItem(index)}
                              className="text-slate-400 hover:text-rose-400 cursor-pointer p-1"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td
                        colSpan={incluirPromocionZeta ? 6 : 5}
                        className="px-4 py-16 text-center text-slate-500"
                      >
                        No hay productos agregados en este presupuesto. (Módulo meramente informativo).
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-6 border-t border-slate-800 mt-6">
            <button
              onClick={imprimirBoletaPresupuesto}
              className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl text-sm font-bold flex items-center gap-2 cursor-pointer transition-colors"
            >
              <Printer className="w-4 h-4" /> Imprimir
            </button>
            <button
              onClick={enviarWhatsAppPresupuesto}
              className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-sm font-bold flex items-center gap-2 cursor-pointer transition-colors"
            >
              <Send className="w-4 h-4" /> Enviar por WhatsApp
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
