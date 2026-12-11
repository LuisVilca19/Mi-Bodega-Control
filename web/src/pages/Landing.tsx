import { Link } from 'react-router-dom';
import {
  ArrowRight, Boxes, CalendarClock, Package, ReceiptText, ShoppingCart,
} from 'lucide-react';

const caracteristicas = [
  { icono: Package, titulo: 'Productos', texto: 'Catálogo con categoría, unidad, precio de venta y stock mínimo por producto.' },
  { icono: Boxes, titulo: 'Inventario', texto: 'Existencias por lote, valor del stock y ajustes con motivo registrado.' },
  { icono: CalendarClock, titulo: 'Vencimientos', texto: 'Semáforo de vigente, por vencer y vencido, con alertas internas.' },
  { icono: ShoppingCart, titulo: 'Ventas', texto: 'Carrito con verificación de disponibilidad y descuento del lote más próximo a vencer.' },
];

export function Landing() {
  return (
    <div className="portada">
      <header className="portada-header">
        <div className="contenedor" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16 }}>
          <div className="marca">
            <span className="marca-icono"><Boxes size={18} /></span>
            <span>MiBodegaControl</span>
          </div>
          <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
            <Link className="btn btn-plano" to="/login">Iniciar sesión</Link>
            <Link className="btn btn-primario" to="/login">Entrar al sistema <ArrowRight size={15} /></Link>
          </div>
        </div>
      </header>

      <main className="contenedor" style={{ flex: 1 }}>
        <section className="portada-hero">
          <div>
            <p className="etiqueta">Para pequeñas bodegas</p>
            <h1 className="titulo-portada"><span>MiBodega</span><span>Control</span></h1>
            <p className="bajada">Más orden en tu tienda.<br />Menos productos por vencer.</p>
            <p className="portada-texto">
              Inventario, recepciones, ventas y vencimientos en un solo lugar.
              El prototipo funcional del PFS 2 recorre el ciclo completo de una bodega de barrio.
            </p>
            <div className="acciones">
              <Link className="btn btn-primario" to="/login">Iniciar sesión <ArrowRight size={15} /></Link>
              <a className="btn" href="#funciones">Ver funciones</a>
            </div>
          </div>

          <div className="panel-hero">
            <div className="panel-hero-top">
              <div>
                <small>Hoy en la bodega</small>
                <div style={{ display: 'flex', gap: 18, marginTop: 6 }}>
                  <div><strong style={{ fontSize: 26, fontFamily: 'Georgia, serif' }}>14</strong><div className="pista">productos</div></div>
                  <div><strong style={{ fontSize: 26, fontFamily: 'Georgia, serif' }}>6</strong><div className="pista">alertas</div></div>
                  <div><strong style={{ fontSize: 26, fontFamily: 'Georgia, serif' }}>S/ 1 240</strong><div className="pista">stock</div></div>
                </div>
              </div>
              <ReceiptText size={22} color="#145a75" />
            </div>

            <div className="alerta-mini">
              <span className="punto punto-rojo" />
              <div><p>Leche Gloria 400 g está vencido</p><small>Lote L-2026-01 · atender hoy</small></div>
            </div>
            <div className="alerta-mini">
              <span className="punto punto-ambar" />
              <div><p>Pan de molde Bimbo vence en 2 días</p><small>3 unidades disponibles</small></div>
            </div>
            <div className="alerta-mini">
              <span className="punto punto-ambar" />
              <div><p>Stock bajo de Yogurt Gloria 1 L</p><small>4 de 5 unidades mínimas</small></div>
            </div>
            <div style={{ marginTop: 14 }}>
              <Link className="btn btn-pequeno" to="/login">Ver el panel completo</Link>
            </div>
          </div>
        </section>

        <section id="funciones" className="features">
          {caracteristicas.map(({ icono: Icono, titulo, texto }) => (
            <article className="feature" key={titulo}>
              <Icono className="feature-icono" size={22} />
              <h3>{titulo}</h3>
              <p>{texto}</p>
            </article>
          ))}
        </section>
      </main>

      <footer className="portada-footer">
        <div className="contenedor" style={{ display: 'flex', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
          <span>MiBodegaControl · Prototipo funcional PFS 2 · Ingeniería de Software</span>
          <span>Luis F. Vilca C. · UNAM 2026-2</span>
        </div>
      </footer>
    </div>
  );
}
