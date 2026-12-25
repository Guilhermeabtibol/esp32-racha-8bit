// =====================================================================
//  RACHA 8-BIT  -  jogo de arrancada para ESP32 + OLED 128x64 + DS4
//  Placa: HW-724 (ESP32-WROOM-32), tela SSD1306 I2C (SDA 5, SCL 4)
//  Pacote de placa: esp32-bluepad32 (Bluepad32 para o controle de PS4)
// =====================================================================
#include <Arduino.h>
#include <Wire.h>
#include <U8g2lib.h>
#include <Preferences.h>
#include <Bluepad32.h>
#include "sprites.h"

// ---------- Tipos (logo após os includes por causa dos protótipos da IDE)
enum Cena { C_TITULO, C_MENU_CORRIDA, C_CORRIDA, C_RESULTADO, C_GARAGEM,
            C_CONCESSIONARIA, C_PECAS, C_DINO, C_OPCOES };

enum FaseCorrida { F_ALINHAR, F_LUZES, F_CORRENDO, F_FIM };

struct CarSpec {
  const char* nome;
  uint32_t preco;
  float massa;        // kg
  float torquePico;   // Nm
  uint16_t rpmPico;
  uint16_t corte;     // rpm de corte
  uint8_t marchas;
  float rel[6];
  float diferencial;
  float cda;          // área x coef. aerodinâmico
  float tracao;       // fração do peso útil para tração (pneu/tração)
  const char* const* sprite;
  uint8_t rodaA, rodaB;  // coluna do centro das rodas no sprite
};

struct Carro {          // estado físico de um carro numa corrida
  const CarSpec* spec;
  const uint8_t* up;    // níveis das peças
  float pos, vel, rpm, rodaAng;
  int marcha;
  float trocaT;         // tempo restante de troca de marcha
  float nitro, nitroMax;
  bool nitroOn, patinando, largou, terminou, limitador;
  float tempoFinal, velMax;
  uint8_t pct;          // ajuste de pressão do turbo (% do máximo)
  float boost;          // pressão atual do turbo (psi)
  float alivioT;        // > 0 enquanto a válvula de alívio "espirra"
  bool alivioNovo;      // evento para a tela/vibração
};

struct Rival {
  const char* nome;
  uint8_t carro;
  uint8_t nivel;
  float reacao;
  float trocaPct;
  uint32_t premio;
};

struct Fumaca { float x; float y; float r; float vida; };

// ---------- Hardware
#define PIN_SOBE  15
#define PIN_DESCE 13
#define PIN_OK    14
U8G2_SSD1306_128X64_NONAME_F_HW_I2C tela(U8G2_R0, U8X8_PIN_NONE);
Preferences prefs;

// ---------- Dados do jogo
#define N_CARROS 5
#define N_PECAS  7
#define NIVEL_MAX 5

const CarSpec CARROS[N_CARROS] = {
  {"PARDAL",    0,     950, 140, 4000, 7000, 5, {3.50, 2.10, 1.45, 1.10, 0.90, 0}, 4.1, 0.62, 0.55, SPR_PARDAL,    7, 23},
  {"COMETA",    25000, 1250, 230, 4500, 7200, 5, {3.30, 2.05, 1.45, 1.10, 0.88, 0}, 3.9, 0.66, 0.60, SPR_COMETA,    7, 24},
  {"TUFAO",     60000, 1200, 300, 5500, 8000, 6, {3.20, 2.10, 1.55, 1.20, 0.98, 0.82}, 4.0, 0.60, 0.66, SPR_TUFAO,  7, 24},
  {"BUFALO",    120000,1550, 560, 4200, 6500, 6, {2.95, 1.95, 1.45, 1.15, 0.95, 0.80}, 3.6, 0.72, 0.72, SPR_BUFALO, 7, 25},
  {"RELAMPAGO", 300000,1350, 700, 6000, 8500, 6, {3.10, 2.15, 1.65, 1.30, 1.08, 0.92}, 3.7, 0.58, 0.95, SPR_RELAMPAGO, 7, 25},
};

const char* const NOME_PECA[N_PECAS] = {"MOTOR", "TURBO", "ESCAPE", "CÂMBIO", "PNEUS", "NITRO", "ALÍVIO"};
const char* const DESC_PECA[N_PECAS] = {"+8% torque", "turbina maior", "+3% torque, +100 rpm",
                                        "troca mais rápida", "mais aderência", "mais carga e força", "-3% de peso"};
const uint16_t PRECO_PECA[N_PECAS] = {600, 900, 300, 500, 400, 700, 500};

#define N_RIVAIS 8
const Rival RIVAIS[N_RIVAIS] = {
  {"ZECA",        0, 0, 0.50, 0.80, 1000},
  {"BIA TURBO",   0, 1, 0.42, 0.86, 2000},
  {"DONA NENA",   1, 0, 0.40, 0.88, 4000},
  {"MOTOCA",      1, 2, 0.35, 0.90, 8000},
  {"KAIQUE",      2, 1, 0.32, 0.92, 15000},
  {"SOMBRA",      3, 1, 0.28, 0.93, 30000},
  {"VELHO LOBO",  3, 4, 0.24, 0.94, 60000},
  {"REI DA PISTA",4, 3, 0.20, 0.95, 120000},
};

// ---------- Progresso salvo
uint32_t dinheiro = 2000;
uint8_t possuidos = 1;        // bit por carro
uint8_t carroAtual = 0;
uint8_t rivalLiberado = 0;    // índice do maior rival liberado
uint8_t pecas[N_CARROS][N_PECAS];
uint32_t vitorias = 0;
uint8_t psiAjuste[N_CARROS];   // % da pressão máxima do turbo (50..100)

// ---------- Constantes físicas
const float G = 9.81f, RAIO_RODA = 0.31f, EFIC = 0.85f, RPM_LENTA = 900.0f;
const float PIX_POR_M = 4.0f;

// ---------- Estado geral
Cena cena = C_TITULO;
uint32_t cenaDesde = 0;
int sel = 0;                   // item selecionado na cena atual
int sel2 = 0;
float tempoGlobal = 0;

// =====================================================================
//  ENTRADA (controle DS4 + botões da placa)
// =====================================================================
ControllerPtr ctl = nullptr;

enum Botao { B_CIMA, B_BAIXO, B_ESQ, B_DIR, B_X, B_O, B_QUAD, B_TRI, B_L1, B_R1, B_OPT, B_N };
bool bAgora[B_N], bAntes[B_N];
uint32_t bDesde[B_N];
uint32_t bRepet[B_N];
float acelerador = 0;   // R2 de 0 a 1
bool controleOk = false;

void aoConectar(ControllerPtr c) {
  if (ctl == nullptr) {
    ctl = c;
    c->setColorLED(0, 60, 160);
    c->playDualRumble(0, 200, 0x80, 0x40);
  } else {
    c->disconnect();   // só um jogador
  }
}
void aoDesconectar(ControllerPtr c) {
  if (c == ctl) ctl = nullptr;
}

// Botão OK da placa: toque curto = X, segurar 600 ms = O (voltar)
uint32_t okPlacaDesde = 0;
bool okPlacaAntes = false, okPlacaLongo = false;
bool okPlacaCurto = false, okPlacaVoltar = false;

void lerEntrada() {
  BP32.update();
  memcpy(bAntes, bAgora, sizeof(bAgora));
  for (int i = 0; i < B_N; i++) bAgora[i] = false;
  acelerador = 0;
  controleOk = ctl && ctl->isConnected() && ctl->isGamepad();
  if (controleOk) {
    uint8_t d = ctl->dpad();
    bAgora[B_CIMA]  = d & DPAD_UP;
    bAgora[B_BAIXO] = d & DPAD_DOWN;
    bAgora[B_ESQ]   = d & DPAD_LEFT;
    bAgora[B_DIR]   = d & DPAD_RIGHT;
    // analógico esquerdo também navega
    if (ctl->axisY() < -350) bAgora[B_CIMA] = true;
    if (ctl->axisY() > 350)  bAgora[B_BAIXO] = true;
    if (ctl->axisX() < -350) bAgora[B_ESQ] = true;
    if (ctl->axisX() > 350)  bAgora[B_DIR] = true;
    bAgora[B_X]    = ctl->a();
    bAgora[B_O]    = ctl->b();
    bAgora[B_QUAD] = ctl->x();
    bAgora[B_TRI]  = ctl->y();
    bAgora[B_L1]   = ctl->l1();
    bAgora[B_R1]   = ctl->r1();
    bAgora[B_OPT]  = ctl->miscStart();
    acelerador = constrain(ctl->throttle() / 1000.0f, 0.0f, 1.0f);
  }
  // botões da placa (só para menus)
  if (digitalRead(PIN_SOBE) == LOW)  bAgora[B_CIMA] = true;
  if (digitalRead(PIN_DESCE) == LOW) bAgora[B_BAIXO] = true;
  bool ok = digitalRead(PIN_OK) == LOW;
  okPlacaCurto = okPlacaVoltar = false;
  if (ok && !okPlacaAntes) { okPlacaDesde = millis(); okPlacaLongo = false; }
  if (ok && !okPlacaLongo && millis() - okPlacaDesde > 600) { okPlacaLongo = true; okPlacaVoltar = true; }
  if (!ok && okPlacaAntes && !okPlacaLongo) okPlacaCurto = true;
  okPlacaAntes = ok;

  uint32_t agora = millis();
  for (int i = 0; i < B_N; i++) {
    if (bAgora[i] && !bAntes[i]) { bDesde[i] = agora; bRepet[i] = agora + 350; }
  }
}

bool apertou(Botao b) {
  if (b == B_X && okPlacaCurto) return true;
  if (b == B_O && okPlacaVoltar) return true;
  return bAgora[b] && !bAntes[b];
}

// apertou com repetição automática (para setas de menu)
bool apertouRep(Botao b) {
  if (apertou(b)) return true;
  if (bAgora[b] && millis() >= bRepet[b]) { bRepet[b] = millis() + 90; return true; }
  return false;
}

// ---------- Retorno no controle (vibração e luz)
uint32_t ultimoLed = 0;
uint8_t ledR = 0, ledG = 0, ledB = 0;
uint32_t vibraAte = 0;

void led(uint8_t r, uint8_t g, uint8_t b) {
  if (!controleOk) return;
  if (r == ledR && g == ledG && b == ledB) return;
  if (millis() - ultimoLed < 60) return;
  ultimoLed = millis();
  ledR = r; ledG = g; ledB = b;
  ctl->setColorLED(r, g, b);
}

void vibra(uint16_t ms, uint8_t fraco, uint8_t forte) {
  if (!controleOk) return;
  if (millis() < vibraAte) return;
  vibraAte = millis() + ms;
  ctl->playDualRumble(0, ms, fraco, forte);
}

// =====================================================================
//  SALVAR / CARREGAR
// =====================================================================
void salvar() {
  prefs.begin("racha", false);
  prefs.putUInt("din", dinheiro);
  prefs.putUChar("pos", possuidos);
  prefs.putUChar("atual", carroAtual);
  prefs.putUChar("rival", rivalLiberado);
  prefs.putUInt("vit", vitorias);
  prefs.putBytes("pecas", pecas, sizeof(pecas));
  prefs.putBytes("psi", psiAjuste, sizeof(psiAjuste));
  prefs.end();
}

void carregar() {
  memset(pecas, 0, sizeof(pecas));
  memset(psiAjuste, 100, sizeof(psiAjuste));
  prefs.begin("racha", true);
  dinheiro = prefs.getUInt("din", 2000);
  possuidos = prefs.getUChar("pos", 1) | 1;
  carroAtual = prefs.getUChar("atual", 0);
  rivalLiberado = prefs.getUChar("rival", 0);
  vitorias = prefs.getUInt("vit", 0);
  if (prefs.getBytesLength("pecas") == sizeof(pecas)) prefs.getBytes("pecas", pecas, sizeof(pecas));
  if (prefs.getBytesLength("psi") == sizeof(psiAjuste)) prefs.getBytes("psi", psiAjuste, sizeof(psiAjuste));
  for (auto& v : psiAjuste) v = constrain(v, 50, 100);
  prefs.end();
  if (carroAtual >= N_CARROS || !(possuidos & (1 << carroAtual))) carroAtual = 0;
  if (rivalLiberado >= N_RIVAIS) rivalLiberado = N_RIVAIS - 1;
}

void apagarProgresso() {
  prefs.begin("racha", false);
  prefs.clear();
  prefs.end();
  carregar();
}

// =====================================================================
//  FÍSICA
// =====================================================================
enum { P_MOTOR, P_TURBO, P_ESCAPE, P_CAMBIO, P_PNEUS, P_NITRO, P_ALIVIO };

float corteDe(const CarSpec* s, const uint8_t* up) { return s->corte + 100.0f * up[P_ESCAPE]; }
float massaDe(const CarSpec* s, const uint8_t* up) { return s->massa * (1.0f - 0.03f * up[P_ALIVIO]); }
float tempoTroca(const uint8_t* up) { return 0.35f - 0.05f * up[P_CAMBIO]; }
float aderencia(const uint8_t* up) { return 0.85f + 0.10f * up[P_PNEUS]; }
float cargaNitro(const uint8_t* up) { return up[P_NITRO] ? 1.5f + 0.7f * up[P_NITRO] : 0; }

// ---------- Turbo: cada nível é uma turbina maior (mais pressão, enche mais tarde)
const float TURBO_PSI[6]    = {0, 6, 10, 14, 18, 24};
const float TURBO_INICIO[6] = {0, 0.30f, 0.36f, 0.42f, 0.48f, 0.55f};  // fração do corte onde começa a encher
const float TURBO_RESP[6]   = {0, 6.0f, 5.0f, 4.0f, 3.0f, 2.2f};       // rapidez do enchimento (lag)
const char* const TURBO_NOME[6] = {"aspirado", "turbina P", "turbina M", "turbina G", "turbina GG", "turbina monstro"};

float psiMaximo(const uint8_t* up, uint8_t pct) { return TURBO_PSI[up[P_TURBO]] * pct / 100.0f; }

// pressão em regime (acelerador no fundo, turbina já cheia) para esse giro
float pressaoAlvo(const CarSpec* s, const uint8_t* up, uint8_t pct, float rpm) {
  uint8_t n = up[P_TURBO];
  if (!n) return 0;
  float corte = corteDe(s, up);
  float ini = TURBO_INICIO[n] * corte;
  float f = constrain((rpm - ini) / (0.25f * corte), 0.0f, 1.0f);
  return psiMaximo(up, pct) * f;
}

// atualiza a pressão real com atraso (lag). Retorna true se a válvula de alívio abriu
bool atualizaTurbo(const CarSpec* s, const uint8_t* up, uint8_t pct, float rpm, float carga,
                   float& boost, float dt) {
  uint8_t n = up[P_TURBO];
  if (!n) { boost = 0; return false; }
  float alvo = pressaoAlvo(s, up, pct, rpm) * carga;
  bool alivio = alvo < boost - 4.0f && boost > 5.0f;
  float resp = alvo > boost ? TURBO_RESP[n] * (0.3f + rpm / corteDe(s, up)) : (alivio ? 14.0f : 6.0f);
  boost += (alvo - boost) * min(1.0f, dt * resp);
  return alivio;
}

float torqueEm(const CarSpec* s, const uint8_t* up, float rpm, float psi) {
  float corte = corteDe(s, up);
  float f;
  if (rpm <= s->rpmPico) {
    float x = rpm / s->rpmPico;
    f = 0.45f + 0.55f * (1.0f - (1.0f - x) * (1.0f - x));
  } else {
    float x = (rpm - s->rpmPico) / (corte - s->rpmPico);
    f = 1.0f - 0.28f * x * x;
  }
  float mult = 1.0f + 0.08f * up[P_MOTOR] + 0.03f * up[P_ESCAPE];
  float turbo = 1.0f + max(0.0f, psi) * 0.035f;   // ~3,5% de torque por psi
  return s->torquePico * f * mult * turbo;
}

float cvDe(float tq, float rpm) { return tq * rpm / 7023.0f; }

void picoDinamometro(const CarSpec* s, const uint8_t* up, uint8_t pct, float* cvMax, float* tqMax) {
  *cvMax = 0; *tqMax = 0;
  for (float r = 1000; r <= corteDe(s, up); r += 100) {
    float t = torqueEm(s, up, r, pressaoAlvo(s, up, pct, r));
    if (t > *tqMax) *tqMax = t;
    float c = cvDe(t, r);
    if (c > *cvMax) *cvMax = c;
  }
}

void iniciaCarro(Carro& c, const CarSpec* s, const uint8_t* up, uint8_t pct) {
  memset(&c, 0, sizeof(c));
  c.spec = s; c.up = up; c.pct = pct;
  c.rpm = RPM_LENTA; c.marcha = 1;
  c.nitroMax = c.nitro = cargaNitro(up);
}

float rpmDaRoda(const Carro& c, int marcha) {
  return c.vel / RAIO_RODA * 60.0f / (2.0f * PI) * c.spec->rel[marcha - 1] * c.spec->diferencial;
}

// um passo de física. acel = 0..1
void passoCarro(Carro& c, float acel, float dt) {
  const CarSpec* s = c.spec;
  float corte = corteDe(s, c.up);
  float m = massaDe(s, c.up);
  c.patinando = false;
  c.limitador = false;
  if (c.alivioT > 0) c.alivioT -= dt;

  // turbo: sem carga em ponto morto ou durante a troca de marcha
  float carga = acel;
  if (!c.largou) carga *= 0.35f;
  if (c.trocaT > 0) carga = 0;
  if (atualizaTurbo(s, c.up, c.pct, c.rpm, carga, c.boost, dt) && c.alivioT <= 0) {
    c.alivioT = 0.45f;
    c.alivioNovo = true;
  }

  if (!c.largou) {          // parado na linha: só acelera em ponto morto
    float alvo = RPM_LENTA + acel * (corte - RPM_LENTA);
    c.rpm += (alvo - c.rpm) * min(1.0f, dt * 7.0f);
    if (c.rpm >= corte - 50) { c.rpm = corte - 50 - random(0, 300); c.limitador = true; }
    return;
  }

  float forca = 0;
  float rodaRpm = rpmDaRoda(c, c.marcha);
  if (c.trocaT > 0) {
    c.trocaT -= dt;
    c.rpm += (rodaRpm - c.rpm) * min(1.0f, dt * 12.0f);
  } else {
    if (c.rpm > rodaRpm + 30) {             // embreagem patinando na saída
      c.rpm -= 3500.0f * dt;
      if (c.rpm < rodaRpm) c.rpm = rodaRpm;
      if (c.rpm < 1600 && rodaRpm < 1600) c.rpm = 1600;   // não deixa morrer
    } else {
      c.rpm = rodaRpm;
    }
    if (c.rpm < 1000) c.rpm = 1000;
    float tq = torqueEm(s, c.up, c.rpm, c.boost) * acel;
    if (c.rpm >= corte) { tq = 0; c.limitador = true; c.rpm = corte - random(0, 220); }
    if (c.nitroOn && c.nitro > 0 && acel > 0.1f) {
      tq *= 1.25f + 0.05f * c.up[P_NITRO];
      c.nitro -= dt;
      if (c.nitro <= 0) { c.nitro = 0; c.nitroOn = false; }
    }
    forca = tq * s->rel[c.marcha - 1] * s->diferencial * EFIC / RAIO_RODA;
    float maxAder = aderencia(c.up) * m * G * s->tracao;
    if (forca > maxAder) {
      c.patinando = true;
      forca = maxAder * 0.88f;
      // roda patinando: o giro sobe acima da roda
      c.rpm = min(corte, c.rpm + 2500.0f * dt);
    }
  }
  float arrasto = 0.5f * 1.2f * s->cda * c.vel * c.vel + 0.015f * m * G;
  if (c.vel < 0.05f && forca < arrasto) arrasto = forca;
  c.vel += (forca - arrasto) / m * dt;
  if (c.vel < 0) c.vel = 0;
  c.pos += c.vel * dt;
  c.rodaAng += c.vel / RAIO_RODA * dt;
  if (c.vel > c.velMax) c.velMax = c.vel;
}

bool trocarPraCima(Carro& c) {
  if (!c.largou || c.trocaT > 0 || c.marcha >= c.spec->marchas) return false;
  float frac = c.rpm / corteDe(c.spec, c.up);
  bool perfeita = frac >= 0.88f && frac <= 0.985f;
  c.marcha++;
  c.trocaT = tempoTroca(c.up) * (perfeita ? 0.4f : 1.0f);
  return perfeita;
}

void trocarPraBaixo(Carro& c) {
  if (!c.largou || c.trocaT > 0 || c.marcha <= 1) return;
  c.marcha--;
  c.trocaT = tempoTroca(c.up);
}

// =====================================================================
//  DESENHO: utilidades
// =====================================================================
void texto(int x, int y, const char* s) { tela.drawUTF8(x, y, s); }
void textoCentro(int y, const char* s) { tela.drawUTF8((128 - tela.getUTF8Width(s)) / 2, y, s); }
void textoDir(int xDir, int y, const char* s) { tela.drawUTF8(xDir - tela.getUTF8Width(s), y, s); }

void fmtDinheiro(char* buf, uint32_t v) {
  char tmp[16];
  sprintf(tmp, "%lu", (unsigned long)v);
  int n = strlen(tmp), j = 0;
  buf[j++] = '$';
  for (int i = 0; i < n; i++) {
    buf[j++] = tmp[i];
    int resto = n - 1 - i;
    if (resto > 0 && resto % 3 == 0) buf[j++] = '.';
  }
  buf[j] = 0;
}

void barraDinheiro() {
  char b[20];
  fmtDinheiro(b, dinheiro);
  tela.setFont(u8g2_font_5x7_tf);
  int w = tela.getStrWidth(b);
  tela.setDrawColor(1);
  tela.drawBox(127 - w - 3, 0, w + 4, 9);
  tela.setDrawColor(0);
  tela.drawStr(127 - w - 1, 7, b);
  tela.setDrawColor(1);
}

void desenhaRoda(int cx, int cy, int r, float ang) {
  tela.setDrawColor(0);
  tela.drawDisc(cx, cy, r + 1);
  tela.setDrawColor(1);
  tela.drawCircle(cx, cy, r);
  int k = r - 1;
  if (k < 1) k = 1;
  float c = cosf(ang), s = sinf(ang);
  tela.drawLine(cx - c * k, cy - s * k, cx + c * k, cy + s * k);
  if (r >= 4) tela.drawLine(cx + s * k, cy - c * k, cx - s * k, cy + c * k);
  tela.drawPixel(cx, cy);
}

// desenha carro com base (chão) em yChao. escala 1 ou 2
void desenhaCarro(const CarSpec* s, int x, int yChao, int esc, float angRoda) {
  int r = esc == 1 ? 3 : 7;
  int top = yChao - (9 * esc + r);
  if (esc == 1) top = yChao - 12;
  for (int y = 0; y < CAR_H; y++) {
    const char* linha = s->sprite[y];
    for (int xx = 0; xx < CAR_W; xx++) {
      char ch = linha[xx];
      if (ch == ' ') continue;
      tela.setDrawColor(ch == '#' ? 1 : 0);
      if (esc == 1) tela.drawPixel(x + xx, top + y);
      else tela.drawBox(x + xx * esc, top + y * esc, esc, esc);
    }
  }
  tela.setDrawColor(1);
  int cy = yChao - r;
  desenhaRoda(x + s->rodaA * esc + esc / 2, cy, r, angRoda);
  desenhaRoda(x + s->rodaB * esc + esc / 2, cy, r, angRoda);
}

void cabecalho(const char* titulo) {
  tela.setFont(u8g2_font_6x10_tf);
  tela.setDrawColor(1);
  texto(0, 8, titulo);
  barraDinheiro();
  tela.drawHLine(0, 10, 128);
}

void rodapeAjuda(const char* s) {
  tela.setFont(u8g2_font_4x6_tf);
  tela.setDrawColor(1);
  textoCentro(63, s);
}

void mudaCena(Cena c) {
  cena = c;
  cenaDesde = millis();
  sel = 0; sel2 = 0;
}

// =====================================================================
//  TÍTULO
// =====================================================================
const char* const ITENS_TITULO[] = {"CORRER", "GARAGEM", "CONCESSIONÁRIA", "PEÇAS", "DINAMÔMETRO", "OPÇÕES"};
#define N_ITENS_TITULO 6

void cenaTitulo() {
  if (apertouRep(B_CIMA)) sel = (sel + N_ITENS_TITULO - 1) % N_ITENS_TITULO;
  if (apertouRep(B_BAIXO)) sel = (sel + 1) % N_ITENS_TITULO;
  if (apertou(B_X)) {
    const Cena destinos[] = {C_MENU_CORRIDA, C_GARAGEM, C_CONCESSIONARIA, C_PECAS, C_DINO, C_OPCOES};
    Cena d = destinos[sel];
    mudaCena(d);
    if (d == C_GARAGEM) sel = carroAtual;
    if (d == C_MENU_CORRIDA) sel = rivalLiberado + 1;
    return;
  }
  led(0, 60, 160);

  // logo
  tela.setFont(u8g2_font_logisoso16_tr);
  texto(2, 18, "RACHA");
  tela.setFont(u8g2_font_5x7_tf);
  tela.drawBox(2, 21, 33, 9);
  tela.setDrawColor(0);
  texto(5, 28, "8-BIT");
  tela.setDrawColor(1);

  // carrinho passando embaixo do logo
  float t = (millis() - cenaDesde) / 1000.0f;
  int cx = (int)(t * 40) % 200 - 36;
  tela.drawHLine(0, 45, 62);
  tela.setClipWindow(0, 30, 62, 46);
  desenhaCarro(&CARROS[carroAtual], cx, 45, 1, t * 12);
  tela.setMaxClipWindow();

  // menu à direita
  tela.setFont(u8g2_font_5x7_tf);
  int y0 = 12;
  for (int i = 0; i < N_ITENS_TITULO; i++) {
    int y = y0 + i * 9;
    if (i == sel) {
      tela.drawBox(63, y - 7, 65, 9);
      tela.setDrawColor(0);
    }
    texto(66, y, ITENS_TITULO[i]);
    tela.setDrawColor(1);
  }
  barraDinheiro();
  // status do controle
  tela.setFont(u8g2_font_4x6_tf);
  if (controleOk) {
    char b[24];
    sprintf(b, "DS4 OK  bat %d%%", ctl->battery() * 100 / 255);
    texto(0, 63, b);
  } else if ((millis() / 500) % 2) {
    texto(0, 57, "Controle: segure");
    texto(0, 63, "SHARE + PS");
  }
}

// =====================================================================
//  MENU DE CORRIDA (escolha do rival)
// =====================================================================
bool meiaMilha = false;
int rivalEscolhido = -1;   // -1 = treino

void iniciaCorrida(int rival);

void cenaMenuCorrida() {
  int n = rivalLiberado + 2;    // treino + rivais liberados
  if (n > N_RIVAIS + 1) n = N_RIVAIS + 1;
  if (apertouRep(B_CIMA)) sel = (sel + n - 1) % n;
  if (apertouRep(B_BAIXO)) sel = (sel + 1) % n;
  if (apertou(B_ESQ) || apertou(B_DIR) || apertou(B_TRI)) meiaMilha = !meiaMilha;
  if (apertou(B_O)) { mudaCena(C_TITULO); return; }
  if (apertou(B_X)) {
    if (!controleOk) { vibra(1, 0, 0); }
    else { iniciaCorrida(sel - 1); return; }
  }

  cabecalho("CORRER");
  tela.setFont(u8g2_font_5x7_tf);
  int primeiro = sel - 2;
  if (primeiro < 0) primeiro = 0;
  if (primeiro > n - 5) primeiro = max(0, n - 5);
  for (int i = primeiro; i < min(n, primeiro + 5); i++) {
    int y = 19 + (i - primeiro) * 8;
    if (i == sel) { tela.drawBox(0, y - 7, 128, 8); tela.setDrawColor(0); }
    char b[32], d[20];
    if (i == 0) {
      texto(2, y, "TREINO (sem aposta)");
    } else {
      const Rival& r = RIVAIS[i - 1];
      sprintf(b, "%d %s", i, r.nome);
      texto(2, y, b);
      fmtDinheiro(d, meiaMilha ? r.premio * 2 : r.premio);
      textoDir(126, y, d);
    }
    tela.setDrawColor(1);
  }
  tela.setFont(u8g2_font_4x6_tf);
  if (!controleOk) textoCentro(63, "conecte o controle para correr");
  else {
    char b[40];
    sprintf(b, "<> %s   X correr   O voltar", meiaMilha ? "1/2 MILHA" : "1/4 MILHA");
    textoCentro(63, b);
  }
}

// =====================================================================
//  CORRIDA
// =====================================================================
Carro eu, ele;
bool temRival = false;
FaseCorrida fase;
float tFase = 0;          // tempo desde o início da fase
float tLuzVerde = 0;      // momento em que fica verde (tempo da fase de luzes)
float tempoCorrida = 0;
float reacaoEu = -1;
float distancia = 402.3f;
int trocasPerfeitas = 0;
bool queimou = false, venci = false, pausado = false;
uint32_t premioGanho = 0;
float msgT = 0;
const char* msg = "";
Fumaca fumaca[20];
float rpmVis = 0, velVis = 0, psiVis = -8;   // ponteiros do painel (com inércia)
int marchaAvisada = 0;
uint8_t upRival[N_PECAS];

void mensagem(const char* m) { msg = m; msgT = 1.0f; }

void iniciaCorrida(int rival) {
  rivalEscolhido = rival;
  distancia = meiaMilha ? 804.7f : 402.3f;
  iniciaCarro(eu, &CARROS[carroAtual], pecas[carroAtual], psiAjuste[carroAtual]);
  temRival = rival >= 0;
  if (temRival) {
    const Rival& r = RIVAIS[rival];
    memset(upRival, r.nivel, sizeof(upRival));
    if (r.carro == 0 && r.nivel == 0) upRival[P_NITRO] = 0;
    iniciaCarro(ele, &CARROS[r.carro], upRival, 100);
  }
  fase = F_ALINHAR;
  tFase = 0; tempoCorrida = 0; reacaoEu = -1;
  trocasPerfeitas = 0; queimou = false; venci = false; pausado = false;
  premioGanho = 0; msgT = 0; marchaAvisada = 0;
  tLuzVerde = 1.5f + random(0, 700) / 1000.0f;
  for (auto& f : fumaca) f.vida = 0;
  rpmVis = RPM_LENTA; velVis = 0; psiVis = -8;
  mudaCena(C_CORRIDA);
}

void soltaFumaca(float xMundo, float y) {
  for (auto& f : fumaca) {
    if (f.vida <= 0) {
      f.x = xMundo; f.y = y; f.r = 1; f.vida = 0.6f + random(0, 40) / 100.0f;
      return;
    }
  }
}

void terminaCorrida() {
  fase = F_FIM;
  tFase = 0;
  if (queimou) venci = false;
  else if (!temRival) venci = true;
  else venci = !ele.terminou || eu.tempoFinal <= ele.tempoFinal;
  premioGanho = 0;
  if (temRival && venci) {
    const Rival& r = RIVAIS[rivalEscolhido];
    premioGanho = meiaMilha ? r.premio * 2 : r.premio;
    if (rivalEscolhido == rivalLiberado && rivalLiberado < N_RIVAIS - 1) rivalLiberado++;
    vitorias++;
  } else if (!temRival && !queimou) {
    premioGanho = 100;
  }
  premioGanho += trocasPerfeitas * 50;
  if (queimou) premioGanho = 0;
  dinheiro += premioGanho;
  salvar();
  if (venci) vibra(400, 0xFF, 0x80); else vibra(250, 0x00, 0xFF);
}

void rivalIA(float dt) {
  if (!temRival || ele.terminou) return;
  const Rival& r = RIVAIS[rivalEscolhido];
  float corte = corteDe(ele.spec, ele.up);
  float acel = 1.0f;
  if (!ele.largou) acel = 0.55f;
  if (fase == F_CORRENDO && !ele.largou && tempoCorrida >= r.reacao) ele.largou = true;
  if (ele.largou && ele.rpm >= corte * r.trocaPct) trocarPraCima(ele);
  if (ele.largou && ele.marcha >= 2 && ele.nitro > 0) ele.nitroOn = true;
  passoCarro(ele, acel, dt);
}

void atualizaCorrida(float dt) {
  if (apertou(B_OPT) && fase != F_FIM) pausado = !pausado;
  if (pausado) {
    if (apertou(B_O)) { mudaCena(C_MENU_CORRIDA); sel = rivalEscolhido + 1; }
    if (apertou(B_X)) pausado = false;
    return;
  }
  tFase += dt;
  if (msgT > 0) msgT -= dt;

  if (fase == F_FIM) {
    if (tFase > 1.0f && (apertou(B_X) || apertou(B_O))) mudaCena(C_RESULTADO);
    // carros continuam rolando, desacelerando
    passoCarro(eu, 0, dt);
    if (temRival) passoCarro(ele, 0, dt);
    return;
  }

  if (fase == F_ALINHAR && tFase > 1.2f) { fase = F_LUZES; tFase = 0; }

  if ((fase == F_ALINHAR || fase == F_LUZES) && apertou(B_X)) {
    queimou = true;
    mensagem("QUEIMOU!");
    terminaCorrida();
    return;
  }
  if (fase == F_LUZES && tFase >= tLuzVerde) {
    fase = F_CORRENDO; tFase = 0; tempoCorrida = 0;
    vibra(120, 0x40, 0x40);
  }

  // controles do jogador
  if (fase == F_CORRENDO) {
    if (!eu.largou && apertou(B_X)) {
      eu.largou = true;
      reacaoEu = tempoCorrida;
      vibra(200, 0x40, 0xC0);
    } else if (eu.largou && (apertou(B_X) || apertou(B_R1))) {
      if (trocarPraCima(eu)) { trocasPerfeitas++; mensagem("PERFEITA!"); }
    }
    if (apertou(B_QUAD) || apertou(B_L1)) trocarPraBaixo(eu);
    if (apertou(B_O) && eu.nitro > 0 && eu.largou) eu.nitroOn = !eu.nitroOn;
  }

  // física com subpassos de 2 ms
  int passos = max(1, (int)(dt / 0.002f));
  float h = dt / passos;
  for (int i = 0; i < passos; i++) {
    if (fase == F_CORRENDO) tempoCorrida += h;
    if (!eu.terminou) passoCarro(eu, acelerador, h);
    rivalIA(h);
    if (!eu.terminou && eu.pos >= distancia) { eu.terminou = true; eu.tempoFinal = tempoCorrida; }
    if (temRival && !ele.terminou && ele.pos >= distancia) { ele.terminou = true; ele.tempoFinal = tempoCorrida; }
  }
  if (eu.terminou) {
    // completa a corrida do rival rapidamente para saber o tempo dele
    if (temRival && !ele.terminou) {
      for (int i = 0; i < 30000 && !ele.terminou; i++) {
        tempoCorrida += 0.002f;
        rivalIA(0.002f);
        if (ele.pos >= distancia) { ele.terminou = true; ele.tempoFinal = tempoCorrida; }
      }
      if (!ele.terminou) ele.tempoFinal = 99.99f;
    }
    terminaCorrida();
    return;
  }

  // fumaça
  float corte = corteDe(eu.spec, eu.up);
  // pneu traseiro fica ~7 px (1,75 m) à frente da traseira do sprite
  if (eu.patinando && random(0, 2) == 0) soltaFumaca(eu.pos + 1.75f, 35);
  if (temRival && ele.patinando && random(0, 2) == 0) soltaFumaca(ele.pos + 1.75f, 21);
  for (auto& f : fumaca) if (f.vida > 0) { f.vida -= dt; f.r += dt * 6; f.y -= dt * 4; }

  // válvula de alívio do turbo
  if (eu.alivioNovo) { eu.alivioNovo = false; vibra(70, 0x70, 0x00); }
  ele.alivioNovo = false;

  // vibração e luz
  float frac = eu.rpm / corte;
  if (eu.patinando) vibra(120, 0x30, 0x70);
  if (eu.largou && frac > 0.88f && eu.marcha != marchaAvisada && eu.marcha < eu.spec->marchas) {
    marchaAvisada = eu.marcha;
    vibra(90, 0xA0, 0x00);
  }
  if (eu.nitroOn) led(120, 0, 255);
  else if (frac < 0.70f) led(0, 200, 0);
  else if (frac < 0.88f) led(220, 160, 0);
  else led((millis() / 80) % 2 ? 255 : 40, 0, 0);
}

// ---------- Layout da corrida (y)
#define Y_CHAO_RIVAL 23
#define Y_FAIXA      25
#define Y_CHAO_EU    37
#define Y_BORDA      38
#define Y_PAINEL     40


// ponto num mostrador de 270° (de baixo-esquerda até baixo-direita, passando pelo topo)
void pontoMostrador(int cx, int cy, float r, float f, int& x, int& y) {
  float a = (225.0f - 270.0f * f) * DEG_TO_RAD;
  x = (int)lroundf(cx + cosf(a) * r);
  y = (int)lroundf(cy - sinf(a) * r);
}

// mostrador analógico: marcas, faixa vermelha a partir de fVermelho e ponteiro em f (0..1)
void mostrador(int cx, int cy, int r, float f, int marcas, int cadaMaior, float fVermelho) {
  tela.setDrawColor(0);
  tela.drawDisc(cx, cy, r);
  tela.setDrawColor(1);
  tela.drawCircle(cx, cy, r);
  int x1, y1, x2, y2;
  for (int i = 0; i <= marcas; i++) {
    float fi = (float)i / marcas;
    bool maior = (i % cadaMaior) == 0;
    pontoMostrador(cx, cy, r - 2, fi, x1, y1);
    if (maior) {
      pontoMostrador(cx, cy, r - 4, fi, x2, y2);
      tela.drawLine(x1, y1, x2, y2);
    } else {
      tela.drawPixel(x1, y1);
    }
  }
  if (fVermelho < 1.0f) {
    for (float k = fVermelho; k <= 1.0f; k += 0.015f) {
      pontoMostrador(cx, cy, r - 2, k, x1, y1); tela.drawPixel(x1, y1);
      pontoMostrador(cx, cy, r - 3, k, x1, y1); tela.drawPixel(x1, y1);
    }
  }
  f = constrain(f, -0.03f, 1.04f);
  pontoMostrador(cx, cy, r - 2, f, x1, y1);
  tela.drawLine(cx, cy, x1, y1);
  pontoMostrador(cx, cy, r - 3, f + 0.02f, x2, y2);   // ponteiro mais grosso
  tela.drawLine(cx, cy, x2, y2);
  tela.drawDisc(cx, cy, 1);
}

// conta-giros: escala até o milhar acima do corte (faixa vermelha a partir do corte)
void contaGiros(int cx, int cy, int r, float rpm, float corte) {
  int maxMil = (int)ceilf(corte / 1000.0f) + 1;
  mostrador(cx, cy, r, rpm / (maxMil * 1000.0f), maxMil, 1, corte / (maxMil * 1000.0f));
  tela.setFont(u8g2_font_4x6_tf);
  texto(cx - 5, cy + 10, "RPM");
}

void velocimetro(int cx, int cy, int r, float kmh) {
  mostrador(cx, cy, r, kmh / 300.0f, 15, 5, 2.0f);
  char b[8];
  sprintf(b, "%d", (int)(kmh + 0.5f));
  tela.setFont(u8g2_font_4x6_tf);
  tela.drawStr(cx - tela.getStrWidth(b) / 2, cy + 10, b);
}

// manômetro do turbo: de -10 (vácuo) até a pressão máxima da turbina
void manometroTurbo(int cx, int cy, int r, float psi, float psiMax) {
  float topo = max(10.0f, psiMax);
  float f = (psi + 10.0f) / (topo + 10.0f);
  int marcas = (int)((topo + 10.0f) / 2.0f);
  mostrador(cx, cy, r, f, marcas, 5, 2.0f);
  int x1, y1, x2, y2;     // marca do zero mais comprida
  float f0 = 10.0f / (topo + 10.0f);
  pontoMostrador(cx, cy, r - 1, f0, x1, y1);
  pontoMostrador(cx, cy, r - 5, f0, x2, y2);
  tela.drawLine(x1, y1, x2, y2);
  tela.setFont(u8g2_font_4x6_tf);
  texto(cx - 5, cy + 9, "PSI");
}

void desenhaFundo(float camera) {
  int offM = (int)(camera * PIX_POR_M);
  // estrelas e prédios bem ao longe (quase parados)
  int offC = (int)(camera * PIX_POR_M * 0.1f);
  for (int i = 0; i < 14; i++) {
    int bx = ((i * 19 - offC) % 266 + 266) % 266 - 10;
    int bh = 1 + (i * 7) % 4;
    tela.drawHLine(bx, 11 - bh, 6 + (i * 3) % 7);
    if (i % 3 == 0) tela.drawPixel(bx + 2, 8 - bh);
  }
  // muro com postes
  tela.drawHLine(0, 12, 128);
  for (int x = -(offM % 12); x < 128; x += 12) tela.drawVLine(x, 9, 3);
  // faixa central tracejada
  for (int x = -(offM % 16); x < 128; x += 16) tela.drawHLine(x, Y_FAIXA, 8);
  // borda da pista e painel
  tela.drawHLine(0, Y_BORDA, 128);
}

void desenhaArvore(int x) {     // semáforo de largada
  if (x < -10 || x > 140) return;
  tela.setDrawColor(0);
  tela.drawBox(x - 4, 0, 9, 24);
  tela.setDrawColor(1);
  tela.drawVLine(x, 23, Y_FAIXA - 22);
  tela.drawFrame(x - 4, 0, 9, 24);
  int acesas = 0;
  bool verde = false;
  if (fase == F_LUZES) acesas = min(3, (int)(tFase / 0.5f));
  if (fase == F_CORRENDO || fase == F_FIM) { acesas = 3; verde = !queimou; }
  for (int i = 0; i < 3; i++) {
    int y = 4 + i * 5;
    if (i < acesas && !verde) tela.drawDisc(x, y, 2); else tela.drawCircle(x, y, 2);
  }
  if (verde) tela.drawBox(x - 2, 17, 5, 5); else tela.drawFrame(x - 2, 17, 5, 5);
}

void desenhaChegada(int x) {
  if (x < -8 || x > 130) return;
  for (int y = 13; y < Y_BORDA; y += 2)
    for (int k = 0; k < 2; k++)
      if (((y / 2) + k) % 2) tela.drawBox(x + k * 2, y, 2, 2);
}

void desenhaHUD(float dt) {
  float corte = corteDe(eu.spec, eu.up);
  float frac = eu.rpm / corte;
  // inércia dos ponteiros
  rpmVis += (eu.rpm - rpmVis) * min(1.0f, dt * 16.0f);
  velVis += (eu.vel * 3.6f - velVis) * min(1.0f, dt * 10.0f);
  float psiAlvo = eu.boost;
  if (acelerador < 0.15f && eu.boost < 1.0f) psiAlvo = -8.0f;   // vácuo com o pé fora
  psiVis += (psiAlvo - psiVis) * min(1.0f, dt * 12.0f);

  tela.setDrawColor(0);
  tela.drawBox(0, Y_BORDA + 1, 128, 64 - Y_BORDA - 1);
  tela.setDrawColor(1);

  // turbo (esquerda)
  if (eu.up[P_TURBO]) {
    manometroTurbo(14, 52, 11, psiVis, psiMaximo(eu.up, eu.pct));
  } else {
    tela.setFont(u8g2_font_4x6_tf);
    texto(1, 50, "SEM");
    texto(1, 57, "TURBO");
  }
  // conta-giros e velocímetro
  contaGiros(44, 51, 12, rpmVis, corte);
  velocimetro(84, 51, 12, velVis);

  // marcha no centro, com luz de troca embaixo
  bool trocar = eu.largou && frac > 0.88f && eu.marcha < eu.spec->marchas;
  bool pisca = trocar && (millis() / 70) % 2;
  char b[8];
  if (eu.largou) sprintf(b, "%d", eu.marcha); else strcpy(b, "N");
  if (pisca) { tela.drawBox(58, 40, 13, 14); tela.setDrawColor(0); }
  else tela.drawFrame(58, 40, 13, 14);
  tela.setFont(u8g2_font_7x13B_tf);
  texto(61, 52, b);
  tela.setDrawColor(1);
  if (trocar) tela.drawDisc(64, 59, 3); else tela.drawCircle(64, 59, 3);

  // direita: nitro e giro digital
  tela.setFont(u8g2_font_4x6_tf);
  if (eu.nitroMax > 0) {
    texto(99, 46, eu.nitroOn ? "NOS ON" : "NOS");
    tela.drawFrame(98, 48, 29, 6);
    int w = (int)(27 * eu.nitro / eu.nitroMax);
    tela.drawBox(99, 49, w, 4);
  } else {
    texto(99, 46, "sem NOS");
  }
  sprintf(b, "%d", (int)eu.rpm);
  textoDir(126, 62, b);
  if (eu.limitador && (millis() / 60) % 2) texto(98, 62, "CORTE");
}

void puffAlivio(int xFrente, int y, float t) {   // válvula de alívio: "PSSH"
  float k = 1.0f - t / 0.45f;            // 0 -> 1
  int r = 1 + (int)(k * 3);
  tela.drawCircle(xFrente - 8, y - 1 - (int)(k * 4), r);
  if (r > 2) tela.drawCircle(xFrente - 4, y - 3 - (int)(k * 5), r - 1);
  tela.setFont(u8g2_font_4x6_tf);
  texto(xFrente + 1, y - (int)(k * 3), "PSSH");
}

void cenaCorrida(float dt) {
  atualizaCorrida(dt);
  if (cena != C_CORRIDA) return;

  float camera = eu.pos;
  desenhaFundo(camera);
  int xEu = 18;
  desenhaChegada(xEu + 30 + (int)((distancia - camera) * PIX_POR_M));

  // fumaça (atrás dos carros)
  for (auto& f : fumaca) if (f.vida > 0) {
    int x = xEu + (int)((f.x - camera) * PIX_POR_M);
    tela.drawCircle(x, (int)f.y, (int)f.r);
  }
  // rival na pista de cima
  if (temRival) {
    int xEle = xEu + (int)((ele.pos - camera) * PIX_POR_M);
    if (xEle > -34 && xEle < 130) {
      desenhaCarro(ele.spec, xEle, Y_CHAO_RIVAL, 1, ele.rodaAng);
      if (ele.nitroOn && ele.nitro > 0) tela.drawHLine(xEle - 3 - random(0, 4), Y_CHAO_RIVAL - 4, 4);
      if (ele.alivioT > 0) puffAlivio(xEle + 30, Y_CHAO_RIVAL - 6, ele.alivioT);
    } else if (xEle >= 130) {
      tela.drawTriangle(127, 18, 122, 15, 122, 21);   // seta: rival à frente
    }
  }
  desenhaCarro(eu.spec, xEu, Y_CHAO_EU, 1, eu.rodaAng);
  if (eu.nitroOn && eu.nitro > 0) {
    int l = 3 + random(0, 6);
    tela.drawHLine(xEu - l, Y_CHAO_EU - 4, l);
    tela.drawHLine(xEu - l / 2, Y_CHAO_EU - 5, l / 2);
  }
  if (eu.alivioT > 0) puffAlivio(xEu + 30, Y_CHAO_EU - 6, eu.alivioT);

  // barra de progresso no topo
  tela.setDrawColor(0);
  tela.drawBox(0, 0, 128, 7);
  tela.setDrawColor(1);
  tela.drawHLine(0, 3, 90);
  tela.drawVLine(90, 0, 7);
  int pe = (int)(90 * constrain(eu.pos / distancia, 0.0f, 1.0f));
  tela.drawBox(pe - 1, 1, 3, 5);
  if (temRival) {
    int pr = (int)(90 * constrain(ele.pos / distancia, 0.0f, 1.0f));
    tela.drawFrame(pr - 1, 1, 3, 5);
  }
  char b[24];
  tela.setFont(u8g2_font_5x7_tf);
  sprintf(b, "%.2f", fase == F_CORRENDO ? tempoCorrida : 0.0f);
  textoDir(127, 7, b);
  // semáforo por cima da barra (só aparece na largada)
  desenhaArvore(xEu + 34 + (int)((0 - camera) * PIX_POR_M));

  desenhaHUD(dt);

  // mensagens centrais
  tela.setFont(u8g2_font_7x13B_tf);
  const char* centro = nullptr;
  bool largada = false;
  if (fase == F_ALINHAR) { centro = "ACELERA R2"; largada = true; }
  else if (fase == F_LUZES) { centro = "X NO VERDE"; largada = true; }
  else if (fase == F_CORRENDO && !eu.largou) { centro = "SOLTA! X"; largada = true; }
  else if (msgT > 0) centro = msg;
  if (fase == F_FIM) centro = queimou ? "QUEIMOU!" : (venci ? "VITÓRIA!" : "PERDEU!");
  if (centro) {
    if (largada) tela.setFont(u8g2_font_6x10_tf);
    int w = tela.getUTF8Width(centro);
    int x = (128 - w) / 2;
    // nunca cobrir o semáforo: se ele estiver na tela, a mensagem vai para a direita dele
    int xArv = xEu + 34 + (int)((0 - camera) * PIX_POR_M);
    if (xArv > -6 && x - 3 < xArv + 6 && x + w + 3 > xArv - 6) x = xArv + 9;
    if (x + w > 126) x = 126 - w;
    tela.setDrawColor(0);
    tela.drawBox(x - 3, 12, w + 6, 13);
    tela.setDrawColor(1);
    tela.drawFrame(x - 3, 12, w + 6, 13);
    texto(x, 23, centro);
  }
  if (pausado) {
    tela.setDrawColor(0);
    tela.drawBox(24, 6, 80, 30);
    tela.setDrawColor(1);
    tela.drawFrame(24, 6, 80, 30);
    tela.setFont(u8g2_font_6x10_tf);
    textoCentro(17, "PAUSA");
    tela.setFont(u8g2_font_4x6_tf);
    textoCentro(26, "X continuar");
    textoCentro(33, "O desistir");
  }
}

// =====================================================================
//  RESULTADO
// =====================================================================
void cenaResultado() {
  if (apertou(B_X)) { iniciaCorrida(rivalEscolhido); return; }
  if (apertou(B_O)) { mudaCena(C_MENU_CORRIDA); sel = min((int)rivalLiberado + 1, rivalEscolhido + 1); return; }
  led(0, 60, 160);
  tela.setFont(u8g2_font_7x13B_tf);
  textoCentro(11, queimou ? "QUEIMOU A LARGADA" : (venci ? "VITÓRIA!" : "DERROTA"));
  tela.drawHLine(0, 13, 128);
  tela.setFont(u8g2_font_5x7_tf);
  char b[40], d[20];
  if (!queimou) {
    sprintf(b, "Seu tempo:  %6.3f s", eu.tempoFinal);
    texto(2, 22, b);
    if (temRival) {
      sprintf(b, "%-10s %6.3f s", RIVAIS[rivalEscolhido].nome, ele.tempoFinal);
      texto(2, 30, b);
    }
    sprintf(b, "Reação %.3f  Vel %d", reacaoEu < 0 ? 0 : reacaoEu, (int)(eu.velMax * 3.6f));
    texto(2, 38, b);
    sprintf(b, "Trocas perfeitas: %d", trocasPerfeitas);
    texto(2, 46, b);
  } else {
    texto(2, 26, "Você soltou antes do verde.");
    texto(2, 36, "Espere a luz de baixo!");
  }
  fmtDinheiro(d, premioGanho);
  sprintf(b, "Prêmio: +%s", d);
  tela.setFont(u8g2_font_6x10_tf);
  texto(2, 56, b);
  rodapeAjuda("X correr de novo   O voltar");
}

// =====================================================================
//  GARAGEM
// =====================================================================
void desenhaFichaCarro(int c, int y) {
  float cv, tq;
  picoDinamometro(&CARROS[c], pecas[c], psiAjuste[c], &cv, &tq);
  char b[40];
  tela.setFont(u8g2_font_5x7_tf);
  sprintf(b, "%dcv %dNm %dkg", (int)cv, (int)tq, (int)massaDe(&CARROS[c], pecas[c]));
  textoCentro(y, b);
}

void cenaGaragem() {
  int n = N_CARROS;
  if (apertouRep(B_ESQ)) { do sel = (sel + n - 1) % n; while (!(possuidos & (1 << sel))); }
  if (apertouRep(B_DIR) || apertouRep(B_BAIXO)) { do sel = (sel + 1) % n; while (!(possuidos & (1 << sel))); }
  if (apertouRep(B_CIMA)) { do sel = (sel + n - 1) % n; while (!(possuidos & (1 << sel))); }
  if (apertou(B_X)) { carroAtual = sel; salvar(); vibra(80, 0x60, 0); }
  if (apertou(B_O)) { mudaCena(C_TITULO); sel = 1; return; }

  cabecalho("GARAGEM");
  // piso
  tela.drawHLine(0, 47, 128);
  for (int x = 0; x < 128; x += 8) tela.drawPixel(x + ((millis() / 200) % 8), 49);
  desenhaCarro(&CARROS[sel], 32, 46, 2, 0);
  tela.setFont(u8g2_font_6x10_tf);
  textoCentro(20, CARROS[sel].nome);
  if (sel == carroAtual) { tela.setFont(u8g2_font_4x6_tf); texto(1, 18, "EM USO"); }
  desenhaFichaCarro(sel, 56);
  rodapeAjuda("<> trocar  X usar  O voltar");
}

// =====================================================================
//  CONCESSIONÁRIA
// =====================================================================
void cenaConcessionaria() {
  if (apertouRep(B_ESQ) || apertouRep(B_CIMA)) sel = (sel + N_CARROS - 1) % N_CARROS;
  if (apertouRep(B_DIR) || apertouRep(B_BAIXO)) sel = (sel + 1) % N_CARROS;
  if (apertou(B_O)) { mudaCena(C_TITULO); sel = 2; return; }
  bool tem = possuidos & (1 << sel);
  if (apertou(B_X) && !tem) {
    if (dinheiro >= CARROS[sel].preco) {
      dinheiro -= CARROS[sel].preco;
      possuidos |= 1 << sel;
      carroAtual = sel;
      salvar();
      vibra(300, 0xFF, 0x60);
      mensagem("COMPRADO!");
    } else {
      vibra(150, 0, 0xFF);
    }
  }
  cabecalho("CONCESSIONÁRIA");
  tela.drawHLine(0, 47, 128);
  // vitrine: pisca a luz do holofote
  tela.drawLine(10, 11, 30, 40);
  tela.drawLine(118, 11, 98, 40);
  desenhaCarro(&CARROS[sel], 32, 46, 2, 0);
  tela.setFont(u8g2_font_6x10_tf);
  textoCentro(20, CARROS[sel].nome);
  char b[24];
  tela.setFont(u8g2_font_5x7_tf);
  if (tem) strcpy(b, "NA GARAGEM");
  else fmtDinheiro(b, CARROS[sel].preco);
  tela.drawBox(0, 49, 128, 8);
  tela.setDrawColor(0);
  textoCentro(56, b);
  tela.setDrawColor(1);
  float cv, tq;
  picoDinamometro(&CARROS[sel], pecas[sel], psiAjuste[sel], &cv, &tq);
  sprintf(b, "%dcv %dkg %dM", (int)cv, (int)CARROS[sel].massa, CARROS[sel].marchas);
  tela.setFont(u8g2_font_4x6_tf);
  textoCentro(63, b);
}

// =====================================================================
//  PEÇAS
// =====================================================================
uint32_t precoPeca(int carro, int p, int nivelAtual) {
  uint32_t base = PRECO_PECA[p];
  return (uint32_t)(base * (nivelAtual + 1) * (nivelAtual + 1) * (1.0f + carro * 0.75f));
}

void cenaPecas() {
  uint8_t* up = pecas[carroAtual];
  if (apertouRep(B_CIMA)) sel = (sel + N_PECAS - 1) % N_PECAS;
  if (apertouRep(B_BAIXO)) sel = (sel + 1) % N_PECAS;
  if (apertou(B_O)) { mudaCena(C_TITULO); sel = 3; return; }
  if (apertou(B_X)) {
    if (up[sel] < NIVEL_MAX) {
      uint32_t p = precoPeca(carroAtual, sel, up[sel]);
      if (dinheiro >= p) {
        dinheiro -= p; up[sel]++; salvar();
        vibra(200, 0x80, 0x40);
      } else vibra(150, 0, 0xFF);
    }
  }
  if (apertou(B_QUAD) && up[sel] > 0) {   // vender um nível pela metade
    up[sel]--;
    dinheiro += precoPeca(carroAtual, sel, up[sel]) / 2;
    salvar();
  }
  char titulo[32];
  sprintf(titulo, "PEÇAS %s", CARROS[carroAtual].nome);
  cabecalho(titulo);
  tela.setFont(u8g2_font_5x7_tf);
  int primeiro = constrain(sel - 2, 0, N_PECAS - 5);
  for (int i = primeiro; i < primeiro + 5; i++) {
    int y = 19 + (i - primeiro) * 8;
    if (i == sel) { tela.drawBox(0, y - 7, 128, 8); tela.setDrawColor(0); }
    texto(2, y, NOME_PECA[i]);
    for (int k = 0; k < NIVEL_MAX; k++) {
      if (k < up[i]) tela.drawBox(48 + k * 5, y - 5, 4, 4);
      else tela.drawFrame(48 + k * 5, y - 5, 4, 4);
    }
    char b[20];
    if (up[i] >= NIVEL_MAX) strcpy(b, "MÁX");
    else fmtDinheiro(b, precoPeca(carroAtual, i, up[i]));
    textoDir(126, y, b);
    tela.setDrawColor(1);
  }
  tela.setFont(u8g2_font_4x6_tf);
  // efeito da peça e ganho
  char b[48];
  float cv0, tq0, cv1, tq1;
  picoDinamometro(&CARROS[carroAtual], up, psiAjuste[carroAtual], &cv0, &tq0);
  if (up[sel] < NIVEL_MAX && sel <= P_ESCAPE) {
    uint8_t tmp[N_PECAS];
    memcpy(tmp, up, sizeof(tmp));
    tmp[sel]++;
    picoDinamometro(&CARROS[carroAtual], tmp, psiAjuste[carroAtual], &cv1, &tq1);
    if (sel == P_TURBO)
      sprintf(b, "%s %dpsi: %dcv->%dcv", TURBO_NOME[up[sel] + 1], (int)TURBO_PSI[up[sel] + 1], (int)cv0, (int)cv1);
    else
      sprintf(b, "%s  %dcv -> %dcv", DESC_PECA[sel], (int)cv0, (int)cv1);
  } else {
    sprintf(b, "%s  (%dcv)", DESC_PECA[sel], (int)cv0);
  }
  texto(1, 57, b);
  textoCentro(63, "X comprar  [] vender  O voltar");
}

// =====================================================================
//  DINAMÔMETRO
// =====================================================================
bool dinoRodando = false;
float dinoRpm = 0, dinoCvMax = 0, dinoTqMax = 0, dinoBoost = 0, dinoVis = 0, dinoPsiVis = -8;
int8_t dinoCv[96], dinoTq[96];

void cenaDino(float dt) {
  const CarSpec* s = &CARROS[carroAtual];
  uint8_t* up = pecas[carroAtual];
  uint8_t& pct = psiAjuste[carroAtual];
  float corte = corteDe(s, up);
  float cvRef, tqRef;
  picoDinamometro(s, up, pct, &cvRef, &tqRef);
  if (apertou(B_O)) { dinoRodando = false; salvar(); mudaCena(C_TITULO); sel = 4; return; }
  // ajuste da pressão do turbo (50% a 100% da turbina)
  if (up[P_TURBO] && !dinoRodando) {
    if (apertouRep(B_ESQ) && pct > 50) pct -= 5;
    if (apertouRep(B_DIR) && pct < 100) pct += 5;
  }
  if (apertou(B_X) && !dinoRodando) {
    dinoRodando = true; dinoRpm = 1500; dinoBoost = 0; dinoCvMax = dinoTqMax = 0;
    memset(dinoCv, -1, sizeof(dinoCv)); memset(dinoTq, -1, sizeof(dinoTq));
    salvar();
  }
  bool alivio = false;
  if (dinoRodando) {
    dinoRpm += dt * (corte - 1500) / 4.0f;       // varredura de 4 s em 4ª marcha
    atualizaTurbo(s, up, pct, dinoRpm, 1.0f, dinoBoost, dt);
    float tq = torqueEm(s, up, dinoRpm, dinoBoost), cv = cvDe(tq, dinoRpm);
    dinoCvMax = max(dinoCvMax, cv);
    dinoTqMax = max(dinoTqMax, tq);
    int i = constrain((int)((dinoRpm - 1000) / (corte - 1000) * 95), 0, 95);
    float escala = max(cvRef, tqRef) * 1.1f;
    dinoCv[i] = (int8_t)constrain(cv / escala * 32, 0.0f, 33.0f);
    dinoTq[i] = (int8_t)constrain(tq / escala * 32, 0.0f, 33.0f);
    float f = dinoRpm / corte;
    led(f * 255, (1 - f) * 200, 0);
    vibra(60, (uint8_t)(f * 120), 0);
    if (dinoRpm >= corte) {
      dinoRpm = corte; dinoRodando = false;
      if (dinoBoost > 5) { alivio = true; vibra(80, 0x70, 0); }
      dinoBoost = 0;
    }
  } else led(0, 60, 160);
  static float alivioT = 0;
  if (alivio) alivioT = 0.45f;
  if (alivioT > 0) alivioT -= dt;
  float rpmAlvo = dinoRodando ? dinoRpm : RPM_LENTA;
  dinoVis += (rpmAlvo - dinoVis) * min(1.0f, dt * (dinoRodando ? 16.0f : 4.0f));
  float psiAlvo = dinoRodando ? dinoBoost : -8.0f;
  dinoPsiVis += (psiAlvo - dinoPsiVis) * min(1.0f, dt * 10.0f);

  cabecalho("DINAMÔMETRO");
  // carro nos rolos, à esquerda
  float ang = dinoRodando ? millis() / 20.0f : 0;
  desenhaCarro(s, -2, 31, 1, ang);
  tela.drawHLine(0, 32, 31);
  if (dinoRodando && random(0, 2)) tela.drawHLine(-2, 27, random(1, 4));
  if (alivioT > 0) puffAlivio(22, 25, alivioT);
  // mostrador: turbo (se tiver) ou conta-giros
  if (up[P_TURBO]) manometroTurbo(14, 50, 12, dinoPsiVis, psiMaximo(up, pct));
  else contaGiros(14, 50, 12, dinoVis, corte);
  // gráfico
  int gx = 31, gy = 46;
  tela.drawVLine(gx, 12, 35);
  tela.drawHLine(gx, gy, 97);
  for (int i = 0; i < 96; i++) {
    if (dinoCv[i] >= 0) tela.drawPixel(gx + 1 + i, gy - dinoCv[i]);
    if (dinoTq[i] >= 0 && i % 2 == 0) tela.drawPixel(gx + 1 + i, gy - dinoTq[i]);
  }
  tela.setFont(u8g2_font_4x6_tf);
  texto(gx + 3, 18, "-- CV   .. TORQUE");
  char b[48];
  sprintf(b, "%d rpm", (int)dinoVis);
  textoDir(127, 18, b);
  tela.setFont(u8g2_font_5x7_tf);
  sprintf(b, "PICO %dcv %dNm", (int)dinoCvMax, (int)dinoTqMax);
  texto(gx + 2, 55, b);
  if (dinoRodando) rodapeAjuda("medindo...");
  else if (up[P_TURBO]) {
    sprintf(b, "<> pressão %d/%dpsi   X medir", (int)(psiMaximo(up, pct) + 0.5f), (int)TURBO_PSI[up[P_TURBO]]);
    rodapeAjuda(b);
  }
  else rodapeAjuda("X medir   O voltar");
}

// =====================================================================
//  OPÇÕES
// =====================================================================
uint32_t segurandoDesde = 0;

void cenaOpcoes() {
  const int n = 3;
  if (apertouRep(B_CIMA)) sel = (sel + n - 1) % n;
  if (apertouRep(B_BAIXO)) sel = (sel + 1) % n;
  if (apertou(B_O)) { mudaCena(C_TITULO); sel = 5; return; }
  bool segura = bAgora[B_X] || digitalRead(PIN_OK) == LOW;
  if (sel == 0 && apertou(B_X)) { BP32.forgetBluetoothKeys(); mensagem("ESQUECIDOS"); msgT = 1.5f; }
  if (sel == 1) {
    if (segura) { if (!segurandoDesde) segurandoDesde = millis(); }
    else segurandoDesde = 0;
    if (segurandoDesde && millis() - segurandoDesde > 2000) {
      segurandoDesde = 0;
      apagarProgresso();
      mensagem("APAGADO");
      msgT = 1.5f;
      vibra(400, 0, 0xFF);
    }
  }
  if (msgT > 0) msgT -= 0.02f;

  cabecalho("OPÇÕES");
  tela.setFont(u8g2_font_5x7_tf);
  const char* itens[n] = {"Esquecer controles", "Apagar progresso (segure X)", "Estatísticas"};
  for (int i = 0; i < n; i++) {
    int y = 21 + i * 9;
    if (i == sel) { tela.drawBox(0, y - 7, 128, 9); tela.setDrawColor(0); }
    texto(2, y, itens[i]);
    tela.setDrawColor(1);
  }
  char b[40];
  tela.setFont(u8g2_font_4x6_tf);
  if (sel == 1 && segurandoDesde) {
    int w = (int)(124 * min(1.0f, (millis() - segurandoDesde) / 2000.0f));
    tela.drawFrame(1, 48, 126, 5);
    tela.drawBox(2, 49, w, 3);
  } else if (sel == 2) {
    int carros = 0;
    for (int i = 0; i < N_CARROS; i++) if (possuidos & (1 << i)) carros++;
    sprintf(b, "Vitórias %lu  Carros %d/%d  Rival %d/%d", (unsigned long)vitorias, carros, N_CARROS,
            rivalLiberado + 1, N_RIVAIS);
    texto(1, 52, b);
  } else if (sel == 0) {
    texto(1, 52, "Depois: segure SHARE+PS no DS4");
  }
  if (msgT > 0) { tela.setFont(u8g2_font_6x10_tf); textoCentro(46, msg); }
  rodapeAjuda("X escolher   O voltar");
}

// =====================================================================
//  SETUP / LOOP
// =====================================================================
void setup() {
  Serial.begin(115200);
  pinMode(PIN_SOBE, INPUT_PULLUP);
  pinMode(PIN_DESCE, INPUT_PULLUP);
  pinMode(PIN_OK, INPUT_PULLUP);
  Wire.begin(5, 4);
  Wire.setClock(800000);
  tela.begin();
  tela.setBusClock(800000);
  tela.enableUTF8Print();
  randomSeed(esp_random());

  tela.clearBuffer();
  tela.setFont(u8g2_font_logisoso16_tr);
  textoCentro(30, "RACHA");
  tela.setFont(u8g2_font_5x7_tf);
  textoCentro(44, "8-BIT");
  tela.sendBuffer();

  carregar();
  BP32.setup(&aoConectar, &aoDesconectar);
  BP32.enableVirtualDevice(false);
  BP32.enableNewBluetoothConnections(true);

  const uint8_t* a = BP32.localBdAddress();
  Serial.printf("RACHA 8-BIT  BT %02X:%02X:%02X:%02X:%02X:%02X\n", a[0], a[1], a[2], a[3], a[4], a[5]);
  delay(600);
  mudaCena(C_TITULO);
}

uint32_t ultimoQuadro = 0;

void loop() {
  uint32_t agora = millis();
  float dt = (agora - ultimoQuadro) / 1000.0f;
  if (dt > 0.05f) dt = 0.05f;
  ultimoQuadro = agora;
  tempoGlobal += dt;

  lerEntrada();
  tela.clearBuffer();
  tela.setDrawColor(1);
  switch (cena) {
    case C_TITULO:         cenaTitulo(); break;
    case C_MENU_CORRIDA:   cenaMenuCorrida(); break;
    case C_CORRIDA:        cenaCorrida(dt); break;
    case C_RESULTADO:      cenaResultado(); break;
    case C_GARAGEM:        cenaGaragem(); break;
    case C_CONCESSIONARIA: cenaConcessionaria(); break;
    case C_PECAS:          cenaPecas(); break;
    case C_DINO:           cenaDino(dt); break;
    case C_OPCOES:         cenaOpcoes(); break;
  }
  // mensagem curta global (ex.: COMPRADO!) fora da corrida
  if (cena == C_CONCESSIONARIA && msgT > 0) {
    msgT -= dt;
    tela.setFont(u8g2_font_7x13B_tf);
    int w = tela.getUTF8Width(msg);
    tela.setDrawColor(0); tela.drawBox(64 - w / 2 - 3, 24, w + 6, 14);
    tela.setDrawColor(1); tela.drawFrame(64 - w / 2 - 3, 24, w + 6, 14);
    textoCentro(35, msg);
  }
  tela.sendBuffer();

  // limita a ~60 quadros por segundo e dá tempo ao Bluetooth
  uint32_t gasto = millis() - agora;
  if (gasto < 16) delay(16 - gasto);
  else delay(1);
}
