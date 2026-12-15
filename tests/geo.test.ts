import { describe, expect, it } from 'vitest';
import { avisosCoordenada, decimalParaGMS, interpretarCoordenada } from '../src/lib/geo';

describe('decimalParaGMS', () => {
  it('converte latitude sul', () => {
    expect(decimalParaGMS(-23.5475, 'lat')).toBe(`23°32'51,00" S`);
  });

  it('converte longitude oeste', () => {
    expect(decimalParaGMS(-46.63611, 'lon')).toBe(`46°38'10,00" W`);
  });

  it('hemisférios norte/leste', () => {
    expect(decimalParaGMS(2.5, 'lat')).toBe(`2°30'00,00" N`);
    expect(decimalParaGMS(10.25, 'lon')).toBe(`10°15'00,00" E`);
  });

  it('propaga o arredondamento dos segundos para minutos e graus', () => {
    expect(decimalParaGMS(-23.9999999, 'lat')).toBe(`24°00'00,00" S`);
  });

  it('retorna vazio para valores não finitos', () => {
    expect(decimalParaGMS(Number.NaN, 'lat')).toBe('');
  });
});

describe('interpretarCoordenada', () => {
  it('aceita decimal com vírgula ou ponto', () => {
    expect(interpretarCoordenada('-23,5475', 'lat')).toBeCloseTo(-23.5475, 8);
    expect(interpretarCoordenada('-46.63611', 'lon')).toBeCloseTo(-46.63611, 8);
  });

  it('aceita GMS com hemisfério', () => {
    expect(interpretarCoordenada(`23°32'51,00" S`, 'lat')).toBeCloseTo(-23.5475, 6);
    expect(interpretarCoordenada(`46°38'10" W`, 'lon')).toBeCloseTo(-46.636111, 6);
    expect(interpretarCoordenada(`46 38 10 O`, 'lon')).toBeCloseTo(-46.636111, 6);
    expect(interpretarCoordenada(`S 23 32 51`, 'lat')).toBeCloseTo(-23.5475, 6);
  });

  it('ida e volta decimal → GMS → decimal', () => {
    const lat = -22.912345;
    const volta = interpretarCoordenada(decimalParaGMS(lat, 'lat', 3), 'lat');
    expect(volta).toBeCloseTo(lat, 6);
  });

  it('rejeita valores inválidos', () => {
    expect(interpretarCoordenada('', 'lat')).toBeNull();
    expect(interpretarCoordenada('abc', 'lat')).toBeNull();
    expect(interpretarCoordenada('-95', 'lat')).toBeNull();
    expect(interpretarCoordenada('181', 'lon')).toBeNull();
    expect(interpretarCoordenada(`23°61'00" S`, 'lat')).toBeNull();
    expect(interpretarCoordenada(`23°32'51" W`, 'lat')).toBeNull();
  });
});

describe('avisosCoordenada', () => {
  it('sem avisos para ponto em SP', () => {
    expect(avisosCoordenada(-23.55, -46.63)).toEqual([]);
  });
  it('alerta sinal trocado', () => {
    expect(avisosCoordenada(-23.55, 46.63).length).toBeGreaterThan(0);
    expect(avisosCoordenada(23.55, -46.63).length).toBeGreaterThan(0);
  });
  it('sem avisos quando vazio', () => {
    expect(avisosCoordenada(null, null)).toEqual([]);
  });
});
