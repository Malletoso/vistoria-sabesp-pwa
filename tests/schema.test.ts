import { describe, expect, it } from 'vitest';
import { SCHEMA_VERSION } from '../src/db/schema';
import { VersaoFuturaError, mesclarPadroes, migrarVistoria } from '../src/db/migrations';
import { novaVistoria, validarVistoria } from '../src/models/vistoria';

describe('novaVistoria', () => {
  it('cria documento na versão atual do schema, em rascunho, com as 5 etapas', () => {
    const v = novaVistoria();
    expect(v.schemaVersion).toBe(SCHEMA_VERSION);
    expect(v.status).toBe('rascunho');
    expect(v.etapaAtual).toBe(1);
    for (const k of ['etapa1', 'etapa2', 'etapa3', 'etapa4', 'etapa5'] as const) expect(v[k]).toBeTypeOf('object');
    expect(v.id).toMatch(/^[0-9a-f-]{36}$/);
  });
});

describe('mesclarPadroes', () => {
  it('preenche campos ausentes e mantém os existentes e os extras', () => {
    const r = mesclarPadroes({ a: 1, b: { c: '', d: [] as string[] } }, { a: 5, b: { c: 'x' }, extra: true });
    expect(r).toEqual({ a: 5, b: { c: 'x', d: [] }, extra: true });
  });

  it('descarta tipos incompatíveis', () => {
    expect(mesclarPadroes({ n: 0, s: '', arr: [] as number[] }, { n: 'texto', s: null, arr: 'x' })).toEqual({
      n: 0,
      s: '',
      arr: [],
    });
  });

  it('campos anuláveis aceitam valores primitivos', () => {
    expect(mesclarPadroes({ x: null as number | null }, { x: 42 })).toEqual({ x: 42 });
    expect(mesclarPadroes({ x: null as number | null }, { x: { y: 1 } })).toEqual({ x: null });
  });
});

describe('migrarVistoria', () => {
  it('registro sem schemaVersion (v0) é migrado e completado', () => {
    const antigo = {
      id: 'abc',
      status: 'rascunho',
      etapa1: { proprietario: { nome: 'João' } },
      // etapa2..5 ausentes
    };
    const v = migrarVistoria(antigo);
    expect(v.schemaVersion).toBe(SCHEMA_VERSION);
    expect(v.id).toBe('abc');
    expect(v.etapa1.proprietario.nome).toBe('João');
    expect(v.etapa1.proprietario.municipio).toBe('');
    expect(v.etapa3.fotos).toEqual([]);
    expect(v.etapa4.fluxograma).toEqual({ pngDataUrl: null, strokesJson: null });
    expect(v.etapa2.coordenada.latitude).toBeNull();
  });

  it('v1 → v2 ganha o bloco de parecer vazio e preserva o conteúdo', () => {
    const v1 = structuredClone(novaVistoria()) as unknown as Record<string, unknown>;
    delete v1.parecer;
    v1.schemaVersion = 1;
    (v1.etapa1 as { artProjeto: string }).artProjeto = 'ART-1';
    const v = migrarVistoria(v1);
    expect(v.schemaVersion).toBe(SCHEMA_VERSION);
    expect(v.parecer).toEqual({ situacao: null, conclusao: '', recomendacoes: '' });
    expect(v.etapa1.artProjeto).toBe('ART-1');
  });

  it('v2 → v3 ganha a outorga como "não informada" e preserva a captação', () => {
    const v2 = structuredClone(novaVistoria()) as unknown as Record<string, unknown>;
    v2.schemaVersion = 2;
    const e3 = v2.etapa3 as Record<string, unknown>;
    delete e3.possuiOutorga;
    delete e3.codigoSpAguas;
    e3.tipo = 'nascente';
    const v = migrarVistoria(v2);
    expect(v.schemaVersion).toBe(SCHEMA_VERSION);
    expect(v.etapa3.possuiOutorga).toBeNull();
    expect(v.etapa3.codigoSpAguas).toBe('');
    expect(v.etapa3.tipo).toBe('nascente');
  });

  it('v3 → v4 ganha o bloco de intervenção/autorização CETESB e preserva a etapa 2', () => {
    const v3 = structuredClone(novaVistoria()) as unknown as Record<string, unknown>;
    v3.schemaVersion = 3;
    const e2 = v3.etapa2 as Record<string, unknown>;
    delete e2.intervencao;
    e2.areasInteresseAmbiental = ['app'];
    const v = migrarVistoria(v3);
    expect(v.schemaVersion).toBe(SCHEMA_VERSION);
    expect(v.etapa2.intervencao).toEqual({
      ocorre: null,
      tipos: [],
      tipoOutroDescricao: '',
      autorizacaoCetesb: null,
      numeroAutorizacao: '',
    });
    expect(v.etapa2.areasInteresseAmbiental).toEqual(['app']);
  });

  it('v4 → v5 ganha os blocos sanitários vazios e preserva o conteúdo existente', () => {
    const v4 = structuredClone(novaVistoria()) as unknown as Record<string, unknown>;
    v4.schemaVersion = 4;
    const e1 = v4.etapa1 as Record<string, unknown>;
    const e3 = v4.etapa3 as Record<string, unknown>;
    const e4 = v4.etapa4 as Record<string, unknown>;
    const e5 = v4.etapa5 as Record<string, unknown>;
    delete e1.moradores;
    for (const k of ['protecao', 'distancias', 'reservatorio']) delete e3[k];
    delete e4.consumoHumano;
    for (const k of ['aguasCinzas', 'aguasCinzasDescricao', 'sinaisMauFuncionamento', 'sinais', 'sinaisOutro', 'soloEncharcado', 'limpeza', 'limpezaData', 'destinoLodo', 'destinoLodoOutro']) {
      delete e5[k];
    }
    e3.condicoesTecnicas = 'Laje ok';
    e5.distanciasRelevantes = '30 m';
    const v = migrarVistoria(v4);
    const padrao = novaVistoria();
    expect(v.schemaVersion).toBe(5);
    expect(v.etapa1.moradores).toBeNull();
    expect(v.etapa3.protecao).toEqual(padrao.etapa3.protecao);
    expect(v.etapa3.distancias).toEqual(padrao.etapa3.distancias);
    expect(v.etapa3.reservatorio).toEqual(padrao.etapa3.reservatorio);
    expect(v.etapa4.consumoHumano).toEqual(padrao.etapa4.consumoHumano);
    expect(v.etapa5.sinais).toEqual([]);
    expect(v.etapa5.limpeza).toBeNull();
    expect(v.etapa3.condicoesTecnicas).toBe('Laje ok');
    expect(v.etapa5.distanciasRelevantes).toBe('30 m');
  });

  it('documento atual passa sem alterações de conteúdo', () => {
    const v = novaVistoria();
    v.etapa1.proprietario.nome = 'Maria';
    v.etapa4.usos = ['irrigacao'];
    v.etapa2.coordenada.latitude = -23.5;
    expect(migrarVistoria(structuredClone(v))).toEqual(v);
  });

  it('rejeita documento de versão futura', () => {
    expect(() => migrarVistoria({ id: 'x', schemaVersion: SCHEMA_VERSION + 1 })).toThrow(VersaoFuturaError);
  });

  it('rejeita registros sem id', () => {
    expect(() => migrarVistoria({ status: 'rascunho' })).toThrow();
    expect(() => migrarVistoria(null)).toThrow();
  });
});

describe('validarVistoria', () => {
  it('vistoria vazia tem erros nas 5 etapas e no parecer', () => {
    const etapasComErro = new Set(validarVistoria(novaVistoria()).filter((p) => p.nivel === 'erro').map((p) => p.etapa));
    expect([...etapasComErro].map(String).sort()).toEqual(['1', '2', '3', '4', '5', 'parecer']);
  });

  it('vistoria com obrigatórios preenchidos não tem erros', () => {
    const v = novaVistoria({ nome: 'Fiscal', matricula: '123', cargo: '', unidade: '', email: '', telefone: '' });
    v.etapa1.contratadaId = 'c1';
    v.etapa1.responsavelTecnicoId = 'r1';
    v.etapa1.proprietario.nome = 'Proprietário';
    v.etapa2.coordenada.latitude = -23;
    v.etapa2.coordenada.longitude = -46;
    v.etapa3.tipo = 'poco-tubular';
    v.etapa4.usos = ['consumo-humano'];
    v.etapa5.tipo = 'biodigestor';
    v.parecer.situacao = 'conforme';
    expect(validarVistoria(v).filter((p) => p.nivel === 'erro')).toEqual([]);
  });
});
