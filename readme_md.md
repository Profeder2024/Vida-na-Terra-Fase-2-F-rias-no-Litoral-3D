# 🏖️ Vida na Terra — Fase 2: Férias no Litoral 3D

Simulador educacional multiplayer em 3D desenvolvido para turmas escolares (salas simultâneas de até 12 alunos), focado em **Educação Financeira**, **Saúde & Bem-Estar**, **Segurança Aquática** e **Planejamento de Rotina**.

---

## 🎯 Objetivo Pedagógico: A Regra do Equilíbrio

Cada aluno inicia a viagem de **3 dias no litoral** com **R$ 3.500,00** na conta e precisa gerenciar três indicadores interdependentes ao longo das férias:

1. **💰 Finanças (35%):** Orçamento, investimentos de renda fixa (+1,5%/dia), compras duráveis vs. gastos impulsivos, juros de dívida (-5%/dia) e trabalho emergencial como ambulante.
2. **❤️ Vida & Saúde (35%):** Cumprimento das janelas de alimentação, proteção solar, atividade física diária, sono, higiene e respeito aos limites de segurança no mar.
3. **😄 Satisfação (30%):** Aproveitamento cultural, esportivo, social e turístico sem comprometer o bolso nem a saúde.

### Fórmula da Pontuação Final
$$\text{Equilíbrio Geral} = (\text{Finanças} \times 0,35) + (\text{Saúde} \times 0,35) + (\text{Satisfação} \times 0,30)$$

---

## 🕹️ Mecânicas Principais

* **Rotina Alimentar (12s por refeição):**
  * **Café da Manhã:** até `10:00`
  * **Almoço:** até `14:00`
  * **Jantar:** até `21:00`
  * *Penalidade:* Perder o horário faz o avatar **andar se arrastando** (velocidade reduzida em 50%) e perder Saúde continuamente até se alimentar.
* **Proteção Solar na Areia:**
  * Máximo de **1 hora** exposto ao sol sem proteção antes de sofrer insolação.
  * **Chapéu** ou **Protetor Solar** protegem por **3 horas**; montar o **Guarda-Sol + Cadeira** na areia garante proteção integral na área.
* **Segurança no Mar & Guarda-Vidas:**
  * Linha visual de **boias vermelhas e amarelas** delimita a área segura de banho.
  * Ultrapassar as boias dispara o **apito sonoro do Guarda-Vidas** e desconta Saúde e Satisfação por segundo fora da zona segura.
* **Convivência Social & Eventos Gratuitos:**
  * **Ginástica na Orla (07h–10h30)** e **Luau Cultural (após 18h30)** gratuitos.
  * **Beach Tennis em Dupla:** Jogar perto de um colega da sala na quadra torna a partida **100% gratuita**.
* **Ciclo de Higiene & Sono:**
  * Cronômetro de **2 horas** ao surgir urgência sanitária (estourar gera multa ambiental e queda nos indicadores).
  * Necessidade de dormir todas as noites (Camping com barraca, Pousada ou Hotel).

---

## ⌨️ Controles

| Ação | Computador (Teclado) | Celular / Tablet |
| :--- | :--- | :--- |
| **Movimentar Avatar** | `W A S D` ou `Setas Direcionais` | Botões direcionais na tela |
| **Interagir com Locais** | Tecla `E` ou botão na tela | Toque no botão `Abrir Local (E)` |
| **Atalhos Rápidos** | Barra inferior (Montar Guarda-Sol, Protetor, Cooler, Ranking) | Toque direto nos botões inferiores |

---

## 📁 Estrutura do Projeto

```text
├── index.html   # Estrutura da interface, HUD, modais e carregamento de scripts
├── style.css    # Estilização responsiva, barras de equilíbrio e pódio final
├── config.js    # Credenciais Firebase, tabela de preços, mapa e regras calibradas
├── audio.js     # Motor de áudio procedural via Web Audio API (apito, alertas, moedas)
├── world3d.js   # Cenário 3D (Three.js): orla, mar, boias, prédios e avatares multiplayer
├── game.js      # Lógica de simulação, relógio, regras de saúde/finanças e Firebase Sync
└── README.md    # Documentação do projeto
```

---

## 🚀 Como Publicar no GitHub Pages

1. Faça upload dos arquivos deste repositório para a branch `main`.
2. Acesse **Settings** → **Pages** no seu repositório GitHub.
3. Em **Build and deployment** → **Branch**, selecione `main` e a pasta `/ (root)`, depois clique em **Save**.
4. Aguarde ~1 minuto e compartilhe o link gerado (`https://<seu-usuario>.github.io/<nome-do-repositorio>/`) com os alunos.

---

## 🔧 Tecnologias Utilizadas

* **HTML5 / CSS3 / JavaScript (ES6+)**
* **Three.js (r128)** — Renderização 3D em tempo real no navegador
* **Firebase Authentication (Anônimo)** & **Firebase Realtime Database** — Sincronização multiplayer por sala e ranking ao vivo
* **Web Audio API** — Efeitos sonoros sintetizados sem necessidade de arquivos externos