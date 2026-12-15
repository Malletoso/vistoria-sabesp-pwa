/**
 * CPF e CNPJ — formatação e dígitos verificadores.
 * O CNPJ aceita o formato alfanumérico (Receita Federal, a partir de jul/2026):
 * 12 primeiros caracteres [0-9A-Z] + 2 dígitos verificadores numéricos.
 */

export const soDigitos = (s: string): string => s.replace(/\D/g, '');
const soAlfanumericos = (s: string): string => s.toUpperCase().replace(/[^0-9A-Z]/g, '');

export function validarCpf(valor: string): boolean {
  const d = soDigitos(valor);
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
  const dv = (n: number) => {
    let soma = 0;
    for (let i = 0; i < n; i++) soma += Number(d[i]) * (n + 1 - i);
    const r = (soma * 10) % 11;
    return r === 10 ? 0 : r;
  };
  return dv(9) === Number(d[9]) && dv(10) === Number(d[10]);
}

export function validarCnpj(valor: string): boolean {
  const c = soAlfanumericos(valor);
  if (!/^[0-9A-Z]{12}\d{2}$/.test(c) || /^(\d)\1{13}$/.test(c)) return false;
  const valorChar = (ch: string) => ch.charCodeAt(0) - 48;
  const dv = (n: number) => {
    const pesos = n === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
    let soma = 0;
    for (let i = 0; i < n; i++) soma += valorChar(c[i]!) * pesos[i]!;
    const r = soma % 11;
    return r < 2 ? 0 : 11 - r;
  };
  return dv(12) === Number(c[12]) && dv(13) === Number(c[13]);
}

export function formatarCpfCnpj(valor: string): string {
  const d = soDigitos(valor);
  if (d.length === 11 && d === valor.replace(/[.\-\s]/g, '')) {
    return d.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, '$1.$2.$3-$4');
  }
  const c = soAlfanumericos(valor);
  if (c.length === 14) return c.replace(/^(.{2})(.{3})(.{3})(.{4})(.{2})$/, '$1.$2.$3/$4-$5');
  return valor.trim();
}

/** null = vazio (não validar); true/false = válido/inválido. */
export function validarCpfCnpj(valor: string): boolean | null {
  const c = soAlfanumericos(valor);
  if (!c) return null;
  if (c.length === 11) return validarCpf(c);
  if (c.length === 14) return validarCnpj(c);
  return false;
}
