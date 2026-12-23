<h1 align="center">token-diet 🥗</h1>

<p align="center">
  <strong>Impeça que a saída das ferramentas devore a janela de contexto do Claude Code.</strong><br>
  Hooks que bloqueiam <code>cat</code> em arquivos enormes, <code>ls -R</code> e testes verbosos, e uma auditoria que mostra para onde o seu contexto foi.
</p>

<p align="center">
  <a href="README.md">English</a> · <strong>Português</strong>
</p>

---

Tudo o que uma ferramenta imprime fica na conversa e ocupa a janela de contexto **em todos os turnos seguintes**. Um `cat` de um arquivo de 1.500 linhas ou um `npm test` verboso pode custar mais contexto do que o resto da sessão, antecipar a compactação automática e deixar menos espaço para o raciocínio.

O **token-diet** resolve isso antes de a ferramenta rodar:

```text
● Bash(npm test)
  ⎿  [token-diet] `npm test` can print hundreds of lines. Add the runner's quiet flag
     (-q / --silent) and filter: `npm test 2>&1 | tail -n 30` ...

● Bash(npm test --silent 2>&1 | tail -n 30)
  ⎿  FAIL invoice › totals › rounds half-up ...
```

O Claude recebe o motivo e o comando mais barato, e tenta de novo sozinho.

## Benchmark

| Operação | Ingênuo | token-diet | Economia |
|---|---:|---:|---:|
| Rodar testes verbosos (1 falha) | 3.124 | 186 | 94% |
| Achar uma função num arquivo de 1.500 linhas | 22.141 | 736 | 97% |
| Entender a estrutura do projeto (600 arquivos) | 9.268 | 59 | 99% |
| Achar o erro num log de build de 900 linhas | 13.054 | 19 | 100% |
| **Total** | **47.587** | **1.000** | **98%** |

<sub>Tokens de saída das ferramentas (caracteres ÷ 4), com cenários sintéticos e determinísticos. Mede as operações que o token-diet altera, não a sessão inteira. Rode a auditoria abaixo para ver o efeito no seu histórico. Para reproduzir: `npx github:robson-melo-dev/token-diet bench`.</sub>

## Instalação

```bash
claude plugin marketplace add robson-melo-dev/token-diet
claude plugin install token-diet@token-diet
```

Requer Node.js 18+. Reinicie o Claude Code depois de instalar.

## Audite as suas sessões

```bash
npx github:robson-melo-dev/token-diet audit --days 30
```

Lê os seus transcripts locais (`~/.claude/projects`), sem enviar nada para fora, e mostra:

- para onde o contexto foi, por ferramenta e comando;
- os maiores resultados individuais;
- quanto o token-diet teria evitado, por regra.

## Regras

| Regra | Bloqueia | Sugere |
|---|---|---|
| `cat-large-file` | `cat arquivo` com mais de 300 linhas | `grep -n`, depois `sed -n 'X,Yp'` ou `head -n 50` |
| `read-large-file` | `Read` de arquivo de texto com 300+ linhas sem `limit` | Grep primeiro, depois Read com `offset`/`limit` |
| `recursive-listing` | `ls -R` e `tree` sem limite | `ls`, `tree -L 2` |
| `noisy-test-or-build` | Testes e builds sem flag silenciosa e sem filtro | `-q`/`--silent` e `2>&1 \| tail -n 30` |

Comandos com pipe ou redirecionamento nunca são bloqueados.

**Saídas de emergência:** `# token-diet:allow` no fim do comando, `TOKEN_DIET=off` para desligar e `TOKEN_DIET_MAX_LINES=500` para mudar o limite. Se o próprio hook falhar, ele deixa a chamada passar.

## Apoie

- ⭐ Dê uma estrela no repositório.
- 💖 [GitHub Sponsors](https://github.com/sponsors/robson-melo-dev)
- 🇧🇷 Pix pelo [LivePix](https://livepix.gg/asaventurasderobson)

## Autor

Feito por **Robson Melo de Souza**, dev fullstack focado em desenvolvimento com IA e automação. Aberto a projetos e contratos remotos: [LinkedIn](https://www.linkedin.com/in/robsonthedev/).

## Licença

[MIT](LICENSE)
