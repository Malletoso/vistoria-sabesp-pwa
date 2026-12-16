import { esc } from './dom';

/**
 * Vinculação declarativa formulário ↔ objeto.
 *
 *  <input data-bind="etapa1.proprietario.nome">          texto
 *  <input data-bind="etapa2.cursoHidricoDistanciaM" data-type="number">   número (aceita vírgula; vazio = null)
 *  <select data-bind="etapa1.contratadaId" data-type="nullable">          '' vira null
 *  <input type="radio" data-bind="etapa2.cursoHidricoProximo" data-type="boolean" value="true">
 *  <input type="checkbox" data-bind="etapa4.usos" data-array value="irrigacao">  membro de array
 *
 * Elementos com data-se="caminho=valor" (igualdade) ou data-se="caminho~valor" (array contém)
 * são mostrados/ocultados por atualizarCondicionais(). Alternativas com "|": data-se="caminho=a|b".
 */

type Registro = Record<string, unknown>;
type Campo = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

export function obterCaminho(obj: unknown, caminho: string): unknown {
  return caminho
    .split('.')
    .reduce<unknown>((acc, k) => (acc !== null && typeof acc === 'object' ? (acc as Registro)[k] : undefined), obj);
}

export function definirCaminho(obj: object, caminho: string, valor: unknown): void {
  const partes = caminho.split('.');
  const ultima = partes.pop()!;
  let atual = obj as Registro;
  for (const p of partes) {
    let prox = atual[p];
    if (prox === null || typeof prox !== 'object') {
      prox = {};
      atual[p] = prox;
    }
    atual = prox as Registro;
  }
  atual[ultima] = valor;
}

function ehNumero(el: Campo): boolean {
  return el.dataset.type === 'number' || (el instanceof HTMLInputElement && el.type === 'number');
}

function converter(el: Campo, bruto: string): unknown {
  if (ehNumero(el)) {
    const t = bruto.trim().replace(/\s/g, '').replace(',', '.');
    if (t === '') return null;
    const n = Number(t);
    return Number.isFinite(n) ? n : null;
  }
  switch (el.dataset.type) {
    case 'boolean':
      return bruto === 'true' ? true : bruto === 'false' ? false : null;
    case 'nullable':
      return bruto === '' ? null : bruto;
    default:
      return bruto;
  }
}

function paraTexto(el: Campo, v: unknown): string {
  if (v === null || v === undefined) return '';
  if (typeof v === 'number' && !(el instanceof HTMLInputElement && el.type === 'number')) {
    return String(v).replace('.', ',');
  }
  return String(v);
}

export function vincularFormulario(
  raiz: ParentNode,
  alvo: object,
  aoAlterar: (caminho: string) => void,
): void {
  for (const el of raiz.querySelectorAll<Campo>('[data-bind]')) {
    const caminho = el.dataset.bind!;
    const atual = obterCaminho(alvo, caminho);

    if (el instanceof HTMLInputElement && el.type === 'checkbox') {
      if (el.hasAttribute('data-array')) {
        el.checked = Array.isArray(atual) && atual.includes(el.value);
        el.addEventListener('change', () => {
          const lista = obterCaminho(alvo, caminho);
          const arr = Array.isArray(lista) ? [...(lista as unknown[])] : [];
          const i = arr.indexOf(el.value);
          if (el.checked && i < 0) arr.push(el.value);
          if (!el.checked && i >= 0) arr.splice(i, 1);
          definirCaminho(alvo, caminho, arr);
          aoAlterar(caminho);
        });
      } else {
        el.checked = atual === true;
        el.addEventListener('change', () => {
          definirCaminho(alvo, caminho, el.checked);
          aoAlterar(caminho);
        });
      }
      continue;
    }

    if (el instanceof HTMLInputElement && el.type === 'radio') {
      el.checked = atual !== null && atual !== undefined && String(atual) === el.value;
      el.addEventListener('change', () => {
        if (!el.checked) return;
        definirCaminho(alvo, caminho, converter(el, el.value));
        aoAlterar(caminho);
      });
      continue;
    }

    el.value = paraTexto(el, atual);
    const evento = el instanceof HTMLSelectElement ? 'change' : 'input';
    el.addEventListener(evento, () => {
      definirCaminho(alvo, caminho, converter(el, el.value));
      aoAlterar(caminho);
    });
  }
}

export function atualizarCondicionais(raiz: ParentNode, alvo: object): void {
  for (const el of raiz.querySelectorAll<HTMLElement>('[data-se]')) {
    const m = /^([\w.]+)(=|~)(.*)$/.exec(el.dataset.se ?? '');
    if (!m) continue;
    const [, caminho, op, esperado] = m;
    const atual = obterCaminho(alvo, caminho!);
    // "a|b" = qualquer uma das alternativas.
    const alternativas = esperado!.split('|');
    el.hidden = !(op === '~'
      ? Array.isArray(atual) && alternativas.some((a) => atual.includes(a))
      : alternativas.includes(String(atual)));
  }
}

// ---------------------------------------------------------------------------
// Geradores de HTML para grupos de opções
// ---------------------------------------------------------------------------

/** `vazio = null` omite a opção vazia. */
export function opcoesSelect(rotulos: Record<string, string>, vazio: string | null = '— selecione —'): string {
  const itens = Object.entries(rotulos)
    .map(([valor, rotulo]) => `<option value="${esc(valor)}">${esc(rotulo)}</option>`)
    .join('');
  return vazio === null ? itens : `<option value="">${esc(vazio)}</option>${itens}`;
}

export function grupoRadio(
  bind: string,
  rotulos: Record<string, string>,
  opcoes: { tipo?: 'boolean' | 'nullable' } = {},
): string {
  const nome = `r-${bind.replace(/\./g, '-')}`;
  const tipo = opcoes.tipo ? ` data-type="${opcoes.tipo}"` : '';
  return `<div class="opcoes" role="radiogroup">${Object.entries(rotulos)
    .map(
      ([valor, rotulo]) =>
        `<label class="opcao"><input type="radio" name="${nome}" data-bind="${esc(bind)}"${tipo} value="${esc(valor)}"><span>${esc(rotulo)}</span></label>`,
    )
    .join('')}</div>`;
}

/** Linha de lista de verificação: rótulo + Sim / Não / N/A (compacta, para tablet). */
export function linhaVerificacao(bind: string, rotulo: string): string {
  const nome = `r-${bind.replace(/\./g, '-')}`;
  const opcoes = [
    ['sim', 'Sim'],
    ['nao', 'Não'],
    ['na', 'N/A'],
  ]
    .map(
      ([valor, texto]) =>
        `<label class="verif-opcao verif-${valor}"><input type="radio" name="${nome}" data-bind="${esc(bind)}" value="${valor}"><span>${texto}</span></label>`,
    )
    .join('');
  return `<div class="verif-linha" role="radiogroup" aria-label="${esc(rotulo)}"><span class="verif-rotulo">${esc(rotulo)}</span><div class="verif-opcoes">${opcoes}</div></div>`;
}

export function grupoCheckbox(bind: string, rotulos: Record<string, string>): string {
  return `<div class="opcoes">${Object.entries(rotulos)
    .map(
      ([valor, rotulo]) =>
        `<label class="opcao"><input type="checkbox" data-bind="${esc(bind)}" data-array value="${esc(valor)}"><span>${esc(rotulo)}</span></label>`,
    )
    .join('')}</div>`;
}

export function campoTexto(
  rotulo: string,
  bind: string,
  extra: { obrigatorio?: boolean; placeholder?: string; tipo?: string; attrs?: string; classe?: string } = {},
): string {
  const ast = extra.obrigatorio ? ' <span class="obrig" aria-hidden="true">*</span>' : '';
  const ph = extra.placeholder ? ` placeholder="${esc(extra.placeholder)}"` : '';
  return `<label class="campo ${extra.classe ?? ''}"><span>${esc(rotulo)}${ast}</span><input type="${extra.tipo ?? 'text'}" data-bind="${esc(bind)}"${ph}${extra.obrigatorio ? ' required' : ''} ${extra.attrs ?? ''}></label>`;
}

export function campoArea(rotulo: string, bind: string, placeholder = '', linhas = 4): string {
  return `<label class="campo campo-largo"><span>${esc(rotulo)}</span><textarea data-bind="${esc(bind)}" rows="${linhas}" placeholder="${esc(placeholder)}"></textarea></label>`;
}
