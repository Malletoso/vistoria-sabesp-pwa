import type { ConfiguracaoRelatorio, Contratada, FiscalProfile, ResponsavelTecnico, Vistoria } from '../types';
import { enfileirarEscrita, obterDb } from '../db';
import { SCHEMA_VERSION } from '../db/schema';
import { migrarVistoria } from '../db/migrations';
import { blobParaDataUrl, dataUrlParaBlob } from './image';
import { baixarArquivo } from './dom';
import { hojeISO } from '../models/vistoria';

const APP_ID = 'vistoria-sabesp-pwa';
const FORMATO = 1;
const CHAVE_ULTIMO_BACKUP = 'vistoria:ultimoBackup';

interface FotoBackup {
  id: string;
  mimeType: string;
  criadaEm: string;
  dataUrl: string;
}

interface ArquivoBackup {
  app: typeof APP_ID;
  formato: number;
  schemaVersion: number;
  exportadoEm: string;
  perfilFiscal: FiscalProfile[];
  contratadas: Contratada[];
  responsaveisTecnicos: ResponsavelTecnico[];
  vistorias: Vistoria[];
  fotos: FotoBackup[];
  /** Ausente em backups anteriores ao cabeçalho configurável. */
  configuracoes?: ConfiguracaoRelatorio[];
}

export async function exportarBackup(): Promise<void> {
  const db = await obterDb();
  const [perfilFiscal, contratadas, responsaveisTecnicos, vistorias, fotos, configuracoes] = await Promise.all([
    db.getAll('perfilFiscal'),
    db.getAll('contratadas'),
    db.getAll('responsaveisTecnicos'),
    db.getAll('vistorias'),
    db.getAll('fotos'),
    db.getAll('configuracoes'),
  ]);
  const dados: ArquivoBackup = {
    app: APP_ID,
    formato: FORMATO,
    schemaVersion: SCHEMA_VERSION,
    exportadoEm: new Date().toISOString(),
    perfilFiscal,
    contratadas,
    responsaveisTecnicos,
    vistorias,
    configuracoes,
    fotos: await Promise.all(
      fotos.map(async (f) => ({
        id: f.id,
        mimeType: f.mimeType,
        criadaEm: f.criadaEm,
        dataUrl: await blobParaDataUrl(f.blob),
      })),
    ),
  };
  const blob = new Blob([JSON.stringify(dados)], { type: 'application/json' });
  baixarArquivo(blob, `backup-vistorias-${hojeISO()}.json`);
  localStorage.setItem(CHAVE_ULTIMO_BACKUP, new Date().toISOString());
}

export function ultimoBackup(): Date | null {
  const v = localStorage.getItem(CHAVE_ULTIMO_BACKUP);
  return v ? new Date(v) : null;
}

export interface ResultadoRestauracao {
  vistorias: number;
  fotos: number;
  contratadas: number;
  responsaveisTecnicos: number;
}

/**
 * Restaura um backup MESCLANDO com os dados atuais:
 * registros com o mesmo id são substituídos pelos do arquivo; os demais são mantidos.
 */
export async function restaurarBackup(arquivo: File): Promise<ResultadoRestauracao> {
  let dados: ArquivoBackup;
  try {
    dados = JSON.parse(await arquivo.text()) as ArquivoBackup;
  } catch {
    throw new Error('Arquivo inválido: não é um JSON.');
  }
  if (dados?.app !== APP_ID) throw new Error('Este arquivo não é um backup deste aplicativo.');
  if (dados.formato > FORMATO) throw new Error('Backup gerado por versão mais nova do app. Atualize o aplicativo.');

  // Migra/valida tudo ANTES de abrir a transação (a transação fecha se aguardarmos outras promessas).
  const vistorias = (dados.vistorias ?? []).map((v) => migrarVistoria(v));
  const fotos = await Promise.all(
    (dados.fotos ?? []).map(async (f) => ({
      id: f.id,
      mimeType: f.mimeType,
      criadaEm: f.criadaEm,
      blob: await dataUrlParaBlob(f.dataUrl),
    })),
  );

  await enfileirarEscrita(async () => {
    const db = await obterDb();
    const tx = db.transaction(
      ['perfilFiscal', 'contratadas', 'responsaveisTecnicos', 'vistorias', 'fotos', 'configuracoes'],
      'readwrite',
    );
    const ops: Promise<unknown>[] = [];
    for (const c of dados.configuracoes ?? []) ops.push(tx.objectStore('configuracoes').put(c));
    for (const p of dados.perfilFiscal ?? []) ops.push(tx.objectStore('perfilFiscal').put(p));
    for (const c of dados.contratadas ?? []) ops.push(tx.objectStore('contratadas').put(c));
    for (const r of dados.responsaveisTecnicos ?? []) ops.push(tx.objectStore('responsaveisTecnicos').put(r));
    for (const v of vistorias) ops.push(tx.objectStore('vistorias').put(v));
    for (const f of fotos) ops.push(tx.objectStore('fotos').put(f));
    await Promise.all(ops);
    await tx.done;
  });

  return {
    vistorias: vistorias.length,
    fotos: fotos.length,
    contratadas: dados.contratadas?.length ?? 0,
    responsaveisTecnicos: dados.responsaveisTecnicos?.length ?? 0,
  };
}

export interface InfoArmazenamento {
  usadoBytes: number | null;
  cotaBytes: number | null;
  persistente: boolean | null;
}

export async function infoArmazenamento(): Promise<InfoArmazenamento> {
  const info: InfoArmazenamento = { usadoBytes: null, cotaBytes: null, persistente: null };
  try {
    if (navigator.storage?.estimate) {
      const e = await navigator.storage.estimate();
      info.usadoBytes = e.usage ?? null;
      info.cotaBytes = e.quota ?? null;
    }
    if (navigator.storage?.persisted) info.persistente = await navigator.storage.persisted();
  } catch {
    /* navegador sem suporte */
  }
  return info;
}

/** Pede ao navegador para não apagar os dados sob pressão de espaço. */
export async function solicitarPersistencia(): Promise<boolean> {
  try {
    if (navigator.storage?.persist && !(await navigator.storage.persisted())) {
      return await navigator.storage.persist();
    }
    return (await navigator.storage?.persisted?.()) ?? false;
  } catch {
    return false;
  }
}
