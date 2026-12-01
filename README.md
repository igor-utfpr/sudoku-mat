# sudoku-mat
A Sudoku game developed for the Discrete Mathematics course within the Data Science and AI program at the Federal University of Technology – Paraná (UTFPR)

# Sudoku Discreto 9×9

Projeto final desenvolvido para a disciplina de **Matemática Discreta**, consistindo em um jogo de Sudoku temático multiplataforma (Web e Android `.apk`) acompanhado de fundamentação matemática formal.

> **Status do Projeto:** `v0.1` — Motor lógico, validação de restrições e modelos de símbolos implementados.

---

## Sobre o Projeto

O objetivo deste trabalho é aplicar conceitos fundamentais de Matemática Discreta na construção de um software funcional, separando a **camada matemática** (operações sobre matrizes e restrições combinatórias) da **camada de apresentação** (interface responsiva e temática).

A aplicação foi arquitetada para funcionar **100% offline**, sem dependências de bibliotecas externas, facilitando tanto a execução direta em navegadores quanto o empacotamento nativo para Android (`.apk`).

---

## Fundamentação Matemática Aplicada

* **Teoria dos Grafos (Coloração de Vértices):** O tabuleiro $9 \times 9$ é modelado como um grafo simples não-direcionado $G = (V, E)$ com $\vert{}V\vert{} = 81$ vértices. Cada vértice possui grau $d(v) = 20$ (conectado a 8 células na mesma linha, 8 na mesma coluna e 4 restantes na mesma subgrade $3 \times 3$). Resolver o jogo equivale a encontrar uma **9-coloração própria** para $G$.
* **Funções e Bijeções:** O motor interno opera estritamente sobre o conjunto numérico $S = \{1, 2, 3, 4, 5, 6, 7, 8, 9\}$. A personalização visual é tratada como uma função bijetora $f: S \rightarrow T$, permitindo alternar conjuntos de símbolos sem alterar a lógica do tabuleiro.
* **Algoritmo de Backtracking:** A geração de tabuleiros válidos utiliza busca em profundidade com retrocesso (*backtracking*) e poda imediata sempre que uma restrição de linha, coluna ou subgrade é violada.

---

## Funcionalidades (`v0.1`)

* **Gerador Dinâmico:** Criação automática de tabuleiros completos e remoção controlada de células conforme o nível de dificuldade:
  * *Fácil:* 51 pistas fixas (30 vazias)
  * *Médio:* 36 pistas fixas (45 vazias)
  * *Difícil:* 27 pistas fixas (54 vazias)
* **Validação em Tempo Real:** Destaque visual dos 20 vizinhos da célula selecionada e alerta imediato em caso de conflito na linha, coluna ou divisão $3 \times 3$.
* **Modelos de Símbolos Intercambiáveis:** Alternância instantânea entre Números (`1–9`), Algarismos Romanos (`I–IX`), Letras Gregas (`α–ι`) e Elementos (`🔥–🌙`).
* **Interface Mobile-First:** Layout responsivo construído com `CSS Grid` e teclado virtual integrado.

---

## Estrutura de Arquivos

```text
├── index.html   # Estrutura semântica da interface e controles
├── style.css    # Estilização responsiva, grade 9x9 e estados visuais
├── script.js    # Motor lógico, backtracking, validação e mapeamento de símbolos
└── README.md    # Documentação do repositório
