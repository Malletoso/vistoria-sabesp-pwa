import type { ConselhoProfissional, ResponsavelTecnico } from '../types';
import { uuid } from '../lib/uuid';

export const LABEL_CONSELHO: Record<ConselhoProfissional, string> = {
  CREA: 'CREA',
  CFT: 'CFT',
  CRQ: 'CRQ',
  CAU: 'CAU',
  outro: 'Outro',
};

export function novoResponsavelTecnico(contratadaId: string | null = null): ResponsavelTecnico {
  const agora = new Date().toISOString();
  return {
    id: uuid(),
    nome: '',
    conselho: 'CREA',
    registro: '',
    contratadaId,
    telefone: '',
    email: '',
    criadoEm: agora,
    atualizadoEm: agora,
  };
}

export function descreverRegistro(rt: ResponsavelTecnico): string {
  const conselho = rt.conselho === 'outro' ? '' : `${rt.conselho} `;
  return `${conselho}${rt.registro}`.trim();
}
