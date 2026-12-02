// Begod: A Jornada da Estrela de Belém. Os cinco enigmas, na ordem em que os portais aparecem no mapa.
export type Riddle = {
  id: string
  portal: string
  reference: string
  relic: string
  riddle: string
  options: readonly [string, string, string]
  correct: 0 | 1 | 2
  hint: string
  reveal: string
}

export const riddles: readonly Riddle[] = [
  {
    id: 'promessa', portal: 'Portal da Promessa', reference: 'Isaías 7:14', relic: 'Selo da Promessa',
    riddle: 'Antes de haver estrada, o profeta viu um sinal: uma jovem daria à luz, e o filho levaria um nome que é uma promessa inteira. Que nome é esse?',
    options: ['Emanuel, “Deus conosco”', 'Elias, “o Senhor é o meu Deus”', 'Ezequiel, “Deus fortalece”'], correct: 0,
    hint: 'Nome de promessa e de companhia: o próprio Deus a caminhar ao lado do povo.',
    reveal: 'Emanuel quer dizer “Deus conosco”. A estrela não aponta para um lugar, aponta para uma Presença.',
  },
  {
    id: 'oriente', portal: 'Portal dos Sábios do Oriente', reference: 'Mateus 2:11', relic: 'Cofre dos Três Dons',
    riddle: 'Vindos de longe, seguindo a luz no céu, abriram seus tesouros diante do menino. Três dons trouxeram: um para o Rei, um para o Deus entre nós, um para o Sofredor. Quais?',
    options: ['Prata, nardo e cedro', 'Ouro, incenso e mirra', 'Ouro, vinho e incenso'], correct: 1,
    hint: 'O primeiro brilha nas coroas, o segundo sobe em fumaça no altar, o terceiro perfuma o sepultamento.',
    reveal: 'Ouro, incenso e mirra: o rei, o Deus que se aproxima e o que sofreria por nós.',
  },
  {
    id: 'aldeia', portal: 'Portal da Pequena Aldeia', reference: 'Miqueias 5:2', relic: 'Pedra de Belém',
    riddle: 'Entre as menores aldeias de Judá, uma guardava o segredo: dela sairia o Governador cujas origens vêm dos dias da eternidade. Como se chama a pequena aldeia?',
    options: ['Nazaré da Galileia', 'Jericó das Palmeiras', 'Belém Efrata'], correct: 2,
    hint: 'Seu nome significa “casa do pão”, e foi a cidade de Davi.',
    reveal: 'Belém Efrata: pequena demais para os mapas, grande demais para ser esquecida.',
  },
  {
    id: 'pastores', portal: 'Portal dos Pastores na Vigília', reference: 'Lucas 2:12', relic: 'Lamparina da Vigília',
    riddle: 'Na vigília da noite, anjos deram aos pastores um sinal para o caminho: não um palácio, mas um achado humilde. Onde encontrariam o menino?',
    options: ['No palácio de Herodes, num berço de ouro', 'Envolto em panos e deitado numa manjedoura', 'No templo, nos braços do sacerdote'], correct: 1,
    hint: 'Onde comem os animais: o Rei chegou sem nenhuma pompa.',
    reveal: 'Envolto em panos, numa manjedoura. O sinal do Altíssimo é a humildade.',
  },
  {
    id: 'luz', portal: 'Portal da Luz Verdadeira', reference: 'João 1:14', relic: 'Estrela do Verbo',
    riddle: 'No princípio era o Verbo, e o Verbo estava com Deus. Então, a Palavra que sustenta o mundo veio morar em nossa estrada. “O Verbo se fez ____ e habitou entre nós.”',
    options: ['carne', 'pedra', 'fogo'], correct: 0,
    hint: 'Ele não apareceu como um fantasma nem como uma ideia: tocou, comeu, chorou e caminhou.',
    reveal: 'O Verbo se fez carne e habitou entre nós. A luz verdadeira acendeu a lanterna de cada viajante.',
  },
]
