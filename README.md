# Sudoku 9×9 • Coloração de Grafos

Aplicação web e mobile (Android `.apk`) desenvolvida como projeto final da disciplina de **Matemática Discreta**, modelando a geração e resolução do Sudoku $9 \times 9$ como um problema formal de **Coloração Própria de Vértices** em Teoria dos Grafos.

🔗 **Acesso Online (Web & Mobile):** [https://igor-utfpr.github.io/sudoku-mat/](https://igor-utfpr.github.io/sudoku-mat/)

> **Versão:** `v1.0` — Motor de grafo $G=(V,E)$, seletor de 17 a 81 pistas, heurística MRV, animação passo a passo e 6 temas visuais.

---

## Fundamentação Matemática

* **Modelagem em Grafo $G = (V, E)$:** Cada célula da grade $9 \times 9$ corresponde a um vértice ($\vert{}V\vert{} = 81$). Dois vértices são conectados por uma aresta sempre que compartilham a mesma linha, a mesma coluna ou a mesma região $3 \times 3$, resultando em um grafo regular de grau $d(v) = 20$ para todo $v \in V$.
* **9-Coloração Própria:** O conjunto de valores $\{1, 2, \dots, 9\}$ representa as 9 cores disponíveis, enquanto o valor `0` indica um vértice ainda não colorido. As pistas iniciais atuam como vértices pré-coloridos imutáveis.
* **Limite Mínimo de 17 Pistas:** Conforme demonstrado computacionalmente na literatura (McGuire et al., 2012), $17$ é o número mínimo de vértices pré-coloridos necessário para que um Sudoku $9 \times 9$ admita solução única. O simulador permite configurar qualquer valor inteiro $K \in [17, 81]$.
* **Algoritmo de Backtracking com Heurística MRV:** Para colorir os $81 - K$ vértices vazios, o algoritmo utiliza busca em profundidade com retrocesso (*backtracking*) combinada à heurística *Minimum Remaining Values* (MRV), escolhendo sempre o vértice não colorido com menor número de cores válidas disponíveis para podar ramos inviáveis rapidamente.

---

## Funcionalidades

* **Configuração de Pistas ($17$ a $81$):** Controle deslizante e campo numérico sincronizados para definir exatamente quantos vértices iniciam pré-coloridos.
* **Coloração Instantânea e Métricas:** Execução do algoritmo MRV em tempo real com medição de desempenho em milissegundos (`ms`) e contagem total de tentativas (*backtracks*).
* **Visualização Passo a Passo:** Modo animado com três velocidades (**Lento**, **Normal** e **Rápido**) que destaca em âmbar o vértice em teste e sinaliza em vermelho os retrocessos do algoritmo.
* **6 Modelos Temáticos (Bijeção de Cores):** Alternância instantânea entre *Clássico (1–9)*, *Elementos*, *Sistema Solar*, *Geométrico*, *Romanos* e *Letras Gregas* sem alterar o estado lógico do grafo.
* **Modo Manual e Auditoria de Regras:** Permite ao usuário preencher células manualmente, destaca os 20 vizinhos do vértice selecionado e verifica violações de adjacência.
* **Tema Claro e Escuro:** Interface responsiva (`CSS Grid`) com alternância de tema persistida localmente e funcionamento **100% offline**.

---

## Estrutura do Projeto

```text
├── index.html   # Interface semântica, controles de grafo, métricas e teclado virtual
├── style.css    # Layout responsivo 9x9, paletas claro/escuro e estados visuais dos vértices
├── script.js    # Lista de adjacência (81 vértices), backtracking MRV, animação e temas
└── README.md    # Documentação técnica do repositório
