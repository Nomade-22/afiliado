## Versão 0.9.0

- Capturar pendentes abre apenas anúncios distintos sem descrição válida ou sem fotos; não revisa o catálogo completo ou imagens já cadastradas.
- Para atualizar um anúncio completo, abra-o diretamente no Chrome e use a captura manual.
- Captura experimental de vídeo: quando o próprio anúncio expõe um MP4/WebM público de CDN Shopee, guarda somente a URL, sem download ou upload do arquivo. Abra o vídeo na galeria antes da captura manual. URLs privadas, blob, tokens e formatos não suportados são ignorados. O vídeo é exibido na página de detalhes sob demanda, sem autoplay. Use somente mídia cuja reprodução seja autorizada.

# Vivi · Captura Shopee desktop (catálogo)

## Versão 0.8.1

Corrige o início do lote quando duas ofertas do catálogo apontam ao mesmo anúncio Shopee. Cada par loja/item entra uma única vez na fila, sem apagar ofertas. O erro de início permanece visível em vez de desaparecer na atualização automática do status.

## Versão 0.8.0

O painel ADM de importação agora consulta os anúncios ativos do catálogo, sem a restrição anterior de 20 produtos. Na extensão, abra a aba ADM autenticada, selecione **Capturar pendentes do catálogo** e, para a primeira rodada de recuperação, marque **Revisar também produtos que já têm fotos**. A execução abre os produtos sequencialmente, até 500 por lote. O modo contínuo de navegação permanece limitado a 20 por sessão.

O coletor prefere a variante de maior tamanho identificável quando a mesma foto aparece várias vezes. Durante o lote, tenta carregar a versão sem sufixo de miniatura do CDN Shopee e valida suas dimensões antes de substituí-la. O backend aceita uma galeria de mesmo tamanho com menos URLs de miniaturas. Uma URL sem sufixo por si só não garante alta resolução. É necessário validar no Chrome real.

A atualização é restrita ao ADM e a produtos ativos com IDs correspondentes. Não altera preços, links, comissões, capas ou status. O visitante da vitrine não inicia capturas. Atualize a extensão local para 0.8.0 antes de executar o lote.

## Histórico do piloto 0.7.0


Versão **0.7.0**. Agora há dois modos: **um clique**, já validado no Chrome, e **captura contínua opcional** para anúncios visitados. As capturas vão para o histórico administrativo e agora sincronizam fotos e descrições válidas dos mesmos produtos, até vinte anúncios. Preços, comissões, links de afiliado e capas não são alterados.

## Ampliação do piloto para 20 produtos (23/11/2026)

- O painel ADM exibe os dez produtos anteriores e acrescenta mais dez anúncios ativos da própria loja. Os IDs dos produtos são identificados no banco da Vivi, sem cadastrar ofertas duplicadas.
- Foram aplicadas às ofertas correspondentes as **13 galerias de fotos** já capturadas; **10 descrições completas** foram transferidas para campos que estavam vazios. Preços, links de afiliado, comissões e imagens de capa não mudaram.
- A partir da versão 0.7.0, novas fotos e descrições válidas também completam automaticamente o anúncio correspondente no catálogo, além do registro no histórico de testes. Capturas parciais nunca apagam conteúdo bom.
- A extensão versão 0.7.0 aceita até 20 candidatos no lote e no contador de sessão. Atualize os arquivos locais e recarregue o painel ADM para usar essa capacidade.

## Melhoria 0.7.0 — aproveitar dados de diferentes tentativas

- Quando o anúncio direto não traz todas as informações, o botão do card tenta três caminhos públicos **do mesmo item**: `/product/LOJA/ITEM`, `/opaanlp/LOJA/ITEM` e `/-i.LOJA.ITEM`.
- Pode aproveitar fotos de uma rota e descrição de outra, mas nunca dados de produtos parecidos com IDs diferentes.
- A gravação mantém a descrição já existente se a próxima tentativa vier vazia e nunca troca a galeria atual por outra com menos fotos.
- O servidor sincroniza automaticamente somente descrições antes vazias e galerias mais completas com a página pública da oferta correspondente.
- Se nenhum caminho mostrar a descrição, ela segue pendente, mas as fotos válidas continuam salvas.

## Atualizar a extensão instalada

1. Baixe o projeto atualizado no GitHub (Download ZIP), extraia e entre na pasta `tools/vivi-shopee-extension`.
2. Substitua os arquivos da extensão instalada pelos novos. A pasta agora deve incluir `manifest.json`, `popup.html`, `popup.js`, `capture-page.js` e `background.js`.
3. Abra `chrome://extensions`, ative Modo do desenvolvedor se necessário e clique em **Atualizar** na extensão Vivi; caso o Chrome não encontre os novos arquivos, use **Carregar sem compactação** apontando para a pasta correta.
4. Abra `https://ofertas-da-vivi.vercel.app/adm#teste-importacao` e faça login administrativo.

## Correção 0.5.1 — erro "Failed to construct 'URL': Invalid URL"

O Chrome às vezes oculta `tab.url` do service worker por não ter permissão `tabs` geral. A extensão **não precisa** solicitar acesso irrestrito: agora a ponte `adm-bridge.js`, executada apenas no domínio exato do ADM da Vivi, confirma `location.origin` e `location.pathname` antes da abertura da Shopee. Existe uma mensagem explicativa quando a aba não puder ser validada.

**Depois de substituir os arquivos locais da extensão, atualize em `chrome://extensions` e recarregue a aba ADM (Ctrl+Shift+R).** Em seguida, teste novamente o botão do card. Não apaga nenhuma captura.

## Botão Capturar com a Vivi em cada produto (novo)

Depois de atualizar a extensão e recarregar `https://ofertas-da-vivi.vercel.app/adm#teste-importacao`, cada card da lista de vinte produtos mostra **Abrir anúncio** e **Capturar com a Vivi** lado a lado no Chrome desktop.

1. Faça login no painel ADM da Vivi.
2. Clique em **Capturar com a Vivi** no produto desejado. O site envia a solicitação à extensão instalada pela ponte local `adm-bridge.js`; não há ID de extensão fixo nem tentativa de executar scripts de extensão diretamente pelo site.
3. A extensão consulta a lista de vinte produtos do servidor, confere IDs e verifica a permissão do Chrome para ler `shopee.com.br`.
4. Ela abre temporariamente o anúncio em uma aba do Chrome, aguarda o carregamento e coleta título, galeria e descrição.
5. Só grava dados completos usando a própria sessão administrativa no endpoint de teste `/api/admin/scrapling-test/extension`. Em seguida, fecha a aba temporária, volta ao ADM, atualiza o card e indica **Salvo** ou **Revisar**.
6. O botão pode completar `product_description` e `product_images` da mesma oferta em `vivi_offers`, sem alterar preço, capa, comissão ou URL afiliada. **Abrir anúncio** segue funcionando separadamente.

**Permissão inicial**: se o Chrome disser que a extensão ainda não tem acesso à Shopee, clique no ícone Vivi, escolha **Ativar captura contínua** para autorizar os domínios Shopee e depois **Pausar captura contínua**. Assim o botão do painel pode usar a permissão já concedida sem capturas passivas. Você pode revogá-la em `chrome://extensions`.

**Se a extensão não for detectada**: confira se a pasta instalada inclui `adm-bridge.js`, se a extensão está ativada e se a aba ADM foi recarregada depois da atualização. O site não consegue acionar a extensão antiga que não tem a ponte.

## Capturar todos os anúncios pendentes com um clique (novo)

1. Abra **https://ofertas-da-vivi.vercel.app/adm#teste-importacao** e faça login.
2. Clique no ícone da extensão Vivi **enquanto estiver na aba ADM**. Escolha **Capturar pendentes do piloto**.
3. Autorize o acesso apenas às páginas Shopee (o Chrome perguntará se ainda não estiver autorizado).
4. A extensão consulta a lista **atual** de até vinte produtos do teste e seleciona apenas aqueles que não têm captura ou cuja descrição tem menos de 50 caracteres, ou sem nenhuma foto.
5. Cada anúncio é aberto temporariamente em uma aba ativa do Chrome, lido com o coletor da extensão e enviado **diretamente à API autenticada da Vivi** quando há dados completos. A aba do anúncio é fechada antes do próximo.
6. Confira a contagem de salvos e falhas no popup da extensão; clique em **Pausar lote** para interromper. Confira os resultados no painel ADM após a execução.

**Importante:** a extensão não consegue operar remotamente no computador a partir do ChatGPT; esta ação roda dentro do seu próprio Chrome depois que você clicar no botão. Se a Shopee mostrar apenas uma página genérica, exigir login ou não renderizar imagens, esse produto será marcado para revisão e não será salvo. O sistema informa **salvo** somente quando o endpoint confirma a gravação. O modo contínuo é desligado ao iniciar o lote para impedir duplicatas. A vitrine pode receber novas fotos e descrições válidas, preservando preços e links.

## Captura contínua: sem clicar na extensão a cada produto

1. Clique no ícone da extensão Vivi e pressione **Ativar captura contínua**.
2. O Chrome solicitará permissão para acessar **somente** páginas `shopee.com.br` e `www.shopee.com.br`. Conceda apenas se quiser esse modo.
3. Navegue normalmente pelos anúncios dos **vinte produtos do piloto** na Shopee. Quando a página de um produto ativo carregar, a extensão tenta ler título, descrição e fotos (até três tentativas curtas).
4. Se os dados estiverem completos, ela abre **uma aba em segundo plano** para encaminhar o resultado ao teste da Vivi. Não tira você da Shopee. O servidor confirma a sessão ADM e a correspondência do produto.
5. Confira os resultados em ADM → Teste de importação. O popup mostra status da última captura e contador da sessão.
6. Clique **Pausar captura contínua** quando desejar. O modo também pausa automaticamente ao atingir vinte produtos distintos na sessão.
7. Para iniciar nova rodada, use **Reiniciar contador da sessão**. Essa ação não apaga os registros que já foram salvos no banco.

**Notas**: o modo contínuo é desligado por padrão; ativá-lo não produz uma coleta massiva da Shopee. Ele apenas reage a anúncios que você abre no Chrome. Produtos fora do piloto continuam rejeitados pelo backend e podem consumir um dos vinte espaços de tentativa. Capturas parciais não são transmitidas automaticamente.

## Captura manual (um clique)

- Com o modo contínuo desligado, abra um anúncio Shopee, clique no ícone da extensão Vivi e a captura começa automaticamente.
- Quando há título confiável, descrição com pelo menos 50 caracteres e uma foto, abre a aba ADM para o salvamento automático, sujeito à autenticação e às regras do piloto.
- Dados incompletos podem ser capturados novamente, encaminhados para revisão ou copiados em JSON.
- O botão **Capturar novamente** pode ser utilizado também enquanto o modo contínuo estiver ligado.

## Segurança e limites

- Usa `activeTab`, `scripting`, `clipboardWrite` e `storage`, com permissão de host **opcional** somente para o domínio Shopee.
- Não acessa cookies, senhas, avaliações privadas ou páginas em outros domínios.
- Os dados seguem pelo fragmento de URL até `/captura-vivi`; a ponte remove o fragmento do histórico e usa `sessionStorage` na aba criada até a autenticação ADM.
- O endpoint grava `vivi_extension_test_captures` e, com os mesmos IDs conferidos, pode atualizar somente `product_description` e `product_images` em `vivi_offers`. Não altera preços, links, cookies, comissões ou capas.
- O Chrome pode limitar a automação em páginas com login, bloqueios ou renderização tardia. Nem a extensão nem o site conseguem garantir extração de todo anúncio.
- Abas de fundo criadas pela extensão podem permanecer abertas para você conferir o resultado. O contador impede envio repetido do mesmo ID na sessão.
