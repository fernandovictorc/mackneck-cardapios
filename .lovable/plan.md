# Macneck: web responsiva, contas sincronizadas e preparação para Android

## Objetivo e escopo

Adaptar o projeto atual sem recriar telas. Manter o site publicado no Lovable e o Lovable Cloud como única fonte dos dados das contas. Preparar a configuração para futura hospedagem externa e empacotamento via Capacitor, sem gerar um projeto Android agora.

Preservar a identidade creme, verde-oliva e amarelo, o catálogo, a busca, os filtros, os componentes de carrinho e a edição e remoção de pedidos já realizadas.

## Estado confirmado

- O projeto usa TanStack Start, com funções de servidor para catálogo, carrinho e pedidos.
- O carrinho e os pedidos privados são recuperados por um cookie do navegador e `session_hash`, não por usuário autenticado.
- As quatro tabelas privadas têm RLS habilitada, mas não possuem políticas por usuário. `carts` e `orders` não possuem `user_id`.
- A página atual já possui header no desktop, navegação inferior no celular e carrinho em painel lateral. A barra inferior já considera a safe area inferior.
- Os arquivos públicos não incluem um manifest de instalação; o viewport atual não inclui `viewport-fit=cover`.

## 1. Vínculo por conta e mudança indispensável no schema

Antes de aplicar qualquer alteração, reiterar que ela é necessária para a sincronização entre dispositivos:

- Adicionar `user_id UUID` nullable às tabelas existentes `carts` e `orders`.
- Criar índices de proprietário e um índice único para um carrinho ativo por usuário.
- Preservar `session_hash`, os registros antigos e os snapshots de preço. Não excluir nem renomear colunas ou criar novas tabelas.
- Adicionar políticas e privilégios mínimos de leitura por usuário às quatro tabelas privadas. Os itens herdam o proprietário do carrinho ou pedido. Pedidos removidos continuam privados e fora do histórico visível.
- Manter alterações, totais e finalização em funções transacionais: não permitir escrita direta que burle preços, revisões ou proprietário.

Atualizar as operações existentes para contas autenticadas, derivando o proprietário da identidade validada no servidor. Manter temporariamente o fluxo antigo apenas para recuperar e vincular dados do próprio visitante durante a transição, sem atribuir registros de outros navegadores.

## 2. Login e isolamento entre contas

- Usar a autenticação do próprio Lovable Cloud, sem outro sistema de contas. Adicionar entrada por Google e Lovable e configurar os métodos usados na implementação.
- Manter o cardápio público; solicitar login para finalizar e salvar novos pedidos na conta.
- Adicionar o acesso à conta no menu secundário e no header, sem substituir o cardápio por uma nova tela.
- Separar o catálogo público dos dados privados na consulta e no cache. Consultas privadas só começam depois de confirmar a sessão.
- Ao sair ou trocar de conta, cancelar consultas pendentes e limpar o cache privado, sem mostrar dados do usuário anterior.

## 3. Carrinho de visitante e mesclagem

O armazenamento local será usado somente para o carrinho temporário do visitante e preferências não privadas. Carrinho e pedidos de quem está logado permanecem no Lovable Cloud.

- Reutilizar as funções puras atuais para adicionar, alterar quantidades e remover itens do carrinho local.
- Na primeira atualização, recuperar o carrinho antigo do próprio navegador para não perder escolhas existentes.
- Ao entrar, mesclar o carrinho local ao carrinho da conta em uma transação. Um mesmo produto ocupa uma única linha; suas quantidades são somadas.
- Se a soma ultrapassar o limite atual de 99 unidades, pedir ajuste sem descartar quantidades silenciosamente.
- Identificar cada lote de mesclagem e usar registros existentes de `carts` como controle de processamento, para que tentativas repetidas não somem os itens novamente. Validar essa solução antes de aplicar a migração; se exigir outra coluna indispensável, explicar a mudança antes de executá-la.
- Apagar o carrinho local somente após confirmação do salvamento. Em erro, manter os itens e permitir tentar novamente.
- Vincular os pedidos antigos somente com prova de posse do cookie original e enquanto não tiverem proprietário; essa transferência não poderá ser repetida por outra conta.

Ao reabrir o site ou entrar em outro dispositivo, carregar o carrinho e o histórico da mesma conta. Revalidar ao retomar o app e depois das operações; manter a proteção de revisão contra alterações concorrentes.

## 4. Ajustes pontuais de responsividade

- Estender a barra inferior existente com acesso ao menu secundário; usar o `Sheet` atual para conta e itens secundários.
- Manter o header no desktop, sem criar uma segunda versão das telas.
- Ajustar somente os grids, espaçamentos e controles necessários nas telas existentes.
- Garantir áreas de toque de pelo menos 44 × 44 px, inclusive aumentar/diminuir, remover e fechar painéis.
- Considerar safe areas superior, inferior e laterais e a altura útil quando o teclado abrir.
- Impedir rolagem horizontal da página. Manter o deslizamento intencional das categorias dentro de seu próprio contêiner.
- Exibir estados de carregamento, erro com tentativa novamente e vazio para carrinho e histórico; distinguir visitante, sincronização e conta conectada.

## 5. PWA e isolamento de plataforma

- Adicionar manifest com nome Macneck, ícones adequados, cores atuais e modo standalone.
- Atualizar os metadados de instalação, theme color, apple-touch-icon e viewport.
- Não adicionar service worker nem prometer funcionamento offline: o pedido atual é de preparação e instalação, e os dados dependem da conexão.
- Criar `src/lib/platform.ts` como único ponto para detecção de plataforma e acesso ao armazenamento temporário.
- Deixar interfaces para futura integração com voltar do Android e status bar, com comportamento seguro no web e sem imports nativos espalhados nas telas.
- Não instalar plugins de permissões, câmera, localização ou notificações que o cardápio não utiliza.

## 6. Preparação para Capacitor e hospedagem futura

- Preparar `capacitor.config.ts` para uso futuro externo ao Lovable, com appName Macneck, appId provisório `app.macneck.cardapio` e endereço de hospedagem configurável.
- Usar o endereço publicado atual como referência de hospedagem; não usar URLs de preview nem credenciais no arquivo.
- Documentar a troca do endereço para outro servidor HTTPS, incluindo caminhos de imagens, callbacks de login e configuração de ambiente.
- Não criar a pasta Android, não gerar APK/AAB e não afirmar que o Android foi testado.

### Limite importante do pacote local

O projeto atual depende de SSR e funções de servidor. Copiar os arquivos estáticos para o Capacitor não substitui esse servidor. Para futura hospedagem externa, o pacote completo precisará de um host compatível com o runtime do TanStack Start, mantendo acesso ao mesmo Lovable Cloud. O `webDir` não será apontado para uma saída que não tenha uma entrada HTML válida.

A futura opção de empacotar as telas localmente no Android deverá ser validada separadamente, principalmente quanto à comunicação com o servidor e ao login. Nesta etapa, preparar configuração e documentação, não converter o projeto para SPA nem reescrever as telas.

## 7. Verificação e critérios de aceite

- Testar a versão web em 320, 390, 768 e 1280 px, navegação inferior, menu secundário, teclado e áreas de toque.
- Validar adicionar, alterar, remover, finalizar, editar pedidos e removê-los sem regressões.
- Testar mesclagem sem linhas duplicadas, repetição após erro, limite de quantidade e preservação dos dados antigos.
- Testar duas contas e dois contextos de navegador: recuperação dos mesmos dados da conta, isolamento entre contas, logout e atualização concorrente.
- Exercitar as políticas no banco com clientes autenticados e confirmar que visitantes não leem pedidos privados.
- Confirmar manifest e ícones servidos corretamente, versão web sem imports nativos incompatíveis e verificações do projeto sem erros.
- Registrar como pendentes quaisquer verificações que dependam de contas, configuração externa ou dispositivo Android indisponível, sem apresentá-las como concluídas.

## Detalhes técnicos e arquivos envolvidos

Editar pontualmente `src/routes/index.tsx`, `src/routes/__root.tsx`, `src/styles.css`, os componentes de `src/components/menu/`, os módulos `storefront` e os testes existentes. Adicionar somente os módulos de conta/plataforma necessários, manifest, ícones e configuração/documentação de Capacitor.

Aplicar mudanças de schema pela ferramenta de migração do Lovable Cloud, não editar tipos gerados ou histórico manualmente. Reutilizar TanStack Query e as funções de servidor existentes, com validação de identidade e RLS nas operações de conta. Atualizar as decisões de arquitetura no `AGENTS.md` durante a implementação.

## Entrega e passos manuais

Ao concluir, listar brevemente o que mudou e o que foi verificado. Os passos manuais serão:

1. Conectar o projeto ao GitHub em **Project settings → Git** e clonar o repositório criado pela integração. Essa conexão é feita pelo proprietário no Lovable.
2. Publicar as alterações do site no Lovable; a configuração de hospedagem externa permanece para uma etapa futura.
3. Quando optar pelo Android, confirmar appId definitivo, preparar Android Studio/JDK/SDK, gerar e validar o projeto Capacitor, assinatura e AAB em dispositivo real.
4. Publicar na Play Store com conta de desenvolvedor, ficha, política de privacidade e requisitos vigentes. A preparação não garante aprovação pela loja.

Não haverá pagamento, envio de pedidos para outro canal, outro backend ou duplicação do catálogo.
