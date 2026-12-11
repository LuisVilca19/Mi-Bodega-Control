import { useState, type FormEvent } from 'react';
import { KeyRound, UserRound } from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../auth';
import { Badge, Banner } from '../ui';

export function Perfil() {
  const { usuario } = useAuth();
  const [actual, setActual] = useState('');
  const [nueva, setNueva] = useState('');
  const [repetir, setRepetir] = useState('');
  const [error, setError] = useState('');
  const [aviso, setAviso] = useState('');
  const [enviando, setEnviando] = useState(false);

  async function cambiar(evento: FormEvent) {
    evento.preventDefault();
    setError('');
    setAviso('');
    if (nueva !== repetir) { setError('La nueva contraseña y su confirmación no coinciden.'); return; }
    if (nueva.length < 8) { setError('La nueva contraseña debe tener al menos 8 caracteres.'); return; }

    setEnviando(true);
    try {
      await api('/perfil/contrasena', { method: 'PATCH', json: { actual, nueva } });
      setAviso('Contraseña actualizada. La sesión continúa activa.');
      setActual('');
      setNueva('');
      setRepetir('');
    } catch (fallo) {
      setError((fallo as Error).message);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <>
      <div className="cabecera">
        <div>
          <h1>Mi perfil</h1>
          <p className="sub">Datos de la sesión y cambio de contraseña.</p>
        </div>
        <UserRound size={24} color="#145a75" />
      </div>

      <div className="dos-columnas">
        <section className="panel">
          <div className="panel-cabecera">
            <div>
              <h2>Datos de la cuenta</h2>
              <div className="sub">Información tomada del token de sesión.</div>
            </div>
          </div>
          <div className="perfil-datos">
            <div><span>Nombre</span><strong>{usuario?.nombre}</strong></div>
            <div><span>Correo</span><strong>{usuario?.correo}</strong></div>
            <div><span>Perfil</span><strong><Badge tipo={usuario?.perfil === 'admin' ? 'info' : 'muted'}>{usuario?.perfil}</Badge></strong></div>
            <div><span>Negocio</span><strong>{usuario?.negocio}</strong></div>
          </div>
        </section>

        <section className="panel">
          <div className="panel-cabecera">
            <div>
              <h2>Cambiar contraseña</h2>
              <div className="sub">Mínimo 8 caracteres. No se cierra la sesión.</div>
            </div>
            <KeyRound size={20} color="#145a75" />
          </div>

          <Banner tipo="error" mensaje={error} />
          <Banner tipo="ok" mensaje={aviso} />

          <form className="form" onSubmit={cambiar}>
            <div className="campo">
              <label>Contraseña actual</label>
              <input className="input" type="password" value={actual} onChange={(evento) => setActual(evento.target.value)} required />
            </div>
            <div className="form-fila">
              <div className="campo">
                <label>Nueva contraseña</label>
                <input className="input" type="password" minLength={8} value={nueva} onChange={(evento) => setNueva(evento.target.value)} required />
              </div>
              <div className="campo">
                <label>Repetir nueva</label>
                <input className="input" type="password" minLength={8} value={repetir} onChange={(evento) => setRepetir(evento.target.value)} required />
              </div>
            </div>
            <div className="acciones-form">
              <button className="btn btn-primario" type="submit" disabled={enviando}>
                {enviando ? 'Actualizando…' : 'Actualizar contraseña'}
              </button>
            </div>
          </form>
        </section>
      </div>
    </>
  );
}
