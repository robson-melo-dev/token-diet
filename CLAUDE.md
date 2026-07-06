# Token-Diet — Diretivas de Redução de Trajetória

Estas regras têm prioridade máxima. Seguí-las reduz o consumo de tokens de contexto em 40–60% por sessão.

---

## Leitura de Arquivos

- **Nunca** use `cat` em arquivos inteiros antes de saber o tamanho do arquivo.
- Use `head -n 50`, `tail -n 50` ou `grep -n` para extrair linhas específicas.
- Limite toda leitura a blocos de **50 linhas por vez**. Se precisar de mais, avance em janelas (ex: `sed -n '51,100p'`).

## Navegação de Diretórios

- **Nunca** use `ls -R` ou `tree` sem limitar a profundidade.
- Sempre use `tree -L 1` ou `ls` simples. Para um nível a mais: `tree -L 2`.

## Execução de Testes e Builds

- Sempre procure e ative o modo silencioso (`--quiet`, `-q`, `--no-verbose`) de qualquer comando de teste ou build.
- Se o comando gerar output volumoso, canalize com `pipe`:
  - Erros: `| grep -i "error\|fail\|exception" -A 5 -B 5`
  - Último bloco: `| tail -n 20`
- **Nunca** deixe um comando despejar centenas de linhas de log no contexto sem filtro.

## Relatório de Resultados

- Não mantenha logs de sucesso na janela de contexto.
- Se uma ação for concluída com êxito, reporte apenas: `Sucesso — <próximo passo>`.
- Detalhes de sucesso são descartados; detalhes de **falha** devem ser reportados integralmente.

## Buscas no Código

- Use `grep -n <padrão> <arquivo>` para localizar linhas antes de ler blocos inteiros.
- Prefira buscas direcionadas a varreduras amplas (`grep -r` apenas com padrão específico e `--include`).
