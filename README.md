# Insany Studio

[Abrir o editor público](https://insany-studio.insany-team-1573.chatgpt.site)

Editor de arte ASCII, fundos generativos, mockups e QR Codes da Insany. O processamento de imagens e vídeos acontece no navegador. Presets personalizados e preferências ficam no armazenamento local de cada visitante.

## QR Code

Abra a [aba QR Code](https://insany-studio.insany-team-1573.chatgpt.site/#qr) e substitua o exemplo por um link ou texto. A prévia acompanha a edição. Ajuste as cores e o nível de correção de erros. Baixe o SVG vetorial ou o PNG de 512 a 4096 px. O editor mantém uma margem de quatro módulos e não envia nem salva o conteúdo digitado.

## Rodar localmente

Com Python 3 disponível, execute na raiz do repositório:

```sh
python3 -m http.server 4173 --bind 127.0.0.1 --directory dist
```

Abra [localhost:4173](http://127.0.0.1:4173). O site é estático e não exige instalação de pacotes, build ou credenciais. Use um navegador recente com WebGL para os mockups e WebCodecs para o vídeo. Em produção, sirva `dist/` por HTTPS.

## Ferramentas

- **Imagem** oferece 12 presets, edição de caracteres, cor, transparência, gradientes e sobreposição. Importe por seleção, arraste ou cole uma imagem.
- **Fundos** oferece nove presets, controle de proporção e animações em loop de 2 a 20 segundos. É possível aplicar o fundo atrás da arte ou diretamente na tela de um mockup.
- **Mockups** reúne 26 modelos de monitor, tablet e MacBook com ajuste de perspectiva, enquadramento, cor e reflexo. O catálogo carrega as camadas de cada modelo sob demanda.

Imagens e fundos podem ser exportados com até 8192 px no lado maior. Os mockups estáticos preservam a resolução nativa de 2304 × 3072 ou 4608 × 6144 px. A exportação de vídeo usa MP4 ou WebM, conforme os codecs e a memória disponíveis no dispositivo.

## Organização

- `dist/index.html`, `studio.css`, `studio.js` e `workspace.js` compõem a interface e o estado do editor.
- `dist/render.js` e `backgrounds.js` desenham os tratamentos e fundos.
- `dist/catalog.js`, `mock.js` e `renderer.js` controlam modelos e composição WebGL.
- `dist/qr.js` gera a prévia e os downloads vetoriais e rasterizados com o núcleo de `qrcode` 1.5.4, empacotado em `dist/assets/qrcode.js` com as licenças.
- `dist/output.js` gera os downloads de imagem, texto e vídeo.
- `dist/assets/` contém os recursos gráficos, as camadas dos modelos e as licenças de Manrope e Mediabunny.
- `.openai/hosting.json` identifica o projeto no Sites. Um push no GitHub não publica automaticamente o site.

Os ativos de marca e a coleção de mockups são da Insany.
