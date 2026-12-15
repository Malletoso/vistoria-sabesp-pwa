export interface ImagemComprimida {
  blob: Blob;
  largura: number;
  altura: number;
  mimeType: string;
}

interface FonteImagem {
  fonte: CanvasImageSource;
  largura: number;
  altura: number;
  liberar: () => void;
}

async function carregarFonte(arquivo: Blob): Promise<FonteImagem> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bmp = await createImageBitmap(arquivo, { imageOrientation: 'from-image' });
      return { fonte: bmp, largura: bmp.width, altura: bmp.height, liberar: () => bmp.close() };
    } catch {
      // alguns formatos (ex.: HEIC em certos navegadores) falham aqui; tenta via <img>
    }
  }
  const url = URL.createObjectURL(arquivo);
  const img = new Image();
  img.src = url;
  try {
    await img.decode();
  } catch {
    URL.revokeObjectURL(url);
    throw new Error('Formato de imagem não suportado por este navegador.');
  }
  return {
    fonte: img,
    largura: img.naturalWidth,
    altura: img.naturalHeight,
    liberar: () => URL.revokeObjectURL(url),
  };
}

/**
 * Redimensiona (maior lado ≤ maxLado) e recomprime em JPEG antes de salvar,
 * para não estourar a quota do IndexedDB com fotos de 5–12 MB da câmera.
 */
export async function comprimirImagem(
  arquivo: Blob,
  maxLado = 1600,
  qualidade = 0.82,
): Promise<ImagemComprimida> {
  const { fonte, largura, altura, liberar } = await carregarFonte(arquivo);
  try {
    const escala = Math.min(1, maxLado / Math.max(largura, altura));
    const w = Math.max(1, Math.round(largura * escala));
    const h = Math.max(1, Math.round(altura * escala));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas indisponível.');
    ctx.fillStyle = '#fff'; // PNG com transparência vira fundo branco no JPEG
    ctx.fillRect(0, 0, w, h);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(fonte, 0, 0, w, h);
    const blob = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error('Falha ao comprimir a imagem.'))),
        'image/jpeg',
        qualidade,
      ),
    );
    return { blob, largura: w, altura: h, mimeType: 'image/jpeg' };
  } finally {
    liberar();
  }
}

/**
 * Prepara um logotipo para o cabeçalho: mantém a transparência (PNG) e limita o tamanho
 * (800×400 px já dá boa nitidez impresso a ~15 mm de altura).
 */
export async function prepararLogotipo(arquivo: Blob, maxLargura = 800, maxAltura = 400): Promise<string> {
  const { fonte, largura, altura, liberar } = await carregarFonte(arquivo);
  try {
    if (!largura || !altura) throw new Error('Não foi possível ler as dimensões da imagem.');
    const escala = Math.min(1, maxLargura / largura, maxAltura / altura);
    const w = Math.max(1, Math.round(largura * escala));
    const h = Math.max(1, Math.round(altura * escala));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas indisponível.');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(fonte, 0, 0, w, h);
    return canvas.toDataURL('image/png');
  } finally {
    liberar();
  }
}

export function blobParaDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const leitor = new FileReader();
    leitor.onload = () => resolve(String(leitor.result));
    leitor.onerror = () => reject(leitor.error ?? new Error('Falha ao ler arquivo.'));
    leitor.readAsDataURL(blob);
  });
}

export async function dataUrlParaBlob(dataUrl: string): Promise<Blob> {
  const resposta = await fetch(dataUrl);
  return resposta.blob();
}
