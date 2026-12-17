'use client';

// 1. Importar en la cabecera de InventarioContext.tsx:
import {
  calcularPuntosAcumulados,
  CONFIG_MONEDA_ZETA,
  type NivelCashbackZeta,
} from '@/lib/monedaZeta';

// 2. Helper interno para sumar MZ y registrar movimiento a un cliente:
const aplicarAcreditacionZetaACliente = (
  cliente: Cliente,
  montoCompra: number,
  descripcion: string,
  nivelCashback: NivelCashbackZeta = 'basico',
  esPagoEfectivo = false
): Cliente => {
  const base = normalizarCliente(cliente);
  const puntosGanados = calcularPuntosAcumulados(
    Math.max(0, Number(montoCompra) || 0),
    nivelCashback,
    esPagoEfectivo
  );
  if (puntosGanados <= 0) return base;

  const ahora = new Date();
  const vence = new Date(ahora);
  vence.setDate(vence.getDate() + CONFIG_MONEDA_ZETA.diasVigencia);

  const nuevoMovimiento: MovimientoMonedaZeta = {
    id: `MZ-${ahora.getTime()}-${Math.floor(Math.random() * 1000)}`,
    fecha: ahora.toISOString(),
    venceEn: vence.toISOString(),
    tipo: 'acumulacion',
    puntos: puntosGanados,
    montoTicket: montoCompra,
    descripcion,
  };

  const movsPrevios = Array.isArray(base.movimientosZeta)
    ? base.movimientosZeta
    : [];

  return {
    ...base,
    saldoMonedaZeta: (Number(base.saldoMonedaZeta) || 0) + puntosGanados,
    ultimaActualizacionZeta: ahora.toISOString(),
    movimientosZeta: [nuevoMovimiento, ...movsPrevios],
  };
};

import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useRef,
  useCallback,
} from 'react';
import { supabase } from '@/lib/supabase';

export interface Producto {
  id: string;
  codigo: string;
  nombre: string;
  categoria?: string;
  precio: number;
  precioEfectivo?: number;
  stockActual: number;
  stockMinimo: number;
  cantidadReservada: number;
  cantidadEnAcopio: number;
  proveedorPredeterminado?: string;
}

export interface Proveedor {
  id: string;
  nombre: string;
  contacto?: string;
  telefono?: string;
  email?: string;
  direccion?: string;
  cuit?: string;
}

export interface DetalleAcopio {
  esAcopio: boolean;
  diasResguardo: number;
  fechaEntregaPactada?: string;
  cantidadAcopiadaInicial: number;
  cantidadPendienteRetiro: number;
}

export interface ItemPedido {
  productoId: string;
  codigo: string;
  nombre: string;
  precioUnitario: number;
  cantidad: number;
  estadoItem?: 'Pendiente' | 'Entregado' | 'Anulado';
  acopio?: DetalleAcopio;
}

export interface MovimientoMonedaZeta {
  id: string;
  fecha: string;
  tipo: 'acumulacion' | 'canje' | 'vencimiento' | 'ajuste';
  puntos: number;
  montoTicket?: number;
  descripcion: string;
  venceEn?: string;
}

export interface Cliente {
  id: string;
  nombre: string;
  telefono: string;
  direccion: string;
  dni?: string;
  saldoMonedaZeta?: number;
  ultimaActualizacionZeta?: string;
  movimientosZeta?: MovimientoMonedaZeta[];
}

export interface Pedido {
  id: string;
  nroPedido: string;
  clienteId: string;
  nombreCliente: string;
  telefonoCliente: string;
  direccionEntrega: string;
  requiereGrua: 'SI' | 'NO';
  items: ItemPedido[];
  total: number;
  estado: 'Pendiente' | 'Preparado' | 'Entregado' | 'Cancelado';
  fecha: string;
  observacionCancelacion?: string;
}

export interface UsuarioSistema {
  id: string;
  nombre: string;
  apellido: string;
  email: string;
  rol: 'operador' | 'ejecutivo';
}

export interface MensajeChat {
  id: string;
  remitente: string;
  texto: string;
  hora: string;
  editado?: boolean;
  esZumbido?: boolean;
}

export interface InventarioContextType {
  productos: Producto[];
  pedidos: Pedido[];
  clientes: Cliente[];
  proveedores: Proveedor[];
  usuarios: UsuarioSistema[];
  mensajesChat: MensajeChat[];
  gastosFijos: number;
  rolUsuario: 'operador' | 'ejecutivo';
  sincronizando: boolean;
  setRolUsuario: (rol: 'operador' | 'ejecutivo') => void;
  setGastosFijos: (gastos: number) => void;
  agregarProducto: (
    producto: Omit<Producto, 'id' | 'cantidadReservada' | 'cantidadEnAcopio'>
  ) => void;
  eliminarProducto: (id: string) => void;
  actualizarStock: (
    id: string,
    cantidad: number,
    tipo: 'entrada' | 'salida' | 'ajuste',
    campo?: 'stockActual' | 'cantidadEnAcopio' | 'cantidadReservada'
  ) => void;
  actualizarProductoCompleto: (productoActualizado: Producto) => void;
  importarOActualizarProductosMasivo: (
    nuevosProductos: {
      nombre: string;
      categoria?: string;
      precio: number;
      precioEfectivo?: number;
      stock: number;
      proveedor?: string;
    }[]
  ) => void;
  agregarProveedor: (proveedor: Omit<Proveedor, 'id'>) => void;
  actualizarProveedor: (proveedorActualizado: Proveedor) => void;
  eliminarProveedor: (id: string) => void;
  guardarClientesZeta: (clientesActualizados: Cliente[]) => Promise<void>;
  registrarPedido: (pedido: Omit<Pedido, 'id' | 'nroPedido' | 'fecha'>) => void;
  actualizarEstadoPedido: (id: string, estado: Pedido['estado']) => void;
  actualizarRetiroAcopio: (
    pedidoId: string,
    productoId: string,
    cantidadRetirada: number
  ) => void;
  actualizarPedidoCompleto: (pedidoActualizado: Pedido) => void;
  registrarRecepcionCompra: (
    itemsCompra: { productoId: string; cantidad: number }[]
  ) => void;
  agregarUsuario: (usuario: Omit<UsuarioSistema, 'id'>) => void;
  eliminarUsuario: (id: string) => void;
  restablecerInventario: () => void;

  /* FUNCIONES DEL CHAT */
  enviarMensajeChat: (mensaje: Omit<MensajeChat, 'id'>) => void;
  actualizarMensajeChat: (id: string, nuevoTexto: string) => void;
  eliminarMensajeChat: (id: string) => void;
  forzarSincronizacionChat: () => Promise<void>;
}

const normalizarCliente = (c: any): Cliente => ({
  id: String(c?.id ?? ''),
  nombre: String(c?.nombre ?? ''),
  telefono: String(c?.telefono ?? ''),
  direccion: String(c?.direccion ?? ''),
  dni: c?.dni ? String(c.dni) : undefined,
  saldoMonedaZeta:
    Number(
      c?.saldoMonedaZeta ??
        c?.saldo_moneda_zeta ??
        c?.monedaZeta ??
        c?.puntosZeta ??
        0
    ) || 0,
  ultimaActualizacionZeta:
    c?.ultimaActualizacionZeta ?? c?.ultima_actualizacion_zeta,
  movimientosZeta: Array.isArray(c?.movimientosZeta)
    ? c.movimientosZeta
    : Array.isArray(c?.movimientos_zeta)
    ? c.movimientos_zeta
    : [],
});

export const InventarioContext = createContext<InventarioContextType | undefined>(
  undefined
);

export function useInventario() {
  const context = useContext(InventarioContext);
  if (!context) {
    throw new Error('useInventario debe usarse dentro de un InventarioProvider');
  }
  return context;
}

export function InventarioProvider({ children }: { children: React.ReactNode }) {
  const [usuarios, setUsuarios] = useState<UsuarioSistema[]>([]);
  const [gastosFijos, setGastosFijos] = useState<number>(500000);
  const [productos, setProductos] = useState<Producto[]>([]);
  const [pedidos, setPedidos] = useState<Pedido[]>([]);
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [proveedores, setProveedores] = useState<Proveedor[]>([]);
  const [mensajesChat, setMensajesChat] = useState<MensajeChat[]>([]);
  const [rolUsuario, setRolUsuario] = useState<'operador' | 'ejecutivo'>(
    'operador'
  );
  const [sincronizando, setSincronizando] = useState<boolean>(true);

  const ultimaEscrituraLocalRef = useRef<Record<string, number>>({});

  const escribirLocal = useCallback((clave: string, datos: any) => {
    if (typeof window === 'undefined') return;
    try {
      const serializado =
        typeof datos === 'object' ? JSON.stringify(datos) : String(datos);
      localStorage.setItem(`inventario_${clave}`, serializado);

      if (clave === 'clientes') {
        localStorage.setItem('corralon_clientes', serializado);
      } else if (clave === 'productos') {
        localStorage.setItem('corralon_productos', serializado);
      } else if (clave === 'pedidos') {
        localStorage.setItem('corralon_pedidos', serializado);
      } else if (clave === 'proveedores') {
        localStorage.setItem('corralon_proveedores', serializado);
        localStorage.setItem('proveedores', serializado);
      } else if (clave === 'usuarios') {
        localStorage.setItem('corralon_usuarios', serializado);
      } else if (clave === 'mensajesChat') {
        localStorage.setItem('corralon_chat_mensajes', serializado);
      } else if (clave === 'gastosFijos') {
        localStorage.setItem('corralon_gastos_fijos', serializado);
      }
    } catch (e) {
      console.error(`Error escribiendo localStorage (${clave}):`, e);
    }
  }, []);

  const cargarDatosDeNube = useCallback(
    async (esSilencioso = false) => {
      try {
        const { data, error } = await supabase.from('app_data').select('*');
        if (error) {
          if (!esSilencioso) {
            console.error('Error al sincronizar con Supabase:', error);
          }
          return;
        }

        if (data && data.length > 0) {
          const mapaNube: Record<string, any> = {};
          const updatedAtNube: Record<string, number> = {};

          data.forEach((row: any) => {
            mapaNube[row.id] = row.payload;
            updatedAtNube[row.id] = row.updated_at
              ? new Date(row.updated_at).getTime()
              : 0;
          });

          const puedeAplicarNube = (clave: string) => {
            if (!(clave in mapaNube)) return false;
            const localTs = ultimaEscrituraLocalRef.current[clave] || 0;
            const nubeTs = updatedAtNube[clave] || 0;
            if (Date.now() - localTs < 5000 && nubeTs < localTs) {
              return false;
            }
            return true;
          };

          if (puedeAplicarNube('productos') && Array.isArray(mapaNube['productos'])) {
            setProductos(mapaNube['productos']);
            escribirLocal('productos', mapaNube['productos']);
          }
          if (puedeAplicarNube('pedidos') && Array.isArray(mapaNube['pedidos'])) {
            setPedidos(mapaNube['pedidos']);
            escribirLocal('pedidos', mapaNube['pedidos']);
          }
          if (puedeAplicarNube('clientes') && Array.isArray(mapaNube['clientes'])) {
            const clientesNormalizados =
              mapaNube['clientes'].map(normalizarCliente);
            setClientes(clientesNormalizados);
            escribirLocal('clientes', clientesNormalizados);
          }
          if (
            puedeAplicarNube('proveedores') &&
            Array.isArray(mapaNube['proveedores'])
          ) {
            setProveedores(mapaNube['proveedores']);
            escribirLocal('proveedores', mapaNube['proveedores']);
          }
          if (puedeAplicarNube('usuarios') && Array.isArray(mapaNube['usuarios'])) {
            setUsuarios(mapaNube['usuarios']);
            escribirLocal('usuarios', mapaNube['usuarios']);
          }
          if (
            puedeAplicarNube('mensajesChat') &&
            Array.isArray(mapaNube['mensajesChat'])
          ) {
            setMensajesChat(mapaNube['mensajesChat']);
            escribirLocal('mensajesChat', mapaNube['mensajesChat']);
          }
          if (
            puedeAplicarNube('gastosFijos') &&
            mapaNube['gastosFijos'] !== undefined
          ) {
            const gastosNum = Number(mapaNube['gastosFijos']) || 0;
            setGastosFijos(gastosNum);
            escribirLocal('gastosFijos', gastosNum);
          }
        }
      } catch (err) {
        if (!esSilencioso) {
          console.error('Excepción al cargar datos:', err);
        }
      }
    },
    [escribirLocal]
  );

  useEffect(() => {
    async function inicializar() {
      let prodsLocal: Producto[] = [];
      let pedsLocal: Pedido[] = [];
      let clisLocal: Cliente[] = [];
      let provsLocal: Proveedor[] = [];
      let usrsLocal: UsuarioSistema[] = [];
      let msgsLocal: MensajeChat[] = [];
      let gastosLocal = 500000;

      if (typeof window !== 'undefined') {
        try {
          prodsLocal = JSON.parse(
            localStorage.getItem('inventario_productos') ||
              localStorage.getItem('corralon_productos') ||
              '[]'
          );
          pedsLocal = JSON.parse(
            localStorage.getItem('inventario_pedidos') ||
              localStorage.getItem('corralon_pedidos') ||
              '[]'
          );
          const rawClientes = JSON.parse(
            localStorage.getItem('inventario_clientes') ||
              localStorage.getItem('corralon_clientes') ||
              '[]'
          );
          clisLocal = Array.isArray(rawClientes)
            ? rawClientes.map(normalizarCliente)
            : [];
          provsLocal = JSON.parse(
            localStorage.getItem('inventario_proveedores') ||
              localStorage.getItem('corralon_proveedores') ||
              localStorage.getItem('proveedores') ||
              '[]'
          );
          usrsLocal = JSON.parse(
            localStorage.getItem('inventario_usuarios') ||
              localStorage.getItem('corralon_usuarios') ||
              '[]'
          );
          msgsLocal = JSON.parse(
            localStorage.getItem('corralon_chat_mensajes') || '[]'
          );
          gastosLocal =
            Number(
              localStorage.getItem('inventario_gastos_fijos') ||
                localStorage.getItem('corralon_gastos_fijos') ||
                '500000'
            ) || 500000;
        } catch (e) {
          console.error('Error leyendo localstorage:', e);
        }
      }

      setProductos(Array.isArray(prodsLocal) ? prodsLocal : []);
      setPedidos(Array.isArray(pedsLocal) ? pedsLocal : []);
      setClientes(clisLocal);
      setProveedores(Array.isArray(provsLocal) ? provsLocal : []);
      setUsuarios(
        Array.isArray(usrsLocal) && usrsLocal.length > 0
          ? usrsLocal
          : [
              {
                id: 'USR-1',
                nombre: 'Fernando',
                apellido: 'Lepez',
                email: 'fernandoismaellepez@gmail.com',
                rol: 'ejecutivo',
              },
            ]
      );
      setMensajesChat(Array.isArray(msgsLocal) ? msgsLocal : []);
      setGastosFijos(gastosLocal);

      await cargarDatosDeNube(false);
      setSincronizando(false);
    }

    inicializar();

    const intervaloSondeo = setInterval(() => {
      cargarDatosDeNube(true);
    }, 3000);

    return () => clearInterval(intervaloSondeo);
  }, [cargarDatosDeNube]);

  const guardarEnNubeYLocal = useCallback(
    async (clave: string, datos: any) => {
      const ahoraIso = new Date().toISOString();
      ultimaEscrituraLocalRef.current[clave] = Date.now();
      escribirLocal(clave, datos);

      try {
        const { error } = await supabase.from('app_data').upsert([
          {
            id: clave,
            payload: datos,
            updated_at: ahoraIso,
          },
        ]);
        if (error) {
          console.error(`Error al guardar ${clave} en Supabase:`, error);
        }
      } catch (err) {
        console.error(`Excepción al guardar ${clave}:`, err);
      }
    },
    [escribirLocal]
  );

  const guardarClientesZeta = useCallback(
    async (clientesActualizados: Cliente[]) => {
      const normalizados = (clientesActualizados || []).map(normalizarCliente);
      setClientes(normalizados);
      await guardarEnNubeYLocal('clientes', normalizados);
    },
    [guardarEnNubeYLocal]
  );

  /* FUNCIONES ESPECÍFICAS DEL CHAT */
  const enviarMensajeChat = (nuevoMsg: Omit<MensajeChat, 'id'>) => {
    const mensajeCompleto: MensajeChat = {
      ...nuevoMsg,
      id: `MSG-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    };
    const actualizados = [...mensajesChat, mensajeCompleto];
    setMensajesChat(actualizados);
    guardarEnNubeYLocal('mensajesChat', actualizados);
  };

  const actualizarMensajeChat = (id: string, nuevoTexto: string) => {
    const actualizados = mensajesChat.map((m: any) =>
      m.id === id ? { ...m, texto: nuevoTexto, editado: true } : m
    );
    setMensajesChat(actualizados);
    guardarEnNubeYLocal('mensajesChat', actualizados);
  };

  const eliminarMensajeChat = (id: string) => {
    const actualizados = mensajesChat.filter((m: any) => m.id !== id);
    setMensajesChat(actualizados);
    guardarEnNubeYLocal('mensajesChat', actualizados);
  };

  const forzarSincronizacionChat = async () => {
    await cargarDatosDeNube(true);
  };
  /* FIN FUNCIONES DEL CHAT */

  useEffect(() => {
    supabase.auth
      .getUser()
      .then(
        ({
          data: { user },
        }: {
          data: { user: { email?: string } | null };
        }) => {
          if (user?.email) {
            const usuarioEncontrado = usuarios.find(
              (u) => u.email.toLowerCase() === user.email?.toLowerCase()
            );
            if (usuarioEncontrado) {
              setRolUsuario(usuarioEncontrado.rol);
            } else if (user.email === 'fernandoismaellepez@gmail.com') {
              setRolUsuario('ejecutivo');
            } else {
              setRolUsuario('operador');
            }
          }
        }
      );
  }, [usuarios]);

  const agregarUsuario = (nuevoUsuario: Omit<UsuarioSistema, 'id'>) => {
    const usuarioCompleto: UsuarioSistema = {
      ...nuevoUsuario,
      id: `USR-${Date.now()}`,
    };
    const actualizados = [usuarioCompleto, ...usuarios];
    setUsuarios(actualizados);
    guardarEnNubeYLocal('usuarios', actualizados);
  };

  const eliminarUsuario = (id: string) => {
    const actualizados = usuarios.filter((u) => u.id !== id);
    setUsuarios(actualizados);
    guardarEnNubeYLocal('usuarios', actualizados);
  };

  const cambiarGastosFijos = (gastos: number) => {
    setGastosFijos(gastos);
    guardarEnNubeYLocal('gastosFijos', gastos);
  };

  const agregarProducto = (
    nuevoProd: Omit<Producto, 'id' | 'cantidadReservada' | 'cantidadEnAcopio'>
  ) => {
    const productoCompleto: Producto = {
      ...nuevoProd,
      id: `PROD-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      cantidadReservada: 0,
      cantidadEnAcopio: 0,
    };
    const actualizados = [productoCompleto, ...productos];
    setProductos(actualizados);
    guardarEnNubeYLocal('productos', actualizados);
  };

  const eliminarProducto = (id: string) => {
    const actualizados = productos.filter((p) => p.id !== id);
    setProductos(actualizados);
    guardarEnNubeYLocal('productos', actualizados);
  };

  const actualizarStock = (
    id: string,
    cantidad: number,
    tipo: 'entrada' | 'salida' | 'ajuste',
    campo: 'stockActual' | 'cantidadEnAcopio' | 'cantidadReservada' = 'stockActual'
  ) => {
    const actualizados = productos.map((prod) => {
      if (prod.id === id) {
        let valorActual = Number(prod[campo]) || 0;
        if (tipo === 'entrada') valorActual += cantidad;
        if (tipo === 'salida')
          valorActual = Math.max(0, valorActual - cantidad);
        if (tipo === 'ajuste') valorActual = cantidad;
        return { ...prod, [campo]: valorActual };
      }
      return prod;
    });
    setProductos(actualizados);
    guardarEnNubeYLocal('productos', actualizados);
  };

  const actualizarProductoCompleto = (productoActualizado: Producto) => {
    const actualizados = productos.map((p) =>
      p.id === productoActualizado.id ? { ...p, ...productoActualizado } : p
    );
    setProductos(actualizados);
    guardarEnNubeYLocal('productos', actualizados);
  };

  const agregarProveedor = (nuevoProv: Omit<Proveedor, 'id'>) => {
    const proveedorCompleto: Proveedor = {
      ...nuevoProv,
      id: `PROV-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    };
    const actualizados = [proveedorCompleto, ...proveedores];
    setProveedores(actualizados);
    guardarEnNubeYLocal('proveedores', actualizados);
  };

  const actualizarProveedor = (proveedorActualizado: Proveedor) => {
    const actualizados = proveedores.map((p) =>
      p.id === proveedorActualizado.id ? proveedorActualizado : p
    );
    setProveedores(actualizados);
    guardarEnNubeYLocal('proveedores', actualizados);
  };

  const eliminarProveedor = (id: string) => {
    const actualizados = proveedores.filter((p) => p.id !== id);
    setProveedores(actualizados);
    guardarEnNubeYLocal('proveedores', actualizados);
  };

  const importarOActualizarProductosMasivo = (
    nuevosDatos: {
      nombre: string;
      categoria?: string;
      precio: number;
      precioEfectivo?: number;
      stock: number;
      proveedor?: string;
    }[]
  ) => {
    const listaModificada = [...productos];
    nuevosDatos.forEach((item) => {
      const nombreLimpio = item.nombre.trim().toLowerCase();
      const indiceExistente = listaModificada.findIndex(
        (p) => p.nombre.trim().toLowerCase() === nombreLimpio
      );

      if (indiceExistente >= 0) {
        const prodActual = listaModificada[indiceExistente];
        listaModificada[indiceExistente] = {
          ...prodActual,
          precio: item.precio || prodActual.precio,
          precioEfectivo: item.precioEfectivo ?? prodActual.precioEfectivo,
          stockActual:
            Number(prodActual.stockActual || 0) + Number(item.stock || 0),
          proveedorPredeterminado:
            item.proveedor || prodActual.proveedorPredeterminado,
        };
      } else {
        listaModificada.unshift({
          id: `PROD-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
          codigo: `PRD-${Math.floor(1000 + Math.random() * 9000)}`,
          nombre: item.nombre,
          categoria: item.categoria || 'Áridos',
          precio: item.precio || 0,
          precioEfectivo: item.precioEfectivo || 0,
          stockActual: Number(item.stock) || 0,
          stockMinimo: 5,
          cantidadReservada: 0,
          cantidadEnAcopio: 0,
          proveedorPredeterminado: item.proveedor || '',
        });
      }
    });

    setProductos(listaModificada);
    guardarEnNubeYLocal('productos', listaModificada);
  };

  const registrarPedido = (
    nuevoPedidoData: Omit<Pedido, 'id' | 'nroPedido' | 'fecha'>
  ) => {
    let clienteId = nuevoPedidoData.clienteId;
    const indiceExistente = clientes.findIndex(
      (c) =>
        c.id === clienteId ||
        c.nombre.toLowerCase() === nuevoPedidoData.nombreCliente.toLowerCase()
    );

    const nuevosClientes = clientes.map(normalizarCliente);
    if (indiceExistente === -1) {
      clienteId = `CLI-${Date.now().toString().slice(-4)}`;
      nuevosClientes.push(
        normalizarCliente({
          id: clienteId,
          nombre: nuevoPedidoData.nombreCliente,
          telefono: nuevoPedidoData.telefonoCliente,
          direccion: nuevoPedidoData.direccionEntrega,
          saldoMonedaZeta: 0,
          movimientosZeta: [],
        })
      );
    } else {
      clienteId = nuevosClientes[indiceExistente].id;
      nuevosClientes[indiceExistente] = normalizarCliente({
        ...nuevosClientes[indiceExistente],
        nombre:
          nuevoPedidoData.nombreCliente || nuevosClientes[indiceExistente].nombre,
        telefono:
          nuevoPedidoData.telefonoCliente ||
          nuevosClientes[indiceExistente].telefono,
        direccion:
          nuevoPedidoData.direccionEntrega ||
          nuevosClientes[indiceExistente].direccion,
      });
    }

  // 👇 PEGAR ACÁ
  const idxCliente = nuevosClientes.findIndex((c) => c.id === clienteId);
  if (idxCliente >= 0 && Number(nuevoPedidoData.total) > 0) {
    nuevosClientes[idxCliente] = aplicarAcreditacionZetaACliente(
      nuevosClientes[idxCliente],
      Number(nuevoPedidoData.total),
      `Pedido ${nuevoPedidoData.nombreCliente || nuevosClientes[idxCliente].nombre}`,
      'basico',
      false
    );
  }

  setClientes(nuevosClientes);
  guardarEnNubeYLocal('clientes', nuevosClientes);

    const nroPedido = `#${Math.floor(100 + Math.random() * 900)}`;
    const nuevoPedido: Pedido = {
      ...nuevoPedidoData,
      clienteId,
      id: `PED-${Date.now()}`,
      nroPedido,
      fecha: new Date().toISOString().split('T')[0],
    };

    const nuevosProductos = productos.map((p) => {
      let cantidadADescontar = 0;

      nuevoPedido.items.forEach((item) => {
        const nombreItemLower = item.nombre.toLowerCase();
        const nombreProdLower = p.nombre.toLowerCase();

        if (item.productoId === p.id) {
          if (
            nombreItemLower.includes('1/2') ||
            nombreItemLower.includes('medio')
          ) {
            cantidadADescontar += Number(item.cantidad) * 0.5;
          } else {
            cantidadADescontar += Number(item.cantidad);
          }
        } else if (
          nombreItemLower.includes('arena') &&
          (nombreItemLower.includes('1/2') ||
            nombreItemLower.includes('medio')) &&
          nombreProdLower.includes('arena') &&
          !nombreProdLower.includes('1/2') &&
          !nombreProdLower.includes('medio') &&
          !nombreProdLower.includes('bolsita') &&
          !nombreProdLower.includes('chica')
        ) {
          cantidadADescontar += Number(item.cantidad) * 0.5;
        } else if (
          nombreItemLower.includes('piedra') &&
          (nombreItemLower.includes('1/2') ||
            nombreItemLower.includes('medio')) &&
          nombreProdLower.includes('piedra') &&
          !nombreProdLower.includes('1/2') &&
          !nombreProdLower.includes('medio')
        ) {
          cantidadADescontar += Number(item.cantidad) * 0.5;
        } else if (
          (nombreItemLower.includes('bolsita') ||
            nombreItemLower.includes('chica') ||
            nombreItemLower.includes('balde') ||
            nombreItemLower.includes('fraccionado')) &&
          nombreItemLower.includes('cemento') &&
          nombreProdLower.includes('cemento') &&
          !nombreProdLower.includes('chica') &&
          !nombreProdLower.includes('bolsita')
        ) {
          cantidadADescontar += Number(item.cantidad) * (1 / 3);
        } else if (
          (nombreItemLower.includes('bolsita') ||
            nombreItemLower.includes('chica') ||
            nombreItemLower.includes('balde') ||
            nombreItemLower.includes('fraccionado')) &&
          nombreItemLower.includes('cal') &&
          nombreProdLower.includes('cal') &&
          !nombreProdLower.includes('chica') &&
          !nombreProdLower.includes('bolsita')
        ) {
          cantidadADescontar += Number(item.cantidad) * (1 / 3);
        } else if (
          (nombreItemLower.includes('bolsita') ||
            nombreItemLower.includes('chica') ||
            nombreItemLower.includes('balde') ||
            nombreItemLower.includes('fraccionado')) &&
          (nombreItemLower.includes('plasticor') ||
            nombreItemLower.includes('plasti')) &&
          (nombreProdLower.includes('plasticor') ||
            nombreProdLower.includes('plasti')) &&
          !nombreProdLower.includes('chica') &&
          !nombreProdLower.includes('bolsita')
        ) {
          cantidadADescontar += Number(item.cantidad) * (1 / 3);
        }
      });

      if (cantidadADescontar > 0) {
        return {
          ...p,
          stockActual: Math.max(0, Number(p.stockActual) - cantidadADescontar),
        };
      }
      return p;
    });

    const nuevosPedidos = [nuevoPedido, ...pedidos];

    setProductos(nuevosProductos);
    setPedidos(nuevosPedidos);

    guardarEnNubeYLocal('productos', nuevosProductos);
    guardarEnNubeYLocal('pedidos', nuevosPedidos);
  };

  const actualizarEstadoPedido = (id: string, estado: Pedido['estado']) => {
    let productosModificados = [...productos];
    const nuevosPedidos = pedidos.map((ped) => {
      if (ped.id === id) {
        if (estado === 'Cancelado' && ped.estado !== 'Cancelado') {
          ped.items.forEach((item) => {
            const nombreItemLower = item.nombre.toLowerCase();
            productosModificados = productosModificados.map((p) => {
              const nombreProdLower = p.nombre.toLowerCase();
              let cantidadADevolver = 0;

              if (p.id === item.productoId) {
                if (
                  nombreItemLower.includes('1/2') ||
                  nombreItemLower.includes('medio')
                ) {
                  cantidadADevolver = Number(item.cantidad) * 0.5;
                } else {
                  cantidadADevolver = Number(item.cantidad);
                }
              } else if (
                nombreItemLower.includes('arena') &&
                (nombreItemLower.includes('1/2') ||
                  nombreItemLower.includes('medio')) &&
                nombreProdLower.includes('arena') &&
                !nombreProdLower.includes('1/2') &&
                !nombreProdLower.includes('medio') &&
                !nombreProdLower.includes('chica')
              ) {
                cantidadADevolver = Number(item.cantidad) * 0.5;
              } else if (
                nombreItemLower.includes('piedra') &&
                (nombreItemLower.includes('1/2') ||
                  nombreItemLower.includes('medio')) &&
                nombreProdLower.includes('piedra') &&
                !nombreProdLower.includes('1/2') &&
                !nombreProdLower.includes('medio')
              ) {
                cantidadADevolver = Number(item.cantidad) * 0.5;
              } else if (
                (nombreItemLower.includes('bolsita') ||
                  nombreItemLower.includes('chica') ||
                  nombreItemLower.includes('balde') ||
                  nombreItemLower.includes('fraccionado')) &&
                nombreItemLower.includes('cemento') &&
                nombreProdLower.includes('cemento') &&
                !nombreProdLower.includes('chica')
              ) {
                cantidadADevolver = Number(item.cantidad) * (1 / 3);
              } else if (
                (nombreItemLower.includes('bolsita') ||
                  nombreItemLower.includes('chica') ||
                  nombreItemLower.includes('balde') ||
                  nombreItemLower.includes('fraccionado')) &&
                nombreItemLower.includes('cal') &&
                nombreProdLower.includes('cal') &&
                !nombreProdLower.includes('chica')
              ) {
                cantidadADevolver = Number(item.cantidad) * (1 / 3);
              } else if (
                (nombreItemLower.includes('bolsita') ||
                  nombreItemLower.includes('chica') ||
                  nombreItemLower.includes('balde') ||
                  nombreItemLower.includes('fraccionado')) &&
                (nombreItemLower.includes('plasticor') ||
                  nombreItemLower.includes('plasti')) &&
                (nombreProdLower.includes('plasticor') ||
                  nombreProdLower.includes('plasti')) &&
                !nombreProdLower.includes('chica')
              ) {
                cantidadADevolver = Number(item.cantidad) * (1 / 3);
              }

              if (cantidadADevolver > 0) {
                return {
                  ...p,
                  stockActual: Number(p.stockActual) + cantidadADevolver,
                };
              }
              return p;
            });
          });
        }
        return { ...ped, estado };
      }
      return ped;
    });

    setPedidos(nuevosPedidos);
    setProductos(productosModificados);

    guardarEnNubeYLocal('pedidos', nuevosPedidos);
    guardarEnNubeYLocal('productos', productosModificados);
  };

  const actualizarRetiroAcopio = (
    pedidoId: string,
    productoId: string,
    cantidadRetirada: number
  ) => {
    const nuevosPedidos = pedidos.map((ped) => {
      if (ped.id === pedidoId) {
        const nuevosItems = ped.items.map((item) => {
          if (item.productoId === productoId && item.acopio) {
            const pendienteActual = item.acopio.cantidadPendienteRetiro;
            return {
              ...item,
              acopio: {
                ...item.acopio,
                cantidadPendienteRetiro: Math.max(
                  0,
                  pendienteActual - cantidadRetirada
                ),
              },
            };
          }
          return item;
        });
        return { ...ped, items: nuevosItems };
      }
      return ped;
    });

    setPedidos(nuevosPedidos);
    guardarEnNubeYLocal('pedidos', nuevosPedidos);
  };

  const actualizarPedidoCompleto = (pedidoActualizado: Pedido) => {
    const nuevosPedidos = pedidos.map((ped) =>
      ped.id === pedidoActualizado.id ? pedidoActualizado : ped
    );
    setPedidos(nuevosPedidos);
    guardarEnNubeYLocal('pedidos', nuevosPedidos);
  };

  const registrarRecepcionCompra = (
    itemsCompra: { productoId: string; cantidad: number }[]
  ) => {
    const actualizados = productos.map((p) => {
      const itemEncontrado = itemsCompra.find(
        (ic) => String(ic.productoId).trim() === String(p.id).trim()
      );
      if (itemEncontrado) {
        return {
          ...p,
          stockActual:
            (Number(p.stockActual) || 0) + (Number(itemEncontrado.cantidad) || 0),
        };
      }
      return p;
    });

    setProductos(actualizados);
    guardarEnNubeYLocal('productos', actualizados);
  };

  const restablecerInventario = () => {
    setProductos([]);
    setClientes([]);
    setProveedores([]);
    setPedidos([]);
    setUsuarios([]);
    setMensajesChat([]);
    if (typeof window !== 'undefined') {
      localStorage.clear();
      window.location.reload();
    }
  };

  return (
    <InventarioContext.Provider
      value={{
        productos,
        pedidos,
        clientes,
        proveedores,
        usuarios,
        mensajesChat,
        gastosFijos,
        rolUsuario,
        sincronizando,
        setRolUsuario,
        setGastosFijos: cambiarGastosFijos,
        agregarProducto,
        eliminarProducto,
        actualizarStock,
        actualizarProductoCompleto,
        importarOActualizarProductosMasivo,
        agregarProveedor,
        actualizarProveedor,
        eliminarProveedor,
        guardarClientesZeta,
        registrarPedido,
        actualizarEstadoPedido,
        actualizarRetiroAcopio,
        actualizarPedidoCompleto,
        registrarRecepcionCompra,
        agregarUsuario,
        eliminarUsuario,
        restablecerInventario,

        /* Funciones del chat */
        enviarMensajeChat,
        actualizarMensajeChat,
        eliminarMensajeChat,
        forzarSincronizacionChat,
      }}
    >
      {children}
    </InventarioContext.Provider>
  );
}
