# Calculadora CLT x PJ 2026

Quanto o PJ precisa faturar para empatar com o CLT, e o caminho inverso? A calculadora compara **líquido com líquido no ano**, não bruto com bruto.

- Lado CLT: salário, 13º, férias + 1/3, FGTS, INSS e IRRF de 2026, VR e plano de saúde.
- Lado PJ: Simples Nacional (Anexos III e V com Fator R), pró-labore, INSS, IRRF, contador e meses sem faturar.
- Dois modos: "Tenho CLT" (quanto cobrar como PJ) e "Tenho PJ" (qual CLT equivale).

Grátis, sem login e sem cadastro. **Nada sai do seu navegador:** não tem back-end, analytics nem chamadas de rede.

> Estimativa. Confirme com um contador.

## Hospedagem

A versão no ar fica num plano de hospedagem da [HostGator](https://www.hostgator.com.br/53314.html). Como é um site estático, ela também funciona em qualquer outra hospedagem.

## Rodar localmente

Abra o `index.html` no navegador. Não tem build nem dependência.

Testes do cálculo (Node 18+):

```bash
node tests/calc.test.js
```

## Publicar na sua hospedagem

```bash
sh tools/build.sh   # roda os testes e gera dist/calculadora-clt-pj.zip
```

1. Envie o zip para `public_html/` (ou para uma subpasta como `public_html/calculadora/`) pelo Gerenciador de Arquivos do cPanel e use **Extrair**.
2. Tudo usa caminhos relativos, então a calculadora funciona na raiz, numa subpasta ou no link temporário.
3. Para o preview de link (WhatsApp e LinkedIn), troque no `index.html` o `og:image` pela URL completa da imagem no seu domínio.

## Estrutura

```
index.html      página e textos
css/style.css   estilos
js/calc.js      regras de cálculo (centavos inteiros, arredondamento half-up por tributo)
js/app.js       formulário e resultado
tests/          casos de teste com os valores intermediários
fonts/          Sora, Inter e JetBrains Mono, servidas localmente
```

## De onde vêm os números

As tabelas de 2026 foram conferidas em 17/11/2026:

- [Receita Federal: tabelas do IRPF 2026](https://www.gov.br/receitafederal/pt-br/assuntos/meu-imposto-de-renda/tabelas/2026) e Lei 15.270/2025
- [INSS: tabela de contribuição](https://www.gov.br/inss/pt-br/direitos-e-deveres/inscricao-e-contribuicao/tabela-de-contribuicao-mensal) e Portaria Interministerial MPS/MF 13/2026
- [LC 123/2006: Simples Nacional, Anexos III e V](https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp123.htm)
- Resolução CGSN 140/2018 (Fator R) e Lei 8.036/1990 (FGTS)

O que a calculadora **não** cobre está listado na própria página, em "O que fica de fora". Tabelas mudam todo ano: abra uma issue se alguma estiver desatualizada.

## Licença

Código sob a licença MIT (veja `LICENSE`). As fontes têm licença própria, a SIL Open Font License 1.1 (veja `fonts/LICENSE.md`).

Feito por [@dioaugusto.dev](https://beacons.ai/dioaugusto.dev).
