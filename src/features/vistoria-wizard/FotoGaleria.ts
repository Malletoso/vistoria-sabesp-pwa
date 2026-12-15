import type { Foto } from '../../types';
import { excluirFotoBlob, obterFotoBlob, salvarFotoBlob } from '../../db';
import { esc, qs, toast } from '../../lib/dom';
import { comprimirImagem } from '../../lib/image';
import { formatarBytes } from '../../lib/format';
import { novaFoto } from '../../models/foto';

/**
 * Galeria de fotos de uma etapa: captura pela câmera (tablet) ou arquivo (PC),
 * compressão no cliente, legenda, reordenação e exclusão.
 * Retorna função de limpeza (libera as URLs das miniaturas).
 */
export function montarGaleria(
  host: HTMLElement,
  fotos: Foto[],
  aoAlterar: (imediato: boolean) => void,
): () => void {
  const urls = new Map<string, string>();
  let ativo = true;

  host.innerHTML = `
    <div class="galeria-acoes">
      <label class="btn btn-primario btn-grande">📷 Tirar foto
        <input type="file" accept="image/*" capture="environment" hidden data-entrada>
      </label>
      <label class="btn btn-grande">🖼️ Escolher arquivos
        <input type="file" accept="image/*" multiple hidden data-entrada>
      </label>
      <span class="galeria-status meta" role="status"></span>
    </div>
    <ul class="galeria"></ul>`;

  const lista = qs(host, '.galeria');
  const status = qs(host, '.galeria-status');

  async function urlDe(foto: Foto): Promise<string | null> {
    const existente = urls.get(foto.blobRef);
    if (existente) return existente;
    const registro = await obterFotoBlob(foto.blobRef);
    if (!registro || !ativo) return null;
    const url = URL.createObjectURL(registro.blob);
    urls.set(foto.blobRef, url);
    return url;
  }

  function renderLista() {
    if (fotos.length === 0) {
      lista.innerHTML = `<li class="vazio">Nenhuma foto adicionada.</li>`;
      return;
    }
    lista.innerHTML = fotos
      .map(
        (f, i) => `
      <li class="foto-item" data-id="${f.id}">
        <figure>
          <img alt="Foto ${i + 1}" data-ref="${f.blobRef}" loading="lazy">
          <figcaption class="meta">Foto ${i + 1} · ${f.largura}×${f.altura} · ${formatarBytes(f.tamanhoBytes)}</figcaption>
        </figure>
        <label class="campo"><span>Legenda</span>
          <textarea rows="2" data-legenda placeholder="Descreva o que a foto mostra">${esc(f.legenda)}</textarea>
        </label>
        <div class="foto-acoes">
          <button type="button" class="btn btn-pequeno" data-mover="-1" ${i === 0 ? 'disabled' : ''} aria-label="Mover para antes">◀</button>
          <button type="button" class="btn btn-pequeno" data-mover="1" ${i === fotos.length - 1 ? 'disabled' : ''} aria-label="Mover para depois">▶</button>
          <button type="button" class="btn btn-pequeno btn-texto-perigo" data-remover>Excluir</button>
        </div>
      </li>`,
      )
      .join('');
    for (const img of lista.querySelectorAll<HTMLImageElement>('img[data-ref]')) {
      const foto = fotos.find((f) => f.blobRef === img.dataset.ref);
      if (foto) void urlDe(foto).then((u) => u && (img.src = u));
    }
  }

  async function adicionar(arquivos: File[]) {
    let ok = 0;
    for (const [i, arquivo] of arquivos.entries()) {
      status.textContent = `Processando ${i + 1} de ${arquivos.length}…`;
      try {
        const img = await comprimirImagem(arquivo);
        const ref = await salvarFotoBlob(img.blob, img.mimeType);
        fotos.push(novaFoto(ref, img));
        ok++;
        aoAlterar(true);
        if (ativo) renderLista();
      } catch (erro) {
        const msg = (erro as Error)?.name === 'QuotaExceededError'
          ? 'Sem espaço para salvar a foto. Exporte um backup e remova vistorias antigas.'
          : `Falha na foto "${arquivo.name}": ${(erro as Error).message}`;
        toast(msg, 'erro', 7000);
      }
    }
    status.textContent = ok ? `${ok} foto(s) adicionada(s).` : '';
  }

  host.addEventListener('change', (e) => {
    const input = (e.target as HTMLElement).closest<HTMLInputElement>('[data-entrada]');
    if (!input?.files?.length) return;
    const arquivos = Array.from(input.files);
    input.value = '';
    void adicionar(arquivos);
  });

  lista.addEventListener('input', (e) => {
    const area = (e.target as HTMLElement).closest<HTMLTextAreaElement>('[data-legenda]');
    if (!area) return;
    const foto = fotos.find((f) => f.id === area.closest<HTMLElement>('[data-id]')?.dataset.id);
    if (foto) {
      foto.legenda = area.value;
      aoAlterar(false);
    }
  });

  lista.addEventListener('click', async (e) => {
    const alvo = e.target as HTMLElement;
    const item = alvo.closest<HTMLElement>('[data-id]');
    if (!item) return;
    const i = fotos.findIndex((f) => f.id === item.dataset.id);
    if (i < 0) return;
    const mover = alvo.closest<HTMLElement>('[data-mover]');
    if (mover) {
      const j = i + Number(mover.dataset.mover);
      if (j < 0 || j >= fotos.length) return;
      [fotos[i], fotos[j]] = [fotos[j]!, fotos[i]!];
      aoAlterar(false);
      renderLista();
      return;
    }
    if (alvo.closest('[data-remover]')) {
      if (!confirm(`Excluir a foto ${i + 1}? Esta ação não pode ser desfeita.`)) return;
      const [removida] = fotos.splice(i, 1);
      aoAlterar(true);
      renderLista();
      if (removida) {
        const u = urls.get(removida.blobRef);
        if (u) URL.revokeObjectURL(u);
        urls.delete(removida.blobRef);
        await excluirFotoBlob(removida.blobRef);
      }
    }
  });

  renderLista();

  return () => {
    ativo = false;
    urls.forEach((u) => URL.revokeObjectURL(u));
    urls.clear();
  };
}
