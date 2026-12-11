export type Usuario = {
  id: string;
  nombre: string;
  correo: string;
  perfil: 'admin' | 'cajero';
  negocio: string;
};

const CLAVE = 'mibodega.token';
const BASE = String((import.meta as any).env?.VITE_API_URL || '').replace(/\/$/, '');

export const tokenGuardado = () => localStorage.getItem(CLAVE);
export const guardarToken = (token: string) => localStorage.setItem(CLAVE, token);
export const borrarToken = () => localStorage.removeItem(CLAVE);

type Opciones = {
  method?: string;
  json?: unknown;
  body?: BodyInit | null;
  headers?: Record<string, string>;
};

export async function api<T = any>(ruta: string, opciones: Opciones = {}): Promise<T> {
  const headers: Record<string, string> = { ...(opciones.headers || {}) };
  const token = tokenGuardado();
  if (token) headers.Authorization = `Bearer ${token}`;

  let body = opciones.body ?? null;
  if (opciones.json !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(opciones.json);
  }

  let respuesta: Response;
  try {
    respuesta = await fetch(`${BASE}/api${ruta}`, {
      method: opciones.method || 'GET',
      headers,
      body,
    });
  } catch {
    throw new Error('No se pudo conectar con la API. Verifique que el servidor esté en ejecución (npm start) y abra http://localhost:4000.');
  }

  if (respuesta.status === 401) {
    borrarToken();
    if (window.location.pathname !== '/login') window.location.assign('/login');
  }

  const datos = await respuesta.json().catch(() => null);
  if (!respuesta.ok) throw new Error(datos?.error || `Error ${respuesta.status}`);
  return datos as T;
}

export async function descargarArchivo(ruta: string, nombre: string) {
  const token = tokenGuardado();
  const respuesta = await fetch(`${BASE}/api${ruta}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!respuesta.ok) {
    const datos = await respuesta.json().catch(() => null);
    throw new Error(datos?.error || 'No se pudo descargar el archivo');
  }
  const blob = await respuesta.blob();
  const url = URL.createObjectURL(blob);
  const enlace = document.createElement('a');
  enlace.href = url;
  enlace.download = nombre;
  document.body.appendChild(enlace);
  enlace.click();
  enlace.remove();
  URL.revokeObjectURL(url);
}
