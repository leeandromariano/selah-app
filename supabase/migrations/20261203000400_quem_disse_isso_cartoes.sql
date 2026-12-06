begin;

-- Novos cartões do Quem disse isso? (frases bíblicas com autor identificado), nos modos Base e Profundo.
-- Não repete frases que já existem: a frase é a chave.
insert into public.who_cards (mode, quote, options, correct_index, context, reference)
select v.mode, v.quote, v.options, v.correct_index, v.context, v.reference
from (values
  ('base', 'Eu nunca fui eloquente; sou pesado de boca e pesado de língua.', '["Jeremias","Gideão","Moisés","Arão"]'::jsonb, 2, 'Moisés respondeu assim a Deus, tentando recusar a missão de falar diante de Faraó.', 'Êxodo 4:10'),
  ('base', 'Meu castigo é maior do que posso suportar.', '["Adão","Lameque","Esaú","Caim"]'::jsonb, 3, 'Caim disse isso a Deus depois de matar o irmão e ser condenado a andar errante.', 'Gênesis 4:13'),
  ('base', 'A mulher que me deste por companheira, ela me deu da árvore, e eu comi.', '["Noé","Caim","Adão","Abraão"]'::jsonb, 2, 'Adão respondeu assim quando Deus perguntou se ele tinha comido do fruto proibido.', 'Gênesis 3:12'),
  ('base', 'A serpente me enganou, e eu comi.', '["Eva","Rebeca","Sara","Agar"]'::jsonb, 0, 'Eva respondeu assim a Deus no jardim do Éden, depois de comer do fruto proibido.', 'Gênesis 3:13'),
  ('base', 'Deus proverá para si o cordeiro para o holocausto, meu filho.', '["Isaque","Jacó","Ló","Abraão"]'::jsonb, 3, 'Abraão respondeu assim ao filho, que perguntou onde estava o cordeiro, a caminho do monte Moriá.', 'Gênesis 22:8'),
  ('base', 'Eis o fogo e a lenha, mas onde está o cordeiro para o holocausto?', '["Esaú","Isaque","Jacó","Abraão"]'::jsonb, 1, 'Isaque perguntou isso ao pai, subindo o monte para o sacrifício, sem saber que ele seria o oferecido.', 'Gênesis 22:7'),
  ('base', 'Como, pois, cometeria eu tamanha maldade e pecaria contra Deus?', '["Judá","Benjamim","Rúben","José"]'::jsonb, 3, 'José respondeu assim à mulher de Potifar, que insistia para que ele se deitasse com ela.', 'Gênesis 39:9'),
  ('base', 'Quem é o Senhor, cuja voz eu ouvirei para deixar ir Israel?', '["Balaque","Nabucodonosor","Ben-Hadade","Faraó"]'::jsonb, 3, 'Faraó respondeu assim ao pedido de Moisés e Arão para que libertasse o povo.', 'Êxodo 5:2'),
  ('base', 'Tu vens contra mim com espada, e com lança, e com escudo; eu, porém, vou contra ti em nome do Senhor dos Exércitos.', '["Abner","Jônatas","Saul","Davi"]'::jsonb, 3, 'Davi respondeu assim ao gigante filisteu que o desprezava no vale de Elá.', '1 Samuel 17:45'),
  ('base', 'Tu és o homem!', '["Samuel","Natã","Gade","Elias"]'::jsonb, 1, 'O profeta disse isso a Davi, depois de contar a parábola da ovelha do pobre.', '2 Samuel 12:7'),
  ('base', 'Não temas, porque mais são os que estão conosco do que os que estão com eles.', '["Elias","Eliseu","Isaías","Geazi"]'::jsonb, 1, 'O profeta disse isso ao seu servo, assustado com o exército sírio que cercava a cidade.', '2 Reis 6:16'),
  ('base', 'Ah! Senhor Deus! Eis que não sei falar, porque sou ainda menino.', '["Isaías","Jonas","Jeremias","Samuel"]'::jsonb, 2, 'O profeta respondeu assim quando Deus o chamou para anunciar sua palavra às nações.', 'Jeremias 1:6'),
  ('base', 'O meu Deus enviou o seu anjo e fechou a boca dos leões, para que não me fizessem mal.', '["Daniel","José","Dario","Ezequiel"]'::jsonb, 0, 'Daniel falou assim ao rei Dario, na manhã seguinte à noite na cova dos leões.', 'Daniel 6:22'),
  ('base', 'Se não, fique sabendo, ó rei, que não serviremos a teus deuses, nem adoraremos a imagem de ouro que levantaste.', '["Mardoqueu e Hamã","Sadraque, Mesaque e Abede-Nego","Daniel e Ester","Esdras e Neemias"]'::jsonb, 1, 'Os três jovens responderam assim a Nabucodonosor, que os ameaçou de lançá-los na fornalha.', 'Daniel 3:18'),
  ('base', 'Pode vir alguma coisa boa de Nazaré?', '["Natanael","André","Filipe","Tomé"]'::jsonb, 0, 'Natanael respondeu assim quando Filipe lhe disse que tinham encontrado o Messias.', 'João 1:46'),
  ('base', 'Senhor, resolvo dar aos pobres metade dos meus bens.', '["Nicodemos","Zaqueu","Bartimeu","Mateus"]'::jsonb, 1, 'Zaqueu disse isso a Jesus, depois de receber o Mestre em sua casa, em Jericó.', 'Lucas 19:8'),
  ('base', 'Que é a verdade?', '["Herodes","Caifás","Pilatos","Anás"]'::jsonb, 2, 'Pilatos perguntou isso a Jesus, durante o julgamento, antes de entregá-lo para ser crucificado.', 'João 18:38'),
  ('base', 'O que escrevi, escrevi.', '["Pilatos","Herodes","Caifás","Nicodemos"]'::jsonb, 0, 'Pilatos respondeu assim aos sacerdotes que queriam mudar o letreiro posto sobre a cruz.', 'João 19:22'),
  ('base', 'Pai, pequei contra o céu e diante de ti.', '["O fariseu","O filho pródigo","O filho mais velho","O publicano"]'::jsonb, 1, 'O filho que gastou a herança planejou dizer isso ao pai, ao voltar para casa.', 'Lucas 15:18-21'),
  ('profundo', 'Ah! Quem me dera fossem agora escritas as minhas palavras!', '["Jó","Elifaz","Jeremias","Davi"]'::jsonb, 0, 'Jó desejou isso em meio ao sofrimento, ao responder aos amigos que o acusavam.', 'Jó 19:23'),
  ('profundo', 'Seria porventura o mortal mais justo do que Deus?', '["Bildade","Zofar","Eliú","Elifaz"]'::jsonb, 3, 'Um dos amigos de Jó fez essa pergunta, depois de contar uma visão que teve à noite.', 'Jó 4:17'),
  ('profundo', 'Pele por pele! Tudo quanto o homem tem dará pela sua vida.', '["Elifaz","Satanás","Eliú","Jó"]'::jsonb, 1, 'Foi dito a Deus, no céu, para sugerir que Jó só era fiel porque era abençoado.', 'Jó 2:4'),
  ('profundo', 'Acaso, também nós somos cegos?', '["Os fariseus","Os discípulos","Os saduceus","Os escribas"]'::jsonb, 0, 'Alguns líderes religiosos perguntaram isso a Jesus, depois da cura do cego de nascença.', 'João 9:40'),
  ('profundo', 'Eis que procedi loucamente e errei em grande maneira.', '["Abner","Davi","Saul","Jônatas"]'::jsonb, 2, 'O rei disse isso a Davi, depois de ter sido poupado por ele pela segunda vez.', '1 Samuel 26:21'),
  ('profundo', 'Mas agora que ele morreu, por que jejuaria eu? Poderia eu fazê-lo voltar? Eu irei a ele, porém ele não voltará para mim.', '["Davi","Ezequias","Jó","Salomão"]'::jsonb, 0, 'O rei disse isso aos servos, depois da morte do filho nascido de Bate-Seba.', '2 Samuel 12:23'),
  ('profundo', 'Se o Senhor é conosco, por que tudo isto nos sobreveio?', '["Manoá","Jefté","Baraque","Gideão"]'::jsonb, 3, 'Foi dito ao anjo do Senhor, que o chamou de “homem valente” enquanto malhava trigo no lagar.', 'Juízes 6:13'),
  ('profundo', 'Se eu tivesse uma espada na mão, já te teria matado.', '["Josué","Moisés","Balaque","Balaão"]'::jsonb, 3, 'Ele disse isso à jumenta que se recusava a andar, diante do anjo do Senhor que ele não via.', 'Números 22:29'),
  ('profundo', 'Obedecer é melhor do que sacrificar.', '["Samuel","Elias","Natã","Eli"]'::jsonb, 0, 'O profeta disse isso a Saul, que poupou o melhor do gado dos amalequitas.', '1 Samuel 15:22'),
  ('profundo', 'Nem metade me tinha sido dito.', '["A rainha de Sabá","Atalia","Jezabel","Ester"]'::jsonb, 0, 'Ela disse isso ao rei, depois de ver a sabedoria, o palácio e a mesa dele em Jerusalém.', '1 Reis 10:7'),
  ('profundo', 'Agora sei que em toda a terra não há Deus, senão em Israel.', '["Hazael","Naamã","Ben-Hadade","Geazi"]'::jsonb, 1, 'Ele disse isso ao profeta depois de ser curado da lepra no rio Jordão.', '2 Reis 5:15'),
  ('profundo', 'Ó Deus, sê propício a mim, pecador!', '["O mordomo infiel","O publicano da parábola","O filho pródigo","O fariseu da parábola"]'::jsonb, 1, 'Na parábola de Jesus, esse homem orou batendo no peito, sem ousar levantar os olhos ao céu.', 'Lucas 18:13'),
  ('profundo', 'Como poderei entender, se alguém não me explicar?', '["Sérgio Paulo","Simão, o mágico","O eunuco etíope","Cornélio"]'::jsonb, 2, 'Ele respondeu assim a Filipe, que perguntou se ele entendia o que lia no profeta Isaías.', 'Atos 8:31'),
  ('profundo', 'Por pouco me persuades a me fazer cristão.', '["Festo","Félix","Agripa","Herodes"]'::jsonb, 2, 'O rei disse isso a Paulo, depois de ouvir seu testemunho, em Cesareia.', 'Atos 26:28'),
  ('profundo', 'Por agora, podes retirar-te; em tendo oportunidade, chamar-te-ei.', '["Agripa","Lísias","Festo","Félix"]'::jsonb, 3, 'O governador disse isso a Paulo, depois de se assustar com a conversa sobre juízo e domínio próprio.', 'Atos 24:25'),
  ('profundo', 'Como pode um homem nascer, sendo velho?', '["Tomé","José de Arimateia","Nicodemos","Natanael"]'::jsonb, 2, 'Ele perguntou isso a Jesus, que lhe tinha dito que era preciso nascer de novo.', 'João 3:4'),
  ('profundo', 'Agora, Senhor, podes despedir em paz o teu servo, segundo a tua palavra.', '["Eli","Zacarias","Simeão","José"]'::jsonb, 2, 'Ele disse isso no templo, tomando o menino Jesus nos braços.', 'Lucas 2:29')
) as v(mode, quote, options, correct_index, context, reference)
where not exists (select 1 from public.who_cards e where e.quote = v.quote);

commit;
