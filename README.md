# MyFinances

Aplicativo Android de finanças pessoais, com os dados guardados no próprio aparelho.

## Comandos (sempre na raiz)

| Comando                | O que faz                                         |
| ---------------------- | ------------------------------------------------- |
| `yarn install`         | Instala as dependências                           |
| `yarn start`           | Abre o app no navegador (porta 3001), para testar |
| `yarn start:android`   | Compila e roda no aparelho ou emulador            |
| `yarn prepare:android` | Compila e copia o app para o projeto Android      |
| `yarn typecheck`       | Verifica os tipos                                 |
| `yarn lint:fix`        | Formata e corrige o código                        |
| `yarn test`            | Testes unitários                                  |

Para gerar o APK: `yarn prepare:android` e depois `gradlew assembleDebug` na pasta Android.

Guias do Android: [Android Studio](packages/mobile-client/docs/ANDROID_STUDIO.md) e [backup no Google Drive](packages/mobile-client/docs/GOOGLE_DRIVE_SETUP.md).
