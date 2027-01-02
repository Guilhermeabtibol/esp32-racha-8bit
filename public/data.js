// =====================================================================
//  VIDA · dados do jogo
//  Os eventos usam as funções do motor (app.js), que já existem quando
//  eles rodam: mod, din, R, P, pick, novaPessoa, parceiro, vivos...
// =====================================================================
'use strict';

// Módulos de sistemas (public/modulos/*.js) se registram aqui com MODULOS.push({ id, ...ganchos }).
// Ganchos chamados pelo motor (app.js): init, migrar, nascer, herdar(velho, filho), ano,
// patrimonio -> número, ocupacao -> texto|undefined, telas {id: fn}, secao(aba) -> html, ligar.
var MODULOS = [];

const NOMES_M = ['Miguel', 'Arthur', 'Gael', 'Heitor', 'Theo', 'Davi', 'Bernardo', 'Gabriel', 'Ravi', 'Samuel',
  'Lucas', 'Pedro', 'Matheus', 'Rafael', 'Enzo', 'Guilherme', 'Nicolas', 'Lorenzo', 'Joaquim', 'Bento',
  'Caio', 'Vitor', 'Felipe', 'João', 'Anderson', 'Diego', 'Thiago', 'Bruno', 'Igor', 'Otávio'];
const NOMES_F = ['Helena', 'Alice', 'Laura', 'Maria', 'Valentina', 'Heloísa', 'Cecília', 'Manuela', 'Júlia', 'Sophia',
  'Lívia', 'Beatriz', 'Isabela', 'Lara', 'Clara', 'Antonella', 'Lorena', 'Mariana', 'Yasmin', 'Ana',
  'Camila', 'Larissa', 'Bianca', 'Gabriela', 'Rafaela', 'Luana', 'Vitória', 'Elisa', 'Rebeca', 'Marina'];
const SOBRENOMES = ['Silva', 'Santos', 'Oliveira', 'Souza', 'Lima', 'Pereira', 'Ferreira', 'Costa', 'Rodrigues', 'Almeida',
  'Nascimento', 'Araújo', 'Melo', 'Barbosa', 'Ribeiro', 'Carvalho', 'Rocha', 'Gomes', 'Martins', 'Freitas',
  'Moreira', 'Cardoso', 'Teixeira', 'Batista', 'Campos', 'Moura', 'Duarte', 'Barros', 'Vieira', 'Monteiro'];
const CIDADES = ['Cuiabá', 'São Paulo', 'Rio de Janeiro', 'Belo Horizonte', 'Salvador', 'Recife', 'Fortaleza', 'Curitiba',
  'Porto Alegre', 'Manaus', 'Belém', 'Goiânia', 'Campo Grande', 'Florianópolis', 'Vitória', 'Natal', 'Brasília', 'Porto Velho'];

// ---------- Faculdade
const CURSOS = [
  { id: 'med',   nome: 'Medicina',             anos: 6, dif: 78, custo: 95000 },
  { id: 'dir',   nome: 'Direito',              anos: 5, dif: 58, custo: 38000 },
  { id: 'eng',   nome: 'Engenharia Mecânica',  anos: 5, dif: 62, custo: 42000 },
  { id: 'comp',  nome: 'Ciência da Computação', anos: 4, dif: 58, custo: 34000 },
  { id: 'adm',   nome: 'Administração',        anos: 4, dif: 40, custo: 24000 },
  { id: 'ped',   nome: 'Pedagogia',            anos: 4, dif: 30, custo: 14000 },
  { id: 'edf',   nome: 'Educação Física',      anos: 4, dif: 32, custo: 18000 },
  { id: 'enf',   nome: 'Enfermagem',           anos: 5, dif: 45, custo: 26000 },
];
const cursoPorId = (id) => CURSOS.find((c) => c.id === id);

// ---------- Empregos
// form: 0 nada, 1 fundamental, 2 médio, 3 superior. curso: exige esse curso.
// cargos: [nome, salário anual bruto]
const EMPREGOS = [
  { id: 'aprendiz',  nome: 'Jovem Aprendiz', icone: '🧾', idade: [14, 17], form: 0, estudando: true,
    cargos: [['Jovem aprendiz', 9500]] },
  { id: 'lanche',    nome: 'Lanchonete', icone: '🍔', idade: [16, 99], form: 0,
    cargos: [['Atendente', 19000], ['Chapeiro', 23000], ['Supervisor de turno', 30000], ['Gerente da loja', 52000]] },
  { id: 'entrega',   nome: 'Entregas por aplicativo', icone: '🛵', idade: [18, 99], form: 0, cnh: true,
    cargos: [['Entregador', 26000], ['Entregador nível ouro', 34000]] },
  { id: 'loja',      nome: 'Comércio', icone: '🛍️', idade: [18, 99], form: 2,
    cargos: [['Vendedor', 26000], ['Vendedor sênior', 36000], ['Gerente de vendas', 68000], ['Gerente regional', 120000], ['Diretor comercial', 230000], ['CEO', 520000]] },
  { id: 'oficina',   nome: 'Oficina mecânica', icone: '🔧', idade: [16, 99], form: 1,
    cargos: [['Ajudante de mecânico', 21000], ['Mecânico', 36000], ['Preparador de motores', 60000], ['Chefe de oficina', 90000]] },
  { id: 'recepcao',  nome: 'Recepção', icone: '🛎️', idade: [18, 99], form: 2,
    cargos: [['Recepcionista', 25000], ['Recepcionista bilíngue', 33000], ['Coordenador de atendimento', 52000]] },
  { id: 'policia',   nome: 'Polícia Militar', icone: '👮', idade: [18, 45], form: 2, prova: { intel: 45, saude: 55 },
    cargos: [['Soldado', 62000], ['Cabo', 72000], ['Sargento', 90000], ['Tenente', 125000], ['Capitão', 165000]] },
  { id: 'professor', nome: 'Escola', icone: '🍎', idade: [21, 99], form: 3, curso: 'ped',
    cargos: [['Professor auxiliar', 38000], ['Professor', 55000], ['Coordenador pedagógico', 78000], ['Diretor de escola', 105000]] },
  { id: 'personal',  nome: 'Academia', icone: '🏋️', idade: [21, 99], form: 3, curso: 'edf',
    cargos: [['Instrutor', 32000], ['Personal trainer', 60000], ['Dono de academia', 140000]] },
  { id: 'enfermeiro', nome: 'Hospital', icone: '🩺', idade: [22, 99], form: 3, curso: 'enf',
    cargos: [['Técnico de enfermagem', 42000], ['Enfermeiro', 68000], ['Enfermeiro chefe', 98000]] },
  { id: 'dev',       nome: 'Empresa de tecnologia', icone: '💻', idade: [20, 99], form: 3, curso: 'comp',
    cargos: [['Estagiário de TI', 24000], ['Programador júnior', 62000], ['Programador pleno', 110000], ['Programador sênior', 175000], ['Tech lead', 260000], ['CTO', 450000], ['CEO', 820000]] },
  { id: 'engenheiro', nome: 'Montadora de carros', icone: '🏭', idade: [22, 99], form: 3, curso: 'eng',
    cargos: [['Engenheiro trainee', 70000], ['Engenheiro', 120000], ['Engenheiro sênior', 180000], ['Diretor de engenharia', 320000], ['COO (diretor de operações)', 480000], ['CEO', 900000]] },
  { id: 'advogado',  nome: 'Escritório de advocacia', icone: '⚖️', idade: [22, 99], form: 3, curso: 'dir', prova: { intel: 55 },
    cargos: [['Advogado júnior', 65000], ['Advogado', 115000], ['Sócio', 280000], ['Desembargador', 450000]] },
  { id: 'medico',    nome: 'Hospital (médico)', icone: '🥼', idade: [24, 99], form: 3, curso: 'med',
    cargos: [['Médico residente', 85000], ['Médico', 190000], ['Especialista', 320000], ['Chefe de cirurgia', 520000], ['Diretor clínico', 640000], ['CEO', 950000]] },
  { id: 'gestor',    nome: 'Empresa', icone: '📈', idade: [22, 99], form: 3, curso: 'adm',
    cargos: [['Analista', 55000], ['Coordenador', 90000], ['Gerente', 150000], ['Diretor', 280000], ['CEO', 700000]] },
];
const empregoPorId = (id) => EMPREGOS.find((e) => e.id === id) || CONCURSOS.find((c) => c.id === id);

// ---------- Concursos públicos
// dif: dificuldade da prova. cargos sobem por tempo de serviço (a cada 5 anos).
const CONCURSOS = [
  { id: 'agadm',    nome: 'Prefeitura (agente administrativo)', icone: '🏛️', form: 2, idade: 18, dif: 30, taxa: 80,
    cargos: [['Agente administrativo', 38000], ['Agente administrativo II', 45000], ['Agente administrativo III', 53000], ['Agente administrativo especial', 62000]] },
  { id: 'inss',     nome: 'INSS', icone: '📑', form: 2, idade: 18, dif: 45, taxa: 85,
    cargos: [['Técnico do Seguro Social', 62000], ['Técnico do Seguro Social II', 72000], ['Técnico do Seguro Social III', 84000], ['Técnico especial', 98000]] },
  { id: 'profpub',  nome: 'Rede pública de ensino', icone: '🍎', form: 3, curso: 'ped', idade: 21, dif: 35, taxa: 90,
    cargos: [['Professor da rede pública', 58000], ['Professor nível II', 68000], ['Professor nível III', 80000], ['Professor titular', 95000]] },
  { id: 'medsus',   nome: 'SUS (médico concursado)', icone: '🏥', form: 3, curso: 'med', idade: 24, dif: 50, taxa: 150,
    cargos: [['Médico do SUS', 180000], ['Médico do SUS II', 210000], ['Médico do SUS III', 240000], ['Médico do SUS especial', 270000]] },
  { id: 'pf',       nome: 'Polícia Federal', icone: '🕵️', form: 3, idade: 18, dif: 62, taxa: 180, saude: 55,
    cargos: [['Agente da Polícia Federal', 160000], ['Agente de 2ª classe', 185000], ['Agente de 1ª classe', 210000], ['Agente especial', 240000]] },
  { id: 'anjud',    nome: 'Tribunal (analista judiciário)', icone: '📚', form: 3, curso: 'dir', idade: 21, dif: 60, taxa: 130,
    cargos: [['Analista judiciário', 170000], ['Analista judiciário B', 195000], ['Analista judiciário C', 220000], ['Analista judiciário sênior', 250000]] },
  { id: 'delegado', nome: 'Polícia Civil (delegado)', icone: '🚔', form: 3, curso: 'dir', idade: 22, dif: 70, taxa: 200, saude: 50,
    cargos: [['Delegado de 3ª classe', 240000], ['Delegado de 2ª classe', 280000], ['Delegado de 1ª classe', 320000], ['Delegado especial', 360000]] },
  { id: 'auditor',  nome: 'Receita Federal (auditor fiscal)', icone: '🧾', form: 3, idade: 21, dif: 80, taxa: 200,
    cargos: [['Auditor fiscal', 290000], ['Auditor fiscal B', 320000], ['Auditor fiscal A', 350000], ['Auditor fiscal especial', 390000]] },
  { id: 'juiz',     nome: 'Magistratura (juiz)', icone: '⚖️', form: 3, curso: 'dir', idade: 25, dif: 88, taxa: 250,
    cargos: [['Juiz substituto', 380000], ['Juiz de direito', 420000], ['Juiz de entrância final', 460000], ['Desembargador', 500000]] },
];
const concursoPorId = (id) => CONCURSOS.find((c) => c.id === id);

// ---------- Pós-graduação (exige faculdade; ajuda nas promoções)
const POS = [
  { id: 'espec',    nome: 'Especialização', anos: 1, custo: 16000 },
  { id: 'mba',      nome: 'MBA em Gestão', anos: 2, custo: 28000 },
  { id: 'mestrado', nome: 'Mestrado', anos: 2, custo: 0, dif: 60 },
];
const posPorId = (id) => POS.find((x) => x.id === id);

// ---------- Veículos
// cat: categoria da CNH exigida (A = moto, B = carro)
const VEICULOS = [
  { id: 'moto_usada', nome: 'Moto usada 125cc',  icone: '🛵', preco: 7000,   cat: 'A' },
  { id: 'moto',       nome: 'Moto 160cc',        icone: '🏍️', preco: 17000,  cat: 'A' },
  { id: 'moto_esp',   nome: 'Moto esportiva',    icone: '🏍️', preco: 65000,  cat: 'A' },
  { id: 'usado',      nome: 'Carro usado (2012)', icone: '🚘', preco: 28000,  cat: 'B' },
  { id: 'popular',    nome: 'Carro popular 0 km', icone: '🚗', preco: 72000,  cat: 'B' },
  { id: 'sedan',      nome: 'Sedã',              icone: '🚙', preco: 145000, cat: 'B' },
  { id: 'suv',        nome: 'SUV',               icone: '🚐', preco: 240000, cat: 'B' },
  { id: 'picape',     nome: 'Picape',            icone: '🛻', preco: 280000, cat: 'B' },
  { id: 'esportivo',  nome: 'Esportivo',         icone: '🏎️', preco: 420000, cat: 'B' },
  { id: 'luxo',       nome: 'Carro de luxo',     icone: '🚖', preco: 650000, cat: 'B' },
];

// ---------- Imóveis
const IMOVEIS = [
  { id: 'kitnet', nome: 'Kitnet', icone: '🏚️', preco: 140000 },
  { id: 'apto',   nome: 'Apartamento', icone: '🏢', preco: 380000 },
  { id: 'casa',   nome: 'Casa com quintal', icone: '🏡', preco: 720000 },
  { id: 'praia',  nome: 'Casa de praia', icone: '🏖️', preco: 1300000 },
  { id: 'mansao', nome: 'Mansão', icone: '🏰', preco: 4500000 },
];

// ---------- Imóveis comerciais (só para alugar)
const IMOVEIS_COM = [
  { id: 'sala',   nome: 'Sala comercial', icone: '🏬', preco: 320000, com: true },
  { id: 'loja',   nome: 'Loja de rua', icone: '🏪', preco: 650000, com: true },
  { id: 'galpao', nome: 'Galpão logístico', icone: '🏭', preco: 1800000, com: true },
];
const imovelInfo = (id) => IMOVEIS.find((x) => x.id === id) || IMOVEIS_COM.find((x) => x.id === id);

// ---------- Negócio próprio
// abertura: custo de abrir. fat: faturamento anual base por unidade. margem: lucro sobre o faturamento.
// risco: chance de um ano ruim. func: funcionários ideais por unidade. curso: formação que ajuda (+15%).
const NEGOCIOS = [
  { id: 'foodtruck',   nome: 'Food truck',             icone: '🚚', abertura: 60000,   fat: 190000,  margem: 0.18, risco: 0.12, func: 2 },
  { id: 'barbearia',   nome: 'Salão / barbearia',      icone: '💈', abertura: 80000,   fat: 260000,  margem: 0.22, risco: 0.08, func: 3 },
  { id: 'agencia',     nome: 'Agência digital',        icone: '📱', abertura: 90000,   fat: 340000,  margem: 0.22, risco: 0.15, func: 4, curso: 'adm' },
  { id: 'lanchonete',  nome: 'Lanchonete',             icone: '🍔', abertura: 150000,  fat: 420000,  margem: 0.15, risco: 0.12, func: 5 },
  { id: 'oficina',     nome: 'Oficina mecânica',       icone: '🔧', abertura: 180000,  fat: 520000,  margem: 0.18, risco: 0.08, func: 4, curso: 'eng' },
  { id: 'roupas',      nome: 'Loja de roupas',         icone: '👗', abertura: 200000,  fat: 600000,  margem: 0.14, risco: 0.14, func: 4 },
  { id: 'startup',     nome: 'Startup de tecnologia',  icone: '💻', abertura: 250000,  fat: 520000,  margem: 0.25, risco: 0.30, func: 6, curso: 'comp' },
  { id: 'padaria',     nome: 'Padaria',                icone: '🥖', abertura: 280000,  fat: 900000,  margem: 0.12, risco: 0.08, func: 8 },
  { id: 'academia',    nome: 'Academia',               icone: '🏋️', abertura: 350000,  fat: 700000,  margem: 0.17, risco: 0.12, func: 6, curso: 'edf' },
  { id: 'franquia',    nome: 'Franquia de açaí',       icone: '🍧', abertura: 400000,  fat: 1100000, margem: 0.12, risco: 0.05, func: 7 },
  { id: 'construtora', nome: 'Construtora',            icone: '🏗️', abertura: 1500000, fat: 5000000, margem: 0.10, risco: 0.20, func: 25, curso: 'eng' },
];
const negocioPorId = (id) => NEGOCIOS.find((n) => n.id === id);
const DEDICACAO = {
  total:    { nome: '100% na empresa', desc: 'Você é o gestor: melhor resultado, mas cansa e não dá para ter emprego.', fator: 1.12 },
  parcial:  { nome: 'Parcial', desc: 'Divide o tempo com um emprego. Resultado médio.', fator: 0.97 },
  distante: { nome: 'Distante', desc: 'Um gerente toca o dia a dia (salário de R$ 80 mil/ano por unidade). Mais livre, mais risco.', fator: 0.82 },
};

// ---------- Investimentos (bolsa, renda fixa, FIIs, cripto)
// ret: retorno médio de preço ao ano. vol: volatilidade. beta: quanto sente o humor do mercado. div: dividendos/renda ao ano.
const ATIVOS = [
  { id: 'poupanca', grupo: 'Renda fixa', nome: 'Poupança',              icone: '🐷', fixo: 0.04 },
  { id: 'selic',    grupo: 'Renda fixa', nome: 'Tesouro Selic / CDB',   icone: '🏦', fixo: 0.065 },
  { id: 'ipca',     grupo: 'Renda fixa', nome: 'Tesouro IPCA+ longo',   icone: '📜', fixo: 0.07, vol: 0.04, beta: 0.15 },
  { id: 'capi3',    grupo: 'Bolsa',      nome: 'Banco Capivara (CAPI3)', icone: '🏛️', ret: 0.015, vol: 0.20, beta: 1.0, div: 0.055 },
  { id: 'ipe3',     grupo: 'Bolsa',      nome: 'Lojas Ipê (IPEE3)',      icone: '🛒', ret: 0.05, vol: 0.35, beta: 1.3, div: 0.02 },
  { id: 'cerr3',    grupo: 'Bolsa',      nome: 'Energia Cerrado (CERR3)', icone: '⚡', ret: 0.005, vol: 0.14, beta: 0.6, div: 0.06 },
  { id: 'tuca3',    grupo: 'Bolsa',      nome: 'Tucano Tech (TUCA3)',     icone: '🦜', ret: 0.08, vol: 0.40, beta: 1.5, div: 0 },
  { id: 'serr3',    grupo: 'Bolsa',      nome: 'Mineração Serra Azul (SERR3)', icone: '⛏️', ret: -0.01, vol: 0.32, beta: 1.1, div: 0.075 },
  { id: 'etf',      grupo: 'Bolsa',      nome: 'ETF do índice (BOVA)',    icone: '📈', ret: 0.04, vol: 0.18, beta: 1.0, div: 0.03 },
  { id: 'fiilaj',   grupo: 'Fundos imobiliários', nome: 'FII Lajes Corporativas', icone: '🏢', ret: -0.005, vol: 0.12, beta: 0.5, div: 0.07 },
  { id: 'fiilog',   grupo: 'Fundos imobiliários', nome: 'FII Galpões Logísticos', icone: '📦', ret: -0.005, vol: 0.13, beta: 0.5, div: 0.075 },
  { id: 'cripto',   grupo: 'Cripto',     nome: 'Cripto',                 icone: '🪙', cripto: true },
];
const ativoPorId = (id) => ATIVOS.find((a) => a.id === id);

const DOENCAS = [
  { id: 'dengue',   nome: 'Dengue',            dano: 12, cura: 0.9, sozinha: 0.7 },
  { id: 'gastrite', nome: 'Gastrite',          dano: 5,  cura: 0.85, sozinha: 0.2 },
  { id: 'enxaqueca', nome: 'Enxaqueca',        dano: 4,  cura: 0.7, sozinha: 0.15 },
  { id: 'pressao',  nome: 'Pressão alta',      dano: 4,  cura: 0.5, sozinha: 0, min: 35 },
  { id: 'diabetes', nome: 'Diabetes',          dano: 5,  cura: 0.3, sozinha: 0, min: 30 },
  { id: 'depressao', nome: 'Depressão',        dano: 3,  cura: 0.6, sozinha: 0.1, feliz: 12 },
  { id: 'hernia',   nome: 'Hérnia de disco',   dano: 6,  cura: 0.75, sozinha: 0, min: 28 },
  { id: 'cancer',   nome: 'Câncer',            dano: 18, cura: 0.45, sozinha: 0, min: 40 },
  { id: 'cardio',   nome: 'Problema no coração', dano: 11, cura: 0.5, sozinha: 0, min: 50 },
];

// ---------- Eventos aleatórios
// min/max: idade. p: chance por ano. once: só uma vez na vida. cond(v): condição extra.
// run(v) devolve um texto (vai para o diário) ou { titulo, texto, opcoes: [{ t, f(v) -> texto }] }.
const EVENTOS = [
  { id: 'palavra', min: 1, max: 2, p: 0.7, once: true,
    run: () => { mod({ feliz: 3 }); return `Você falou sua primeira palavra: "${pick(['mamãe', 'papai', 'não', 'bola', 'vrum', 'água'])}".`; } },
  { id: 'passos', min: 1, max: 1, p: 0.9, once: true, run: () => 'Você deu seus primeiros passinhos pela casa.' },
  { id: 'presente', min: 3, max: 9, p: 0.18, once: true,
    run: () => { mod({ feliz: 6 }); return `Você ganhou ${pick(['um carrinho de controle remoto', 'uma bicicleta', 'um videogame', 'uma boneca falante', 'um kit de massinha'])} e não larga por nada.`; } },
  { id: 'catapora', min: 2, max: 10, p: 0.1, once: true,
    run: () => { mod({ saude: -6, feliz: -3 }); return 'Você pegou catapora e ficou uma semana coçando tudo.'; } },
  { id: 'cachorro', min: 3, max: 12, p: 0.08,
    run: () => ({ titulo: '🐕 Cachorro do vizinho', texto: 'O cachorro do vizinho veio latindo na sua direção.',
      opcoes: [
        { t: 'Fazer carinho', f: () => P(0.7) ? (mod({ feliz: 5 }), 'Ele abanou o rabo e virou seu melhor amigo da rua.') : (mod({ saude: -10, feliz: -6 }), 'Ele te mordeu! Você tomou vacina e levou pontos.') },
        { t: 'Sair correndo', f: () => (mod({ feliz: -2 }), 'Você correu até em casa com o coração na boca.') },
      ] }) },
  { id: 'briga', min: 7, max: 16, p: 0.1,
    run: () => ({ titulo: '😠 Confusão no recreio', texto: `${nomeAleatorio()} te empurrou na frente de todo mundo.`,
      opcoes: [
        { t: 'Revidar', f: (v) => { v.edu.nota = clamp(v.edu.nota - 5); return P(0.5) ? (mod({ feliz: 5 }), 'Você ganhou a briga, mas levou uma advertência.') : (mod({ saude: -8, feliz: -6 }), 'Você apanhou feio e ainda levou advertência.'); } },
        { t: 'Contar ao professor', f: (v) => { v.edu.nota = clamp(v.edu.nota + 2); mod({ feliz: -2 }); return 'O professor resolveu, mas te chamaram de dedo-duro a semana toda.'; } },
        { t: 'Ignorar', f: () => (mod({ feliz: -3 }), 'Você engoliu o orgulho e foi embora.') },
      ] }) },
  { id: 'amigo', min: 6, max: 17, p: 0.28, cond: (v) => v.escola,
    run: () => { const a = novaPessoa('amigo', { idadeBase: V.idade }); return `Você fez amizade com ${a.nome} na escola.`; } },
  { id: 'prova', min: 7, max: 17, p: 0.25, cond: (v) => v.escola,
    run: () => ({ titulo: '📝 Prova surpresa', texto: 'O professor anunciou uma prova surpresa de matemática.',
      opcoes: [
        { t: 'Fazer com calma', f: (v) => { const ok = P(0.3 + V.st.intel / 120); v.edu.nota = clamp(v.edu.nota + (ok ? 8 : -6)); return ok ? (mod({ feliz: 4, intel: 1 }), 'Tirou nota alta!') : (mod({ feliz: -4 }), 'Foi mal na prova.'); } },
        { t: 'Colar do colega', f: (v) => (karma(-2), P(0.6)) ? (v.edu.nota = clamp(v.edu.nota + 6), 'Ninguém viu. Nota boa... dessa vez.') : (v.edu.nota = clamp(v.edu.nota - 15), mod({ feliz: -6 }), 'Você foi pego colando e ficou com zero.') },
        { t: 'Chutar tudo', f: (v) => { const d = R(-10, 8); v.edu.nota = clamp(v.edu.nota + d); return d > 0 ? 'Chutou e acertou um monte. Sorte!' : 'Chutou e errou quase tudo.'; } },
      ] }) },
  { id: 'feira', min: 8, max: 14, p: 0.1, cond: (v) => v.escola,
    run: (v) => { if (V.st.intel > 62) { mod({ feliz: 8 }); v.edu.nota = clamp(v.edu.nota + 6); return 'Seu vulcão de bicarbonato ganhou o 1º lugar na feira de ciências!'; } mod({ feliz: 1 }); return 'Você apresentou um projeto na feira de ciências.'; } },
  { id: 'crush', min: 12, max: 17, p: 0.16, cond: () => !parceiro(),
    run: () => { const sexo = V.sexo === 'M' ? 'F' : 'M'; const nome = nomeAleatorio(sexo);
      return { titulo: '💘 Paixão de escola', texto: `Você está a fim de ${nome}, da sua sala.`,
        opcoes: [
          { t: 'Se declarar', f: () => P(0.25 + V.st.beleza / 160) ? (novaPessoa('parceiro', { nome, sexo, idadeBase: V.idade }), mod({ feliz: 12 }), `${nome} disse SIM! Vocês estão namorando.`) : (mod({ feliz: -10 }), `${nome} disse que te vê só como amigo(a). Doeu.`) },
          { t: 'Guardar segredo', f: () => (mod({ feliz: -2 }), 'Você ficou só olhando de longe.') },
        ] }; } },
  { id: 'espinhas', min: 13, max: 16, p: 0.15, once: true, run: () => { mod({ beleza: -5, feliz: -3 }); return 'Uma explosão de espinhas apareceu no seu rosto.'; } },
  { id: 'festa', min: 14, max: 17, p: 0.13,
    run: () => ({ titulo: '🎉 Festa escondida', texto: 'Te chamaram pra uma festa sem os seus pais saberem.',
      opcoes: [
        { t: 'Ir escondido', f: () => { mod({ feliz: 9 }); if (P(0.3)) { pais().forEach((p) => (p.rel = clamp(p.rel - 12))); return 'A festa foi ótima, mas seus pais descobriram. Castigo!'; } return 'Foi a melhor festa do ano e ninguém descobriu.'; } },
        { t: 'Ficar em casa', f: () => (mod({ feliz: -3 }), 'Você ficou vendo as fotos da festa pelo celular.') },
      ] }) },
  { id: 'mesada', min: 8, max: 17, p: 0.3, cond: () => pais().length > 0,
    run: () => { const x = R(5, 40) * 10; din(x); return `Seus pais te deram ${fmt(x)} de mesada que você guardou.`; } },
  { id: 'game', min: 8, max: 25, p: 0.1, run: () => { mod({ feliz: 5, intel: -1 }); return `Você zerou ${pick(['um jogo de corrida', 'um RPG de 80 horas', 'um jogo de terror', 'um jogo de futebol'])} e ficou orgulhoso(a).`; } },
  { id: 'achou', min: 5, max: 99, p: 0.04, run: () => { const x = R(10, 300); din(x); return `Você achou ${fmt(x)} no chão.`; } },
  { id: 'gripe', min: 0, max: 99, p: 0.12, run: () => { mod({ saude: -R(2, 6) }); return 'Você pegou uma gripe forte.'; } },
  { id: 'assalto', min: 16, max: 99, p: 0.04,
    run: () => ({ titulo: '🔪 Assalto', texto: 'Um assaltante te abordou na saída do mercado.',
      opcoes: [
        { t: 'Entregar tudo', f: () => { const x = Math.min(R(200, 2500), Math.max(0, V.dinheiro)); din(-x); mod({ feliz: -6 }); return `Você entregou o celular e ${fmt(x)}.`; } },
        { t: 'Reagir', f: () => P(0.3 + sorte()) ? (mod({ feliz: 6 }), 'Você assustou o ladrão e ele fugiu.') : (mod({ saude: -28, feliz: -10 }), 'Você se machucou feio e foi parar no hospital.') },
        { t: 'Correr', f: () => P(0.6) ? 'Você correu e conseguiu escapar.' : (din(-Math.min(800, Math.max(0, V.dinheiro))), mod({ feliz: -5 }), 'Ele te alcançou e levou sua carteira.') },
      ] }) },
  { id: 'rifa', min: 10, max: 99, p: 0.03, run: () => { const x = R(5, 50) * 100; din(x); mod({ feliz: 5 }); return `Você ganhou uma rifa da igreja: ${fmt(x)}!`; } },
  { id: 'emprestimo', min: 18, max: 80, p: 0.07, cond: () => vivos('amigo').length > 0 && V.dinheiro > 2000,
    run: () => { const a = pick(vivos('amigo')); const x = Math.round(Math.min(V.dinheiro * 0.3, R(5, 50) * 100) / 100) * 100;
      return { titulo: '🤝 Pedido de empréstimo', texto: `${a.nome} pediu ${fmt(x)} emprestado.`,
        opcoes: [
          { t: 'Emprestar', f: () => { din(-x); karma(3); a.rel = clamp(a.rel + 10); if (P(0.6 + sorte())) { din(x); return `${a.nome} pagou certinho. A amizade ficou mais forte.`; } a.rel = clamp(a.rel - 25); return `${a.nome} sumiu com o dinheiro.`; } },
          { t: 'Negar', f: () => { a.rel = clamp(a.rel - 10); return `${a.nome} ficou chateado(a).`; } },
        ] }; } },
  { id: 'heranca_tio', min: 20, max: 90, p: 0.012, once: true, run: () => { const x = R(10, 200) * 1000; din(x); mod({ feliz: 10 }); return `Um tio distante faleceu e deixou ${fmt(x)} de herança para você.`; } },
  { id: 'acidente', min: 3, max: 99, p: 0.03, run: () => { mod({ saude: -R(6, 14) }); return `Você ${pick(['escorregou no banheiro', 'caiu da escada', 'torceu o tornozelo jogando bola', 'se cortou na cozinha'])}.`; } },
  { id: 'multa', min: 18, max: 99, p: 0.08, cond: (v) => v.cnh && veiculos().length, run: () => multa(pick([3, 4, 5, 7]), R(13, 30) * 10, pick(['Você estacionou em local proibido', 'Você passou no sinal amarelo-quase-vermelho', 'Você esqueceu de pagar o rodízio', 'Você usou o celular dirigindo'])) },
  { id: 'quebrou', min: 18, max: 99, p: 0.08, cond: () => veiculos().length,
    run: () => { const c = pick(veiculos()); const x = R(8, 60) * 100;
      return { titulo: '🔧 Carro quebrou', texto: `Seu ${c.nome} quebrou no meio da avenida. O conserto custa ${fmt(x)}.`,
        opcoes: [
          { t: 'Consertar', f: () => (din(-x), 'O carro voltou zerado da oficina.') },
          { t: 'Vender como está', f: () => { const val = Math.round(valorBem(c) * 0.5); din(val); V.bens = V.bens.filter((b) => b !== c); return `Você vendeu o carro por ${fmt(val)}.`; } },
        ] }; } },
  { id: 'headhunter', min: 22, max: 60, p: 0.05, cond: (v) => v.trab && v.trab.id !== 'aprendiz',
    run: (v) => { const nova = Math.round(v.trab.salario * 1.3 / 100) * 100;
      return { titulo: '📞 Proposta de emprego', texto: `Uma empresa concorrente te ofereceu ${fmt(nova)} por ano para fazer o mesmo trabalho.`,
        opcoes: [
          { t: 'Aceitar', f: () => { if (!V.trab) return 'A proposta não valia mais.'; V.trab.salario = nova; V.trab.anosCargo = 0; mod({ feliz: 6 }); return 'Você trocou de empresa e ganhou um aumento.'; } },
          { t: 'Recusar', f: () => { if (V.trab) V.trab.desemp = clamp(V.trab.desemp + 8); return 'Você recusou. Seu chefe soube e gostou da lealdade.'; } },
        ] }; } },
  { id: 'gato', min: 18, max: 90, p: 0.06,
    run: () => { const especie = pick(['gato', 'cachorro']); return { titulo: especie === 'gato' ? '🐈 Visita na porta' : '🐕 Visita na porta', texto: `Um ${especie} abandonado apareceu na sua porta, todo molhado.`,
      opcoes: [
        { t: 'Adotar', f: () => { const p = novaPessoa('pet', { nome: pick(['Pipoca', 'Biscoito', 'Nina', 'Paçoca', 'Bolinha', 'Thor', 'Mel', 'Faísca']), especie }); mod({ feliz: 8 }); karma(4); V.marcos.pets++; return `Você adotou o ${especie} e deu o nome de ${p.nome}.`; } },
        { t: 'Deixar ir', f: () => (mod({ feliz: -2 }), karma(-1), 'Você fechou a porta, mas ficou pensando nele.') },
      ] }; } },
  { id: 'viral', min: 14, max: 70, p: 0.02, run: () => { mod({ feliz: 8 }); V.fama = clamp(V.fama + 10); return 'Um vídeo seu viralizou na internet!'; } },
  { id: 'crise', min: 40, max: 50, p: 0.12, once: true,
    run: () => ({ titulo: '🪞 Crise dos 40', texto: 'Você se olhou no espelho e sentiu o tempo passando.',
      opcoes: [
        { t: 'Fazer terapia', f: () => (din(-4000), mod({ feliz: 10 }), 'A terapia ajudou muito.') },
        { t: 'Comprar algo caro', f: () => { irPara('bens'); return 'Você foi direto ver carros e casas...'; } },
        { t: 'Aceitar a idade', f: () => (mod({ feliz: -2 }), 'A vida segue.') },
      ] }) },
  { id: 'aposentar', min: 65, max: 99, p: 0.35, cond: (v) => v.trab,
    run: (v) => ({ titulo: '🏖️ Aposentadoria', texto: 'Você já pode se aposentar. Quer parar de trabalhar?',
      opcoes: [
        { t: 'Aposentar', f: () => { aposentar(); return 'Você se aposentou! Agora é só curtir.'; } },
        { t: 'Continuar trabalhando', f: () => (V.trab ? `Você vai continuar como ${V.trab.cargo}.` : 'Você segue a vida.') },
      ] }) },
  { id: 'pedido', min: 18, max: 70, p: 0.22, cond: () => { const p = parceiro(); return p && p.tipo === 'parceiro' && p.rel > 70; },
    run: () => { const p = parceiro(); return { titulo: '💍 Pedido de casamento', texto: `${p.nome} se ajoelhou e te pediu em casamento!`,
      opcoes: [
        { t: 'Aceitar', f: () => casar(p) },
        { t: 'Recusar', f: () => { p.rel = clamp(p.rel - 30); if (p.rel < 30) { terminar(p); return `${p.nome} ficou arrasado(a) e terminou com você.`; } return `${p.nome} ficou muito triste.`; } },
      ] }; } },
  { id: 'bebe', min: 20, max: 44, p: 0.22, cond: () => { const p = parceiro(); return p && p.tipo === 'conjuge' && p.rel > 50; },
    run: () => { const p = parceiro(); return { titulo: '👶 Família', texto: `${p.nome} disse que quer ter um filho com você.`,
      opcoes: [
        { t: 'Vamos!', f: () => terFilho(p) },
        { t: 'Ainda não', f: () => { p.rel = clamp(p.rel - 6); return `${p.nome} entendeu, mas ficou pensativo(a).`; } },
      ] }; } },
  { id: 'briga_casal', min: 16, max: 90, p: 0.1, cond: () => parceiro(),
    run: () => { const p = parceiro(); p.rel = clamp(p.rel - R(5, 15)); return `Você e ${p.nome} brigaram feio por causa de ${pick(['dinheiro', 'ciúmes', 'louça suja', 'futebol', 'quem esqueceu de pagar a conta de luz'])}.`; } },
  { id: 'traicao', min: 18, max: 80, p: 0.03, cond: () => parceiro(),
    run: () => { const p = parceiro(); return { titulo: '💔 Traição', texto: `Você descobriu que ${p.nome} te traiu.`,
      opcoes: [
        { t: 'Perdoar', f: () => { karma(3); p.rel = clamp(p.rel - 20); mod({ feliz: -10 }); return 'Você perdoou, mas a confiança ficou abalada.'; } },
        { t: 'Terminar', f: () => { mod({ feliz: -14 }); return terminar(p); } },
      ] }; } },
  { id: 'filho_nota', min: 25, max: 99, p: 0.12, cond: () => vivos('filho').some((f) => f.idade >= 6 && f.idade <= 17),
    run: () => { const f = pick(vivos('filho').filter((x) => x.idade >= 6 && x.idade <= 17)); mod({ feliz: 4 }); f.rel = clamp(f.rel + 4); return `${f.nome} ${pick(['tirou 10 na prova', 'ganhou uma medalha na natação', 'foi eleito(a) representante da turma', 'aprendeu a andar de bicicleta sozinho(a)'])}.`; } },
  { id: 'pais_ajuda', min: 25, max: 80, p: 0.08, cond: () => pais().some((p) => p.idade >= 60) && V.dinheiro > 3000,
    run: () => { const p = pick(pais().filter((x) => x.idade >= 60)); const x = R(10, 40) * 100;
      return { titulo: '🧓 Ajuda em casa', texto: `${p.nome} (${p.tipo === 'mae' ? 'sua mãe' : 'seu pai'}) está com contas atrasadas e pediu ${fmt(x)}.`,
        opcoes: [
          { t: 'Ajudar', f: () => { din(-x); karma(4); p.rel = clamp(p.rel + 15); mod({ feliz: 3 }); return 'Você ajudou e recebeu um abraço apertado.'; } },
          { t: 'Não posso agora', f: () => { karma(-2); p.rel = clamp(p.rel - 10); return 'Você disse que não podia.'; } },
        ] }; } },
  { id: 'cripto', min: 21, max: 75, p: 0.06, cond: () => V.dinheiro > 15000,
    run: () => ({ titulo: '🪙 Investimento milagroso', texto: 'Um conhecido te chamou pra investir R$ 10.000 numa moeda digital que "só sobe".',
      opcoes: [
        { t: 'Investir', f: () => { din(-10000); if (P(0.3)) { din(30000); mod({ feliz: 10 }); return 'A moeda disparou! Você triplicou o dinheiro.'; } mod({ feliz: -8 }); return 'A moeda virou pó. Você perdeu tudo.'; } },
        { t: 'Recusar', f: () => 'Você recusou. Seis meses depois, saiu no jornal que era golpe.' },
      ] }) },
  { id: 'enchente', min: 18, max: 99, p: 0.02, run: () => { const x = R(10, 80) * 100; din(-x); mod({ feliz: -5 }); return `Uma enchente entrou em casa e causou ${fmt(x)} de prejuízo.`; } },
  { id: 'show', min: 15, max: 70, p: 0.06, run: () => { din(-350); mod({ feliz: 6 }); return 'Você foi ao show da sua banda favorita.'; } },
  { id: 'velhice', min: 70, max: 120, p: 0.25, run: () => { mod({ saude: -R(2, 8) }); return pick(['Suas costas não são mais as mesmas.', 'Você esqueceu onde deixou os óculos (estavam na cabeça).', 'O joelho começou a ranger.']); } },
  { id: 'neto', min: 45, max: 99, p: 0.15, cond: () => vivos('filho').some((f) => f.idade >= 22),
    run: () => { const f = pick(vivos('filho').filter((x) => x.idade >= 22)); const sexo = P(0.5) ? 'M' : 'F'; const n = novaPessoa('neto', { sexo, idade: 0, sobrenome: f.sobrenome }); mod({ feliz: 8 }); return `${f.nome} teve um bebê! Seu ${sexo === 'M' ? 'neto' : 'neta'} se chama ${n.nome}.`; } },
  { id: 'ex', min: 22, max: 70, p: 0.04, cond: () => vivos('ex').length && !parceiro(),
    run: () => { const e = pick(vivos('ex')); return { titulo: '📱 Mensagem do passado', texto: `${e.nome}, seu(sua) ex, mandou mensagem: "Saudade..."`,
      opcoes: [
        { t: 'Reatar', f: () => P(0.5) ? (e.tipo = 'parceiro', e.rel = 60, mod({ feliz: 8 }), `Vocês voltaram a namorar!`) : (mod({ feliz: -5 }), `Era só carência. ${e.nome} sumiu de novo.`) },
        { t: 'Ignorar', f: () => 'Você deixou no visualizado.' },
      ] }; } },
  // ---------- bebê e infância
  { id: 'dente', min: 0, max: 1, p: 0.6, once: true, run: () => { mod({ feliz: -2 }); return 'Nasceu seu primeiro dente. Você chorou a noite toda e ninguém dormiu.'; } },
  { id: 'moeda', min: 1, max: 4, p: 0.05, once: true, run: () => { mod({ saude: -3 }); return 'Você engoliu uma moeda de 10 centavos. Ela saiu no dia seguinte, sem juros.'; } },
  { id: 'parede', min: 3, max: 7, p: 0.14,
    run: () => ({ titulo: '🖍️ Obra de arte', texto: 'Você desenhou um dinossauro gigante na parede da sala. Sua mãe está chegando.',
      opcoes: [
        { t: 'Assumir a culpa', f: () => { karma(3); pais().forEach((p) => (p.rel = clamp(p.rel - 3))); return 'Você ficou de castigo, mas seus pais acharam o dinossauro bonito.'; } },
        { t: 'Culpar o amigo imaginário', f: () => { karma(-2); return P(0.5) ? 'Colou! O amigo imaginário ficou sem sobremesa.' : (pais().forEach((p) => (p.rel = clamp(p.rel - 6))), 'Ninguém acreditou. Castigo dobrado.'); } },
      ] }) },
  { id: 'fada', min: 6, max: 8, p: 0.7, once: true, run: () => { const x = R(1, 4) * 5; din(x); mod({ feliz: 3 }); return `A fada do dente deixou ${fmt(x)} debaixo do seu travesseiro.`; } },
  { id: 'bicicleta', min: 5, max: 10, p: 0.3, once: true,
    run: () => ({ titulo: '🚲 Sem rodinhas', texto: 'Tiraram as rodinhas da sua bicicleta. Hora de tentar?',
      opcoes: [
        { t: 'Tentar!', f: () => P(0.7) ? (mod({ feliz: 7 }), 'Você saiu pedalando sozinho(a) pela rua!') : (mod({ saude: -5, feliz: -2 }), 'Você caiu e ralou os dois joelhos. Amanhã tem mais.') },
        { t: 'Deixar pra depois', f: () => 'Você guardou a bicicleta e foi ver desenho.' },
      ] }) },
  { id: 'apelido', min: 8, max: 14, p: 0.08,
    run: () => { const ap = pick(['Batatinha', 'Girafa', 'Pernalonga', 'Professor', 'Chiclete', 'Foguete']);
      return { titulo: '🏷️ Apelido novo', texto: `A turma começou a te chamar de "${ap}".`,
        opcoes: [
          { t: 'Rir junto', f: () => (mod({ feliz: 2 }), `Você abraçou o apelido. Agora todo mundo te chama de ${ap} com carinho.`) },
          { t: 'Ficar bravo(a)', f: () => (mod({ feliz: -4 }), 'Você ficou bravo(a) e o apelido pegou ainda mais.') },
        ] }; } },
  { id: 'olimpiada', min: 10, max: 17, p: 0.07, cond: (v) => v.escola && V.st.intel > 55,
    run: (v) => { v.edu.nota = clamp(v.edu.nota + 5); mod({ intel: 3, feliz: 6 }); return `🥇 Você ganhou medalha de ${pick(['ouro', 'prata', 'bronze'])} na olimpíada de matemática!`; } },
  { id: 'carteira', min: 10, max: 90, p: 0.04,
    run: () => { const x = R(5, 60) * 10; return { titulo: '👛 Carteira perdida', texto: `Você achou uma carteira com ${fmt(x)} e um documento dentro.`,
      opcoes: [
        { t: 'Devolver ao dono', f: () => { karma(8); mod({ feliz: 3 }); if (P(0.3 + sorte())) { const rec = Math.round(x / 2); din(rec); return `O dono ficou tão feliz que te deu ${fmt(rec)} de recompensa.`; } return 'O dono agradeceu emocionado.'; } },
        { t: 'Ficar com o dinheiro', f: () => { din(x); karma(-8); return `Você embolsou ${fmt(x)}. A consciência pesou um pouquinho.`; } },
      ] }; } },
  { id: 'aluno_novo', min: 7, max: 15, p: 0.07, cond: (v) => v.escola,
    run: () => { const n = nomeAleatorio(); return { titulo: '🧒 Aluno novo', texto: `${n} chegou na escola e passa o recreio sozinho(a).`,
      opcoes: [
        { t: 'Chamar pra brincar', f: () => { karma(4); novaPessoa('amigo', { nome: n, idadeBase: V.idade, rel: R(60, 85) }); return `Você e ${n} viraram unha e carne.`; } },
        { t: 'Deixar quieto', f: () => 'Você continuou com sua turma de sempre.' },
      ] }; } },
  { id: 'teatro', min: 9, max: 16, p: 0.06, cond: (v) => v.escola,
    run: () => ({ titulo: '🎭 Peça da escola', texto: 'Vai ter peça de teatro no fim do ano.',
      opcoes: [
        { t: 'Pegar o papel principal', f: () => P(0.5 + V.st.beleza / 300) ? (mod({ feliz: 8 }), 'Você arrasou e foi aplaudido(a) de pé!') : (mod({ feliz: -5 }), 'Você esqueceu a fala no meio da cena. A plateia riu (de você).') },
        { t: 'Ser a árvore', f: () => (mod({ feliz: 1 }), 'Você foi a árvore mais convincente da história da escola.') },
      ] }) },
  // ---------- adolescência
  { id: 'beijo', min: 13, max: 17, p: 0.3, once: true, cond: () => parceiro(), run: () => { mod({ feliz: 7 }); return `Você deu seu primeiro beijo em ${parceiro().nome}. O coração quase saiu pela boca.`; } },
  { id: 'tela', min: 12, max: 30, p: 0.06,
    run: () => { if (V.idade < 18) { pais().forEach((p) => (p.rel = clamp(p.rel - 2))); return 'Você deixou o celular cair e a tela trincou. Seus pais não gostaram nada.'; } const x = Math.min(R(3, 9) * 100, Math.max(0, V.dinheiro)); din(-x); return `A tela do seu celular trincou. A troca custou ${fmt(x)}.`; } },
  { id: 'cabelo', min: 13, max: 25, p: 0.07,
    run: () => ({ titulo: '💇 Visual novo', texto: 'Bateu vontade de pintar o cabelo de azul.',
      opcoes: [
        { t: 'Pintar!', f: () => { const d = R(-6, 7); mod({ beleza: d, feliz: 3 }); return d >= 0 ? 'Ficou incrível! Todo mundo comentou.' : 'Ficou meio verde-piscina... mas você está assumindo.'; } },
        { t: 'Melhor não', f: () => 'Você ficou com o visual de sempre.' },
      ] }) },
  { id: 'enem', min: 17, max: 17, p: 0.9, once: true, cond: (v) => v.escola === 'medio',
    run: (v) => { const bom = P(0.25 + V.st.intel / 130 + v.edu.nota / 300); v.edu.nota = clamp(v.edu.nota + (bom ? 10 : -3)); mod({ feliz: bom ? 6 : -3 }); return bom ? '📝 Você fez o ENEM e tirou uma nota excelente!' : '📝 Você fez o ENEM. A redação podia ter sido melhor.'; } },
  { id: 'banda', min: 14, max: 22, p: 0.05,
    run: () => ({ titulo: '🎸 Banda de garagem', texto: 'Seus amigos querem montar uma banda e precisam de você.',
      opcoes: [
        { t: 'Bora!', f: () => { mod({ feliz: 6 }); if (P(0.05)) { V.fama = clamp(V.fama + 15); return 'A banda viralizou com uma música sobre a cantina da escola!'; } return `A banda "${pick(['Os Desafinados', 'Pastel de Vento', 'Garagem 404', 'Café Sem Açúcar'])}" fez três shows e acabou. Valeu a pena.`; } },
        { t: 'Não tenho ritmo', f: () => 'Você foi ao primeiro show como fã.' },
      ] }) },
  // ---------- faculdade
  { id: 'trote', min: 17, max: 40, p: 0.7, cond: (v) => v.edu.facul && v.edu.facul.ano === 0 && !v.feitos.includes('trote'), once: true,
    run: () => { const a = novaPessoa('amigo', { idadeBase: V.idade }); mod({ feliz: 2 }); return `No trote da faculdade você foi pintado(a) dos pés à cabeça e conheceu ${a.nome}.`; } },
  { id: 'tcc', min: 18, max: 60, p: 0.8, cond: (v) => v.edu.facul && v.edu.facul.ano === cursoPorId(v.edu.facul.curso).anos - 1,
    run: (v) => ({ titulo: '📚 TCC', texto: 'Último ano: hora de entregar o trabalho de conclusão de curso.',
      opcoes: [
        { t: 'Fazer com capricho', f: () => (mod({ intel: 3, feliz: -3 }), 'Você caprichou e a banca elogiou.') },
        { t: 'Fazer na véspera', f: () => P(0.5) ? 'Você virou a noite e, milagrosamente, passou.' : (v.edu.facul && (v.edu.facul.ano = Math.max(0, v.edu.facul.ano - 1)), mod({ feliz: -6 }), 'A banca reprovou seu TCC. Mais um ano de faculdade.') },
      ] }) },
  { id: 'intercambio', min: 18, max: 35, p: 0.05, cond: (v) => v.edu.facul,
    run: () => ({ titulo: '🌍 Intercâmbio', texto: 'Abriu uma vaga de intercâmbio de 6 meses no exterior por R$ 25.000.',
      opcoes: [
        { t: 'Ir', off: V.dinheiro < 25000, f: () => { din(-25000); mod({ intel: 6, feliz: 10 }); return `Você passou 6 meses em ${pick(['Dublin', 'Toronto', 'Coimbra', 'Melbourne', 'Madri'])} e voltou falando outra língua.`; } },
        { t: 'Ficar', f: () => 'Você ficou e acompanhou os stories de quem foi.' },
      ] }) },
  { id: 'republica', min: 18, max: 28, p: 0.1, cond: (v) => v.edu.facul, run: () => { mod({ feliz: 4, saude: -2 }); return 'A festa na república durou três dias. Ninguém sabe de quem era o sofá.'; } },
  // ---------- trabalho
  { id: 'chefe', min: 16, max: 80, p: 0.08, cond: (v) => v.trab,
    run: (v) => ({ titulo: '😤 Chefe estressado', texto: 'Seu chefe gritou com você na frente de todo mundo por um erro que nem foi seu.',
      opcoes: [
        { t: 'Responder à altura', f: () => P(0.4) ? (v.trab && (v.trab.desemp = clamp(v.trab.desemp + 5)), v.trab && v.trab.chefe && (v.trab.chefe.rel = clamp(v.trab.chefe.rel + 5)), 'Ele pediu desculpas e passou a te respeitar.') : (v.trab && (v.trab.desemp = clamp(v.trab.desemp - 20)), v.trab && v.trab.chefe && (v.trab.chefe.rel = clamp(v.trab.chefe.rel - 15)), 'Péssima ideia. Você ficou marcado(a) na empresa.') },
        { t: 'Engolir em seco', f: () => (mod({ feliz: -4 }), 'Você engoliu, mas chegou em casa com dor de cabeça.') },
      ] }) },
  { id: 'ideia', min: 18, max: 70, p: 0.05, cond: (v) => v.trab,
    run: (v) => ({ titulo: '💡 Ideia roubada', texto: 'Um colega apresentou sua ideia na reunião como se fosse dele.',
      opcoes: [
        { t: 'Falar com o RH', f: () => P(0.6) ? (v.trab && (v.trab.desemp = clamp(v.trab.desemp + 10)), 'O RH viu seus e-mails e te deu o crédito.') : (v.trab && (v.trab.desemp = clamp(v.trab.desemp - 5)), 'Ficou sua palavra contra a dele.') },
        { t: 'Deixar pra lá', f: () => (mod({ feliz: -5 }), karma(1), 'Você deixou pra lá. O universo anotou.') },
      ] }) },
  { id: 'confra', min: 18, max: 75, p: 0.12, cond: (v) => v.trab,
    run: (v) => ({ titulo: '🎤 Festa da firma', texto: 'Tem karaokê na confraternização da empresa.',
      opcoes: [
        { t: 'Soltar a voz', f: () => { mod({ feliz: 6 }); if (P(0.3)) { v.trab && (v.trab.desemp = clamp(v.trab.desemp - 4)); return 'Seu vídeo cantando virou figurinha no grupo da empresa.'; } return 'Você cantou e foi o sucesso da noite.'; } },
        { t: 'Ir embora cedo', f: () => 'Você comeu uns salgadinhos e saiu à francesa.' },
      ] }) },
  { id: 'home', min: 18, max: 70, p: 0.05, cond: (v) => v.trab && ['dev', 'gestor', 'advogado', 'engenheiro'].includes(v.trab.id), run: () => { mod({ feliz: 6 }); return 'Sua empresa liberou o home office. Adeus, trânsito!'; } },
  { id: 'burnout', min: 20, max: 70, p: 0.05, cond: (v) => v.trab && V.st.feliz < 45,
    run: (v) => ({ titulo: '🔥 No limite', texto: 'Você está exausto(a) e sem vontade de levantar da cama.',
      opcoes: [
        { t: 'Tirar férias', f: () => { mod({ feliz: 10, saude: 3 }); v.trab && (v.trab.desemp = clamp(v.trab.desemp - 5)); return 'As férias recarregaram suas energias.'; } },
        { t: 'Aguentar firme', f: () => (mod({ saude: -8, feliz: -6 }), 'Você seguiu no automático. Seu corpo cobrou.') },
      ] }) },
  { id: 'propina', min: 20, max: 75, p: 0.04, cond: (v) => v.trab && ['policia', 'advogado', 'gestor', 'engenheiro'].includes(v.trab.id),
    run: (v) => ({ titulo: '💼 Proposta indecente', texto: 'Alguém te ofereceu R$ 50.000 por fora para "fazer vista grossa".',
      opcoes: [
        { t: 'Aceitar', ruim: true, f: () => { din(50000); karma(-15); if (P(0.25)) { din(-80000); V.trab = null; mod({ feliz: -20 }); return 'Você foi descoberto(a)! Demissão e multa de R$ 80.000.'; } return 'Você pegou o dinheiro. Dorme mal desde então.'; } },
        { t: 'Recusar e denunciar', f: () => { karma(8); v.trab && (v.trab.desemp = clamp(v.trab.desemp + 6)); return 'Você recusou e denunciou. Ganhou respeito na empresa.'; } },
      ] }) },
  // ---------- casamento e filhos
  { id: 'bodas', min: 20, max: 99, p: 0.15, cond: () => { const p = parceiro(); return p && p.tipo === 'conjuge'; },
    run: () => { const p = parceiro(); return { titulo: '🥂 Aniversário de casamento', texto: `Hoje faz mais um ano de casados com ${p.nome}.`,
      opcoes: [
        { t: 'Jantar romântico (R$ 400)', f: () => { din(-400); p.rel = clamp(p.rel + 10); mod({ feliz: 4 }); return `${p.nome} amou a surpresa.`; } },
        { t: 'Esquecer a data', f: () => { p.rel = clamp(p.rel - 12); return `Você esqueceu. ${p.nome} não esqueceu que você esqueceu.`; } },
      ] }; } },
  { id: 'sogra', min: 22, max: 80, p: 0.06, cond: () => { const p = parceiro(); return p && p.tipo === 'conjuge'; },
    run: () => { const p = parceiro(); return { titulo: '🧳 Visita longa', texto: `A mãe de ${p.nome} quer passar uns meses morando com vocês.`,
      opcoes: [
        { t: 'Aceitar', f: () => { p.rel = clamp(p.rel + 10); karma(3); mod({ feliz: -5 }); return 'A sogra chegou com 4 malas e uma opinião sobre tudo.'; } },
        { t: 'Recusar', f: () => { p.rel = clamp(p.rel - 10); return `${p.nome} ficou magoado(a).`; } },
      ] }; } },
  { id: 'birra', min: 18, max: 99, p: 0.1, cond: () => vivos('filho').some((f) => f.idade >= 2 && f.idade <= 6),
    run: () => { const f = pick(vivos('filho').filter((x) => x.idade >= 2 && x.idade <= 6)); mod({ feliz: -2 }); return `${f.nome} se jogou no chão do mercado porque queria um pacote de bolacha.`; } },
  { id: 'filho_festa', min: 28, max: 99, p: 0.1, cond: () => vivos('filho').some((f) => f.idade >= 13 && f.idade <= 17),
    run: () => { const f = pick(vivos('filho').filter((x) => x.idade >= 13 && x.idade <= 17)); return { titulo: '🎉 Pedido de festa', texto: `${f.nome} quer ir numa festa até as 3 da manhã.`,
      opcoes: [
        { t: 'Deixar', f: () => { f.rel = clamp(f.rel + 8); if (P(0.2)) { mod({ feliz: -5 }); return `${f.nome} voltou às 6 da manhã sem celular.`; } return `${f.nome} voltou na hora combinada e te contou tudo.`; } },
        { t: 'Proibir', f: () => { f.rel = clamp(f.rel - 8); return `${f.nome} bateu a porta do quarto com força.`; } },
      ] }; } },
  { id: 'facul_filho', min: 35, max: 99, p: 0.1, cond: () => V.dinheiro > 20000 && vivos('filho').some((f) => f.idade >= 18 && f.idade <= 22),
    run: () => { const f = pick(vivos('filho').filter((x) => x.idade >= 18 && x.idade <= 22)); return { titulo: '🎓 Faculdade do filho', texto: `${f.nome} passou numa faculdade particular e pediu ajuda: R$ 20.000.`,
      opcoes: [
        { t: 'Pagar', f: () => { din(-20000); f.rel = clamp(f.rel + 15); karma(3); return `Você pagou. ${f.nome} prometeu te dar orgulho.`; } },
        { t: 'Não dá', f: () => { f.rel = clamp(f.rel - 6); return `${f.nome} vai ter que trabalhar e estudar.`; } },
      ] }; } },
  { id: 'negocio_filho', min: 45, max: 99, p: 0.06, cond: () => V.dinheiro > 30000 && vivos('filho').some((f) => f.idade >= 24),
    run: () => { const f = pick(vivos('filho').filter((x) => x.idade >= 24)); const neg = pick(['uma hamburgueria', 'um pet shop', 'uma loja de açaí', 'uma startup de aplicativo']);
      return { titulo: '💼 Sociedade em família', texto: `${f.nome} quer R$ 30.000 emprestados para abrir ${neg}.`,
        opcoes: [
          { t: 'Emprestar', f: () => { din(-30000); f.rel = clamp(f.rel + 10); if (P(0.4 + sorte())) { din(60000); return `${neg[0].toUpperCase() + neg.slice(1)} deu certo! ${f.nome} te devolveu o dobro.`; } return `${neg[0].toUpperCase() + neg.slice(1)} fechou em um ano. O dinheiro não voltou.`; } },
          { t: 'Negar', f: () => { f.rel = clamp(f.rel - 8); return `${f.nome} ficou chateado(a), mas entendeu.`; } },
        ] }; } },
  // ---------- velhice
  { id: 'visita_netos', min: 55, max: 120, p: 0.2, cond: () => vivos('neto').length, run: () => { mod({ feliz: 6 }); return `Seus netos passaram o domingo com você e comeram todo o ${pick(['bolo de fubá', 'pudim', 'pão de queijo', 'macarrão'])}.`; } },
  { id: 'bingo', min: 62, max: 120, p: 0.1, run: () => { const x = R(5, 50) * 10; din(x); mod({ feliz: 4 }); return `Você gritou BINGO! no salão da igreja e levou ${fmt(x)}.`; } },
  { id: 'golpe', min: 58, max: 120, p: 0.08, cond: () => V.dinheiro > 3000,
    run: () => ({ titulo: '📱 Número novo?', texto: '"Oi, sou eu, troquei de número. Pode me fazer um Pix de R$ 3.000 urgente?"',
      opcoes: [
        { t: 'Mandar o Pix', ruim: true, f: () => { din(-3000); mod({ feliz: -6 }); return 'Era golpe. O dinheiro sumiu.'; } },
        { t: 'Ligar para confirmar', f: () => (mod({ feliz: 2 }), 'Você ligou para o número antigo e descobriu o golpe. Esperto(a)!') },
      ] }) },
  { id: 'figurinha', min: 65, max: 120, p: 0.08, once: true, run: () => { mod({ feliz: 4, intel: 1 }); return 'Você aprendeu a mandar figurinhas no celular e agora manda bom dia com flores para todo mundo.'; } },
  { id: 'memorias', min: 68, max: 120, p: 0.07, once: true,
    run: () => ({ titulo: '✍️ Memórias', texto: 'Você tem tanta história pra contar... Que tal escrever um livro?',
      opcoes: [
        { t: 'Escrever', f: () => { mod({ intel: 2, feliz: 5 }); if (P(0.1 + sorte())) { const x = R(50, 300) * 1000; din(x); V.fama = clamp(V.fama + 10); return `Seu livro virou best-seller e rendeu ${fmt(x)}!`; } return 'Você escreveu o livro e deu de presente para a família inteira.'; } },
        { t: 'Deixar pra lá', f: () => 'As histórias ficam para os almoços de domingo.' },
      ] }) },
  // ---------- qualquer idade
  { id: 'sangue', min: 18, max: 65, p: 0.05,
    run: () => ({ titulo: '🩸 Campanha de doação', texto: 'O hemocentro está com o estoque baixo.',
      opcoes: [
        { t: 'Doar sangue', f: () => { karma(6); mod({ saude: -1, feliz: 3 }); return 'Você doou sangue e ganhou um suco e um biscoito.'; } },
        { t: 'Hoje não', f: () => 'Fica pra próxima.' },
      ] }) },
  { id: 'vizinho', min: 18, max: 99, p: 0.07,
    run: () => ({ titulo: '🔊 Vizinho barulhento', texto: 'O vizinho está com o som no último volume às 2 da manhã.',
      opcoes: [
        { t: 'Reclamar', f: () => P(0.6) ? 'Ele pediu desculpas e abaixou o som.' : (mod({ feliz: -4 }), 'Ele aumentou o volume.') },
        { t: 'Entrar na festa', f: () => { const a = novaPessoa('amigo', { idadeBase: V.idade }); mod({ feliz: 4, saude: -1 }); return `Você entrou na festa e fez amizade com ${a.nome}.`; } },
      ] }) },
  { id: 'travessia', min: 10, max: 80, p: 0.05,
    run: () => ({ titulo: '🚸 Na faixa', texto: 'Uma senhora com sacolas pesadas está com dificuldade para atravessar a rua.',
      opcoes: [
        { t: 'Ajudar', f: () => (karma(5), mod({ feliz: 2 }), 'Você ajudou e ganhou um "Deus te abençoe".') },
        { t: 'Seguir caminho', f: () => (karma(-2), 'Você estava com pressa.') },
      ] }) },
  // ---------- trânsito
  { id: 'radar', min: 18, max: 90, p: 0.07, cond: () => veiculos().length && V.cnh, run: () => multa(pick([4, 5, 7]), pick([130, 195, 880]), '📸 Um radar te pegou acima da velocidade') },
  { id: 'flanelinha', min: 18, max: 90, p: 0.06, cond: () => veiculos().length,
    run: () => ({ titulo: '🅿️ Flanelinha', texto: '"Vai querer que eu olhe o carro, chefia? São dez reais."',
      opcoes: [
        { t: 'Pagar R$ 10', f: () => (din(-10), 'O carro ficou inteirinho.') },
        { t: 'Não precisa', f: () => P(0.3) ? (din(-R(4, 12) * 100), 'Quando você voltou, tinha um risco enorme na porta.') : 'Nada aconteceu. Dessa vez.' },
      ] }) },
  { id: 'carona', min: 18, max: 80, p: 0.06, cond: () => veiculos().length && V.cnh,
    run: () => { const a = vivos('amigo')[0]; return { titulo: '🚗 Carona', texto: `${a ? a.nome : 'Um colega'} pediu carona até o outro lado da cidade, no horário de pico.`,
      opcoes: [
        { t: 'Dar carona', f: () => { karma(3); if (a) a.rel = clamp(a.rel + 8); if (V.trab && V.trab.colegas && V.trab.colegas[0]) V.trab.colegas[0].rel = clamp(V.trab.colegas[0].rel + 5); mod({ feliz: -1 }); return 'Uma hora de trânsito, mas a conversa foi boa.'; } },
        { t: 'Inventar uma desculpa', f: () => (karma(-1), a && (a.rel = clamp(a.rel - 4)), 'Você disse que ia para o lado oposto.') },
      ] }; } },
  { id: 'lei_seca', min: 18, max: 80, p: 0.05, cond: () => veiculos().length,
    run: () => ({ titulo: '🍺 Fim da festa', texto: 'Você bebeu umas cervejas na festa e seu carro está na porta.',
      opcoes: [
        { t: 'Chamar um carro de app (R$ 45)', f: () => { din(-45); karma(2); return 'Você voltou de app e buscou o carro no dia seguinte. Atitude certa.'; } },
        { t: 'Dirigir assim mesmo', ruim: true, f: () => { karma(-6); if (P(0.35)) { din(-2934); V.hab.susp = Math.max(V.hab.susp, 1); V.hab.recicl = true; syncCnh(); return '🚨 Lei Seca! Multa de R$ 2.934 e CNH suspensa por 1 ano.'; } if (P(0.08)) { mod({ saude: -R(15, 35) }); return '💥 Você bateu num poste no caminho e foi parar no hospital.'; } return 'Você chegou em casa, mas sabe que foi uma péssima ideia.'; } },
      ] }) },
  { id: 'batida', min: 18, max: 90, p: 0.05, cond: () => veiculos().length,
    run: () => ({ titulo: '💥 Batidinha', texto: 'Um motorista distraído bateu na traseira do seu veículo.',
      opcoes: [
        { t: 'Resolver na conversa', f: () => P(0.6) ? (din(R(5, 15) * 100), 'Ele assumiu a culpa e pagou o conserto, com sobra.') : (din(-R(8, 20) * 100), 'Ele sumiu sem pagar. O conserto ficou por sua conta.') },
        { t: 'Acionar o seguro', f: () => (din(-1500), 'Você pagou a franquia de R$ 1.500 e o carro voltou novo.') },
      ] }) },
  { id: 'ipva', min: 18, max: 99, p: 0.08, cond: () => veiculos().length, run: () => { const x = Math.round(valorBem(pick(veiculos())) * 0.02); din(-x); return `Chegou o boleto atrasado do IPVA e do licenciamento: ${fmt(x)}.`; } },
  // ---------- concurso
  { id: 'edital', min: 18, max: 55, p: 0.12, cond: (v) => v.edu.form >= 2 && !(v.trab && v.trab.publico),
    run: () => { const c = pick(CONCURSOS); return { titulo: '📰 Edital publicado', texto: `Saiu o edital de ${c.nome}: ${c.cargos[0][0]}, salário de ${fmt(c.cargos[0][1])} por ano.`,
      opcoes: [
        { t: 'Começar a estudar hoje', f: () => { V.concurso.preparo = clamp(V.concurso.preparo + 8); V.concurso.estudou = V.idade; mod({ feliz: -2 }); return 'Você comprou apostilas e montou um cronograma.'; } },
        { t: 'Não é pra mim', f: () => 'Você deixou essa passar.' },
      ] }; } },
  { id: 'cursinho_amigo', min: 18, max: 60, p: 0.08, cond: (v) => v.concurso.preparo > 25,
    run: () => { const a = novaPessoa('amigo', { idadeBase: V.idade }); V.concurso.preparo = clamp(V.concurso.preparo + 3); return `Você fez amizade com ${a.nome}, que também está estudando para concurso. Vocês viraram dupla de estudo.`; } },
  { id: 'greve', min: 18, max: 75, p: 0.06, cond: (v) => v.trab && v.trab.publico,
    run: () => ({ titulo: '✊ Greve', texto: 'Os servidores da sua área entraram em greve por reajuste.',
      opcoes: [
        { t: 'Aderir à greve', f: () => { if (!V.trab) return 'A greve acabou.'; if (P(0.5)) { V.trab.salario = Math.round(V.trab.salario * 1.06); mod({ feliz: 4 }); return 'A greve funcionou: reajuste de 6%!'; } mod({ feliz: -3 }); return 'Depois de 40 dias, a greve acabou sem reajuste.'; } },
        { t: 'Continuar trabalhando', f: () => { if (V.trab) V.trab.desemp = clamp(V.trab.desemp + 5); return 'Você trabalhou sozinho(a) na repartição vazia.'; } },
      ] }) },
  // ---------- chefe e colegas
  { id: 'niver_chefe', min: 16, max: 80, p: 0.12, cond: (v) => v.trab && v.trab.chefe,
    run: (v) => { const c = v.trab.chefe; return { titulo: '🎂 Aniversário do chefe', texto: `Hoje é aniversário de ${c.nome}, seu chefe. A turma está fazendo vaquinha.`,
      opcoes: [
        { t: 'Entrar na vaquinha (R$ 50)', f: () => { din(-50); if (V.trab && V.trab.chefe) V.trab.chefe.rel = clamp(V.trab.chefe.rel + 6); return `${c.nome} adorou o presente e o bolo.`; } },
        { t: 'Dar um presente só seu (R$ 250)', f: () => { din(-250); if (V.trab && V.trab.chefe) V.trab.chefe.rel = clamp(V.trab.chefe.rel + 14); if (V.trab && V.trab.colegas) V.trab.colegas.forEach((x) => (x.rel = clamp(x.rel - 5))); return `${c.nome} ficou emocionado(a). Os colegas te acharam meio puxa-saco.`; } },
        { t: 'Fingir que esqueceu', f: () => { if (V.trab && V.trab.chefe) V.trab.chefe.rel = clamp(V.trab.chefe.rel - 5); return 'Você foi o único que não cantou parabéns.'; } },
      ] }; } },
  { id: 'chefe_novo', min: 18, max: 80, p: 0.06, cond: (v) => v.trab && v.trab.chefe && v.trab.anos >= 2,
    run: (v) => { const velho = v.trab.chefe.nome; criarChefe(v.trab, true); return `🔁 ${velho} saiu da empresa. Seu novo chefe é ${v.trab.chefe.nome}. Vai ter que conquistar a confiança do zero.`; } },
  { id: 'happy_hour', min: 18, max: 75, p: 0.12, cond: (v) => v.trab && v.trab.chefe,
    run: () => ({ titulo: '🍻 Happy hour', texto: 'O pessoal do trabalho vai para o bar depois do expediente, e o chefe vai junto.',
      opcoes: [
        { t: 'Ir (R$ 80)', f: () => { din(-80); mod({ feliz: 3 }); if (V.trab && V.trab.chefe) V.trab.chefe.rel = clamp(V.trab.chefe.rel + R(3, 8)); if (V.trab && V.trab.colegas) V.trab.colegas.forEach((x) => (x.rel = clamp(x.rel + 4))); return 'Você descobriu que o chefe também torce pro seu time. Ponto pra você!'; } },
        { t: 'Ir pra casa', f: () => 'Você foi pra casa descansar.' },
      ] }) },
  { id: 'reuniao', min: 18, max: 75, p: 0.08, cond: (v) => v.trab, run: () => { mod({ feliz: -2 }); return 'Você passou três horas numa reunião que podia ter sido um e-mail.'; } },
  { id: 'colega_promovido', min: 18, max: 75, p: 0.07, cond: (v) => v.trab && v.trab.colegas && v.trab.colegas.length,
    run: (v) => { const c = pick(v.trab.colegas); return { titulo: '🎉 Colega promovido', texto: `${c.nome}, seu colega, foi promovido(a) antes de você.`,
      opcoes: [
        { t: 'Dar os parabéns', f: () => { karma(2); c.rel = clamp(c.rel + 10); return `${c.nome} agradeceu e prometeu te indicar.`; } },
        { t: 'Fazer fofoca', f: () => { karma(-3); c.rel = clamp(c.rel - 15); if (P(0.4) && V.trab && V.trab.chefe) { V.trab.chefe.rel = clamp(V.trab.chefe.rel - 8); return 'A fofoca chegou no chefe. Pegou mal pra você.'; } return 'Você desabafou no cafezinho.'; } },
      ] }; } },
  { id: 'cafe', min: 18, max: 75, p: 0.06, cond: (v) => v.trab && v.trab.chefe, run: (v) => { v.trab.chefe.rel = clamp(v.trab.chefe.rel + 3); karma(1); return 'Você passou um café fresquinho para o setor inteiro. O chefe elogiou.'; } },
  // ---------- negócio próprio
  { id: 'cliente_famoso', min: 18, max: 99, p: 0.06, cond: () => V.empresas.length,
    run: () => { const e = pick(V.empresas); e.rep = clamp(e.rep + 12); return `⭐ ${pick(['Uma atriz de novela', 'Um jogador da seleção', 'Um influenciador famoso', 'Uma cantora sertaneja'])} visitou ${e.nome} e postou elogios. A fila dobrou!`; } },
  { id: 'fiscal', min: 18, max: 99, p: 0.07, cond: () => V.empresas.length,
    run: () => { const e = pick(V.empresas); return { titulo: '🧾 Fiscalização', texto: `A fiscalização apareceu em ${e.nome} e encontrou papelada atrasada.`,
      opcoes: [
        { t: 'Regularizar tudo (R$ 8.000)', f: () => { e.caixa -= 8000; karma(2); return 'Você pagou o contador e deixou tudo em dia.'; } },
        { t: 'Oferecer um "cafezinho"', ruim: true, f: () => { karma(-10); if (P(0.4)) { e.caixa -= 40000; e.rep = clamp(e.rep - 15); return '🚨 O fiscal era honesto. Multa de R$ 40.000 e a história saiu no jornal.'; } e.caixa -= 3000; return 'O fiscal aceitou e foi embora. Você não se orgulha disso.'; } },
      ] }; } },
  { id: 'concorrente', min: 18, max: 99, p: 0.08, cond: () => V.empresas.length,
    run: () => { const e = pick(V.empresas); return { titulo: '😬 Concorrente', texto: `Abriu um concorrente bem ao lado de ${e.nome}, com preços mais baixos.`,
      opcoes: [
        { t: 'Baixar os preços', f: () => { e.rep = clamp(e.rep + 4); e.caixa -= Math.round(negocioPorId(e.tipo).fat * 0.04 * e.filiais); return 'Você segurou os clientes, mas a margem apertou.'; } },
        { t: 'Apostar na qualidade', f: () => P(0.55) ? (e.rep = clamp(e.rep + 8), 'Os clientes perceberam a diferença e ficaram com você.') : (e.rep = clamp(e.rep - 10), 'Muitos clientes foram para o concorrente.') },
      ] }; } },
  { id: 'viral_neg', min: 18, max: 99, p: 0.04, cond: () => V.empresas.length,
    run: () => { const e = pick(V.empresas); e.rep = clamp(e.rep + 18); V.fama = clamp(V.fama + 5); return `📱 Um vídeo de ${e.nome} viralizou! Choveram clientes novos.`; } },
  { id: 'furto', min: 18, max: 99, p: 0.05, cond: () => V.empresas.some((e) => e.func > 0),
    run: () => { const e = pick(V.empresas.filter((x) => x.func > 0)); const x = R(5, 40) * 1000;
      return { titulo: '🕵️ Dinheiro sumindo', texto: `Você descobriu que um funcionário de ${e.nome} desviou ${fmt(x)} do caixa.`,
        opcoes: [
          { t: 'Demitir por justa causa', f: () => { e.caixa -= x; e.func = Math.max(0, e.func - 1); return 'Você demitiu o funcionário e reforçou o controle do caixa.'; } },
          { t: 'Dar uma segunda chance', f: () => { e.caixa -= x; karma(3); if (P(0.4)) { e.caixa -= x; return 'Ele fez de novo. Prejuízo dobrado.'; } return 'Ele se arrependeu, devolveu uma parte e virou o funcionário mais dedicado.'; } },
        ] }; } },
  { id: 'socio', min: 22, max: 80, p: 0.04, cond: () => V.empresas.length,
    run: () => { const e = pick(V.empresas); const n = nomeAleatorio(); const aporte = Math.round(negocioPorId(e.tipo).abertura * 0.5 / 1000) * 1000;
      return { titulo: '🤝 Proposta de sociedade', texto: `${n} quer investir ${fmt(aporte)} em ${e.nome} em troca de 30% dos lucros futuros.`,
        opcoes: [
          { t: 'Aceitar o sócio', f: () => { e.caixa += aporte; e.socio = { nome: n, parte: 0.3 }; return `${n} virou seu sócio(a). O caixa ganhou fôlego.`; } },
          { t: 'Recusar', f: () => 'Você preferiu continuar dono(a) de tudo.' },
        ] }; } },
  { id: 'oferta_compra', min: 20, max: 99, p: 0.04, cond: () => V.empresas.some((e) => e.anos >= 3),
    run: () => { const e = pick(V.empresas.filter((x) => x.anos >= 3)); const oferta = Math.round(valorEmpresa(e) * (1.1 + Math.random() * 0.5) / 1000) * 1000;
      return { titulo: '💼 Oferta de compra', texto: `Um grupo de investidores ofereceu ${fmt(oferta)} para comprar ${e.nome}.`,
        opcoes: [
          { t: 'Vender', f: () => venderEmpresa(e, oferta) },
          { t: 'Não está à venda', f: () => 'Você recusou. Essa empresa é sua vida.' },
        ] }; } },
  { id: 'crise_econ', min: 18, max: 99, p: 0.03, cond: () => V.empresas.length,
    run: () => { V.empresas.forEach((e) => (e.crise = true)); return '📉 A economia entrou em crise. Os clientes sumiram das suas empresas este ano.'; } },
];

// Frases de ano tranquilo (quando nada acontece)
const ANO_CALMO = [
  'Foi um ano tranquilo.', 'Nada de especial aconteceu este ano.', 'O ano passou voando.',
  'Você passou muito tempo assistindo séries.', 'Um ano comum, sem grandes surpresas.',
];

// ---------- Conquistas (valem para todas as vidas do aparelho)
const CONQUISTAS = [
  { id: 'centenario', icone: '🎂', nome: 'Centenário', desc: 'Chegar aos 100 anos', teste: (v) => v.idade >= 100 },
  { id: 'milionario', icone: '💰', nome: 'Milionário', desc: 'Ter R$ 1 milhão de patrimônio', teste: () => patrimonio() >= 1e6 },
  { id: 'magnata', icone: '🤑', nome: 'Magnata', desc: 'Ter R$ 10 milhões de patrimônio', teste: () => patrimonio() >= 1e7 },
  { id: 'familia', icone: '👨‍👩‍👧‍👦', nome: 'Casa cheia', desc: 'Ter 3 filhos ou mais', teste: (v) => v.pessoas.filter((p) => p.tipo === 'filho').length >= 3 },
  { id: 'avo', icone: '👵', nome: 'Vovó / Vovô', desc: 'Ganhar um neto', teste: (v) => v.pessoas.some((p) => p.tipo === 'neto') },
  { id: 'casou', icone: '💍', nome: 'Felizes para sempre', desc: 'Casar', teste: (v) => v.pessoas.some((p) => p.tipo === 'conjuge') },
  { id: 'doutor', icone: '🥼', nome: 'Doutor(a)', desc: 'Formar em Medicina', teste: (v) => v.edu.cursos.includes('med') },
  { id: 'dois_cursos', icone: '🎓', nome: 'Eterno estudante', desc: 'Formar em 2 cursos', teste: (v) => v.edu.cursos.length >= 2 },
  { id: 'ceo', icone: '🏢', nome: 'Manda-chuva', desc: 'Virar CEO', teste: (v) => v.trab && v.trab.cargo === 'CEO' },
  { id: 'topo', icone: '🧗', nome: 'Topo da carreira', desc: 'Chegar ao último cargo de qualquer carreira', teste: (v) => v.trab && v.trab.nivel === empregoPorId(v.trab.id).cargos.length - 1 && empregoPorId(v.trab.id).cargos.length > 1 },
  { id: 'loteria', icone: '🎟️', nome: 'Sortudo(a)', desc: 'Ganhar na loteria', teste: (v) => v.marcos.loteria },
  { id: 'viajante', icone: '✈️', nome: 'Mochileiro(a)', desc: 'Fazer 5 viagens', teste: (v) => v.marcos.viagens >= 5 },
  { id: 'bichos', icone: '🐾', nome: 'Protetor(a) dos bichos', desc: 'Adotar 3 animais', teste: (v) => v.marcos.pets >= 3 },
  { id: 'santo', icone: '😇', nome: 'Coração de ouro', desc: 'Chegar a um karma altíssimo', teste: (v) => v.karma >= 90 },
  { id: 'fundo', icone: '🕳️', nome: 'Fundo do poço', desc: 'Ficar com R$ 50 mil de dívida', teste: (v) => v.dinheiro <= -50000 },
  { id: 'dinastia', icone: '🌳', nome: 'Dinastia', desc: 'Jogar a 3ª geração da família', teste: (v) => (v.geracao || 1) >= 3 },
  { id: 'aposentado', icone: '🏖️', nome: 'Missão cumprida', desc: 'Se aposentar', teste: (v) => v.aposentado },
  { id: 'servidor', icone: '🏛️', nome: 'Estabilidade', desc: 'Passar em um concurso público', teste: (v) => v.trab && v.trab.publico },
  { id: 'toga', icone: '⚖️', nome: 'Meritíssimo(a)', desc: 'Passar no concurso para juiz', teste: (v) => v.trab && v.trab.id === 'juiz' },
  { id: 'cnh_ab', icone: '🪪', nome: 'Duas rodas e quatro', desc: 'Ter CNH categorias A e B', teste: (v) => v.hab && v.hab.A && v.hab.B },
  { id: 'trocas', icone: '🔑', nome: 'Sempre no zero', desc: 'Trocar de veículo 3 vezes', teste: (v) => (v.marcos.trocas || 0) >= 3 },
  { id: 'pos', icone: '📜', nome: 'Pós-graduado(a)', desc: 'Concluir uma pós-graduação', teste: (v) => v.edu.posFeitas && v.edu.posFeitas.length > 0 },
  { id: 'empreendedor', icone: '🏪', nome: 'Empreendedor(a)', desc: 'Abrir o primeiro negócio', teste: (v) => (v.marcos.negocios || 0) > 0 },
  { id: 'imperio', icone: '🏙️', nome: 'Império', desc: 'Ter uma empresa avaliada em R$ 10 milhões', teste: (v) => (v.empresas || []).some((e) => valorEmpresa(e) >= 1e7) },
  { id: 'filiais', icone: '🗺️', nome: 'Rede de lojas', desc: 'Chegar a 5 unidades em uma empresa', teste: (v) => (v.empresas || []).some((e) => e.filiais >= 5) },
  { id: 'renda', icone: '🏝️', nome: 'Vivendo de renda', desc: 'Renda passiva maior que o custo de vida em um ano', teste: (v) => v.marcos.vivendoDeRenda },
  { id: 'senhorio', icone: '🔑', nome: 'Senhorio(a)', desc: 'Ter 3 imóveis alugados', teste: (v) => v.bens.filter((b) => b.tipo === 'imovel' && b.alugado).length >= 3 },
  { id: 'dividendos', icone: '💵', nome: 'Chuva de dividendos', desc: 'Receber R$ 100 mil de dividendos em um ano', teste: (v) => (v.marcos.maxDiv || 0) >= 100000 },
  { id: 'queridinho', icone: '🤝', nome: 'Braço direito', desc: 'Chegar a 90 de afinidade com o chefe', teste: (v) => v.trab && v.trab.chefe && v.trab.chefe.rel >= 90 },
];

// =====================================================================
//  Fase 2 · topos novos (lógica em modulos/palco.js)
// =====================================================================
// Carreira militar: sobe por tempo (5 anos por posto) até coronel; as estrelas de general
// exigem a Comissão de Promoções (mérito). merito = índice do 1º posto de general.
// reserva = idade da passagem compulsória para a reserva.
CONCURSOS.push(
  { id: 'cadete', nome: 'Escola de Cadetes (oficial do Exército)', icone: '🎖️', form: 2, idade: 17, dif: 52, taxa: 100, saude: 60, merito: 6, reserva: 66,
    cargos: [['Cadete', 24000], ['Tenente', 95000], ['Capitão', 125000], ['Major', 160000], ['Tenente-coronel', 195000], ['Coronel', 230000],
      ['General de Brigada', 290000], ['General de Divisão', 330000], ['General de Exército', 370000]] },
  // Supremo: não tem prova. Só por indicação da Presidência para desembargadores (veja palco.js).
  { id: 'stf', nome: 'Supremo Tribunal (por indicação)', icone: '🏛️', form: 3, curso: 'dir', idade: 35, dif: 999, taxa: 0, indicacao: true,
    cargos: [['Ministro do Supremo', 560000], ['Presidente do Supremo', 610000]] },
);

// Startup de tecnologia (NEGOCIOS 'startup'): rodadas de investimento até o unicórnio.
// gate: tração mínima (0–100) para o fundo aparecer. aporte em R$; pct: fatia vendida.
const RODADAS_STARTUP = [
  { id: 'anjo',   nome: 'Investimento-anjo', icone: '😇', gate: 52, aporte: [300000, 900000], pct: [0.10, 0.20], fundos: ['Anjos do Cerrado', 'uma investidora-anjo que fez fortuna vendendo pamonha congelada'] },
  { id: 'seriea', nome: 'Série A',           icone: '🅰️', gate: 66, aporte: [5e6, 15e6],     pct: [0.18, 0.25], fundos: ['Capivara Ventures', 'Fundo Jabuticaba'] },
  { id: 'serieb', nome: 'Série B',           icone: '🅱️', gate: 78, aporte: [40e6, 120e6],   pct: [0.15, 0.22], fundos: ['Ipê Capital Global', 'Tucano Growth'] },
  { id: 'seriec', nome: 'Série C',           icone: '🚀', gate: 88, aporte: [250e6, 600e6],  pct: [0.12, 0.18], fundos: ['Megafundo Horizonte', 'o fundo soberano de um país que você nem sabia que existia'] },
];
const UNICORNIO = 5e9;   // ~US$ 1 bilhão de valuation

// =====================================================================
//  Fase 3 · O mundo também envelhece (modulos/mundo.js)
// =====================================================================
// Profissões do futuro: só aparecem quando a onda tecnológica (era) chega neste mundo.
// era: id da era em mundo.js. Sem mundo.js, ficam sempre disponíveis.
EMPREGOS.push(
  { id: 'treinador_ia', nome: 'Treinamento de IAs', icone: '🤖', idade: [18, 99], form: 2, era: 'assistentes',
    cargos: [['Rotulador de dados', 24000], ['Treinador de IA', 48000], ['Domador de modelos', 95000], ['Chefe de comportamento de IA', 180000]] },
  { id: 'drone', nome: 'Frota de drones', icone: '🛸', idade: [18, 99], form: 1, era: 'drones',
    cargos: [['Piloto de drone de entrega', 28000], ['Controlador de tráfego aéreo baixo', 45000], ['Chefe de frota', 80000]] },
  { id: 'solar', nome: 'Energia solar', icone: '☀️', idade: [16, 99], form: 1, era: 'verde',
    cargos: [['Ajudante de instalação', 22000], ['Instalador solar', 38000], ['Projetista de microrredes', 70000], ['Gerente de usina de bairro', 110000]] },
  { id: 'robotica', nome: 'Assistência de robôs', icone: '🦾', idade: [16, 99], form: 1, era: 'robos',
    cargos: [['Aprendiz de robótica', 21000], ['Mecânico de robôs domésticos', 40000], ['Psicólogo de robô teimoso', 72000], ['Dono de oficina robótica', 120000]] },
  { id: 'bioimpressao', nome: 'Laboratório de órgãos', icone: '🧬', idade: [22, 99], form: 3, curso: 'enf', era: 'bio',
    cargos: [['Técnico de bioimpressão', 60000], ['Bioimpressor', 110000], ['Arquiteto de órgãos', 210000]] },
  { id: 'memorias', nome: 'Estúdio de memórias imersivas', icone: '🥽', idade: [18, 99], form: 2, era: 'imersiva',
    cargos: [['Editor de lembranças', 30000], ['Curador de memórias', 58000], ['Diretor de nostalgia', 120000]] },
  { id: 'climatico', nome: 'Reparo climático', icone: '🌱', idade: [22, 99], form: 3, curso: 'eng', era: 'reparo',
    cargos: [['Engenheiro climático júnior', 75000], ['Engenheiro climático', 130000], ['Regente de nuvens', 260000]] },
  { id: 'orbital', nome: 'Turismo orbital', icone: '🚀', idade: [21, 50], form: 2, prova: { saude: 60 }, era: 'orbita',
    cargos: [['Comissário orbital', 70000], ['Guia de caminhada espacial', 140000], ['Comandante de hotel orbital', 300000]] },
);

// A virose das epidemias fictícias (min alto: o sorteio comum de doenças não escolhe)
DOENCAS.push({ id: 'epidemia', nome: 'Virose da epidemia', dano: 6, cura: 0.85, sozinha: 0.6, min: 999 });

// Eventos ligados ao mundo (só acontecem no ano do megaevento / da epidemia)
EVENTOS.push(
  { id: 'mundo_final', min: 8, max: 90, p: 0.6, cond: () => !!(globalThis.MUNDO && MUNDO.mega()),
    run: () => { const m = MUNDO.mega(); return { titulo: `${m.icone} A final é aqui`, texto: `O país sedia ${m.nome} e a final vai ser no estádio novo, a meia hora da sua casa. Os cambistas já estão na porta.`,
      opcoes: [
        { t: 'Comprar o ingresso, custe o que custar', off: V.dinheiro < 3000, f: () => { const x = Math.min(V.dinheiro, R(3, 8) * 1000); din(-x); mod({ feliz: 10 }); if (globalThis.DESTINO) DESTINO.registrar({ icone: m.icone, texto: `Esteve no estádio na final de ${m.nome} em casa.`, peso: 2, tipo: 'mundo' }); return `Você pagou ${fmt(x)} e gritou até perder a voz. Vai contar essa história para os netos.`; } },
        { t: 'Ver no telão do bar com a turma', f: () => { mod({ feliz: 5 }); const a = pick(vivos('amigo')); if (a) a.rel = clamp(a.rel + 5); return `${a ? a.nome + ' pagou' : 'Alguém pagou'} a primeira rodada e o bar inteiro se abraçou no fim.`; } },
        { t: 'Vender bandeirinha na porta do estádio', f: () => { const x = R(2, 6) * 1000; din(x); mod({ feliz: 2 }); return `Você vendeu bandeirinhas a tarde toda e lucrou ${fmt(x)}. O jogo, ouviu pelo radinho.`; } },
      ] }; } },
  { id: 'mundo_epidemia', min: 18, max: 90, p: 0.35, cond: () => !!(globalThis.MUNDO && MUNDO.epidemia()) && pais().some((p) => p.idade >= 65),
    run: () => { const p = pais().filter((x) => x.idade >= 65).sort((a, b) => b.idade - a.idade)[0]; const nome = MUNDO.epidemia(); return { titulo: '😷 Visita na janela', texto: `Com a ${nome} rondando, ${p.nome} (${p.idade} anos) está isolad${p.sexo === 'F' ? 'a' : 'o'} em casa e morrendo de saudade.`,
      opcoes: [
        { t: 'Visitar pela janela, toda semana', f: () => { p.rel = clamp(p.rel + 8); mod({ feliz: 3 }); return `Toda semana, você e ${p.nome} conversaram pelo vidro. Virou o compromisso mais sagrado do ano.`; } },
        { t: 'Ligar de vez em quando', f: () => { p.rel = clamp(p.rel - 2); return `Você ligou umas três vezes no ano. ${p.nome} disse que entendia.`; } },
      ] }; } },
);

// =====================================================================
//  Fase 5 · G2 · Da carreira a CEO (modulos/carreira2.js)
// =====================================================================
// Requisitos para subir aos cargos de diretoria e presidência do setor privado.
// chave: id do emprego → { índice do cargo em cargos: requisitos }.
//   anos: anos de casa somados neste emprego (V.exp); desemp: desempenho mínimo;
//   pos: nº de pós concluídas, ou lista de ids exigidos (ex.: ['mba']);
//   idioma: fluência mínima (%) em algum idioma estrangeiro (V.local.idiomas);
//   intel: inteligência mínima; c: cargo C-level (vaga única: o conselho escolhe entre os candidatos).
// Cargos sem entrada aqui seguem a regra de sempre do app.js (desempenho + 2 anos no cargo).
const CARGOS_TOPO = {
  gestor:     { 3: { anos: 8, desemp: 72, pos: 1 }, 4: { anos: 14, desemp: 80, pos: ['mba'], idioma: 60, intel: 60, c: true } },
  dev:        { 4: { anos: 8, desemp: 70 }, 5: { anos: 12, desemp: 76, pos: 1, idioma: 55, c: true }, 6: { anos: 16, desemp: 80, pos: ['mba'], idioma: 60, intel: 62, c: true } },
  engenheiro: { 3: { anos: 9, desemp: 72, pos: 1 }, 4: { anos: 13, desemp: 76, pos: 1, idioma: 50, c: true }, 5: { anos: 17, desemp: 80, pos: ['mba'], idioma: 60, intel: 60, c: true } },
  loja:       { 3: { anos: 6, desemp: 70 }, 4: { anos: 10, desemp: 74, pos: 1 }, 5: { anos: 15, desemp: 80, pos: ['mba'], idioma: 50, intel: 55, c: true } },
  medico:     { 4: { anos: 14, desemp: 76, pos: 1 }, 5: { anos: 18, desemp: 80, pos: ['mba'], intel: 68, c: true } },
};
