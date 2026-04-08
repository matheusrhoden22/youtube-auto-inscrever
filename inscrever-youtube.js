const { google } = require("googleapis");
const http = require("http");
const url = require("url");
const fs = require("fs");

// ====================================================
// CONFIGURACAO - Cole suas credenciais aqui
// ====================================================
const CLIENT_ID = "COLE_SEU_CLIENT_ID_AQUI";
const CLIENT_SECRET = "COLE_SEU_CLIENT_SECRET_AQUI";
const REDIRECT_URI = "http://localhost:3000/callback";

// ====================================================
// CANAIS - Coloque os links ou nomes dos canais aqui
// ====================================================
const CANAIS = [
  // Pode usar link do canal, @handle, ou ID do canal
  // Exemplos:
  // "https://www.youtube.com/@MrBeast",
  // "@MrBeast",
  // "UCX6OQ3DkcsbYNE6H8uQQuVA",  // ID direto
];

// ====================================================

const oauth2Client = new google.auth.OAuth2(
  CLIENT_ID,
  CLIENT_SECRET,
  REDIRECT_URI
);

const youtube = google.youtube({ version: "v3", auth: oauth2Client });

const TOKEN_PATH = "./youtube-token.json";

async function autenticar() {
  // Verifica se ja tem token salvo
  if (fs.existsSync(TOKEN_PATH)) {
    const token = JSON.parse(fs.readFileSync(TOKEN_PATH, "utf8"));
    oauth2Client.setCredentials(token);

    // Verifica se o token expirou
    if (token.expiry_date && token.expiry_date < Date.now()) {
      console.log("Token expirado, renovando...");
      try {
        const { credentials } = await oauth2Client.refreshAccessToken();
        oauth2Client.setCredentials(credentials);
        fs.writeFileSync(TOKEN_PATH, JSON.stringify(credentials, null, 2));
        console.log("Token renovado com sucesso!");
      } catch (e) {
        console.log("Erro ao renovar token, fazendo login novamente...");
        fs.unlinkSync(TOKEN_PATH);
        return autenticar();
      }
    } else {
      console.log("Usando token salvo.");
    }
    return;
  }

  // Primeiro login - abre o navegador
  const authUrl = oauth2Client.generateAuthUrl({
    access_type: "offline",
    scope: ["https://www.googleapis.com/auth/youtube"],
  });

  console.log("\nAbrindo navegador para login...\n");

  const open = require("open");
  await open(authUrl);

  // Servidor temporario para receber o callback
  return new Promise((resolve, reject) => {
    const server = http.createServer(async (req, res) => {
      const query = url.parse(req.url, true).query;
      if (query.code) {
        res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
        res.end("<h1>Login feito com sucesso! Pode fechar esta aba.</h1>");
        server.close();

        const { tokens } = await oauth2Client.getToken(query.code);
        oauth2Client.setCredentials(tokens);
        fs.writeFileSync(TOKEN_PATH, JSON.stringify(tokens, null, 2));
        console.log("Login realizado e token salvo!\n");
        resolve();
      }
    });
    server.listen(3000, () => {
      console.log("Aguardando login no navegador...");
    });
    server.on("error", reject);
  });
}

async function buscarChannelId(entrada) {
  // Se ja e um channel ID (comeca com UC e tem 24 chars)
  if (/^UC[\w-]{22}$/.test(entrada)) {
    return entrada;
  }

  // Extrai o handle do link ou entrada
  let handle = entrada;

  // Link completo: https://www.youtube.com/@Handle ou /channel/ID
  const channelIdMatch = entrada.match(/\/channel\/(UC[\w-]{22})/);
  if (channelIdMatch) {
    return channelIdMatch[1];
  }

  const handleMatch = entrada.match(/@([\w.-]+)/);
  if (handleMatch) {
    handle = handleMatch[1];
  }

  // Busca pelo handle/nome
  try {
    const res = await youtube.search.list({
      part: "snippet",
      q: handle,
      type: "channel",
      maxResults: 1,
    });

    if (res.data.items && res.data.items.length > 0) {
      const canal = res.data.items[0];
      console.log(`  Encontrado: ${canal.snippet.title} (${canal.snippet.channelId})`);
      return canal.snippet.channelId;
    }
  } catch (e) {
    console.log(`  Erro ao buscar "${entrada}": ${e.message}`);
  }

  return null;
}

async function inscrever(channelId, nome) {
  try {
    await youtube.subscriptions.insert({
      part: "snippet",
      requestBody: {
        snippet: {
          resourceId: {
            kind: "youtube#channel",
            channelId: channelId,
          },
        },
      },
    });
    console.log(`  ✓ Inscrito com sucesso!`);
    return true;
  } catch (e) {
    if (e.message && e.message.includes("subscriptionDuplicate")) {
      console.log(`  - Ja estava inscrito.`);
      return true;
    }
    console.log(`  ✗ Erro: ${e.message}`);
    return false;
  }
}

async function main() {
  console.log("=== YouTube Auto-Inscrever ===\n");

  if (
    CLIENT_ID === "COLE_SEU_CLIENT_ID_AQUI" ||
    CLIENT_SECRET === "COLE_SEU_CLIENT_SECRET_AQUI"
  ) {
    console.log("ERRO: Voce precisa configurar CLIENT_ID e CLIENT_SECRET!");
    console.log("Abra o arquivo inscrever-youtube.js e cole suas credenciais.");
    console.log("\nVeja o README.md para o passo a passo.");
    process.exit(1);
  }

  if (CANAIS.length === 0) {
    console.log("ERRO: Nenhum canal na lista!");
    console.log('Edite o array CANAIS no arquivo e adicione os canais.');
    process.exit(1);
  }

  await autenticar();

  console.log(`\nInscrevendo em ${CANAIS.length} canais...\n`);

  let sucesso = 0;
  let falha = 0;

  for (let i = 0; i < CANAIS.length; i++) {
    const canal = CANAIS[i].trim();
    console.log(`[${i + 1}/${CANAIS.length}] ${canal}`);

    const channelId = await buscarChannelId(canal);
    if (!channelId) {
      console.log(`  ✗ Canal nao encontrado.\n`);
      falha++;
      continue;
    }

    const ok = await inscrever(channelId, canal);
    if (ok) sucesso++;
    else falha++;

    // Pequena pausa para nao bater rate limit
    if (i < CANAIS.length - 1) {
      await new Promise((r) => setTimeout(r, 1000));
    }
    console.log();
  }

  console.log("=== Resultado ===");
  console.log(`Inscritos: ${sucesso}`);
  console.log(`Falhas: ${falha}`);
  console.log(`Total: ${CANAIS.length}`);
}

main().catch(console.error);
