import type { FiscalProfile, FiscalSnapshot } from '../types';

export function fiscalVazio(): FiscalSnapshot {
  return { nome: '', matricula: '', cargo: '', unidade: '', email: '', telefone: '' };
}

export function perfilVazio(): FiscalProfile {
  return { id: 'perfil', ...fiscalVazio(), atualizadoEm: new Date().toISOString() };
}

export function snapshotFiscal(p: FiscalProfile): FiscalSnapshot {
  const { nome, matricula, cargo, unidade, email, telefone } = p;
  return { nome, matricula, cargo, unidade, email, telefone };
}

export function perfilCompleto(p: FiscalProfile | undefined): p is FiscalProfile {
  return !!p && p.nome.trim() !== '' && p.matricula.trim() !== '';
}
