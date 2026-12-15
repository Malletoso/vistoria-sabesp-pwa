export type Eixo = 'lat' | 'lon';

const LIMITE: Record<Eixo, number> = { lat: 90, lon: 180 };

/** Caixa aproximada do território brasileiro, para alertar erros de sinal/digitação. */
const BRASIL = { latMin: -34.0, latMax: 5.5, lonMin: -74.1, lonMax: -28.6 };

/**
 * Converte graus decimais para Graus/Minutos/Segundos.
 * Ex.: decimalParaGMS(-23.5475, 'lat') → 23°32'51,00" S
 */
export function decimalParaGMS(valor: number, eixo: Eixo, casasSegundos = 2): string {
  if (!Number.isFinite(valor)) return '';
  const hemisferio = eixo === 'lat' ? (valor < 0 ? 'S' : 'N') : valor < 0 ? 'W' : 'E';
  const abs = Math.abs(valor);
  let graus = Math.floor(abs);
  const minutosTotais = (abs - graus) * 60;
  let minutos = Math.floor(minutosTotais);
  const fator = 10 ** casasSegundos;
  let segundos = Math.round((minutosTotais - minutos) * 60 * fator) / fator;
  // Propaga o arredondamento (ex.: 59,999" → 60,00" → +1').
  if (segundos >= 60) {
    segundos -= 60;
    minutos += 1;
  }
  if (minutos >= 60) {
    minutos -= 60;
    graus += 1;
  }
  const seg = segundos.toFixed(casasSegundos).replace('.', ',');
  const segPad = seg.padStart(casasSegundos > 0 ? 3 + casasSegundos : 2, '0');
  return `${graus}°${String(minutos).padStart(2, '0')}'${segPad}" ${hemisferio}`;
}

const RE_DECIMAL = /^[+-]?\d+(?:[.,]\d+)?$/;
const RE_GMS =
  /^([NSEWOL])?\s*([+-])?\s*(\d{1,3})\s*[°º:\s]\s*(\d{1,2})\s*['′:\s]\s*(\d{1,2}(?:[.,]\d+)?)\s*(?:["″]|'')?\s*([NSEWOL])?$/i;

/**
 * Interpreta texto digitado como coordenada: decimal ("-23,5475") ou GMS ("23°32'51,00\" S").
 * Retorna graus decimais, ou null se inválido/fora do intervalo.
 */
export function interpretarCoordenada(texto: string, eixo: Eixo): number | null {
  const t = texto.trim();
  if (!t) return null;
  let valor: number;

  if (RE_DECIMAL.test(t)) {
    valor = Number(t.replace(',', '.'));
  } else {
    const m = RE_GMS.exec(t);
    if (!m) return null;
    const [, hemiAntes, sinal, g, mi, s, hemiDepois] = m;
    const graus = Number(g);
    const minutos = Number(mi);
    const segundos = Number(s!.replace(',', '.'));
    if (minutos >= 60 || segundos >= 60) return null;
    const hemi = (hemiDepois ?? hemiAntes ?? '').toUpperCase();
    if (eixo === 'lat' && hemi && !'NS'.includes(hemi)) return null;
    if (eixo === 'lon' && hemi && !'EWOL'.includes(hemi)) return null;
    const negativo = sinal === '-' || hemi === 'S' || hemi === 'W' || hemi === 'O';
    valor = (graus + minutos / 60 + segundos / 3600) * (negativo ? -1 : 1);
  }

  if (!Number.isFinite(valor) || Math.abs(valor) > LIMITE[eixo]) return null;
  return valor;
}

/** Avisos de plausibilidade (não bloqueiam o preenchimento). */
export function avisosCoordenada(lat: number | null, lon: number | null): string[] {
  if (lat === null || lon === null) return [];
  const avisos: string[] = [];
  const foraBrasil =
    lat < BRASIL.latMin || lat > BRASIL.latMax || lon < BRASIL.lonMin || lon > BRASIL.lonMax;
  if (foraBrasil) {
    if (lat > 0 && -lat >= BRASIL.latMin) {
      avisos.push('Latitude positiva (Norte): no Brasil ao sul do Equador ela costuma ser negativa (S).');
    }
    if (lon > 0) {
      avisos.push('Longitude positiva (Leste): no Brasil ela é negativa (W/Oeste).');
    }
    if (avisos.length === 0) avisos.push('Coordenada fora do território brasileiro. Confira os valores.');
  }
  return avisos;
}

export interface LeituraGPS {
  latitude: number;
  longitude: number;
  precisaoMetros: number;
  altitudeMetros: number | null;
}

/** Lê a posição atual do GPS do dispositivo (alta precisão). */
export function lerGPS(timeoutMs = 30000): Promise<LeituraGPS> {
  return new Promise((resolve, reject) => {
    if (!('geolocation' in navigator)) {
      reject(new Error('Este dispositivo/navegador não oferece geolocalização.'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) =>
        resolve({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          precisaoMetros: pos.coords.accuracy,
          altitudeMetros: pos.coords.altitude,
        }),
      (erro) => {
        const mensagens: Record<number, string> = {
          1: 'Permissão de localização negada. Libere o acesso à localização nas configurações do navegador.',
          2: 'Posição indisponível. Verifique se o GPS está ligado e tente em área aberta.',
          3: 'Tempo esgotado ao obter o GPS. Tente novamente em área aberta.',
        };
        reject(new Error(mensagens[erro.code] ?? erro.message));
      },
      { enableHighAccuracy: true, timeout: timeoutMs, maximumAge: 0 },
    );
  });
}
