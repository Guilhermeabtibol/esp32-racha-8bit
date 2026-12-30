# OUTRA VIDA (celular)

Simulador de vida para o celular: cada toque em **+1 ano** é um ano da sua vida. App web (PWA) estático, feito do mesmo jeito que o Easy English: funciona **offline**, instala na tela inicial e o progresso fica salvo no aparelho (`localStorage`).

- **Atributos:** felicidade, saúde, inteligência e aparência.
- **Vida:** diário ano a ano com eventos aleatórios e escolhas (escola, festas, assaltos, pedidos de casamento, filhos, heranças...).
- **Carreira:** escola, supletivo, vestibular (federal ou particular), 8 cursos e empregos com plano de carreira, promoção, aumento e aposentadoria.
- **Concurso público:** estudar ou fazer cursinho, prova anual, aprovação fora das vagas, estabilidade e progressão do servidor.
- **Chefe e colegas:** afinidade com o chefe ajuda em promoções e aumentos; hora extra e pós-graduação (especialização, MBA, mestrado).
- **Negócio próprio:** 11 tipos de empresa, dedicação 100%, parcial ou distante (com gerente), filiais, marketing, funcionários, venda e falência.
- **Investimentos:** renda fixa, ações fictícias com dividendos, ETF, fundos imobiliários e cripto, com anos de alta e de crise; aluguel de imóveis residenciais e comerciais.
- **CNH:** autoescola com prova teórica e prática (categorias A e B), multas, pontos, Lei Seca e suspensão.
- **Pessoas:** pais, irmãos, amigos, namoro, casamento, divórcio, filhos, netos e bichos de estimação.
- **Bens:** sair de casa, escolher onde morar, veículos (com troca usando o atual como entrada) e imóveis.
- **Fazer:** academia, biblioteca, médico, balada, app de namoro, viagens, loteria, cassino, autoescola...
- **Morte e gerações:** obituário, cemitério e opção de continuar a família como um dos filhos, com herança.
- **Personalidade:** 2–3 traços por vida (herdáveis), dieta, sono, plano de saúde, vícios com reabilitação e redes sociais (seguidores, publis, cancelamento).
- **Sociedade:** pequenos crimes, processo, prisão e condicional; carreira política de vereador a presidente.
- **Família:** filhos com vida própria (escola, faculdade, profissão, casamento, netos) e árvore genealógica das gerações.
- **Finanças:** score, cartão, empréstimo, financiamento de veículos e imóveis, nome sujo; mudar de cidade ou de país.
- **Jogo:** desafios por vida com selos, prova com perguntas reais, entrevista de emprego e negociação de salário.
- **Interface:** painel com dinheiro, renda por mês e tempo automático (1x/2x/4x), cartão de perfil, sub-abas.
- **Temas:** Petróleo (padrão), Padrão, 8-Bit e Minimalista, cada um com modo claro e escuro.

## Rodar localmente

```bash
cd public
python3 -m http.server 8000
# abra http://localhost:8000
```

Ao mudar arquivos, aumente a `VERSION` em `public/sw.js` para o celular baixar a versão nova.

## Deploy

Render **Static Site** (gratuito), publish directory `public`. Configuração em `render.yaml`.

## Arquivos

- `public/data.js`: nomes, cidades, cursos, empregos, bens, doenças e eventos.
- `public/app.js`: motor do jogo (o ano passa, ações, morte, herança) e telas.
- `public/modulos/`: sistemas plugados no motor por ganchos (personalidade, sociedade, família, finanças, jogo).
- `public/styles.css`: temas e layout.

---

# RACHA 8-BIT

Jogo de arrancada em pixel art para o ESP32 HW-724 (OLED 128x64), jogado com o controle de PS4 por Bluetooth.

## Parear o controle (só na primeira vez)

1. Ligue a placa.
2. No DS4, segure **SHARE + PS** até a luz piscar rápido (branco).
3. Em poucos segundos ele conecta: vibra e a luz fica azul.

Depois disso basta apertar **PS**. Se der problema: OPÇÕES → "Esquecer controles" e parear de novo.

## Controles

| Botão | Menus | Corrida |
|---|---|---|
| Direcional / analógico | navegar | |
| ✕ | confirmar | **soltar o carro no verde**, depois **subir marcha** |
| ○ | voltar | ligar/desligar **nitro** |
| □ | vender peça (na loja) | reduzir marcha |
| R2 (analógico) | | acelerador |
| R1 / L1 | | sobe / reduz marcha |
| OPTIONS | | pausa |

Botões da placa: Sobe/Desce navegam, OK curto confirma, OK segurado volta (só nos menus).

## Como correr

1. **Acelere com R2** antes da largada para escolher o giro de saída. Giro alto demais faz o carro patinar, giro baixo faz ele afogar.
2. As 3 luzes de cima acendem e depois a de baixo fica **verde**. Aperte **✕** no verde. Apertou antes? **Queimou a largada.**
3. Troque de marcha com **✕** quando o conta-giros piscar (passa da marquinha). A **vibração** avisa a hora, e a **luz do controle** vai de verde a amarelo e depois vermelho. Uma troca na faixa certa sai "**PERFEITA!**": é mais rápida e vale +$50.
4. **Nitro (○)**: dá mais força enquanto durar a barrinha.

## Painel

Embaixo da pista: **manômetro do turbo** (psi, com vácuo quando solta o acelerador), **conta-giros** com faixa vermelha, **marcha** com luz de troca, **velocímetro** (com a velocidade digital dentro) e a barra do **nitro**.

## Turbo

- Cada nível da peça TURBO é uma turbina maior: P 6 psi, M 10, G 14, GG 18 e monstro 24.
- Quanto maior a turbina, mais tarde ela enche (**lag**): pouca força no giro baixo e muita no alto.
- Ao trocar de marcha ou tirar o pé, a válvula de alívio abre: aparece **PSSH** e o controle dá um toque.
- No **Dinamômetro**, ◀ ▶ ajusta a pressão de 50% a 100% da turbina. Menos pressão faz o carro patinar menos na saída.

## Progresso

- **Rivais**: vença em ordem para liberar o próximo. Prêmios dobram em 1/2 milha (◀ ▶ no menu Correr).
- **Concessionária**: 5 carros (PARDAL, COMETA, TUFÃO, BÚFALO, RELÂMPAGO).
- **Peças** (por carro, 5 níveis): Motor, Turbo, Escape, Câmbio, Pneus, Nitro, Alívio de peso.
- **Dinamômetro**: mede a potência (cv) e o torque do carro atual.
- Tudo fica salvo na placa (Preferences, namespace `racha`).

## Gravar

Pacote de placa **esp32_bluepad32 4.1.0** (não o esp32 da Espressif). Na IDE: placa "ESP32 Dev Module" da seção *esp32_bluepad32*, Partition Scheme **Huge APP**.

```bash
CLI=$(ls /var/lib/flatpak/app/cc.arduino.IDE2/x86_64/stable/*/files/arduino-ide/resources/app/lib/backend/resources/arduino-cli | head -1)
$CLI compile --fqbn esp32-bluepad32:esp32:esp32:PartitionScheme=huge_app racha8bit
$CLI upload  --fqbn esp32-bluepad32:esp32:esp32:PartitionScheme=huge_app -p /dev/ttyUSB0 racha8bit
```

O pacote Bluepad32 usa por padrão um esptool em Python que exige `pyserial`. Para não instalar nada, o arquivo
`~/.arduino15/packages/esp32-bluepad32/hardware/esp32/4.1.0/platform.local.txt` aponta para o esptool 5.3.1 binário do pacote esp32.

Para voltar ao Gvoxx Hub: gravar `../Gvoxx-Server/gvoxx_hub` com `esp32:esp32:esp32:PartitionScheme=min_spiffs`.

## Arquivos

- `racha8bit/racha8bit.ino`: jogo inteiro (física, cenas, controle, salvamento).
- `racha8bit/sprites.h`: desenho dos carros em texto (`#` aceso, `.` apagado, espaço transparente). Rodas são desenhadas no código.
