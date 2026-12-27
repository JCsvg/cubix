# Cubix

[**Abrir demo**](https://jcsvg.github.io/cubix/) · Cubo 3D passo a passo

[![Cubix · Cubo 3D passo a passo](docs/demo.png)](https://jcsvg.github.io/cubix/)

Compartilhe a posição e a orientação por URL; a posição fica salva no navegador. Quando há solução de até quatro giros, ela já vem escolhida. A vista expandida separa as peças e o modo fantasma antecipa o próximo giro. O modo professor explica a notação, as fases de Kociemba e a comparação com busca por profundidade crescente até quatro giros.

## Controles

| Ação | Controle |
|---|---|
| Girar a câmera | Arrastar |
| Orientação | Em cima, Embaixo, Frente |
| Configurar as faces | Girar face ou Pintar faces |
| Calcular a sequência | Resolver |
| Ir ao começo ou ao fim | ⏮ e ⏭ |
| Avançar um movimento | Espaço ou ↷ |
| Ir a um movimento | Clique nele na sequência |
| Girar uma face pelo teclado | U R F D L B (Shift inverte) |
| Desfazer um movimento | ↶ |

## Execução local

Node.js 22.23.3 · TypeScript · React · Three.js · Vite · [cubejs](https://github.com/ldez/cubejs)

```bash
npm ci
npm run dev
```

## Testes e build

```bash
npm test
npm run build
```

[Licenças](public/licenses.txt)
