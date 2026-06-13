import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  console.log("🌱 Iniciando seed...");

  // --- Usuário admin ---
  const adminEmail = process.env.ADMIN_EMAIL || "atendimento@seazone.com.br";
  const adminPassword = process.env.ADMIN_PASSWORD || "seazone2026";
  const passwordHash = await bcrypt.hash(adminPassword, 10);

  await prisma.user.upsert({
    where: { email: adminEmail },
    update: {},
    create: {
      email: adminEmail,
      name: "Administrador Seazone",
      passwordHash,
      role: "admin"
    }
  });
  console.log(`✅ Usuário admin: ${adminEmail} / ${adminPassword}`);

  // --- Categorias ---
  const categorias = [
    { name: "Inadimplência", color: "#ef4444" },
    { name: "Boletos", color: "#f59e0b" },
    { name: "Distrato", color: "#7c3aed" },
    { name: "Ajuste de Fluxo", color: "#0ea5e9" },
    { name: "Cobrança", color: "#dc2626" },
    { name: "Aviso Jurídico", color: "#111827" },
    { name: "Renegociação", color: "#10b981" }
  ];

  for (const c of categorias) {
    await prisma.templateCategory.upsert({
      where: { name: c.name },
      update: {},
      create: c
    });
  }
  console.log(`✅ ${categorias.length} categorias criadas`);

  const catMap = Object.fromEntries(
    (await prisma.templateCategory.findMany()).map((c) => [c.name, c.id])
  );

  // --- Templates ---
  const templates = [
    {
      name: "Aviso de Inadimplência (padrão)",
      category: "Inadimplência",
      subject: "{{empreendimento}} - Cota {{cota}} - Aviso de inadimplência",
      body: `Olá, {{nome}}, como vai? Desejamos que esteja bem.

Infelizmente, não conseguimos identificar o pagamento do boleto referente à parcela de {{parcela}} da cota {{cota}} do {{empreendimento}}.

Lembrando que juros e multas continuam sendo atualizados até a data do pagamento.

Caso já tenha efetuado o pagamento, poderia enviar o comprovante em resposta a este e-mail, por gentileza?

Caso não tenha efetuado, você pode solicitar o(s) boleto(s) para pagamento em resposta a este e-mail.

Aguardamos o retorno.

Atenciosamente,
Simone Franco
Equipe de Relacionamento com o Investidor – Seazone`
    },
    {
      name: "Envio de Boleto",
      category: "Boletos",
      subject: "{{empreendimento}} - Boleto da parcela {{parcela}} - Cota {{cota}}",
      body: `Olá, {{nome}},

Segue em anexo o boleto referente à parcela {{parcela}} da cota {{cota}} do empreendimento {{empreendimento}}.

Valor: R$ {{valor}}
Vencimento: {{vencimento}}

Qualquer dúvida estamos à disposição.

Atenciosamente,
Equipe de Relacionamento com o Investidor – Seazone`
    },
    {
      name: "Confirmação de Distrato",
      category: "Distrato",
      subject: "Confirmação de distrato - Cota {{cota}} - {{empreendimento}}",
      body: `Prezado(a) {{nome}},

Confirmamos o recebimento da sua solicitação de distrato referente à cota {{cota}} do empreendimento {{empreendimento}}.

Em até 10 dias úteis nosso time financeiro entrará em contato para alinhar os próximos passos e o cronograma de devolução conforme contrato.

Atenciosamente,
Equipe de Relacionamento com o Investidor – Seazone`
    },
    {
      name: "Ajuste de Fluxo de Pagamento",
      category: "Ajuste de Fluxo",
      subject: "{{empreendimento}} - Ajuste no fluxo de pagamento - Cota {{cota}}",
      body: `Olá, {{nome}},

Conforme alinhado, segue confirmação do ajuste no fluxo de pagamento da cota {{cota}} do {{empreendimento}}.

A próxima parcela ({{parcela}}) terá vencimento em {{vencimento}}, no valor de R$ {{valor}}.

Caso identifique qualquer divergência, basta responder este e-mail.

Atenciosamente,
Equipe de Relacionamento com o Investidor – Seazone`
    },
    {
      name: "Cobrança - Última Notificação",
      category: "Cobrança",
      subject: "URGENTE - {{empreendimento}} - Cota {{cota}} - Última notificação",
      body: `Prezado(a) {{nome}},

Esta é nossa última notificação amigável referente à inadimplência da parcela {{parcela}} da cota {{cota}} do empreendimento {{empreendimento}}.

Valor em aberto: R$ {{valor}}
Vencido em: {{vencimento}}

Solicitamos a regularização em até 5 dias úteis. Caso o pagamento não seja identificado neste prazo, o caso será encaminhado ao nosso departamento jurídico.

Em caso de dificuldade financeira, podemos avaliar opções de renegociação. Responda este e-mail para conversarmos.

Atenciosamente,
Equipe de Relacionamento com o Investidor – Seazone`
    },
    {
      name: "Aviso Jurídico",
      category: "Aviso Jurídico",
      subject: "NOTIFICAÇÃO EXTRAJUDICIAL - Cota {{cota}} - {{empreendimento}}",
      body: `Prezado(a) {{nome}},

Em razão da inadimplência reiterada da parcela {{parcela}} da cota {{cota}} do empreendimento {{empreendimento}}, informamos que o caso foi encaminhado ao nosso departamento jurídico.

Valor atualizado em aberto: R$ {{valor}}

Solicitamos a manifestação no prazo de 10 dias úteis para evitar a tomada das medidas cabíveis previstas em contrato.

Para regularização ou negociação, responda este e-mail.

Atenciosamente,
Departamento Jurídico – Seazone`
    },
    {
      name: "Proposta de Renegociação",
      category: "Renegociação",
      subject: "{{empreendimento}} - Proposta de renegociação - Cota {{cota}}",
      body: `Olá, {{nome}},

Identificamos pendências na cota {{cota}} do empreendimento {{empreendimento}} e gostaríamos de propor uma renegociação que se ajuste à sua realidade financeira.

Podemos avaliar:
• Parcelamento do saldo em aberto
• Adequação do fluxo de vencimentos
• Descontos em juros e multas conforme o caso

Responda este e-mail ou ligue para que possamos conversar.

Atenciosamente,
Equipe de Relacionamento com o Investidor – Seazone`
    }
  ];

  for (const t of templates) {
    const exists = await prisma.template.findFirst({ where: { name: t.name } });
    if (!exists) {
      await prisma.template.create({
        data: {
          name: t.name,
          subject: t.subject,
          body: t.body,
          categoryId: catMap[t.category]
        }
      });
    }
  }
  console.log(`✅ ${templates.length} templates criados`);

  // --- Investidores fictícios ---
  const nomes = [
    "Ana Beatriz Costa", "Bruno Henrique Silva", "Carla Fernandes Lima",
    "Daniel Oliveira Souza", "Elaine Martins Rocha", "Fábio Gomes Pereira",
    "Gabriela Almeida Santos", "Henrique Borges Castro", "Isabela Ribeiro Dias",
    "João Pedro Carvalho", "Karina Mendes Araújo", "Lucas Vieira Nogueira",
    "Mariana Teixeira Lopes", "Nelson Cardoso Freitas", "Olívia Sampaio Moreira",
    "Paulo Roberto Andrade", "Queila Barros Tavares", "Rafael Cunha Moura",
    "Sabrina Duarte Pinto", "Thiago Esteves Ramos"
  ];

  const empreendimentos = [
    "Vistas de Anitá Estância",
    "Residencial Praia Brava",
    "Edifício Atlântico Norte",
    "Resort Costa do Sol",
    "Condomínio Mar Azul"
  ];

  const statusOptions = ["ativo", "ativo", "ativo", "inadimplente", "inadimplente", "quitado"];

  const existingInvestor = await prisma.investor.findFirst();
  if (!existingInvestor) {
    for (let i = 0; i < nomes.length; i++) {
      const nome = nomes[i];
      const slug = nome.toLowerCase().normalize("NFD").replace(/[^a-z\s]/g, "").replace(/\s+/g, ".");
      await prisma.investor.create({
        data: {
          name: nome,
          email: `${slug}@exemplo.com.br`,
          phone: `+55 48 9${String(80000000 + i * 137).padStart(8, "0")}`,
          empreendimento: empreendimentos[i % empreendimentos.length],
          cota: `C-${String(1001 + i)}`,
          parcela: `${String(((i % 60) + 1)).padStart(2, "0")}/60`,
          valor: 2800 + (i % 12) * 350.5,
          vencimento: new Date(2026, 4, 5 + (i % 25)),
          status: statusOptions[i % statusOptions.length],
          tags: i % 3 === 0 ? "vip" : (i % 5 === 0 ? "atencao" : null)
        }
      });
    }
    console.log(`✅ ${nomes.length} investidores fictícios criados`);
  } else {
    console.log("ℹ️  Investidores já existem, pulando criação");
  }

  console.log("🌱 Seed concluído!");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
