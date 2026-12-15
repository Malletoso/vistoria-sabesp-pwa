import { openDB, type IDBPDatabase } from 'idb';
import type {
  ConfiguracaoRelatorio,
  Contratada,
  FiscalProfile,
  FotoBlob,
  ResponsavelTecnico,
  Vistoria,
} from '../types';
import { DB_NAME, DB_VERSION, type VistoriaDB } from './schema';
import { atualizarEstruturaDb, migrarVistoria } from './migrations';
import { uuid } from '../lib/uuid';

let conexao: Promise<IDBPDatabase<VistoriaDB>> | null = null;

export function obterDb(): Promise<IDBPDatabase<VistoriaDB>> {
  if (!conexao) {
    conexao = openDB<VistoriaDB>(DB_NAME, DB_VERSION, {
      upgrade: atualizarEstruturaDb,
      blocking(_atual, _nova, evento) {
        // Outra aba abriu uma versão mais nova do banco: liberar a conexão.
        (evento.target as IDBDatabase).close();
        conexao = null;
        alert('O aplicativo foi atualizado em outra aba. Esta página será recarregada.');
        location.reload();
      },
      terminated() {
        conexao = null;
      },
    });
  }
  return conexao;
}

// ---------------------------------------------------------------------------
// Fila de escrita: garante que leituras feitas logo após uma navegação
// enxerguem o último auto-salvamento.
// ---------------------------------------------------------------------------

let filaEscrita: Promise<unknown> = Promise.resolve();

function enfileirar<T>(operacao: () => Promise<T>): Promise<T> {
  const resultado = filaEscrita.then(operacao, operacao);
  filaEscrita = resultado.catch(() => undefined);
  return resultado;
}

async function aguardarEscritas(): Promise<void> {
  await filaEscrita;
}

const agora = (): string => new Date().toISOString();

// ---------------------------------------------------------------------------
// Perfil do fiscal
// ---------------------------------------------------------------------------

export async function obterPerfil(): Promise<FiscalProfile | undefined> {
  await aguardarEscritas();
  return (await obterDb()).get('perfilFiscal', 'perfil');
}

export function salvarPerfil(perfil: FiscalProfile): Promise<void> {
  return enfileirar(async () => {
    await (await obterDb()).put('perfilFiscal', { ...perfil, id: 'perfil', atualizadoEm: agora() });
  });
}

// ---------------------------------------------------------------------------
// Configuração do relatório (cabeçalho / logotipo)
// ---------------------------------------------------------------------------

export function configRelatorioPadrao(): ConfiguracaoRelatorio {
  return { id: 'relatorio', logoDataUrl: null, cabecalhoLinha1: '', cabecalhoLinha2: '', atualizadoEm: agora() };
}

export async function obterConfigRelatorio(): Promise<ConfiguracaoRelatorio> {
  await aguardarEscritas();
  const salvo = await (await obterDb()).get('configuracoes', 'relatorio');
  return { ...configRelatorioPadrao(), ...salvo };
}

export function salvarConfigRelatorio(config: ConfiguracaoRelatorio): Promise<void> {
  const copia = { ...config, id: 'relatorio' as const, atualizadoEm: agora() };
  return enfileirar(async () => {
    await (await obterDb()).put('configuracoes', copia);
  });
}

// ---------------------------------------------------------------------------
// Contratadas e responsáveis técnicos
// ---------------------------------------------------------------------------

const porTexto =
  <T>(campo: (x: T) => string) =>
  (a: T, b: T): number =>
    campo(a).localeCompare(campo(b), 'pt-BR', { sensitivity: 'base' });

export async function listarContratadas(): Promise<Contratada[]> {
  await aguardarEscritas();
  const lista = await (await obterDb()).getAll('contratadas');
  return lista.sort(porTexto((c) => c.razaoSocial));
}

export function salvarContratada(c: Contratada): Promise<void> {
  return enfileirar(async () => {
    await (await obterDb()).put('contratadas', { ...c, atualizadoEm: agora() });
  });
}

export function excluirContratada(id: string): Promise<void> {
  return enfileirar(async () => {
    await (await obterDb()).delete('contratadas', id);
  });
}

export async function listarResponsaveisTecnicos(): Promise<ResponsavelTecnico[]> {
  await aguardarEscritas();
  const lista = await (await obterDb()).getAll('responsaveisTecnicos');
  return lista.sort(porTexto((r) => r.nome));
}

export function salvarResponsavelTecnico(rt: ResponsavelTecnico): Promise<void> {
  return enfileirar(async () => {
    await (await obterDb()).put('responsaveisTecnicos', { ...rt, atualizadoEm: agora() });
  });
}

export function excluirResponsavelTecnico(id: string): Promise<void> {
  return enfileirar(async () => {
    await (await obterDb()).delete('responsaveisTecnicos', id);
  });
}

// ---------------------------------------------------------------------------
// Vistorias
// ---------------------------------------------------------------------------

export async function listarVistorias(): Promise<Vistoria[]> {
  await aguardarEscritas();
  const brutos = await (await obterDb()).getAll('vistorias');
  const lista: Vistoria[] = [];
  for (const bruto of brutos) {
    try {
      lista.push(migrarVistoria(bruto));
    } catch (erro) {
      console.error('Vistoria ignorada na listagem:', erro);
    }
  }
  return lista.sort((a, b) => b.atualizadoEm.localeCompare(a.atualizadoEm));
}

export async function obterVistoria(id: string): Promise<Vistoria | undefined> {
  await aguardarEscritas();
  const bruto = await (await obterDb()).get('vistorias', id);
  return bruto ? migrarVistoria(bruto) : undefined;
}

/** Salva a vistoria (atualiza `atualizadoEm` no próprio objeto). */
export function salvarVistoria(v: Vistoria): Promise<void> {
  v.atualizadoEm = agora();
  // Copia antes de enfileirar: o objeto continua sendo editado pela interface.
  const copia = structuredClone(v);
  return enfileirar(async () => {
    await (await obterDb()).put('vistorias', copia);
  });
}

export function excluirVistoria(id: string): Promise<void> {
  return enfileirar(async () => {
    const db = await obterDb();
    const tx = db.transaction(['vistorias', 'fotos'], 'readwrite');
    const bruto = await tx.objectStore('vistorias').get(id);
    if (bruto) {
      const refs = [...(bruto.etapa3?.fotos ?? []), ...(bruto.etapa5?.fotos ?? [])].map((f) => f.blobRef);
      await Promise.all(refs.map((ref) => tx.objectStore('fotos').delete(ref)));
      await tx.objectStore('vistorias').delete(id);
    }
    await tx.done;
  });
}

// ---------------------------------------------------------------------------
// Fotos (binários)
// ---------------------------------------------------------------------------

export function salvarFotoBlob(blob: Blob, mimeType: string): Promise<string> {
  const id = uuid();
  return enfileirar(async () => {
    await (await obterDb()).put('fotos', { id, blob, mimeType, criadaEm: agora() });
    return id;
  });
}

export async function obterFotoBlob(id: string): Promise<FotoBlob | undefined> {
  await aguardarEscritas();
  return (await obterDb()).get('fotos', id);
}

export function excluirFotoBlob(id: string): Promise<void> {
  return enfileirar(async () => {
    await (await obterDb()).delete('fotos', id);
  });
}

/** Remove binários de fotos que não são mais referenciados por nenhuma vistoria. */
export function limparFotosOrfas(): Promise<number> {
  return enfileirar(async () => {
    const db = await obterDb();
    const tx = db.transaction(['vistorias', 'fotos'], 'readwrite');
    const usadas = new Set<string>();
    for (const v of await tx.objectStore('vistorias').getAll()) {
      for (const f of [...(v.etapa3?.fotos ?? []), ...(v.etapa5?.fotos ?? [])]) usadas.add(f.blobRef);
    }
    let removidas = 0;
    for (const chave of await tx.objectStore('fotos').getAllKeys()) {
      if (!usadas.has(chave)) {
        await tx.objectStore('fotos').delete(chave);
        removidas++;
      }
    }
    await tx.done;
    return removidas;
  });
}

export { enfileirar as enfileirarEscrita };
