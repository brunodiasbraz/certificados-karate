# Certificados de Karate

Página para preencher os certificados de graduação da Tatsu Karate Shotokan, salvar em PDF e enviar pelo WhatsApp.

**Acesse:** https://brunodiasbraz.github.io/certificados-karate/

HTML, CSS e JavaScript puros, sem etapa de build. Nada do que é digitado vai para um servidor: o PDF é gerado no navegador, e cidade, modelo e professores ficam salvos só no aparelho.

## Rodar no computador

```sh
python3 -m http.server 8000
```

Abra http://localhost:8000.

## Publicação

Cada push na branch `main` publica o site pelo GitHub Actions (`.github/workflows/deploy.yml`).

## Onde mexer

- `certificado.js`: textos, posições e modelos (`MODELOS`).
- `app.js`: formulário, faixas, PDF e WhatsApp.
- `assets/`: artes de fundo (2071 x 1556 px), sem nome, data e assinaturas. Para trocar um modelo, substitua o arquivo no mesmo tamanho.

## Link de configuração

`#config=<JSON em base64url>` no fim do endereço preenche cidade e professores no aparelho de quem abre. Formato:

```json
{"cidade":"Juiz de Fora","professores":[{"nome":"Nome","linhas":"Faixa Preta 1º Dan\nReg. 000"}]}
```
