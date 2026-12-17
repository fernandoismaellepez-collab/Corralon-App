'use client';

import React, { useMemo, useState } from 'react';
import { useInventario } from '@/context/InventarioContext';
import {
  CONFIG_MONEDA_ZETA,
  type NivelCashbackZeta,
  calcularMaximoCanjeTicket,
  calcularPuntosAcumulados,
} from '@/lib/monedaZeta';
import { Coins } from 'lucide-react';

interface MonedaZetaVentaBoxProps {
  clienteId: string;
  totalTicket: number;
  nivelCashback: NivelCashbackZeta;
  onCambiarNivelCashback: (nivel: NivelCashbackZeta) => void;
  puntosCanjeados: number;
  onCambiarPuntosCanjeados: (puntos: number) => void;
}

export default function MonedaZetaVentaBox({
  clienteId,
  totalTicket,
  nivelCashback,
  onCambiarNivelCashback,
  puntosCanjeados,
  onCambiarPuntosCanjeados,
}: MonedaZetaVentaBoxProps) {
  const { clientes } = useInventario();
  const [usarPuntos, setUsarPuntos] = useState(false);

  const cliente = useMemo(
    () => clientes.find((c) => c.id === clienteId),
    [clientes, clienteId]
  );

  const saldoDisponible = Number(cliente?.saldoMonedaZeta) || 0;
  const { maximoPermitidoTicket, maximoCanjeable } = calcularMaximoCanjeTicket(
    totalTicket,
    saldoDisponible
  );

  const puntosAplicados = usarPuntos
    ? Math.max(0, Math.min(puntosCanjeados, maximoCanjeable))
    : 0;

  const montoFinalConDescuento = Math.max(0, totalTicket - puntosAplicados);
  const puntosAcreditar = calcularPuntosAcumulados(
    montoFinalConDescuento,
    nivelCashback
  );

  if (!cliente) {
    return (
      <div className="p-3 rounded-xl bg-slate-900/60 border border-slate-800 text-xs text-slate-400">
        Seleccioná un cliente en la venta para usar o sumar <strong className="text-amber-400">Moneda Zeta</strong>.
      </div>
    );
  }

  return (
    <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-3 text-slate-100">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-bold text-amber-400">
          <Coins className="w-4 h-4" />
          <span>Moneda Zeta — {cliente.nombre}</span>
        </div>
        <span className="text-xs font-semibold text-amber-300">
          Saldo: {saldoDisponible.toLocaleString('es-AR')} pts
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-xs text-slate-400 mb-1">
            Nivel cashback de la venta
          </label>
          <select
            value={nivelCashback}
            onChange={(e) =>
              onCambiarNivelCashback(e.target.value as NivelCashbackZeta)
            }
            className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-100"
          >
            <option value="basico">Básico (1%)</option>
            <option value="intermedio">Intermedio (3%)</option>
            <option value="alto_margen">Alto margen (5%)</option>
          </select>
        </div>

        <div className="flex flex-col justify-end">
          <label className="inline-flex items-center gap-2 text-xs text-slate-200 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={usarPuntos}
              disabled={maximoCanjeable <= 0}
              onChange={(e) => {
                const checked = e.target.checked;
                setUsarPuntos(checked);
                onCambiarPuntosCanjeados(checked ? maximoCanjeable : 0);
              }}
              className="rounded border-slate-700 bg-slate-950 text-amber-500"
            />
            <span>
              Canjear puntos (máx. {maximoCanjeable.toLocaleString('es-AR')} / tope 25% ${maximoPermitidoTicket.toLocaleString('es-AR')})
            </span>
          </label>
        </div>
      </div>

      {usarPuntos && maximoCanjeable > 0 && (
        <div>
          <label className="block text-xs text-slate-400 mb-1">
            Puntos a aplicar en este ticket (1 pt = $1 ARS)
          </label>
          <input
            type="number"
            min={0}
            max={maximoCanjeable}
            value={puntosAplicados}
            onChange={(e) =>
              onCambiarPuntosCanjeados(
                Math.max(0, Math.min(Number(e.target.value) || 0, maximoCanjeable))
              )
            }
            className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-100"
          />
        </div>
      )}

      <div className="pt-2 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="text-slate-400">
          Descuento: <strong className="text-amber-400">${puntosAplicados.toLocaleString('es-AR')}</strong>
        </span>
        <span className="text-slate-400">
          Acredita: <strong className="text-emerald-400">+{puntosAcreditar.toLocaleString('es-AR')} MZ</strong> ({CONFIG_MONEDA_ZETA.diasVigencia}d)
        </span>
      </div>
    </div>
  );
}
