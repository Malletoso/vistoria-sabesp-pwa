# Vistorias Rurais — PWA (água e esgoto)

App 100% client-side e offline para registrar vistorias de sistemas individuais de
abastecimento de água e esgotamento sanitário em área rural, gerando relatório (PDF via
impressão) e CSV.

## ⚠️ Não rode `npm install` dentro do Google Drive

O sistema de arquivos virtual do Google Drive não suporta o `node_modules` (milhares de
arquivos pequenos): a instalação falha com `EBADF` / `TAR_ENTRY_ERROR`. Para desenvolver,
copie (ou clone, quando estiver no Git) a pasta para um disco local, por exemplo:

```powershell
robocopy "G:\Meu Drive\1- SABESP\APP\vistoria-sabesp-pwa" "C:\dev\vistoria-sabesp-pwa" /MIR /XD node_modules dist
cd C:\dev\vistoria-sabesp-pwa
npm install
npm run dev
```

O recomendado é versionar com Git/GitHub e usar o Drive só para guardar os backups das vistorias.

## Comandos

| Comando             | O que faz                                                      |
|---------------------|----------------------------------------------------------------|
| `npm run dev`       | Servidor de desenvolvimento em http://localhost:5173           |
| `npm test`          | Testes (Vitest): coordenadas, schema/migrações, CSV, CPF/CNPJ  |
| `npm run build`     | Typecheck + build de produção em `dist/` (com service worker)  |
| `npm run preview`   | Serve o build em http://localhost:4173/vistoria-sabesp-pwa/    |

## Publicação (GitHub Pages)

O workflow `.github/workflows/deploy.yml` testa, compila e publica a cada push na `main`.
No repositório: *Settings → Pages → Source: GitHub Actions*. O `base` do Vite usa o nome do
repositório automaticamente (variável `VITE_BASE`). Endereço final:
`https://<usuario>.github.io/<repositorio>/`.

**Git com a pasta no Google Drive:** o repositório foi criado com `--separate-git-dir`, então
a pasta do Drive tem só um arquivo `.git` apontando para `C:\dev\git\vistoria-sabesp-pwa.git`
(o banco do Git fica fora do Drive, que não lida bem com os milhares de arquivos dele).
Em outro computador, clone do GitHub em vez de usar a pasta do Drive.

Apenas o código vai para o GitHub; as vistorias ficam no IndexedDB de cada aparelho.

## Estrutura

```
src/
├── main.ts, app.css, router.ts        # casca do app, rotas por hash (#/...)
├── db/        schema.ts (versões), index.ts (CRUD + fila de escrita), migrations.ts
├── models/    fábricas, rótulos e validação (vistoria, fiscal, contratada, RT, foto)
├── features/
│   ├── dashboard/          lista, filtros, busca, exportação CSV
│   ├── perfil-fiscal/      perfil único do dispositivo + backup/restauração
│   ├── cadastros/          contratadas e responsáveis técnicos
│   ├── vistoria-wizard/    WizardController + Etapa1..5 + Revisão + galeria de fotos
│   ├── fluxograma/         CanvasFluxograma (desenho livre, Pointer Events)
│   └── relatorio/          RelatorioView, relatorio.css (@media print), csvExport
├── lib/       geo (GMS/GPS), image (compressão), backup, form (data-bind), documentos (CPF/CNPJ)
└── types/     modelo de dados
tests/
```

## Decisões principais

- **Dados**: IndexedDB (`idb`). Fotos em store separada (`fotos`), referenciadas por `blobRef`.
  Fotos são redimensionadas (maior lado 1600 px) e recomprimidas em JPEG antes de salvar.
- **Versionamento**: `DB_VERSION` (estrutura do banco) e `SCHEMA_VERSION` (formato do documento)
  em `src/db/schema.ts`. Ao mudar o modelo: incremente `SCHEMA_VERSION` e registre a migração em
  `MIGRACOES_DOC` (`src/db/migrations.ts`). Documentos são migrados ao ler e ao restaurar backup.
- **Auto-salvamento**: 700 ms após cada alteração, ao trocar de etapa, ao ocultar a aba/app
  (tablet) e com `Ctrl+S`.
- **Atualização do app**: o service worker nunca recarrega sozinho; aparece a barra
  "Nova versão disponível" e o usuário escolhe quando atualizar.
- **Backup**: JSON com tudo (inclusive fotos em base64). A restauração mescla por id.
- **Relatório**: tela HTML dedicada + `window.print()` (A4, numeração de páginas, marca
  "RASCUNHO" em vistorias não concluídas). O título da aba vira o nome sugerido do PDF.
- **CSV**: separador `;`, BOM UTF-8 e vírgula decimal (abre direto no Excel em português).

## Atalhos (PC)

`Alt+→` / `Alt+←` próxima/anterior · `Alt+1…6` ir para etapa · `Ctrl+S` salvar ·
`Ctrl+Z` / `Ctrl+Y` no fluxograma.
