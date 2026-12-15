import type { DBSchema } from 'idb';
import type {
  ConfiguracaoRelatorio,
  Contratada,
  FiscalProfile,
  FotoBlob,
  ResponsavelTecnico,
  StatusVistoria,
  Vistoria,
} from '../types';

export const DB_NAME = 'vistoria-sabesp';

/**
 * Versão da ESTRUTURA do IndexedDB (stores e índices).
 * Incrementar ao criar/alterar stores ou índices — ver atualizarEstruturaDb() em migrations.ts.
 */
export const DB_VERSION = 2;

/**
 * Versão do FORMATO do documento Vistoria.
 * Incrementar a cada mudança no modelo e registrar a migração em MIGRACOES_DOC (migrations.ts).
 */
export const SCHEMA_VERSION = 3;

export interface VistoriaDB extends DBSchema {
  perfilFiscal: { key: string; value: FiscalProfile };
  contratadas: { key: string; value: Contratada };
  responsaveisTecnicos: { key: string; value: ResponsavelTecnico };
  vistorias: {
    key: string;
    value: Vistoria;
    indexes: { porStatus: StatusVistoria; porAtualizacao: string };
  };
  fotos: { key: string; value: FotoBlob };
  /** DB v2 */
  configuracoes: { key: string; value: ConfiguracaoRelatorio };
}
