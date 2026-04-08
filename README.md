# YouTube Auto-Inscrever

Script Node.js que inscreve automaticamente em canais do YouTube usando a API oficial (YouTube Data API v3).

## Como usar

### 1. Criar projeto no Google Cloud

1. Acesse [Google Cloud Console](https://console.cloud.google.com/)
2. Crie um novo projeto
3. Ative a **YouTube Data API v3** (APIs & Services > Library)

### 2. Configurar OAuth

1. Vá em **Google Auth Platform > Audience** e configure como External
2. Adicione seu email como Test User
3. Vá em **Google Auth Platform > Clients** > Create Client
4. Tipo: **Web application**
5. Authorized redirect URI: `http://localhost:3000/callback`
6. Copie o **Client ID** e **Client Secret**

### 3. Configurar o script

Edite `inscrever-youtube.js`:

```js
const CLIENT_ID = "seu-client-id-aqui";
const CLIENT_SECRET = "seu-client-secret-aqui";

const CANAIS = [
  "@MrBeast",
  "@Fireship",
  "https://www.youtube.com/@3blue1brown",
];
```

### 4. Instalar e rodar

```bash
npm install
node inscrever-youtube.js
```

Na primeira vez, o navegador abre para login no Google. Depois o token fica salvo localmente.

## Formatos aceitos para canais

- `@handle` - Handle do YouTube
- `https://www.youtube.com/@handle` - Link completo
- `https://www.youtube.com/channel/UCxxxxxx` - Link com ID
- `UCxxxxxx` - ID do canal direto
