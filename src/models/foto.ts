import type { Foto } from '../types';
import type { ImagemComprimida } from '../lib/image';
import { uuid } from '../lib/uuid';

export function novaFoto(blobRef: string, img: ImagemComprimida): Foto {
  return {
    id: uuid(),
    blobRef,
    legenda: '',
    largura: img.largura,
    altura: img.altura,
    tamanhoBytes: img.blob.size,
    mimeType: img.mimeType,
    criadaEm: new Date().toISOString(),
  };
}
