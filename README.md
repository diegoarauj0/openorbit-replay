# openorbit-reply

<div align="center">

![GitHub repo size](https://img.shields.io/github/repo-size/diegoarauj0/openorbit-reply?style=for-the-badge)
![TypeScript](https://img.shields.io/badge/TypeScript-007ACC?style=for-the-badge&logo=typescript&logoColor=white)
![NestJS](https://img.shields.io/badge/Nest.js-%23E0234E.svg?style=for-the-badge&logo=nestjs&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-43853D?style=for-the-badge&logo=node.js&logoColor=white)

</div>

**OpenOrbit Reply** é um servidor de retransmissão de mensagens baseado em WebSocket, desenvolvido para integrar a infraestrutura de comunicação do OpenOrbit.

Sua responsabilidade é gerenciar conexões, autenticar peers por meio de criptografia de chave pública e encaminhar mensagens entre clientes autenticados.

O servidor utiliza chaves públicas X25519 como identificadores dos peers e HPKE para implementar um mecanismo de autenticação *challenge–response*, permitindo verificar a posse de uma chave privada sem transmiti-la ao servidor.

O conteúdo das mensagens é tratado como dados opacos: o servidor não interpreta, criptografa ou armazena seu conteúdo. A proteção das mensagens é responsabilidade dos clientes.

## Funcionalidades

- **Gerenciamento de conexões:** registro, identificação e remoção de peers conectados.
- **Autenticação criptográfica:** verificação de posse de chaves privadas por meio de HPKE.
- **Identidade por chave pública:** utilização de chaves públicas X25519 para identificar e localizar peers.
- **Descoberta de peers:** consulta e listagem paginada de peers, disponíveis apenas para conexões autenticadas.
- **Retransmissão de mensagens:** encaminhamento de mensagens entre peers autenticados.
- **Comunicação WebSocket:** protocolo baseado em eventos com respostas correlacionadas por `requestId`.
- **Validação de payloads:** validação e transformação de dados recebidos.
- **Tratamento padronizado de erros:** respostas de exceção com códigos e informações estruturadas.
- **Observabilidade:** integração com NestJS Observe para coleta de logs, métricas e traces.

## Arquitetura

O OpenOrbit Reply funciona como um intermediário de comunicação entre clientes independentes.

Cada conexão WebSocket representa um peer. Após estabelecer uma conexão, o cliente pode realizar a autenticação utilizando sua chave pública. Uma vez autenticado, pode descobrir outros peers e enviar mensagens destinadas a eles.

```text
                 OpenOrbit Reply
                WebSocket Server
                       |
          +------------+------------+
          |            |            |
       Peer A        Peer B       Peer C
          |            |            |
          +------------+------------+
                 Message Relay
```

O servidor não participa da criação das identidades criptográficas nem mantém as chaves privadas dos clientes. Sua responsabilidade é verificar a autenticação e realizar o encaminhamento das mensagens.

### Fluxo de comunicação

1. **Conexão:** o cliente estabelece uma conexão WebSocket e recebe uma identificação interna.
2. **Autenticação:** o cliente apresenta sua chave pública e responde a um desafio criptográfico.
3. **Descoberta:** o cliente pode consultar a existência de outros peers autenticados ou listar conexões disponíveis.
4. **Comunicação:** o cliente envia uma mensagem identificando o destinatário por sua chave pública.
5. **Retransmissão:** o servidor encaminha o conteúdo ao destinatário e confirma a operação ao remetente.

### Organização dos módulos

A aplicação utiliza uma arquitetura modular baseada no NestJS.

| Módulo | Responsabilidade |
| --- | --- |
| `PeersModule` | Gerenciamento de conexões, estado dos peers e descoberta. |
| `AuthModule` | Autenticação, gerenciamento de desafios e proteção dos eventos. |
| `MessagesModule` | Recebimento, encaminhamento e confirmação de mensagens. |
| `ObserveModule` | Integração com o sistema de observabilidade. |

O estado das conexões é administrado pelo `PeerService`, que mantém os registros e índices necessários para localizar peers por conexão ou chave pública.

## Tecnologias

| Tecnologia | Utilização |
| --- | --- |
| [TypeScript](https://www.typescriptlang.org/) | Linguagem de desenvolvimento. |
| [NestJS 12](https://nestjs.com/) | Framework e organização da aplicação. |
| [WebSocket (`ws`)](https://github.com/websockets/ws) | Comunicação em tempo real. |
| [@hpke/core](https://github.com/dajiaji/hpke-js) | Implementação de HPKE. |
| [@hpke/dhkem-x25519](https://github.com/dajiaji/hpke-js) | Mecanismo de encapsulamento de chaves X25519. |
| [class-validator](https://github.com/typestack/class-validator) | Validação dos payloads. |
| [class-transformer](https://github.com/typestack/class-transformer) | Transformação dos dados recebidos. |
| [Vitest](https://vitest.dev/) | Testes unitários e de integração E2E. |
| [oxlint](https://oxc.rs/docs/guide/usage/linter.html) | Análise estática do código. |
| [Prettier](https://prettier.io/) | Formatação do código. |
| [NestJS Observe](https://observe.nestjs.com/) | Observabilidade da aplicação. |

### Configuração criptográfica

A autenticação utiliza a seguinte configuração HPKE:

| Componente | Algoritmo |
| --- | --- |
| KEM | DHKEM-X25519-HKDF-SHA256 |
| KDF | HKDF-SHA256 |
| AEAD | AES-128-GCM |

## Instalação

### Pré-requisitos

- Node.js 20.19+ ou 22+.
- npm.

### Clonando o repositório

```bash
git clone https://github.com/diegoarauj0/openorbit-reply.git

cd openorbit-reply

npm install
```

### Variáveis de ambiente

O servidor possui três variáveis de ambiente, todas opcionais.

| Variável | Padrão | Descrição |
| --- | --- | --- |
| `PORT` | `3000` | Porta utilizada pelo servidor. |
| `OBSERVE_APP_KEY` | `YOUR_APP_KEY` | Chave de autenticação do NestJS Observe. |
| `OBSERVE_APP_SECRET` | `YOUR_APP_SECRET` | Segredo de autenticação do NestJS Observe. |

Para utilizar a observabilidade em produção, configure as credenciais correspondentes.

## Executando

### Desenvolvimento

```bash
# Inicialização com watch mode
npm run start:dev

# Inicialização sem watch mode
npm start

# Inicialização em modo de depuração
npm run start:debug
```

### Produção

```bash
# Compilação
npm run build

# Inicialização
npm run start:prod
```

Após iniciar a aplicação, o servidor WebSocket estará disponível em:

```text
ws://localhost:3000
```

A porta pode ser alterada por meio da variável `PORT`.

## Protocolo WebSocket

A comunicação utiliza mensagens JSON com um envelope padronizado:

```json
{
  "event": "reply.message.send",
  "data": {
    "requestId": "request-uuid",
    "to": "public-key-hex",
    "content": "message-content-hex"
  }
}
```

O campo `event` identifica a operação, enquanto `data` contém os parâmetros correspondentes.

O campo `requestId` é opcional. Quando não informado, o servidor gera um UUID e o utiliza na resposta, permitindo correlacionar solicitações e respostas. As respostas seguem o mesmo formato, utilizando eventos com o prefixo `push`.

### Eventos disponíveis

Os eventos de autenticação são públicos. Os demais eventos exigem que o peer esteja autenticado; caso contrário, o servidor responde com o evento `exception` e tipo `WS_EXCEPTION`.

#### Autenticação

| Evento | Direção | Descrição |
| --- | --- | --- |
| `reply.auth.authenticate` | Cliente → Servidor | Inicia a autenticação apresentando a chave pública. |
| `reply.auth.verify` | Cliente → Servidor | Envia a resposta ao desafio criptográfico. |
| `reply.auth.logout` | Cliente → Servidor | Encerra a autenticação do peer. |

As respostas utilizam os eventos `push.auth.authenticate` e `push.auth.verify`.

#### Descoberta de peers

| Evento | Direção | Descrição |
| --- | --- | --- |
| `reply.peer.find_peer_by_public_key` | Cliente → Servidor | Consulta se existe um peer autenticado com determinada chave pública. |
| `reply.peer.find_all_peers` | Cliente → Servidor | Lista os peers conectados com suporte a paginação. |

As respostas utilizam os respectivos eventos `push.peer.find_peer_by_public_key` e `push.peer.find_all_peers`.

Esses eventos exigem autenticação prévia do peer.

#### Mensagens

| Evento | Direção | Descrição |
| --- | --- | --- |
| `reply.message.send` | Cliente → Servidor | Envia uma mensagem para outro peer autenticado. |
| `push.message.send.receive` | Servidor → Cliente | Entrega uma mensagem recebida. |
| `push.message.send.delivered` | Servidor → Cliente | Confirma que o servidor encaminhou a mensagem ao destinatário. |

Esses eventos exigem autenticação prévia do peer.

### Autenticação

O processo de autenticação utiliza um mecanismo *challenge–response* baseado em HPKE.

1. O cliente envia sua chave pública X25519.
2. O servidor gera um desafio aleatório de 32 bytes.
3. O desafio é criptografado utilizando a chave pública apresentada pelo cliente.
4. O cliente descriptografa o desafio utilizando sua chave privada.
5. O cliente envia o desafio descriptografado ao servidor.
6. O servidor compara a resposta com o desafio original e autentica o peer caso sejam correspondentes.

A chave privada nunca é transmitida ao servidor.

Após a autenticação, o peer pode acessar os eventos de descoberta e de mensagens. Os eventos de autenticação permanecem disponíveis sem autenticação para permitir o início do fluxo.

### Retransmissão de mensagens

A entrega de mensagens utiliza a chave pública do destinatário como identificador.

O servidor verifica se o remetente está autenticado, localiza o destinatário e encaminha o conteúdo recebido sem modificações.

O campo `content` é representado em hexadecimal e tratado como bytes opacos.

**Importante:** a confirmação `push.message.send.delivered` indica que o servidor conseguiu executar o envio ao socket do destinatário. Ela não garante que o cliente recebeu ou processou a mensagem.

### Tratamento de erros

Erros são comunicados por meio do evento `exception`, seguindo uma estrutura padronizada:

```json
{
  "event": "exception",
  "data": {
    "requestId": "request-uuid",
    "type": "VALIDATION_ERROR",
    "message": "Invalid WebSocket payload",
    "details": null
  }
}
```

Principais códigos de erro:

| Código | Descrição |
| --- | --- |
| `VALIDATION_ERROR` | Payload inválido. |
| `WS_EXCEPTION` | Evento rejeitado por falta de autenticação ou permissão. |
| `INVALID_PEER` | Peer inexistente. |
| `INVALID_PEER_STATUS` | Estado incompatível com a operação. |
| `ALREADY_AUTHENTICATED` | Peer já autenticado. |
| `PUBLIC_KEY_IN_USE` | Chave pública já utilizada por outro peer autenticado. |
| `RECIPIENT_NOT_CONNECTED` | Destinatário não está disponível. |
| `DELIVERY_FAILED` | Falha ao encaminhar a mensagem. |
| `INTERNAL_ERROR` | Erro interno do servidor. |

## Testes

O projeto utiliza Vitest para testes unitários e E2E.

```bash
# Testes unitários
npm test

# Testes em watch mode
npm run test:watch

# Testes E2E
npm run test:e2e

# Cobertura de testes
npm run test:cov
```

Os testes E2E inicializam a aplicação NestJS com o adaptador WebSocket e realizam operações utilizando conexões reais de clientes WebSocket.

A autenticação criptográfica também é executada durante os testes, utilizando a implementação HPKE.

## Observabilidade

O projeto utiliza [NestJS Observe](https://observe.nestjs.com/) para instrumentação e monitoramento da aplicação.

A integração permite coletar:

- Logs.
- Métricas.
- Traces.
- Erros.

As credenciais são configuradas por meio de `OBSERVE_APP_KEY` e `OBSERVE_APP_SECRET`.

## Licença

Consulte o arquivo [LICENSE](./LICENSE).

