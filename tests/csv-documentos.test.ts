import { describe, expect, it } from 'vitest';
import { escaparCsv, gerarCsv } from '../src/features/relatorio/csvExport';
import { formatarCpfCnpj, validarCnpj, validarCpf, validarCpfCnpj } from '../src/lib/documentos';
import { novaVistoria } from '../src/models/vistoria';

describe('escaparCsv', () => {
  it('números com vírgula decimal e booleanos em português', () => {
    expect(escaparCsv(-23.5475)).toBe('-23,5475');
    expect(escaparCsv(true)).toBe('Sim');
    expect(escaparCsv(false)).toBe('Não');
    expect(escaparCsv(null)).toBe('');
  });

  it('aspas em textos com separador, aspas ou quebra de linha', () => {
    expect(escaparCsv('a;b')).toBe('"a;b"');
    expect(escaparCsv('diz "oi"')).toBe('"diz ""oi"""');
    expect(escaparCsv('linha1\nlinha2')).toBe('"linha1\nlinha2"');
  });

  it('neutraliza fórmulas (injeção de CSV)', () => {
    expect(escaparCsv('=SOMA(A1)')).toBe("'=SOMA(A1)");
    expect(escaparCsv('@cmd')).toBe("'@cmd");
  });
});

describe('gerarCsv', () => {
  it('gera cabeçalho + uma linha por vistoria, com BOM e CRLF', () => {
    const v = novaVistoria();
    v.etapa1.proprietario.nome = 'Sítio; Boa Vista';
    v.etapa4.usos = ['irrigacao', 'limpeza'];
    const csv = gerarCsv([v], { contratadas: new Map(), rts: new Map() });
    expect(csv.startsWith('﻿id;status;')).toBe(true);
    const linhas = csv.slice(1).trimEnd().split('\r\n');
    expect(linhas).toHaveLength(2);
    expect(linhas[1]).toContain('"Sítio; Boa Vista"');
    expect(linhas[1]).toContain('Irrigação | Limpeza / higienização');
  });
});

describe('CPF / CNPJ', () => {
  it('valida CPF', () => {
    expect(validarCpf('529.982.247-25')).toBe(true);
    expect(validarCpf('529.982.247-26')).toBe(false);
    expect(validarCpf('111.111.111-11')).toBe(false);
  });

  it('valida CNPJ numérico e alfanumérico', () => {
    expect(validarCnpj('11.222.333/0001-81')).toBe(true);
    expect(validarCnpj('11.222.333/0001-82')).toBe(false);
    expect(validarCnpj('12.ABC.345/01DE-35')).toBe(true);
    expect(validarCnpj('12abc34501de35')).toBe(true);
    expect(validarCnpj('12.ABC.345/01DE-36')).toBe(false);
  });

  it('formata e detecta automaticamente', () => {
    expect(formatarCpfCnpj('52998224725')).toBe('529.982.247-25');
    expect(formatarCpfCnpj('11222333000181')).toBe('11.222.333/0001-81');
    expect(formatarCpfCnpj('12abc34501de35')).toBe('12.ABC.345/01DE-35');
    expect(validarCpfCnpj('')).toBeNull();
    expect(validarCpfCnpj('123')).toBe(false);
  });
});
