# Estudos

Hub de estudos para concurso, feito para tablet Android. Funciona sem internet: os dados ficam no aparelho e saem só por arquivo de backup.

- **Início**: a próxima sessão do ciclo e o que falta na volta.
- **Sessão**: Pomodoro de 25/5 ou 50/10, passos da aula, PDF ao lado e folha para escrever com a caneta.
- **Registrar**: minutos, questões e acertos, digitados ou lidos de um print no próprio tablet.
- **Ciclo**: sessões por matéria conforme o peso na prova. Quando um dia falha, o ciclo espera.
- **Revisões**: cada aula volta 3, 7, 15, 30 e 60 dias depois; com acerto abaixo da meta, repete em 3 dias.
- **Números**: tempo, questões e acerto por dia, semana e mês, e pontos a ganhar em cada matéria.

## Onde fica cada coisa

`app/src/main/assets/` tem o app (`nucleo.js`: regras; `print.js`: leitura dos números; `app.js`: telas). `app/src/main/java/` liga a página ao Android.

O Actions monta o APK sem assinatura e testa num emulador. A chave de assinatura fica fora do repositório, assim como qualquer dado de estudo.

## Testes

```
node testes/regras.js
node testes/telas.js [backup.json] [pasta-das-fotos]   # precisa do Playwright
```

Fonte Geist, licença SIL OFL 1.1 em `geist-LICENSE.txt`.
