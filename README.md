# Chord & Scale Library

> **Aviso de Transparência:** Este é um **projeto pessoal desenvolvido com auxílio de Inteligência Artificial** com o objetivo de **aprendizado, experimentação técnica e estudo musical**. Não possui fins comerciais.

[![Demo Online](https://img.shields.io/badge/Demo-Vercel-000000?style=flat-square&logo=vercel)](https://chord-scale-library.vercel.app)
[![Stack](https://img.shields.io/badge/Stack-HTML5%20%7C%20CSS3%20%7C%20Vanilla%20JS-f59e0b?style=flat-square)]()
[![PWA](https://img.shields.io/badge/PWA-Instal%C3%A1vel%20%26%20Offline-10b981?style=flat-square)]()
[![Web Audio API](https://img.shields.io/badge/%C3%81udio-Web%20Audio%20API-38bdf8?style=flat-square)]()

**Chord & Scale Library** é um estúdio musical web completo em **HTML5, CSS3 e JavaScript puro (ES Modules, zero frameworks e zero dependências de runtime)** projetado para estudo de teoria aplicada, visualização no braço, composição, tablaturas interativas e improvisação em violão e guitarra (6 e 7 cordas).

Acesse a versão publicada: **https://chord-scale-library.vercel.app**

---

## Objetivo do Projeto

O objetivo principal do **Chord & Scale Library** é oferecer um **ambiente único, rápido, acessível e 100% offline-first** que conecta teoria musical, percepção auditiva e prática direta no braço do instrumento — eliminando a necessidade de alternar entre vários sites para consultar acordes, visualizar escalas/modos, criar progressões, escrever tablaturas, afinar o instrumento ou praticar improvisação sobre backing tracks.

Ao mesmo tempo, o projeto serve como laboratório técnico para explorar os limites da plataforma web nativa (ES Modules, SVG dinâmico, Web Audio API com modelagem física, DSP de autocorrelação para afinador, LocalStorage com validação de schema, acessibilidade WCAG AA, CSP estrita e PWA instalável).

---

## Os 11 Módulos Principais

### 1. Biblioteca de Acordes
- Motor algorítmico que gera **milhares de posições jogáveis** em todo o braço (incluindo power chords, voicings abertos, pestanas e afinação de 7 cordas), recalculadas dinamicamente para cada afinação.
- **30 tipos de acordes**: Tríades (`Maj`, `m`, `5`, `dim`, `aug`), Tétrades (`7`, `maj7`, `m7`, `m(maj7)`, `m7b5`, `dim7`), Suspensos (`sus2`, `sus4`, `7sus4`), Sextas & Add (`6`, `m6`, `add9`, `m(add9)`, `6/9`), Extensões (`9`, `maj9`, `m9`, `11`, `m11`, `13`) e Alterados (`7#5`, `7b5`, `7b9`, `7#9`, `maj7#11`).
- **Visualizações por acorde**:
  - Diagrama vertical tradicional (SVG)
  - Diagrama horizontal (SVG)
  - Tablatura alinhada (inclusive para casas de 2 dígitos)
  - Tabela completa de digitação (corda, casa, nota, intervalo e dedo recomendado)
  - Galeria interativa com todos os shapes (Aberto, Pestana, Sistema CAGED e Inversões harmônicas)
- **Filtros avançados**: Dificuldade, número de dedos, com/sem pestana, região do braço (`0–4`, `5–9`, `10–15`, `16+`), sistema CAGED e inversão, além de busca instantânea por tipo sem perda de foco.
- **Modo Palco horizontal**, **IA Musical** integrada (escalas recomendadas e substituições harmônicas) e exportação em **PNG** e **PDF**.

### 2. Visualizador do Braço (24 Casas)
- Braço completo e interativo em SVG para **6 ou 7 cordas** e **24 casas**, com trastes metálicos, marcações (inlays), coluna dedicada para cordas soltas e navegação por teclado.
- **Modos de exibição**: Notas, Intervalos, Graus, Somente Tônicas e Apenas Selecionadas.
- **Zoom flexível**: Braço inteiro (`0–24`), Regiões rápidas (`0–5`, `0–12`, `5–12`, `9–16`, `12–24`) e **Janela Móvel** deslizante com atualização fluida in-place.
- **Identificador Reverso de Acordes & Escalas**: clique diretamente nas casas do braço para identificar acordes (incluindo inversões) e escalas compatíveis, ou ouvir as notas selecionadas na cadência atual.
- **Heatmap do Braço** (mapa de calor das regiões mais estudadas com opção de reset protegido por confirmação) e sobreposição do **Sistema CAGED**.

### 3. Construtor de Escalas
- **23 escalas** organizadas por categoria: Diatônicas, Menores (Natural, Harmônica, Melódica), Pentatônicas & Blues, Modos Gregos, Jazz & Simétricas (Bebop, Cromática, Whole Tone, Diminuta S-T / T-S, Alterada / Super Lócria) e Exóticas (Frígia Dominante, Lídia Dominante).
- Exibição automática de notas, fórmula, passos (Tom/Semitom) e intervalos coloridos com grafia enarmônica adequada.
- **Sistemas de digitação**: Braço inteiro, 5 boxes do **Sistema CAGED**, Shapes por região e padrões de **2, 3 e 4 notas por corda (2NPS / 3NPS / 4NPS)** contínuos sem pular notas da escala.
- Reprodução melódica com destaque sincronizado no braço, controle de BPM, cadências melódicas e loop.

### 4. Explorador de Modos
- Suporte a três escalas mãe: **Escala Maior (Diatônica)**, **Menor Melódica** e **Menor Harmônica**.
- Visualização **lado a lado dos 7 modos** (Jônio, Dórico, Frígio, Lídio, Mixolídio, Eólio, Lócrio e derivados menores, incluindo alterações como `b4` em Super/Ultra Lócrio).
- Alternância entre modos **Paralelos** (mesma tônica) e **Relativos** (mesma armadura da escala mãe), destacando exatamente notas e intervalos alterados + medidor de brilho harmônico.

### 5. Arpejos & Ligações
- **8 arpejos** (`Maj7`, `m7`, `7`, `dim7`, `aug`, `m7b5`, Tríade Maior e Tríade Menor) com visualização no braço completo, diagramas de referência e shapes CAGED.
- **Ligação entre shapes**: curvas visuais conectando notas pivô e slides entre regiões adjacentes do braço.

### 6. Comparador Musical
- Compare **Escala vs Escala**, **Escala vs Arpejo** ou **Acorde vs Escala**.
- Destaque cromático no braço e em cards analíticos para **Notas em Comum**, **Exclusivas de A**, **Exclusivas de B** e percentual de compatibilidade (overlap).

### 7. Progressões Harmônicas, Roda de Acordes & IA Musical
- **14 progressões** em **7 gêneros**: **Pop, Rock, Blues, Jazz, Metal, Funk e Fusion** (`I-IV-V`, `ii-V-I`, `iiø7-V7b9-i`, `I-V-vi-IV`, Blues 12 compassos, Frígio Metal, Dórico Funk, Lídio Fusion, Neo-Soul etc.).
- **Roda de Acordes (Circle of Fifths) interativa** sempre visível com seleção de tons **Maiores e Menores** (incluindo destaque do setor menor interno como `Am`), acessível por teclado e exportável em PNG.
- **Customização individual de shapes** por acorde (`< Shape X/Y >`) com recálculo imediato de **Voice Leading** (condução de vozes, notas comuns e índice de fluidez).
- **Editor de cadência por acorde** (2 a 16 passos, presets, replicação para toda a progressão e BPM sincronizado).
- **IA Musical**: sugere escalas para improvisação, arpejos/superposições por acorde e substituições harmônicas (SubV7/trítono, relativos, dominantes secundárias, diminutos, aumentados, suspensos e empréstimo modal).
- **Modo Palco horizontal** em tela cheia e envio direto para o Compositor preservando duração e escala.

### 8. Treinador Interativo (Quiz)
- Quatro modalidades de treino auditivo e visual (+ Modo Misto):
  - *Qual é esta nota?*
  - *Qual é este acorde?*
  - *Qual é esta escala?*
  - *Qual é este intervalo?*
- Painel com acertos, erros, precisão (%), sequência (*streak*), cronômetro em tempo real e **histórico de sessões** salvo localmente (com limpeza protegida por modal de confirmação).

### 9. Favoritos
- Salve **Acordes**, **Escalas**, **Progressões** e **Shapes específicos** (incluindo afinação de origem e posições exatas de casas) localmente via `localStorage`, com audição direta e atalho para reabrir no módulo e shape exatos.

### 10. Compositor de Músicas & Editor Interativo de Tablaturas (TAB)
- Monte músicas completas divididas por sessões (**Verso, Pré-Refrão, Refrão, Solo, Ponte, Intro e Outro**) com contador de **repetições por sessão (`1×` a `16×`)**.
- Combine **Acordes** (com diagrama completo, seletor individual de shape e editor de batida variável de 2 a 16 passos) e **Tablaturas / Riffs (TAB)** na mesma linha do tempo.
- **Botão "Salvar Música"**: salva explicitamente título, tom, anotações, repetições, BPM atual e batidas customizadas no `localStorage`, com indicador visual de status (*Salvo às HH:MM* / *Alterações pendentes*) e alerta amigável caso o armazenamento falhe.
- **Editor Interativo de Tablaturas (TAB)**:
  - Digitação direta por célula (`0–24`, `x`), suporte automático a **6 e 7 cordas / afinações alternativas** e navegação por setas.
  - Técnicas completas de guitarra: **Hammer-on (`h`)**, **Pull-off (`p`)**, **Tapping (`t`)**, **Palm Mute (`PM`)**, **Slides (`/` e `\`)**, **Bends e Releases (`7b9`, `9(11)`, `11(9)`)**, **Vibrato (`~`, `~~`)**, **Harmônicos naturais/artificiais (`<12>`, `[7]`)**, **Ghost notes (`(7)`)** e **Trill (`7tr9`)**.
  - **Gravador de Duração & Intervalo (`Ctrl` + clique/segurar)** com captura em tempo real da duração de cada passo e pausa entre notas, além de controle independente de abafamento (*Mesma corda*, *Qualquer nota*, *Livre*).
  - **Copiar, Cortar e Colar** acordes/tabs entre sessões e trechos inteiros de passos dentro de tablaturas.
  - **Box ASCII ao vivo** bidirecional (cole tablaturas ASCII externas com barras `|` e marcação `PM` para importar automaticamente ou copie o ASCII formatado).
  - Reordenação via **Drag-and-Drop** (inclusive para sessões vazias) e botões acessíveis `←` / `→`.
- **Destaque sincronizado em tempo real** (acorde/tab ativo, pulso `1 2 3 4` e varredura nota a nota na tablatura), **Modo Palco horizontal** e exportação completa em **PDF**.

### 11. Jam Mode — Estúdio de Improvisação em Tempo Real
- **Banda completa sincronizada** em loop: **Guitarra Base** (qualquer levada), **Baixo automático** (tônica/quinta) e **Bateria** (6 estilos) com mixer individual liga/desliga.
- Use como base qualquer uma das **14 progressões prontas** (em qualquer tom) ou **suas próprias músicas do Compositor**.
- **Braço sincronizado ao vivo em 4 modos de guia**:
  1. *Escala + Notas-Alvo*: destaca em tempo real a tônica e as notas-alvo (3ª, 5ª, 7ª) de cada acorde dentro da escala escolhida.
  2. *IA por Acorde*: seleciona automaticamente a melhor escala para cada acorde da progressão ao vivo.
  3. *Só Arpejo*: foco puro nas notas do arpejo do acorde atual.
  4. *Escala Fixa*: visualização clássica da escala fixa do tom.
- **Trava de região / Box CAGED**, **Teleprompter Agora / Próximo**, **Dica de Fraseado (Guide-Tone Coach)** indicando notas pivô e resoluções suaves, **Contagem 1–4 (Count-In)**, **Speed Trainer** (aceleração automática por voltas) e **Modo Tela Cheia**.

---

## Estúdio Integrado, Áudio, Acessibilidade & Segurança

- **Sintetizador Multi-Engine (Web Audio API — 100% offline)** com **18 timbres** em 3 grupos:
  - *Acústicos & Orgânicos (Modelagem Física Karplus-Strong)*: Violão Nylon, Violão Aço, Violão 12 Cordas, Guitarra Clean (Strat), Jazz Hollowbody, Blues Crunch (Valvulado), Rock/Metal High-Gain e Baixo Elétrico (Finger).
  - *Modulados & Especiais*: Clean Chorus Ambient, Vintage Surf Tremolo e Harpa/Koto Acústico.
  - *Digitais & Sintetizadores*: Rhodes/Piano Elétrico FM, Synth Pad Analógico, Synth Pluck (EDM), FM Crystal Bell (DX7), Órgão Hammond B3, Lo-Fi Tape Keys e 8-Bit Chiptune.
- **Humanização de Tempo**: micro-variações orgânicas de timing e dinâmica para playback menos mecânico.
- **Estúdio de Ritmo (Studio Dock)**:
  - Metrônomo de alta precisão com **9 métricas/subdivisões** (`4/4`, colcheias, semicolcheias, tercinas/shuffle, `3/4`, `2/4`, `6/8`, `5/4`, `7/8`), **Tap Tempo** e LEDs visuais sincronizados.
  - **Drum Machine de 16 passos** editável (Bumbo, Caixa, Chimbal e Ride) com **6 presets** (Rock, Blues, Funk, Jazz, Metal e Pop).
- **Afinador Cromático (Microfone + Tons de Referência)**:
  - DSP por autocorrelação com remoção de DC offset e suporte desde a 7ª corda grave (`B1 = 61.74 Hz`) até notas agudas, exibindo frequência em **Hz**, medidor de cents, nível de entrada e instrução clara (**Apertar**, **Afrouxar** ou **Corda Afinada!**).
  - Modo automático ou seleção manual de corda sem reiniciar o microfone, com seletor de afinação integrado.
- **7 Afinações**: Standard (`EADGBE`), Drop D (`DADGBE`), Drop C (`CGCFAD`), `DADGAD`, Open G (`DGDGBD`), Open D (`DADF#AD`) e **7 Cordas Standard** (`BEADGBE`).
- **Modo Canhoto (Left-Handed)**: espelha instantaneamente o braço de 24 casas e todos os diagramas.
- **Busca Global Unificada (`Ctrl + K`)**: encontra acordes (com suporte a `°`, `ø`, `Δ`, `-`, `#`, `b`), escalas, arpejos, progressões, favoritos e módulos.
- **Modais Customizados Acessíveis (`DialogModal`)**: todos os diálogos de alerta e confirmação usam modal próprio estilizado (zero `alert`/`confirm` nativos do navegador), com *focus trap*, fechamento por `Escape` e restauração de foco.
- **Dark Mode & Light Mode (WCAG AA)**: contraste validado para leitura confortável em ambos os temas + suporte a `prefers-reduced-motion`.
- **Exportação & Compartilhamento**: exportação de diagramas em **PNG** de alta resolução, folhas de estudo/cifras/tablaturas em **PDF** (com fallback via iframe se popups estiverem bloqueados) e **compartilhamento por link** com estado validado na URL.
- **Segurança & PWA**: Content Security Policy (CSP) estrita no `vercel.json`, sanitização centralizada contra XSS (`sanitize.js`), validação de schema no `localStorage`, Service Worker *Network-First* com cache offline completo e ícones PWA (`192px`, `512px`, `maskable` e SVG).

---

## Atalhos de Teclado

| Atalho | Ação |
| :--- | :--- |
| `Ctrl + K` / `Cmd + K` | Abrir Busca Global Unificada |
| `Escape` | Fechar modal ativo, Modo Palco, Studio Dock ou menu mobile |
| `Tab` / `Shift + Tab` | Navegação por foco com *focus trap* em modais e Modo Palco |
| `Enter` / `Espaço` | Acionar notas no braço, setores na Roda de Acordes e cards interativos |
| `Setas` (Editor TAB) | Navegar entre cordas e passos na grade de tablatura |
| `Ctrl` + Clique/Segurar (Editor TAB) | Gravar duração da nota e intervalo (gap) entre passos em tempo real |

---

## Arquitetura do Projeto

```text
chord-scale-library/
├── index.html                  # Shell semântico, skip-link, sidebar, topbar, mobile nav e Studio Dock
├── manifest.json               # Manifesto PWA (ícones PNG any/maskable + SVG)
├── sw.js                       # Service Worker (Network-First same-origin + fallback offline)
├── vercel.json                 # Headers de segurança (CSP, X-Frame-Options, Permissions-Policy) e PWA
├── icons/
│   ├── icon.svg                # Ícone vetorial
│   ├── icon-192.png            # Ícone PWA 192x192
│   ├── icon-512.png            # Ícone PWA 512x512
│   └── icon-maskable-512.png   # Ícone PWA maskable 512x512
├── css/
│   ├── variables.css           # Tokens de design Dark & Light (WCAG AA), [hidden] e reduced-motion
│   ├── layout.css              # Shell responsivo, hierarquia de z-index, mobile nav e Studio Dock
│   ├── components.css          # Botões, modais (Busca, Afinador, DialogModal), levada e diagramas
│   └── modules.css             # Layouts dos 11 módulos, Modo Palco e Editor de Tablaturas
├── data/
│   ├── music-theory.json       # Notas, intervalos, 7 afinações, CAGED e Circle of Fifths
│   ├── chords.json             # 30 fórmulas de acordes e templates CAGED
│   ├── scales.json             # 23 escalas, sistemas modais e 8 arpejos
│   └── progressions.json       # 14 progressões em 7 gêneros musicais
└── js/
    ├── app.js                  # Controlador principal, rotas seguras, ciclo de vida, PWA e Studio Dock
    ├── core/
    │   ├── sanitize.js         # Escape XSS, validação de inteiros/PCs, nomes de arquivo e A11y de modais
    │   ├── theory.js           # Motor base de teoria musical, enarmonia e transposições
    │   ├── chordEngine.js      # Gerador algorítmico de voicings (6/7 cordas) + Reverse Chord Finder
    │   ├── scaleEngine.js      # Escalas, CAGED, 2/3/4 NPS, Modos, Arpejos e Reverse Scale Finder
    │   ├── harmonyAI.js        # IA Musical (escalas, arpejos, substituições e Voice Leading)
    │   └── storage.js          # Persistência validada em localStorage (Favoritos, Quiz, Músicas, Heatmap)
    ├── audio/
    │   ├── audioEngine.js      # Sintetizador multi-engine (18 timbres), cadências e engine de TAB
    │   └── rhythmEngine.js     # Metrônomo (9 métricas) e Drum Machine de 16 passos (6 presets)
    ├── ui/
    │   ├── icons.js            # Biblioteca própria de ícones SVG (100% offline)
    │   ├── dialogModal.js      # Modal acessível de alerta, confirmação e prompt (substitui alert/confirm)
    │   ├── fretboard.js        # Renderizador SVG interativo do braço de 24 casas (destro/canhoto)
    │   ├── chordDiagram.js     # Diagramas verticais, horizontais, tablatura e tabela de digitação
    │   ├── circleOfFifths.js   # Roda de Acordes interativa em SVG (Maior/Menor)
    │   ├── playbackBar.js      # Controle reutilizável de BPM, cadência, humanização e strip visual
    │   ├── strummingEditor.js  # Editor de batidas variáveis (2–16 passos) por acorde
    │   ├── tabEditor.js        # Editor/parser completo de tablaturas interativas e ASCII
    │   ├── globalSearch.js     # Modal de busca global (Ctrl+K)
    │   ├── tunerModal.js       # Afinador cromático DSP com microfone e tons de referência
    │   └── exportTools.js      # Exportação PNG (Canvas 2x), PDF seguro e compartilhamento via URL
    └── modules/
        ├── modChords.js        # Módulo 1 — Biblioteca de Acordes
        ├── modFretboard.js     # Módulo 2 — Visualizador do Braço
        ├── modScales.js        # Módulo 3 — Construtor de Escalas
        ├── modModes.js         # Módulo 4 — Explorador de Modos
        ├── modArpeggios.js     # Módulo 5 — Arpejos & Ligações
        ├── modComparator.js    # Módulo 6 — Comparador Musical
        ├── modProgressions.js  # Módulo 7 — Progressões Harmônicas & IA
        ├── modTrainer.js       # Módulo 8 — Treinador Interativo (Quiz)
        ├── modFavorites.js     # Módulo 9 — Favoritos
        ├── modComposer.js      # Módulo 10 — Compositor de Músicas & TAB
        └── modJam.js           # Módulo 11 — Jam Mode (Improvisação ao Vivo)
```

---

## Como Executar Localmente

Como o projeto utiliza **ES Modules** e carrega arquivos `.json` via `fetch`, sirva a pasta raiz com qualquer servidor HTTP estático:

```bash
# Clonar o repositório
git clone https://github.com/MatheusCamargoGinebro/chord-scale-library.git
cd chord-scale-library

# Opção 1: Node.js
npx serve .

# Opção 2: Python 3
python -m http.server 8080
```

Abra `http://localhost:8080` (ou a porta indicada no terminal) no navegador.

> **Nota sobre o Afinador:** o acesso ao microfone via Web Audio API requer contexto seguro (`https://` ou `http://localhost`).

---

## Deploy

O projeto é 100% estático (sem etapa de build) e está publicado na **Vercel** com deploy contínuo na branch `main`:

- **Produção:** https://chord-scale-library.vercel.app

---

## Finalidade & Licença

Projeto pessoal de código aberto criado com auxílio de Inteligência Artificial exclusivamente para **estudo, aprendizado e experimentação pessoal**. Sinta-se livre para explorar, estudar o código ou adaptar para seus próprios estudos musicais.
