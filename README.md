# Sudoku com Coloração de Grafos

Aplicação web e mobile (Android `.apk`) desenvolvida como projeto final da disciplina de **Matemática Discreta**, modelando a geração, análise e resolução do Sudoku $9 \times 9$ como um problema formal de **Coloração Própria de Vértices** em Teoria dos Grafos.

- **Acesso Online (Web e Mobile):** https://igor-utfpr.github.io/sudoku-mat/
- **Versão:** `v1.0` (Interface acadêmica, motor $G = (V, E)$, heurísticas MRV/DSATUR, benchmark empírico e visualizador SVG).

---

## Fundamentação Matemática

* **Modelagem em Grafo $G = (V, E)$:** Cada célula da grade $9 \times 9$ corresponde a um vértice ($\vert{}V\vert{} = 81$). Existe uma aresta $\{u, v\} \in E$ entre dois vértices distintos sempre que compartilham a mesma linha, a mesma coluna ou a mesma subgrade $3 \times 3$, configurando um grafo simples 20-regular ($d(v) = 20$ para todo $v \in V$ e $\vert{}E\vert{} = 810$ arestas).
* **9-Coloração Própria:** O conjunto $\{1, 2, \dots, 9\}$ representa as 9 classes de cor disponíveis, enquanto o estado `0` indica um vértice não colorido. As pistas iniciais atuam como vértices pré-coloridos imutáveis, e o número cromático do tabuleiro completo é $\chi(G) = 9$.
* **Teorema do Mínimo de 17 Pistas:** Conforme demonstrado computacionalmente por McGuire et al. (2012), $17$ é a quantidade mínima de vértices pré-coloridos necessária para que um Sudoku $9 \times 9$ admita solução única. O simulador permite configurar qualquer valor inteiro $K \in [17, 81]$ e audita a unicidade da instância gerada.
* **Algoritmos e Heurísticas:** A coloração automática emprega busca em profundidade com retrocesso (*Backtracking*) otimizada por operações bit a bit (*bitmask*), permitindo alternar entre:
  * **MRV (*Minimum Remaining Values*):** seleciona o vértice não colorido com menor domínio de cores válidas restantes.
  * **DSATUR (*Degree of Saturation*):** prioriza o vértice com maior grau de saturação (maior número de cores distintas na vizinhança).
  * **Busca Sequencial:** percorre os vértices em ordem fixa ($v_0 \dots v_{80}$) como linha de base para comparação de desempenho.

---

## Funcionalidades Implementadas

* **Simulador Interativo ($17$ a $81$ Pistas):** Controle deslizante e entrada numérica sincronizados para definir a quantidade exata de pistas iniciais, suporte a preenchimento manual (teclado virtual ou físico) e auditoria de conflitos de adjacência e unicidade (`Única`, `Múltipla`, `Nenhuma` ou `Inválida`).
* **Visualização Topológica do Grafo (SVG):** Alternância em tempo real entre a visão de **Subgrafo** (vértice em foco e vizinhos diretos de linha, coluna e região) e o **Grafo Completo (81 Vértices)** com destaque das 20 arestas incidentes e legenda dinâmica das classes de cor utilizadas.
* **Rastreamento Passo a Passo:** Execução animada do *backtracking* em três velocidades (*Lenta*, *Normal* e *Rápida*), destacando tentativas em âmbar e retrocessos em vermelho.
* **Análise Empírica de Desempenho:** Módulo de benchmark que executa MRV, DSATUR e Busca Sequencial sobre exatamente as mesmas pistas iniciais do tabuleiro ativo, aferindo tempo médio em milissegundos (`ms`) e total de tentativas.
* **6 Notações Simbólicas (Bijeções):** Alternância instantânea entre *Numérico Clássico (`1–9`)*, *Classes de Cor (`C₁–C₉`)*, *Letras Latinas (`A–I`)*, *Algarismos Romanos (`I–IX`)*, *Alfabeto Grego (`α–ι`)* e *Operadores Lógicos (`∀–¬`)* preservando o isomorfismo do grafo.
* **Arquitetura 100% Offline e Responsiva:** Layout adaptativo (barra lateral no desktop e navegação inferior em dispositivos móveis) com tema claro/escuro e ausência total de dependências externas.

---

## Estrutura do Repositório

```text
├── index.html   # Estrutura semântica, painel acadêmico, abas teóricas e SVG do grafo
├── style.css    # Estilização responsiva (100dvh), temas claro/escuro e estados dos vértices
├── script.js    # Grafo G=(V,E), bitmask, MRV/DSATUR, unicidade, benchmark e animação
└── README.md    # Documentação técnica do projeto
