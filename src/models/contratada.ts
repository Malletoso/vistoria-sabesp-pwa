import type { Contratada } from '../types';
import { uuid } from '../lib/uuid';

export function novaContratada(): Contratada {
  const agora = new Date().toISOString();
  return {
    id: uuid(),
    razaoSocial: '',
    cnpj: '',
    numeroContrato: '',
    telefone: '',
    email: '',
    criadoEm: agora,
    atualizadoEm: agora,
  };
}
