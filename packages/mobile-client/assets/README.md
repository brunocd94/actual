# Ícone do app

Coloque aqui o ícone novo e rode `yarn icons` na raiz do repositório.

| Arquivo                         | Obrigatório | O que é                                                            |
| ------------------------------- | ----------- | ------------------------------------------------------------------ |
| `icon.svg` ou `icon.png`        | sim         | Ícone completo, quadrado, com o fundo. PNG com 1024 px ou mais.    |
| `icon-foreground.svg` ou `.png` | não         | Só o desenho, fundo transparente, mesmo tamanho.                   |
| `icon.json`                     | não         | Cor do fundo do ícone e da abertura: `{ "background": "#9445EC" }` |

No `icon-foreground`, deixe o desenho dentro do círculo central de 66% da
largura: o Android corta as bordas conforme o formato do ícone do aparelho.
Sem esse arquivo, o `icon` inteiro é reduzido para caber nessa área; o
tamanho pode ser ajustado em `icon.json` com `foregroundScale` (de 0 a 1).

O comando refaz o ícone do app, as telas de abertura e os ícones do navegador.
Para só conferir antes, sem mexer no app: `yarn icons --out <pasta>`.
