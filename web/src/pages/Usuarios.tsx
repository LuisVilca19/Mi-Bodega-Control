import { useEffect, useState, type FormEvent } from 'react';
import { KeyRound, Pencil, UserCheck, UserPlus, UserX } from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../auth';
import { Badge, Banner, Cargando, Modal } from '../ui';

const inicial = { nombre: '', correo: '', contrasena: '', perfil: 'cajero' };

export function Usuarios() {
  const { usuario } = useAuth();
  const [usuarios, setUsuarios] = useState<any[]>([]);
  const [form, setForm] = useState(inicial);
  const [error, setError] = useState('');
  const [aviso, setAviso] = useState('');
  const [cargando, setCargando] = useState(true);
  const [enviando, setEnviando] = useState(false);
  const [version, setVersion] = useState(0);
  const [editando, setEditando] = useState<any | null>(null);
  const [restableciendo, setRestableciendo] = useState<any | null>(null);

  useEffect(() => {
    api<any[]>('/usuarios')
      .then(setUsuarios)
      .catch((fallo) => setError((fallo as Error).message))
      .finally(() => setCargando(false));
  }, [version]);

  function cambiar(campo: string, valor: string) {
    setForm((actual) => ({ ...actual, [campo]: valor }));
  }

  async function crear(evento: FormEvent) {
    evento.preventDefault();
    setError('');
    setAviso('');
    setEnviando(true);
    try {
      await api('/usuarios', { method: 'POST', json: form });
      setAviso(`Usuario ${form.correo} creado.`);
      setForm(inicial);
      setVersion((valor) => valor + 1);
    } catch (fallo) {
      setError((fallo as Error).message);
    } finally {
      setEnviando(false);
    }
  }

  async function desactivar(correo: string, id: string) {
    if (!window.confirm(`¿Desactivar el usuario ${correo}? No podrá iniciar sesión.`)) return;
    setError('');
    setAviso('');
    try {
      await api(`/usuarios/${id}/desactivar`, { method: 'PATCH' });
      setAviso(`Usuario ${correo} desactivado.`);
      setVersion((valor) => valor + 1);
    } catch (fallo) {
      setError((fallo as Error).message);
    }
  }

  async function reactivar(correo: string, id: string) {
    setError('');
    setAviso('');
    try {
      await api(`/usuarios/${id}`, { method: 'PATCH', json: { activo: true } });
      setAviso(`Usuario ${correo} reactivado.`);
      setVersion((valor) => valor + 1);
    } catch (fallo) {
      setError((fallo as Error).message);
    }
  }

  if (cargando) return <Cargando />;

  return (
    <>
      <div className="cabecera">
        <div>
          <h1>Usuarios y perfiles</h1>
          <p className="sub">Alta, edición, reactivación y restablecimiento de contraseñas.</p>
        </div>
        <UserPlus size={24} color="#145a75" />
      </div>

      <Banner tipo="error" mensaje={error} />
      <Banner tipo="ok" mensaje={aviso} />

      <div className="dos-columnas">
        <section className="panel">
          <div className="panel-cabecera">
            <div>
              <h2>Usuarios del negocio</h2>
              <div className="sub">El usuario activo no puede desactivarse a sí mismo.</div>
            </div>
          </div>

          <div className="tabla-wrap">
            <table>
              <thead><tr><th>Nombre</th><th>Correo</th><th>Perfil</th><th>Estado</th><th style={{ textAlign: 'right' }}>Acciones</th></tr></thead>
              <tbody>
                {usuarios.map((item) => (
                  <tr key={item.id}>
                    <td><strong>{item.nombre}</strong>{item.id === usuario?.id && <span className="fila-sub">Sesión actual</span>}</td>
                    <td>{item.correo}</td>
                    <td><Badge tipo={item.perfil === 'admin' ? 'info' : 'muted'}>{item.perfil}</Badge></td>
                    <td>{item.activo ? <Badge tipo="ok">Activo</Badge> : <Badge tipo="bad">Inactivo</Badge>}</td>
                    <td className="acciones">
                      <button className="btn btn-pequeno" onClick={() => setEditando(item)}><Pencil size={13} /> Editar</button>{' '}
                      <button className="btn btn-pequeno" onClick={() => setRestableciendo(item)}><KeyRound size={13} /> Clave</button>{' '}
                      {item.activo && item.id !== usuario?.id && (
                        <button className="btn btn-pequeno btn-peligro" onClick={() => desactivar(item.correo, item.id)}>
                          <UserX size={13} /> Desactivar
                        </button>
                      )}
                      {!item.activo && (
                        <button className="btn btn-pequeno" onClick={() => reactivar(item.correo, item.id)}>
                          <UserCheck size={13} /> Reactivar
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="panel">
          <div className="panel-cabecera">
            <div>
              <h2>Nuevo usuario</h2>
              <div className="sub">Contraseña de al menos 8 caracteres.</div>
            </div>
          </div>

          <form className="form" onSubmit={crear}>
            <div className="campo">
              <label>Nombre completo</label>
              <input className="input" value={form.nombre} onChange={(evento) => cambiar('nombre', evento.target.value)} required />
            </div>
            <div className="campo">
              <label>Correo</label>
              <input className="input" type="email" value={form.correo} onChange={(evento) => cambiar('correo', evento.target.value)} placeholder="usuario@mibodega.pe" required />
            </div>
            <div className="campo">
              <label>Contraseña</label>
              <input className="input" type="password" minLength={8} value={form.contrasena} onChange={(evento) => cambiar('contrasena', evento.target.value)} required />
            </div>
            <div className="campo">
              <label>Perfil</label>
              <select value={form.perfil} onChange={(evento) => cambiar('perfil', evento.target.value)}>
                <option value="cajero">Cajero</option>
                <option value="admin">Administrador</option>
              </select>
            </div>
            <button className="btn btn-primario" type="submit" disabled={enviando}>
              <UserPlus size={15} /> {enviando ? 'Creando…' : 'Crear usuario'}
            </button>
          </form>
        </section>
      </div>

      {editando && (
        <EditarUsuario
          usuario={editando}
          onCerrar={() => setEditando(null)}
          onGuardado={() => { setEditando(null); setVersion((valor) => valor + 1); setAviso('Usuario actualizado.'); }}
        />
      )}

      {restableciendo && (
        <RestablecerClave
          usuario={restableciendo}
          onCerrar={() => setRestableciendo(null)}
          onGuardado={() => { setRestableciendo(null); setAviso(`Contraseña de ${restableciendo.correo} restablecida.`); }}
        />
      )}
    </>
  );
}

function EditarUsuario({ usuario, onCerrar, onGuardado }: { usuario: any; onCerrar: () => void; onGuardado: () => void }) {
  const [nombre, setNombre] = useState(usuario.nombre);
  const [perfil, setPerfil] = useState(usuario.perfil);
  const [activo, setActivo] = useState(Boolean(usuario.activo));
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);

  async function enviar(evento: FormEvent) {
    evento.preventDefault();
    setError('');
    setEnviando(true);
    try {
      await api(`/usuarios/${usuario.id}`, { method: 'PATCH', json: { nombre, perfil, activo } });
      onGuardado();
    } catch (fallo) {
      setError((fallo as Error).message);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Modal titulo={`Editar ${usuario.correo}`} sub="El cambio se aplica en el siguiente inicio de sesión." onCerrar={onCerrar}>
      <Banner tipo="error" mensaje={error} />
      <form className="form" onSubmit={enviar}>
        <div className="campo">
          <label>Nombre completo</label>
          <input className="input" value={nombre} onChange={(evento) => setNombre(evento.target.value)} required />
        </div>
        <div className="campo">
          <label>Perfil</label>
          <select value={perfil} onChange={(evento) => setPerfil(evento.target.value)}>
            <option value="cajero">Cajero</option>
            <option value="admin">Administrador</option>
          </select>
        </div>
        <div className="campo">
          <label>Estado</label>
          <select value={activo ? '1' : '0'} onChange={(evento) => setActivo(evento.target.value === '1')}>
            <option value="1">Activo</option>
            <option value="0">Inactivo</option>
          </select>
        </div>
        <div className="acciones-form">
          <button type="button" className="btn" onClick={onCerrar}>Cancelar</button>
          <button className="btn btn-primario" type="submit" disabled={enviando}>{enviando ? 'Guardando…' : 'Guardar'}</button>
        </div>
      </form>
    </Modal>
  );
}

function RestablecerClave({ usuario, onCerrar, onGuardado }: { usuario: any; onCerrar: () => void; onGuardado: () => void }) {
  const [contrasena, setContrasena] = useState('');
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);

  async function enviar(evento: FormEvent) {
    evento.preventDefault();
    setError('');
    setEnviando(true);
    try {
      await api(`/usuarios/${usuario.id}/restablecer`, { method: 'POST', json: { contrasena } });
      onGuardado();
    } catch (fallo) {
      setError((fallo as Error).message);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Modal titulo={`Restablecer contraseña`} sub={usuario.correo} onCerrar={onCerrar}>
      <Banner tipo="error" mensaje={error} />
      <form className="form" onSubmit={enviar}>
        <div className="campo">
          <label>Nueva contraseña</label>
          <input className="input" type="password" minLength={8} value={contrasena} onChange={(evento) => setContrasena(evento.target.value)} required />
          <small>Mínimo 8 caracteres.</small>
        </div>
        <div className="acciones-form">
          <button type="button" className="btn" onClick={onCerrar}>Cancelar</button>
          <button className="btn btn-primario" type="submit" disabled={enviando}>{enviando ? 'Guardando…' : 'Restablecer'}</button>
        </div>
      </form>
    </Modal>
  );
}
