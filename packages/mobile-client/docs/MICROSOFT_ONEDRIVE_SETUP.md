# Login Microsoft e backup no OneDrive

O app precisa de um ID de aplicativo registrado na Microsoft. Sem ele, o botão
"Entrar com Microsoft" fica desativado.

1. Acesse <https://entra.microsoft.com> (ou o portal do Azure) e abra
   **Registros de aplicativo > Novo registro**.
2. Nome: `MyFinances`. Tipos de conta: **Contas em qualquer diretório
   organizacional e contas pessoais da Microsoft**.
3. Em **Autenticação > Adicionar uma plataforma > Aplicativos móveis e de
   desktop**, informe o URI de redirecionamento personalizado
   `org.myfinances://microsoft-auth`.
4. Em **Permissões de API > Microsoft Graph > Delegadas**, adicione
   `User.Read`, `Files.ReadWrite.AppFolder` e `offline_access`.
5. Copie o **ID do aplicativo (cliente)** para `microsoft_client_id` em
   `android/app/src/main/res/values/strings.xml` e gere o APK de novo.

Não crie segredo do cliente: o app usa o fluxo público com PKCE.

O backup fica em `MyFinances.zip`, na pasta própria do app no OneDrive
(`Aplicativos/MyFinances`), a única que o app consegue ver.
