# BRW Academy

Versão da BRW do [LearnHouse](https://github.com/learnhouse/learnhouse) 2.0.1, usada em academy.brw.global.

O que muda em relação à versão oficial:

- ícones Phosphor trocados por [Lucide](https://lucide.dev) (logos de marcas mantidos);
- tipografia Google Sans Flex, com peso máximo 500;
- textos e e-mails em português do Brasil;
- menus de idioma só com Português (Brasil), Español e English (os outros continuam no sistema, ocultos).

## Arquivos

- `Dockerfile`: baixa o LearnHouse oficial, aplica as mudanças e gera a imagem.
- `brw/apply.mjs`: mudanças no código.
- `brw/pt-br.txt`: textos em português do Brasil, interface e e-mails. Edite aqui para trocar um texto.
- `brw/lucide-bridge.map.txt`: par de nomes, ícone Phosphor e ícone Lucide. Edite aqui para trocar um ícone.
- `brw/generate-lucide-bridge.mjs`: gera os ícones a partir do mapa.

Para gerar uma nova imagem: Actions > Gerar imagem > Run workflow.

## Licença

AGPL-3.0, a mesma do LearnHouse. O código completo é o da versão oficial 2.0.1 mais as mudanças deste repositório.
