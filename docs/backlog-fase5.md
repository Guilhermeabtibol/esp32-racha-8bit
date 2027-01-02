# Fase 5: onda 2 (pedido do usuário em 2027-01-02)

Fonte: a descrição da loja de um simulador do gênero, que o usuário colou na conversa, mais o pedido de "layout mais organizado, com cards, como nos simuladores de vida do gênero".
Regras:
- Seguimos a **estrutura e as mecânicas do gênero**, com nome, arte, textos e paleta **próprios** do Outra Vida.
- **Nada de coisas de loja:** sem Google Play Games, anúncios, compras no app, conta na nuvem, redes sociais ou e-mail de suporte.
- Tudo funciona **offline**, sem servidor. Recursos "online" viram versões locais.

## O que já existe (não refazer)
Sonho de vida com etapas, nota e lápide, herdeiros e dinastia, árvore genealógica, histórias em capítulos, imprevistos com escolha, carreira com promoções e cursos, concursos, negócio próprio com caixa, equipe, sócio e IPO, startup, renda fixa, ações e empréstimos, eras do mundo (crises e bonança), namoro e casamento, divórcio, filhos, casa e carro, saúde e felicidade, conquistas, balanço do ano e dashboard.
Já em produção na fase 4: testamento, ranking dos mais ricos, crises com cena, a aba Finanças/Investir com cartões e a recomendação de analista.

## Itens da onda 2

### L · Layout organizado com cartões (prioridade 1)
- **L1:** a aba Vida vira um painel: cabeçalho do personagem (avatar, nome, idade, ocupação e o dinheiro sempre visível), as barras de status e o diário. As ações rápidas ficam numa grade de cartões.
- **L2:** Carreira, Pessoas e Fazer viram **grades de cartões por assunto** (ex.: Fazer → 🏋️ Saúde, 🎉 Lazer, 🛍️ Compras, ✈️ Viagens, ⚖️ Crime, 🎓 Cursos). Cada cartão abre uma tela ou folha com as opções. Os cartões de Pessoas têm avatar, barra de relação e ações.
- **L3:** consistência: o mesmo componente de cartão, cabeçalhos e espaçamentos em todo o jogo; alvos de toque ≥ 44px; cabe em 360px.
- **L4:** Ajustes organizado em cartões, com **Exportar/Importar save** (arquivo `.json` e código copiável) no lugar da "nuvem".

### G · Mecânicas do gênero que faltam
- **G1 · Criação de personagem completa:** visual (avatar montável: pele, cabelo, olhos, acessório, feito em SVG/emoji próprio), jeito de ser (escolher 2 traços) e sonho já na criação.
- **G2 · Da carreira a CEO:** garantir um caminho claro até a diretoria e a presidência no setor privado (cargos C-level), com cursos e MBA influindo.
- **G3 · Negócio mais profundo:** **conselho** (reuniões anuais com pedidos e votos), **relatório anual** da empresa (gráficos de faturamento, lucro e participação de mercado), **participação de mercado** e liderança do setor, com concorrentes com nome.
- **G4 · Família completa:** **adoção**; etapas **namorar → morar junto → noivar → casar**; filhos com **talentos e sonhos próprios** que aparecem ao crescer; **cuidar dos pais idosos** (custo, tempo, asilo, e a relação muda).
- **G5 · Liga local:** uma liga semanal contra **jogadores fictícios**, no próprio aparelho. Há uma pontuação por semana de jogo (dinheiro ganho, metas, momentos), divisões ("elos") com nomes próprios e **baús** com recompensas cosméticas ou pequenas ajudas. Sem servidor.
- **G6 · Carros raros e leilões:** toda semana real aparece um carro exclusivo na loja, e há **leilões lance a lance** contra NPCs, com coleção na garagem.
- **G7 · Álbum da família:** **60 momentos** colecionáveis (primeiro passo, formatura, casamento, primeiro neto...) com ilustração emoji e data, entre gerações, aberto pela árvore. Aproveita os momentos do `DESTINO`.
- **G8 · Épocas do ano:** eventos sazonais (Carnaval, Páscoa, Festa Junina, Dia das Mães e dos Pais, Black Friday, Natal, Ano-Novo) ligados ao mês do calendário real do aparelho ou a um "mês do jogo".
- **G9 · Todo dia tem algo:** **presente diário** com calendário de 28 dias (recompensas crescentes e leves) e um **resumo "enquanto você esteve fora"** ao abrir o app.
- **G10 · Luxo e Vitrine:** lojas de luxo (relógios, joias, arte, iate, jatinho) e a **Vitrine**, a coleção exibível de bens raros que dá fama e felicidade e tem custo de manutenção.
- **G11 · Amigos offline:** **código da vida**, um texto compacto copiável que outra pessoa cola para **ver a vida** (resumo, nota e conquistas) e comparar num "ranking entre amigos" local. Compartilhar conquista usa o cartão em canvas que já existe.
- **G12 · O tempo não para (opcional, desligado por padrão):** um modo em que o tempo real avança a vida (ex.: 1 ano a cada X horas), com resumo ao voltar. Meta "chegar aos 80 sem falir" como conquista.
- **G13 · Demissão na crise:** por 12 meses depois de perder o emprego numa crise, as vagas de outras empresas oferecem o mesmo cargo de antes. Estende o `nivelEntrada` que já existe.
- **G14 · Efeitos visuais de saúde e felicidade:** corações e carinhas animados (desenho próprio) quando os status mudam, respeitando o "reduzir movimento".

## Ordem sugerida
1. L1–L4 (layout), G13 e G14 (rápidos).
2. G1, G4, G7, G8.
3. G3, G2, G10, G6.
4. G5, G9, G11, G12.
