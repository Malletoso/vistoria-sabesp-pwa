import type { IDBPDatabase, IDBPTransaction, StoreNames } from 'idb';
import type { Vistoria } from '../types';
import { SCHEMA_VERSION, type VistoriaDB } from './schema';
import { novaVistoria } from '../models/vistoria';

// ---------------------------------------------------------------------------
// 1) Estrutura do banco (stores/índices) — chamado no upgrade do IndexedDB
// ---------------------------------------------------------------------------

export function atualizarEstruturaDb(
  db: IDBPDatabase<VistoriaDB>,
  versaoAntiga: number,
  _versaoNova: number | null,
  _tx: IDBPTransaction<VistoriaDB, StoreNames<VistoriaDB>[], 'versionchange'>,
): void {
  if (versaoAntiga < 1) {
    db.createObjectStore('perfilFiscal', { keyPath: 'id' });
    db.createObjectStore('contratadas', { keyPath: 'id' });
    db.createObjectStore('responsaveisTecnicos', { keyPath: 'id' });
    const vistorias = db.createObjectStore('vistorias', { keyPath: 'id' });
    vistorias.createIndex('porStatus', 'status');
    vistorias.createIndex('porAtualizacao', 'atualizadoEm');
    db.createObjectStore('fotos', { keyPath: 'id' });
  }
  if (versaoAntiga < 2) {
    db.createObjectStore('configuracoes', { keyPath: 'id' });
  }
  // Exemplo para o futuro:
  // if (versaoAntiga < 3) {
  //   _tx.objectStore('vistorias').createIndex('porMunicipio', 'etapa1.proprietario.municipio');
  // }
}

// ---------------------------------------------------------------------------
// 2) Formato do documento Vistoria — aplicado ao ler (lazy) e ao restaurar backup
// ---------------------------------------------------------------------------

type Doc = Record<string, unknown>;

/**
 * Migrações do documento, indexadas pela versão de ORIGEM.
 * Cada função recebe um doc na versão N e devolve na versão N+1.
 */
const MIGRACOES_DOC: Record<number, (doc: Doc) => Doc> = {
  // Registros sem schemaVersion são tratados como versão 0.
  0: (doc) => ({ ...doc, schemaVersion: 1 }),
  // v2: novo bloco `parecer` (os valores padrão são preenchidos por mesclarPadroes).
  1: (doc) => ({ ...doc, schemaVersion: 2 }),
  // v3: etapa3.possuiOutorga / etapa3.codigoSpAguas (padrões via mesclarPadroes: não informado).
  2: (doc) => ({ ...doc, schemaVersion: 3 }),
  // v4: etapa2.intervencao (intervenção em APP/curso hídrico/lançamento + autorização CETESB).
  3: (doc) => ({ ...doc, schemaVersion: 4 }),
  // v5: moradores; proteção sanitária, distâncias e reservatório (captação); tratamento e análise
  // da água (consumo humano); águas cinzas, sinais de mau funcionamento, solo e limpeza (efluentes).
  4: (doc) => ({ ...doc, schemaVersion: 5 }),
};

export class VersaoFuturaError extends Error {
  constructor(versao: number) {
    super(
      `Este registro foi criado por uma versão mais nova do aplicativo (schema ${versao}; ` +
        `este app suporta até ${SCHEMA_VERSION}). Atualize o aplicativo.`,
    );
    this.name = 'VersaoFuturaError';
  }
}

function ehObjeto(v: unknown): v is Doc {
  return typeof v === 'object' && v !== null && !Array.isArray(v) && !(v instanceof Blob);
}

/**
 * Completa `bruto` com os campos de `padrao` que estiverem ausentes ou com tipo incompatível.
 * Mantém campos extras de `bruto` (compatibilidade para frente).
 */
export function mesclarPadroes<T>(padrao: T, bruto: unknown): T {
  if (Array.isArray(padrao)) return (Array.isArray(bruto) ? bruto : padrao) as T;
  if (ehObjeto(padrao)) {
    if (!ehObjeto(bruto)) return padrao;
    const saida: Doc = { ...bruto };
    for (const [chave, valorPadrao] of Object.entries(padrao)) {
      saida[chave] = chave in bruto ? mesclarPadroes(valorPadrao, bruto[chave]) : valorPadrao;
    }
    return saida as T;
  }
  if (bruto === undefined) return padrao;
  // Padrão null = campo anulável de tipo livre (string | number | boolean | null).
  if (padrao === null) return (ehObjeto(bruto) || Array.isArray(bruto) ? padrao : bruto) as T;
  if (bruto === null) return padrao;
  return (typeof bruto === typeof padrao ? bruto : padrao) as T;
}

export function migrarVistoria(bruto: unknown): Vistoria {
  if (!ehObjeto(bruto) || typeof bruto.id !== 'string') {
    throw new Error('Registro de vistoria inválido.');
  }
  let doc: Doc = { ...bruto };
  let versao = typeof doc.schemaVersion === 'number' ? doc.schemaVersion : 0;
  if (versao > SCHEMA_VERSION) throw new VersaoFuturaError(versao);

  while (versao < SCHEMA_VERSION) {
    const migrar = MIGRACOES_DOC[versao];
    if (!migrar) throw new Error(`Migração ausente para schema ${versao}.`);
    doc = migrar(doc);
    const proxima = doc.schemaVersion;
    if (typeof proxima !== 'number' || proxima <= versao) {
      throw new Error(`Migração do schema ${versao} não avançou a versão.`);
    }
    versao = proxima;
  }

  return mesclarPadroes(novaVistoria(), doc);
}
