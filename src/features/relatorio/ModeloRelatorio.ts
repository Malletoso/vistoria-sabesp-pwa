import type { Contratada, Foto, ResponsavelTecnico } from '../../types';
import type { Limpeza } from '../../router';
import { obterConfigRelatorio } from '../../db';
import { decimalParaGMS } from '../../lib/geo';
import { hojeISO, novaVistoria } from '../../models/vistoria';
import { montarTelaRelatorio } from './RelatorioView';

/**
 * Relatório-modelo com dados FICTÍCIOS, para avaliar o layout sem precisar de uma vistoria real.
 * Rota: #/modelo-relatorio
 */

function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

/** Foto ilustrativa (céu, terreno e um rótulo). */
function fotoIlustrativa(rotulo: string, corTerreno: string): string {
  const [c, g] = canvas(1200, 900);
  const ceu = g.createLinearGradient(0, 0, 0, 520);
  ceu.addColorStop(0, '#9cc7ea');
  ceu.addColorStop(1, '#dcebf6');
  g.fillStyle = ceu;
  g.fillRect(0, 0, 1200, 520);
  g.fillStyle = corTerreno;
  g.fillRect(0, 500, 1200, 400);
  g.fillStyle = '#5d7f3a';
  for (let x = 0; x < 1200; x += 90) {
    g.beginPath();
    g.arc(x + 40, 500, 70, Math.PI, 0);
    g.fill();
  }
  g.fillStyle = 'rgb(0 0 0 / .55)';
  g.fillRect(0, 780, 1200, 120);
  g.fillStyle = '#fff';
  g.font = '600 54px "Segoe UI", Arial, sans-serif';
  g.textAlign = 'center';
  g.fillText(`FOTO ILUSTRATIVA — ${rotulo}`, 600, 858);
  return c.toDataURL('image/jpeg', 0.8);
}

/** Fluxograma ilustrativo: água em azul, esgoto em marrom, distância poço–sumidouro em vermelho. */
function fluxogramaIlustrativo(): string {
  const [c, g] = canvas(1200, 800);
  const AZUL = '#0b5394';
  const MARROM = '#8a5a00';
  g.fillStyle = '#fff';
  g.fillRect(0, 0, 1200, 800);
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.font = '600 26px "Segoe UI", Arial, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';

  const W = 250;
  const H = 110;
  const caixa = (x: number, y: number, texto: string, cor: string) => {
    g.strokeStyle = cor;
    g.lineWidth = 5;
    g.beginPath();
    g.roundRect(x, y, W, H, 18);
    g.stroke();
    g.fillStyle = '#1a1a1a';
    const linhas = texto.split('\n');
    linhas.forEach((l, i) => g.fillText(l, x + W / 2, y + H / 2 + (i - (linhas.length - 1) / 2) * 32));
  };
  const seta = (x1: number, y1: number, x2: number, y2: number, cor: string) => {
    g.strokeStyle = cor;
    g.fillStyle = cor;
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(x1, y1);
    g.lineTo(x2, y2);
    g.stroke();
    const a = Math.atan2(y2 - y1, x2 - x1);
    g.beginPath();
    g.moveTo(x2, y2);
    g.lineTo(x2 - 22 * Math.cos(a - 0.45), y2 - 22 * Math.sin(a - 0.45));
    g.lineTo(x2 - 22 * Math.cos(a + 0.45), y2 - 22 * Math.sin(a + 0.45));
    g.closePath();
    g.fill();
  };

  // Água
  caixa(60, 80, 'Poço tubular\n(bomba submersa)', AZUL);
  caixa(475, 80, 'Reservatório\n1.000 L', AZUL);
  caixa(890, 80, 'Residência', AZUL);
  caixa(475, 330, 'Bebedouro\n(dessedentação)', AZUL);
  seta(310, 135, 470, 135, AZUL);
  seta(725, 135, 885, 135, AZUL);
  seta(600, 190, 600, 325, AZUL);
  // Esgoto
  caixa(890, 580, 'Fossa séptica', MARROM);
  caixa(475, 580, 'Filtro\nanaeróbio', MARROM);
  caixa(60, 580, 'Sumidouro', MARROM);
  seta(1015, 190, 1015, 575, MARROM);
  seta(890, 635, 730, 635, MARROM);
  seta(475, 635, 315, 635, MARROM);
  // Distância poço–sumidouro
  g.strokeStyle = '#c62828';
  g.lineWidth = 3;
  g.setLineDash([14, 10]);
  g.beginPath();
  g.moveTo(185, 195);
  g.lineTo(185, 575);
  g.stroke();
  g.setLineDash([]);
  g.fillStyle = '#c62828';
  g.textAlign = 'left';
  g.fillText('≈ 32 m', 200, 385);
  // Legenda (rodapé do desenho)
  g.font = '22px "Segoe UI", Arial, sans-serif';
  const item = (x: number, cor: string, texto: string, tracejado = false) => {
    g.strokeStyle = cor;
    g.lineWidth = 5;
    g.setLineDash(tracejado ? [10, 8] : []);
    g.beginPath();
    g.moveTo(x, 750);
    g.lineTo(x + 44, 750);
    g.stroke();
    g.setLineDash([]);
    g.fillStyle = '#1a1a1a';
    g.fillText(texto, x + 56, 751);
  };
  item(60, AZUL, 'Água');
  item(220, MARROM, 'Esgoto');
  item(400, '#c62828', 'Distância poço–sumidouro', true);
  return c.toDataURL('image/png');
}

export async function renderModeloRelatorio(raiz: HTMLElement): Promise<Limpeza> {
  const agora = new Date().toISOString();
  const contratada: Contratada = {
    id: 'exemplo-contratada',
    razaoSocial: 'Saneamento Rural Exemplo Ltda.',
    cnpj: '11.222.333/0001-81',
    numeroContrato: '0000/2026',
    telefone: '',
    email: '',
    criadoEm: agora,
    atualizadoEm: agora,
  };
  const rt: ResponsavelTecnico = {
    id: 'exemplo-rt',
    nome: 'Eng.ª Ana Exemplo',
    conselho: 'CREA',
    registro: '5060000000',
    contratadaId: contratada.id,
    telefone: '',
    email: '',
    criadoEm: agora,
    atualizadoEm: agora,
  };

  const v = novaVistoria({
    nome: 'Fiscal Exemplo',
    matricula: '000000',
    cargo: 'Técnico de Sistemas de Saneamento',
    unidade: 'Unidade de Negócio (exemplo)',
    email: '',
    telefone: '',
  });
  v.id = 'e7a3c1f0-0000-4000-8000-000000000000';
  v.status = 'concluida';
  v.concluidaEm = agora;
  v.dataVistoria = hojeISO();
  Object.assign(v.etapa1, {
    contratadaId: contratada.id,
    responsavelTecnicoId: rt.id,
    artProjeto: '2620260000000',
    artExecucao: '2620260000001',
    moradores: 4,
  });
  Object.assign(v.etapa1.proprietario, {
    nome: 'José da Silva (exemplo)',
    cpfCnpj: '529.982.247-25',
    telefone: '(15) 90000-0000',
    endereco: 'Sítio Boa Esperança, Bairro dos Pires',
    municipio: 'Ibiúna',
  });
  const lat = -23.656712;
  const lon = -47.222845;
  Object.assign(v.etapa2, {
    coordenada: {
      latitude: lat,
      longitude: lon,
      latitudeGMS: decimalParaGMS(lat, 'lat'),
      longitudeGMS: decimalParaGMS(lon, 'lon'),
      precisaoMetros: 4,
      altitudeMetros: 862,
      origem: 'gps',
      capturadaEm: agora,
    },
    referenciaRural: 'Estrada Municipal do Pires, km 4,2; após a ponte sobre o córrego, 2ª porteira à direita.',
    bioma: 'mata-atlantica',
    cursoHidricoProximo: true,
    cursoHidricoDistanciaM: 85,
    cursoHidricoNome: 'Córrego do Pires',
    areasInteresseAmbiental: ['app', 'manancial'],
    intervencao: {
      ocorre: true,
      tipos: ['app'],
      tipoOutroDescricao: '',
      autorizacaoCetesb: 'sim',
      numeroAutorizacao: '00000000 (exemplo)',
    },
    observacoes: 'Imóvel inserido em área de proteção de mananciais. Faixa de APP do córrego preservada, com vegetação nativa.',
  });
  Object.assign(v.etapa3, {
    tipo: 'poco-tubular',
    possuiOutorga: true,
    codigoSpAguas: '0000000 (exemplo)',
    protecao: { laje: 'sim', tampa: 'nao', cercamento: 'nao', vedacaoAnular: 'sim', montante: 'sim', drenagem: 'sim' },
    distancias: {
      fossaM: 28,
      sumidouroM: 32,
      criacaoAnimalM: 60,
      agrotoxicoCombustivelM: null,
      outraFonte: '',
      outraFonteM: null,
    },
    reservatorio: { possui: true, material: 'polietileno, 1.000 L', tampado: true, ultimaLimpeza: 'há 8 meses' },
    condicoesTecnicas:
      'Poço tubular com profundidade informada de 80 m, revestimento em PVC geomecânico.\n' +
      'Laje de proteção sanitária de concreto (1 m²) em bom estado; tampa metálica sem vedação adequada.\n' +
      'Bomba submersa com quadro de comando abrigado. Área do entorno sem cercamento.',
  });
  Object.assign(v.etapa4, {
    usos: ['consumo-humano', 'dessedentacao-animal', 'limpeza'],
    consumoHumano: {
      tratada: true,
      tratamentos: ['filtro'],
      tratamentoOutro: '',
      analiseRealizada: true,
      analiseData: hojeISO(new Date(Date.now() - 45 * 864e5)),
      analiseLaboratorio: 'Laboratório Exemplo',
      coliformes: 'ausencia',
      analiseObservacao: '',
    },
    fluxograma: { pngDataUrl: fluxogramaIlustrativo(), strokesJson: null },
  });
  Object.assign(v.etapa5, {
    tipo: 'fossa-filtro-sumidouro',
    aguasCinzas: 'mesmo-sistema',
    sinaisMauFuncionamento: false,
    soloEncharcado: 'nao',
    limpeza: 'sim',
    limpezaData: 'há cerca de 2 anos',
    destinoLodo: 'limpa-fossa',
    condicoesOperacionais: 'Fossa séptica e filtro anaeróbio pré-moldados, tampas íntegras.',
    distanciasRelevantes: 'Sumidouro a ≈ 32 m do poço tubular; ≈ 85 m do Córrego do Pires; 6 m da divisa do imóvel.',
  });
  v.parecer = {
    situacao: 'conforme-ressalvas',
    conclusao:
      'O sistema individual de abastecimento e de esgotamento sanitário atende, em linhas gerais, ao projeto. ' +
      'Foram identificadas não conformidades de baixa gravidade na proteção sanitária do poço.',
    recomendacoes:
      '1. Substituir a tampa do poço por modelo com vedação sanitária.\n' +
      '2. Cercar a área de proteção do poço, impedindo o acesso de animais.\n' +
      '3. Programar a limpeza (esgotamento) da fossa séptica.',
  };

  const urlsFotos = new Map<string, string>();
  const foto = (ref: string, legenda: string, cor: string): Foto => {
    urlsFotos.set(ref, fotoIlustrativa(legenda.split(' ').slice(0, 2).join(' ').toUpperCase(), cor));
    return { id: ref, blobRef: ref, legenda, largura: 1200, altura: 900, tamanhoBytes: 0, mimeType: 'image/jpeg', criadaEm: agora };
  };
  v.etapa3.fotos = [
    foto('ex-1', 'Vista geral do poço tubular e da laje de proteção sanitária.', '#a98b5f'),
    foto('ex-2', 'Tampa metálica do poço sem vedação sanitária.', '#9c8058'),
    foto('ex-3', 'Quadro de comando da bomba submersa.', '#a38a63'),
  ];
  v.etapa5.fotos = [
    foto('ex-4', 'Tampas de inspeção da fossa séptica e do filtro anaeróbio.', '#8f7a55'),
    foto('ex-5', 'Localização do sumidouro em relação ao poço.', '#977f59'),
  ];

  // Usa o cabeçalho real configurado no Perfil, para conferir o logotipo no layout.
  const config = await obterConfigRelatorio();
  const semLogo = !config.logoDataUrl ? ' Para incluir o logotipo, use Perfil → Cabeçalho do relatório.' : '';

  return montarTelaRelatorio(
    raiz,
    { v, contratada, rt, urlsFotos, config },
    {
      voltarHref: '#/',
      voltarRotulo: 'Início',
      permitirCsv: false,
      aviso: `Modelo de relatório com dados fictícios e fotos ilustrativas — apenas para avaliar o layout.${semLogo}`,
    },
  );
}
