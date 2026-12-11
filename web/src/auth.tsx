import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { api, borrarToken, guardarToken, tokenGuardado, type Usuario } from './api';

type Contexto = {
  usuario: Usuario | null;
  cargando: boolean;
  login: (correo: string, contrasena: string) => Promise<Usuario>;
  logout: () => void;
};

const Ctx = createContext<Contexto>(null as unknown as Contexto);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [usuario, setUsuario] = useState<Usuario | null>(null);
  const [cargando, setCargando] = useState(true);

  useEffect(() => {
    if (!tokenGuardado()) {
      setCargando(false);
      return;
    }
    api<{ usuario: Usuario }>('/auth/me')
      .then((datos) => setUsuario(datos.usuario))
      .catch(() => borrarToken())
      .finally(() => setCargando(false));
  }, []);

  async function login(correo: string, contrasena: string) {
    const datos = await api<{ token: string; usuario: Usuario }>('/auth/login', {
      method: 'POST',
      json: { correo, contrasena },
    });
    guardarToken(datos.token);
    setUsuario(datos.usuario);
    return datos.usuario;
  }

  function logout() {
    borrarToken();
    setUsuario(null);
  }

  return <Ctx.Provider value={{ usuario, cargando, login, logout }}>{children}</Ctx.Provider>;
}

export const useAuth = () => useContext(Ctx);
