CREATE TABLE IF NOT EXISTS negocio (
  id TEXT PRIMARY KEY,
  nombre TEXT NOT NULL,
  ruc TEXT,
  direccion TEXT,
  dias_alerta INTEGER NOT NULL DEFAULT 20 CHECK (dias_alerta BETWEEN 1 AND 365),
  activo INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS usuario (
  id TEXT PRIMARY KEY,
  negocio_id TEXT NOT NULL REFERENCES negocio(id),
  nombre TEXT NOT NULL,
  correo TEXT NOT NULL,
  hash_contrasena TEXT NOT NULL,
  perfil TEXT NOT NULL CHECK (perfil IN ('admin', 'cajero')),
  activo INTEGER NOT NULL DEFAULT 1,
  UNIQUE (negocio_id, correo)
);

CREATE TABLE IF NOT EXISTS producto (
  id TEXT PRIMARY KEY,
  negocio_id TEXT NOT NULL REFERENCES negocio(id),
  nombre TEXT NOT NULL,
  categoria TEXT,
  unidad TEXT,
  precio_venta DOUBLE PRECISION NOT NULL DEFAULT 0 CHECK (precio_venta >= 0),
  stock_minimo DOUBLE PRECISION NOT NULL DEFAULT 0 CHECK (stock_minimo >= 0),
  activo INTEGER NOT NULL DEFAULT 1,
  UNIQUE (negocio_id, nombre)
);

CREATE TABLE IF NOT EXISTS lote (
  id TEXT PRIMARY KEY,
  producto_id TEXT NOT NULL REFERENCES producto(id),
  codigo TEXT NOT NULL,
  cantidad_inicial DOUBLE PRECISION NOT NULL CHECK (cantidad_inicial >= 0),
  cantidad_disponible DOUBLE PRECISION NOT NULL CHECK (cantidad_disponible >= 0),
  fecha_vencimiento TEXT,
  UNIQUE (producto_id, codigo)
);

CREATE TABLE IF NOT EXISTS recepcion (
  id TEXT PRIMARY KEY,
  negocio_id TEXT NOT NULL REFERENCES negocio(id),
  usuario_id TEXT NOT NULL REFERENCES usuario(id),
  proveedor TEXT,
  fecha TEXT NOT NULL,
  total DOUBLE PRECISION NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS detalle_recepcion (
  id TEXT PRIMARY KEY,
  recepcion_id TEXT NOT NULL REFERENCES recepcion(id) ON DELETE CASCADE,
  producto_id TEXT NOT NULL REFERENCES producto(id),
  lote_id TEXT NOT NULL REFERENCES lote(id),
  cantidad DOUBLE PRECISION NOT NULL CHECK (cantidad > 0),
  costo_unitario DOUBLE PRECISION NOT NULL CHECK (costo_unitario >= 0),
  subtotal DOUBLE PRECISION NOT NULL
);

CREATE TABLE IF NOT EXISTS comprobante (
  id TEXT PRIMARY KEY,
  recepcion_id TEXT NOT NULL REFERENCES recepcion(id) ON DELETE CASCADE,
  nombre_archivo TEXT NOT NULL,
  tipo_mime TEXT NOT NULL,
  tamano_bytes INTEGER NOT NULL,
  clave_almacen TEXT NOT NULL UNIQUE,
  contenido BYTEA,
  cargado_en TEXT NOT NULL,
  activo INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS venta (
  id TEXT PRIMARY KEY,
  negocio_id TEXT NOT NULL REFERENCES negocio(id),
  usuario_id TEXT NOT NULL REFERENCES usuario(id),
  fecha TEXT NOT NULL,
  total DOUBLE PRECISION NOT NULL DEFAULT 0,
  estado TEXT NOT NULL DEFAULT 'confirmada'
    CHECK (estado IN ('confirmada', 'anulada'))
);

CREATE TABLE IF NOT EXISTS detalle_venta (
  id TEXT PRIMARY KEY,
  venta_id TEXT NOT NULL REFERENCES venta(id) ON DELETE CASCADE,
  producto_id TEXT NOT NULL REFERENCES producto(id),
  lote_id TEXT NOT NULL REFERENCES lote(id),
  cantidad DOUBLE PRECISION NOT NULL CHECK (cantidad > 0),
  precio_unitario DOUBLE PRECISION NOT NULL CHECK (precio_unitario >= 0),
  subtotal DOUBLE PRECISION NOT NULL
);

CREATE TABLE IF NOT EXISTS movimiento (
  id TEXT PRIMARY KEY,
  negocio_id TEXT NOT NULL REFERENCES negocio(id),
  producto_id TEXT NOT NULL REFERENCES producto(id),
  lote_id TEXT NOT NULL REFERENCES lote(id),
  usuario_id TEXT NOT NULL REFERENCES usuario(id),
  tipo TEXT NOT NULL CHECK (tipo IN ('entrada', 'salida', 'ajuste')),
  cantidad DOUBLE PRECISION NOT NULL,
  motivo TEXT,
  fecha TEXT NOT NULL,
  referencia_id TEXT
);

CREATE TABLE IF NOT EXISTS alerta (
  id TEXT PRIMARY KEY,
  negocio_id TEXT NOT NULL REFERENCES negocio(id),
  producto_id TEXT NOT NULL REFERENCES producto(id),
  lote_id TEXT REFERENCES lote(id),
  tipo TEXT NOT NULL CHECK (tipo IN ('stock', 'vencimiento')),
  estado TEXT NOT NULL DEFAULT 'pendiente'
    CHECK (estado IN ('pendiente', 'atendida')),
  generada_en TEXT NOT NULL,
  atendida_en TEXT,
  vigente INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS bitacora (
  id TEXT PRIMARY KEY,
  negocio_id TEXT NOT NULL REFERENCES negocio(id),
  usuario_id TEXT REFERENCES usuario(id),
  accion TEXT NOT NULL,
  entidad TEXT,
  resultado TEXT,
  fecha TEXT NOT NULL
);

ALTER TABLE comprobante ADD COLUMN IF NOT EXISTS contenido BYTEA;

CREATE INDEX IF NOT EXISTS idx_producto_negocio
  ON producto (negocio_id, nombre);

CREATE INDEX IF NOT EXISTS idx_lote_producto
  ON lote (producto_id, fecha_vencimiento);

CREATE INDEX IF NOT EXISTS idx_recepcion_fecha
  ON recepcion (negocio_id, fecha);

CREATE INDEX IF NOT EXISTS idx_venta_fecha
  ON venta (negocio_id, fecha);

CREATE INDEX IF NOT EXISTS idx_movimiento_fecha
  ON movimiento (negocio_id, fecha);

CREATE INDEX IF NOT EXISTS idx_alerta_negocio
  ON alerta (negocio_id, vigente);

CREATE UNIQUE INDEX IF NOT EXISTS idx_alerta_vigente
  ON alerta (producto_id, tipo)
  WHERE vigente = 1;

CREATE INDEX IF NOT EXISTS idx_bitacora_fecha
  ON bitacora (negocio_id, fecha);
