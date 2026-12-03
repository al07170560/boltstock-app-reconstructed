import { createClient } from 'npm:@supabase/supabase-js@2';

// Cliente con service_role: solo existe dentro de la Edge Function.
export function clienteAdmin() {
  return createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}

export const PATRON_USUARIO = /^[a-z0-9][a-z0-9._-]{2,39}$/;

export function normalizarUsuario(valor: unknown): string {
  return typeof valor === 'string' ? valor.trim().toLowerCase() : '';
}

export function emailValido(valor: unknown): boolean {
  return typeof valor === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(valor.trim());
}

// Correo sintético para trabajadores: nunca recibe mensajes, solo identifica
// la cuenta en Supabase Auth.
export function emailTrabajador(usuario: string): string {
  return `${usuario}@boltstock.app`;
}
