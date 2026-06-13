# Seazone Mailer

Plataforma interna da Seazone para envio de e-mails em massa para investidores, com gestão dinâmica de templates, variáveis personalizadas e integração com e-mail corporativo via SMTP.

Construído com **Next.js 14**, **Tailwind CSS**, **Prisma (SQLite)**, **NextAuth** e **Nodemailer**, seguindo o **Bluezone Design System v1.3**.

## Design System — Bluezone

A UI segue o Bluezone Design System da Seazone. Todas as cores, espaçamentos, tipografia e raios vivem em tokens CSS centralizados.

- **Tokens**: `src/styles/theme.css` — paleta completa (azul, cinza, base, vermelho, laranja, verde, esmeralda, teal, roxo) + tokens semânticos (`--primary`, `--background`, `--foreground`, `--border`, etc.) + tipografia (`--text-*`, `--font-weight-*`) + raios (`--radius-*`).
- **Logo**: `src/imports/Logo1.tsx` — exporta `<Logo />`, `<LogoIcon />` e `<WalletLogo />`. Use Seazone para o time interno; Wallet para produtos voltados a investidores.
- **Tipografia**: Helvetica Neue (font de sistema, sem import). Tamanhos via tags semânticas (`<h1>`–`<h4>`, `<p>`) e classes utilitárias (`.body`, `.subtle-medium`, `.detail-regular`, `.p-ui`, etc.). **Nunca** use `text-xl`, `font-bold` ou similares.
- **Botões**: SEMPRE `border-radius: 9999px` (regra de marca). Use as classes `.btn .btn-primary`, `.btn .btn-secondary`, `.btn .btn-outline`, `.btn .btn-ghost`, `.btn .btn-destructive`.
- **Inputs**: `.input`, `.textarea`, `.select` — radius de 8px (`--radius-lg`).
- **Cards**: `.card` — radius de 12px (`--radius-xl`), com `--elevation-sm`.
- **Badges/Chips**: `.badge` + variantes (`.badge-success`, `.badge-error`, `.badge-warning`, `.badge-info`, `.badge-neutral`) — sempre pill.

Pra retematizar o sistema inteiro, edite apenas `src/styles/theme.css`. Nenhum componente referencia cores hardcoded.

## Integração Pipefy — Setup passo a passo

A plataforma importa investidores do Pipefy (pipe 304519005) **filtrando por etiqueta**. Você escolhe quais etiquetas (ex: "Aguardando investidor", "Cobrança 30d") e o sistema só traz cards que tiverem ao menos uma delas. CPF e telefone são criptografados em repouso com AES-256-GCM antes de gravar no banco.

### 1. Gerar token do Pipefy

Acesse https://app.pipefy.com/tokens com a conta que tem acesso ao pipe 304519005, clique em **Gerar token**, dê o nome "Seazone Mailer". O token aparece **uma única vez** — copie e guarde.

### 2. Gerar chave de criptografia

Rode no terminal (uma vez só, na vida do projeto):

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

Copie a string que aparece. Guarde também num cofre seguro (1Password, Bitwarden). **Se você perder essa chave, todos os CPFs e telefones criptografados ficam inacessíveis pra sempre.**

### 3. Configurar o `.env`

Edite `.env` (criado a partir do `.env.example`):

```
PIPEFY_TOKEN="<o-token-do-passo-1>"
PIPEFY_PIPE_ID="304519005"
ENCRYPTION_KEY="<a-chave-do-passo-2>"
```

### 4. Rodar a migration do Prisma

```bash
npx prisma migrate dev --name add-pipefy-encryption
```

Isso cria as colunas novas em `Investor` (`cpf`, `telefone`, `source`, `pipefyCardId`, `pipefyLabels`, `pipefySyncedAt`) e a tabela `PipefyConfig`.

### 5. Subir o servidor e testar

```bash
npm run dev
```

Faça login, vá em **Configurações**. O componente `<PipefySettings />` lista todas as etiquetas reais do seu pipe (chama `GET /api/pipefy/labels`). Marque as que quer importar e clique **Sincronizar**.

O endpoint `POST /api/pipefy/sync` faz paginação automática (50 cards por página), filtra client-side pelas etiquetas selecionadas, criptografa CPF/telefone e dá `upsert` por e-mail. Retorna `{ found, imported, updated, skipped, errors }`.

### Arquivos da integração

- `src/lib/pipefy.ts` — cliente GraphQL com `listLabels()` e `fetchCardsByLabels()`. Ajuste o `normalizeCard()` se os `internal_id` dos campos do seu pipe forem diferentes dos defaults.
- `src/lib/encryption.ts` — `encrypt()` / `decrypt()` AES-256-GCM + `maskCPF()` / `maskPhone()` pra exibir em listas sem expor o valor completo.
- `src/app/api/pipefy/labels/route.ts` — GET das etiquetas.
- `src/app/api/pipefy/sync/route.ts` — POST do sync com `body: { labels: string[] }`.
- `src/components/PipefySettings.tsx` — UI com chips selecionáveis e botão Sincronizar.

### Mapeamento de campos (se o seu pipe usa nomes diferentes)

O cliente tenta achar os campos pelos `internal_id`s mais comuns (`nome`, `email`, `empreendimento`, `cota`, `parcela`, `cpf`, `telefone`). Pra descobrir os IDs reais do seu pipe, rode em um script de teste:

```ts
import { fetchCardsByLabels } from "@/lib/pipefy";
const cards = await fetchCardsByLabels("304519005", []);
console.log(cards[0]); // veja os fields com internal_id
```

E ajuste `normalizeCard()` em `src/lib/pipefy.ts` com os IDs corretos.

### Rate limit e produção

Pipefy tem limite de 60 req/min por token. Em pipes muito grandes (>500 cards) o sync pode demorar — considere rodar em background com BullMQ ou via cron noturno. **Pra produção com CPF/telefone reais**, troque o SQLite por Postgres (`provider = "postgresql"` no schema) e mantenha a `ENCRYPTION_KEY` em um secret manager (AWS KMS, Doppler, Vercel env).

## O que está incluído

- Dashboard com KPIs (enviados, pendentes, falhas, templates ativos), últimos disparos e campanhas recentes.
- Gerenciador de templates com categorias, duplicação, exclusão, ativação/desativação e prévia em tempo real.
- Editor visual de template com inserção de variáveis por clique e renderização lado a lado.
- Cadastro e importação de investidores via CSV (separador `,`, `;` ou `\t`).
- Filtros por status, empreendimento e busca textual.
- Construtor de campanhas com seleção manual ou em massa e prévia personalizada.
- Envio via SMTP corporativo (Gmail/Workspace, Outlook, Resend, qualquer servidor SMTP).
- Logs detalhados de cada disparo (usuário, destinatário, status, erro).
- Autenticação por e-mail/senha (bcrypt + JWT, sessão de 8h).
- Tela de configurações com teste de envio.

## Como rodar

Pré-requisitos: Node.js 18+ instalado.

```bash
# 1. Instalar dependências
npm install

# 2. Configurar variáveis de ambiente
cp .env.example .env
# Edite .env com suas credenciais SMTP

# 3. Criar banco, gerar Prisma Client e popular dados de exemplo
npm run setup

# 4. Iniciar em modo desenvolvimento
npm run dev
```

Abra http://localhost:3000.

Login inicial (definido no `.env`):
- E-mail: `atendimento@seazone.com.br`
- Senha: `seazone2026`

> Troque a senha de produção editando `ADMIN_PASSWORD` no `.env` antes de rodar `npm run setup`, ou pelo seed customizado.

## Configurar SMTP

Edite o arquivo `.env`:

```env
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=ri@seazone.com.br
SMTP_PASS=app-password-aqui
SMTP_FROM_NAME=Seazone - Relacionamento com Investidor
SMTP_FROM_EMAIL=ri@seazone.com.br
SEND_INTERVAL_MS=800
```

### Gmail / Google Workspace

1. Acesse https://myaccount.google.com/security
2. Ative a verificação em duas etapas
3. Acesse https://myaccount.google.com/apppasswords e gere uma **senha de app**
4. Use essa senha em `SMTP_PASS` (não use sua senha normal de login)

### Outlook / Microsoft 365

```env
SMTP_HOST=smtp.office365.com
SMTP_PORT=587
SMTP_SECURE=false
```

### Resend (HTTP + alta entregabilidade)

Para usar Resend ou SendGrid, basta apontar para o servidor SMTP deles. Resend exemplo:
```env
SMTP_HOST=smtp.resend.com
SMTP_PORT=465
SMTP_SECURE=true
SMTP_USER=resend
SMTP_PASS=re_sua_api_key_aqui
```

## Variáveis dinâmicas suportadas

Use nos templates entre chaves duplas. Serão substituídas automaticamente por cada investidor:

| Variável            | Origem                             |
|---------------------|-------------------------------------|
| `{{nome}}`          | `Investor.name`                     |
| `{{email}}`         | `Investor.email`                    |
| `{{empreendimento}}`| `Investor.empreendimento`           |
| `{{cota}}`          | `Investor.cota`                     |
| `{{parcela}}`       | `Investor.parcela`                  |
| `{{valor}}`         | `Investor.valor` (formatado em BR)  |
| `{{vencimento}}`    | `Investor.vencimento` (dd/mm/aaaa)  |
| `{{telefone}}`      | `Investor.phone`                    |

Se um campo estiver vazio, será renderizado como `[nome]` para você identificar visualmente quais investidores precisam de complemento.

## Importação de investidores (CSV)

Vá em **Investidores → Importar CSV**. Cabeçalho aceito (case-insensitive):

```csv
nome,email,telefone,empreendimento,cota,parcela,valor,vencimento,status
```

- Separadores aceitos: vírgula, ponto-e-vírgula ou tab.
- `valor`: aceita `2850.00`, `2850,00` ou `2.850,00`.
- `vencimento`: aceita `dd/mm/aaaa` ou `aaaa-mm-dd`.
- `status`: `ativo`, `inadimplente`, `quitado`, `distrato`.
- Investidores com mesmo e-mail são atualizados (upsert).

Arquivo de exemplo em `public/exemplo-investidores.csv`.

## Estrutura do projeto

```
seazone-mailer/
├── prisma/
│   ├── schema.prisma        # Modelo de dados
│   └── seed.ts              # Dados iniciais (admin + categorias + 7 templates + 20 investidores)
├── src/
│   ├── app/
│   │   ├── layout.tsx       # Layout raiz
│   │   ├── page.tsx         # Dashboard
│   │   ├── login/           # Tela de login
│   │   ├── templates/       # Lista e editor
│   │   ├── investors/       # Lista, filtros, importação
│   │   ├── campaigns/       # Lista e construtor
│   │   ├── settings/        # Configurações e teste SMTP
│   │   └── api/             # Rotas (templates, investors, send)
│   ├── components/          # Sidebar, AppShell, StatCard
│   ├── lib/                 # prisma, auth, mailer, format, types
│   └── middleware.ts        # Proteção de rotas
├── public/
│   └── exemplo-investidores.csv
├── .env.example
├── package.json
└── README.md
```

## Deploy

### Vercel

1. Crie um banco Postgres (Vercel Postgres, Neon, Supabase, etc.)
2. No `prisma/schema.prisma`, troque o provider para `postgresql`.
3. Configure as variáveis de ambiente no painel da Vercel (`DATABASE_URL`, `NEXTAUTH_SECRET`, `NEXTAUTH_URL`, todas as `SMTP_*`).
4. Faça deploy: `vercel --prod` ou via push no GitHub.

### Servidor próprio (PM2/Docker)

```bash
npm run build
npm start
```

Garanta que a porta `3000` esteja exposta e que o banco SQLite (`dev.db`) esteja em volume persistente.

## Roadmap (funcionalidades futuras)

O schema e a arquitetura já estão preparados para:

- **Agendamento** de campanhas: campo `Campaign.scheduledAt` já existe; basta um cron job (BullMQ, Vercel Cron) que processe campanhas com `status="agendada"` e `scheduledAt <= now()`.
- **WhatsApp via BLIP**: criar `src/lib/whatsapp.ts` análogo a `mailer.ts` e adicionar canal nas campanhas.
- **Integração Pipefy**: criar `src/app/api/integrations/pipefy/route.ts` para sincronizar investidores via webhook.
- **IA de resposta automática**: hook em `EmailLog` para classificar respostas (usando Anthropic ou OpenAI).
- **Multiusuário com perfis**: campo `User.role` (`admin`/`operator`) já existe — implementar middleware de permissão.
- **Relatórios gerenciais**: query agregada sobre `EmailLog` por período/categoria/empreendimento.

## Segurança & LGPD

- Senhas armazenadas com `bcrypt` (10 rounds).
- Sessões JWT assinadas com `NEXTAUTH_SECRET`.
- Middleware protege todas as rotas exceto `/login` e `/api/auth/*`.
- Cada envio é registrado em `EmailLog` com `userId`, `toEmail`, `subject`, `status`, `errorMsg` e `sentAt`.
- Para atender ao direito de eliminação (LGPD Art. 18), basta excluir o `Investor` correspondente — os logs ficam órfãos (`onDelete: SetNull`) mas anonimizados.
- Credenciais SMTP nunca chegam ao frontend (apenas server-side).

## Suporte

Para evoluções, integrações ou dúvidas, fale com o time de tecnologia da Seazone.
