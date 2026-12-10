# 📘 Plano de Estudos

Controle de estudos feito em **HTML, CSS e JavaScript** puros, baseado no roteiro da planilha
`Planejamento_Estudos 2027.xlsx` (14/12/2026 a 28/02/2027, 7 matérias e 59 etapas).

## Funcionalidades

- **Acesso com usuário e senha**: tela inicial com login e cadastro de novos usuários. A senha é guardada com hash (PBKDF2).
- **Plano de estudos editável**: cada usuário recebe uma cópia do roteiro e pode cadastrar, editar e excluir etapas, ou importar outra planilha Excel.
- **Status por etapa**: botões *Pendente*, *Em andamento*, *Concluído* e *Cancelado*. Cada mudança mostra a porcentagem de conclusão (etapas canceladas não contam no total).
- **Exercícios**: marcar o exercício de cada módulo como feito.
- **Anotações**: botão 📝 em cada etapa abre um campo de anotação salvo automaticamente naquela etapa.
- **Ajuste de prazos**: ao concluir antes do previsto, o app oferece antecipar as próximas etapas da matéria; o botão ✏️ permite editar datas e conteúdo.
- **Agenda semanal e horário**: grade da semana (seg a sáb) gerada a partir do cronograma da planilha, com premissas do planejamento.
- **Tutor (chatbot)**: agente com IA (Claude) que tira dúvidas conhecendo o seu plano e o seu progresso.
- **Simulados**: anexe PDF, Word (.docx) ou imagens. O agente cria questões de múltipla escolha (A a E) no padrão escolar, indica se cada resposta está certa ou errada, explica e mostra a pontuação final. O histórico fica salvo.
- **Caderno virtual**: páginas pautadas com formatação, busca e vínculo com etapas. Exporta a página aberta ou o caderno inteiro em **Word (.docx)** e **PDF** (pela opção "Salvar como PDF" da impressão).
- **Backup**: exporte e importe seus dados em JSON.

## Como usar

1. Abra o `index.html` no navegador, ou publique a pasta no GitHub Pages.
2. Cadastre um usuário e entre.
3. Para usar o tutor e os simulados, vá em **⚙️ Configurações** e cole sua chave da API da Anthropic
   (crie uma em <https://console.anthropic.com/settings/keys>).

> ⚠️ Os dados (usuários, progresso, anotações, caderno e chave da API) ficam no `localStorage` do navegador.
> Eles não são enviados a nenhum servidor, exceto o conteúdo das perguntas e dos materiais, que vai para a API da Anthropic.
> Por isso, use a chave da API apenas em um computador seu.

## Estrutura

```
index.html        Telas (acesso, plano, caderno, simulado, configurações, chat)
css/style.css     Visual
js/roteiro.js     Roteiro padrão gerado a partir da planilha
js/util.js        Funções auxiliares (datas, armazenamento, diálogos)
js/auth.js        Cadastro, login e dados de cada usuário
js/plano.js       Etapas, status, porcentagem, anotações, edição, importação de Excel, agenda
js/caderno.js     Caderno virtual
js/exportar.js    Exportação do caderno para Word (.docx) e PDF
js/ia.js          Integração com o Claude (SDK oficial da Anthropic)
js/chat.js        Tutor (chatbot)
js/simulado.js    Simulados de múltipla escolha
js/config.js      Configurações e backup
js/app.js         Inicialização e navegação
```

Bibliotecas carregadas sob demanda por CDN: SDK `@anthropic-ai/sdk` (esm.sh), SheetJS (importar Excel), Mammoth (ler .docx) e JSZip (gerar .docx).
