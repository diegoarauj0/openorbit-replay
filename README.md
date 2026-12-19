# OpenOrbit Replay

<div align="center">

![GitHub repo size](https://img.shields.io/github/repo-size/diegoarauj0/openorbit-replay?style=for-the-badge)
![GitHub License](https://img.shields.io/github/license/diegoarauj0/openorbit-replay?style=for-the-badge)

![TypeScript](https://img.shields.io/badge/TypeScript-007ACC?style=for-the-badge&logo=typescript&logoColor=white)
![NestJS](https://img.shields.io/badge/NestJS-E0234E?style=for-the-badge&logo=nestjs&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-43853D?style=for-the-badge&logo=node.js&logoColor=white)
![WebSocket](https://img.shields.io/badge/WebSocket-010101?style=for-the-badge&logo=socketdotio&logoColor=white)

</div>

## 📑 Sumário

- [Visão geral](#-visão-geral)
- [Tecnologias](#️-tecnologias)
- [Arquitetura](#️-arquitetura)
- [Instalação](#-instalação)
- [Configuração](#️-configuração)
- [Executando o servidor](#️-executando-o-servidor)
- [Protocolo WebSocket](#-protocolo-websocket)
- [Autenticação](#-autenticação)
- [Descoberta de peers](#-descoberta-de-peers)
- [Retransmissão de mensagens](#-retransmissão-de-mensagens)
- [Tratamento de erros](#️-tratamento-de-erros)
- [Testes](#-testes)
- [Observabilidade](#-observabilidade)
- [Projetos relacionados](#-projetos-relacionados)
- [Licença](#-licença)

## 📚 Visão geral

**OpenOrbit Replay** é um servidor de retransmissão de eventos baseado em WebSocket, desenvolvido para integrar a infraestrutura de comunicação do [OpenOrbit](https://github.com/diegoarauj0/openorbit-app).

Sua responsabilidade é gerenciar conexões, autenticar peers por meio de criptografia de chave pública, permitir a descoberta de peers conectados e encaminhar mensagens entre eles.

Os peers são identificados por suas chaves públicas X25519. A autenticação utiliza HPKE em um fluxo *challenge–response*, permitindo verificar a posse da chave privada sem transmiti-la ao servidor.

O conteúdo das mensagens é tratado como dado opaco: o servidor não interpreta nem modifica o conteúdo encaminhado. A proteção criptográfica das mensagens é responsabilidade dos clientes.

> **Nota:** o servidor mantém o estado das conexões em memória. Não utiliza banco de dados para armazenar peers ou mensagens de forma persistente.

## 🖥️ Tecnologias

| Tecnologia | Utilização |
| --- | --- |
| [TypeScript](https://www.typescriptlang.org/) | Linguagem de desenvolvimento. |
| [NestJS](https://nestjs.com/) | Framework e organização modular da aplicação. |
| [Node.js](https://nodejs.org/) | Runtime da aplicação. |
| [WebSocket](https://github.com/websockets/ws) | Comunicação em tempo real entre o servidor e os clientes. |
| [HPKE](https://github.com/dajiaji/hpke-js) | Mecanismo utilizado no desafio de autenticação. |
| [class-validator](https://github.com/typestack/class-validator) | Validação dos payloads recebidos. |
| [class-transformer](https://github.com/typestack/class-transformer) | Transformação dos dados recebidos. |
| [Vitest](https://vitest.dev/) | Testes unitários e E2E. |
| [oxlint](https://oxc.rs/docs/guide/usage/linter.html) | Análise estática do código. |
| [Prettier](https://prettier.io/) | Formatação do código. |
| [NestJS Observe](https://observe.nestjs.com/) | Instrumentação e observabilidade. |

### Configuração criptográfica

A autenticação utiliza a seguinte configuração HPKE:

| Componente | Algoritmo |
| --- | --- |
| KEM | DHKEM-X25519-HKDF-SHA256 |
| KDF | HKDF-SHA256 |
| AEAD | AES-128-GCM |

## 🏗️ Arquitetura

O OpenOrbit Replay funciona como intermediário de comunicação entre clientes independentes. Cada conexão WebSocket representa um peer conectado ao servidor.

```text
                  OpenOrbit Replay
                   WebSocket Server
                         |
          +--------------+--------------+
          |              |              |
        Peer A         Peer B         Peer C
          |              |              |
          +--------------+--------------+
                  Message Relay
```

O servidor não cria identidades criptográficas nem armazena chaves privadas. Ele mantém os registros de conexão, verifica a autenticação e encaminha os eventos destinados aos peers conectados.

### Fluxo de comunicação

1. O cliente estabelece uma conexão WebSocket.
2. O servidor registra a conexão como um peer ainda não autenticado.
3. O cliente inicia a autenticação apresentando sua chave pública.
4. Após a validação do desafio criptográfico, o peer passa a ter acesso aos eventos protegidos.
5. O peer pode consultar outros peers conectados e enviar mensagens.
6. O servidor encaminha as mensagens ao destinatário, quando ele está conectado.

### Módulos

| Módulo | Responsabilidade |
| --- | --- |
| `PeersModule` | Gerenciamento das conexões, estado dos peers e descoberta. |
| `AuthModule` | Autenticação, gerenciamento de desafios e controle de acesso aos eventos. |
| `MessagesModule` | Recebimento, encaminhamento e confirmação de mensagens. |
| `ObserveModule` | Integração com o sistema de observabilidade. |

O estado dos peers é mantido em memória pelo `PeerService`, que disponibiliza os registros necessários para localizar conexões por chave pública.

## 📦 Instalação

### Pré-requisitos

- **Node.js** 20.19+ ou 22+.
- **npm**.

Clone o repositório e instale as dependências:

```bash
git clone https://github.com/diegoarauj0/openorbit-replay.git

cd openorbit-replay

npm install
```

## ⚙️ Configuração

Crie um arquivo `.env` na raiz do projeto. Você pode utilizar o arquivo `.env.example` como referência.

| Variável | Padrão | Descrição |
| --- | --- | --- |
| `PORT` | `3000` | Porta utilizada pelo servidor. |
| `TRUST_PROXY` | `false` | Indica se a aplicação está atrás de um proxy confiável. |
| `CORS_ORIGINS` | `*` | Origens permitidas, separadas por vírgula. |
| `OBSERVE_APP_KEY` | — | Chave de autenticação do NestJS Observe. |
| `OBSERVE_APP_SECRET` | — | Segredo de autenticação do NestJS Observe. |

As credenciais do NestJS Observe são opcionais. Para utilizar a observabilidade em produção, configure os valores fornecidos pelo serviço.

Exemplo:

```env
PORT=3000
TRUST_PROXY=false
CORS_ORIGINS=*
OBSERVE_APP_KEY=
OBSERVE_APP_SECRET=
```

## ▶️ Executando o servidor

### Desenvolvimento

```bash
# Inicia o servidor em watch mode
npm run start:dev

# Inicia o servidor sem watch mode
npm start

# Inicia o servidor em modo de depuração
npm run start:debug
```

### Produção

```bash
# Compila a aplicação
npm run build

# Inicia a versão compilada
npm run start:prod
```

Após iniciar a aplicação, o servidor WebSocket estará disponível em:

```text
ws://localhost:3000
```

A porta pode ser alterada pela variável de ambiente `PORT`.

## 🔌 Protocolo WebSocket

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

- `event`: identifica a operação solicitada.
- `data`: contém os parâmetros da operação.
- `requestId`: identificador opcional utilizado para correlacionar solicitações e respostas.

Quando o cliente não informa um `requestId`, o servidor gera um UUID. As respostas utilizam eventos com o prefixo `push` e preservam o identificador da solicitação.

### Eventos disponíveis

Os eventos de autenticação podem ser utilizados antes da autenticação. Os demais eventos exigem um peer autenticado.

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
| `reply.peer.find_all_peers` | Cliente → Servidor | Lista os peers conectados, com suporte a paginação. |

As respostas utilizam os respectivos eventos `push.peer.find_peer_by_public_key` e `push.peer.find_all_peers`.

#### Mensagens

| Evento | Direção | Descrição |
| --- | --- | --- |
| `reply.message.send` | Cliente → Servidor | Solicita o envio de uma mensagem para outro peer. |
| `push.message.send.receive` | Servidor → Cliente | Entrega ao peer uma mensagem recebida. |
| `push.message.send.delivered` | Servidor → Remetente | Confirma que o servidor encaminhou a mensagem ao destinatário. |

## 🔐 Autenticação

O processo de autenticação utiliza um mecanismo *challenge–response* baseado em HPKE:

1. O cliente envia sua chave pública X25519 ao servidor.
2. O servidor gera um desafio aleatório de 32 bytes.
3. O desafio é encapsulado e criptografado utilizando a chave pública apresentada.
4. O cliente recupera o desafio utilizando sua chave privada.
5. O cliente envia o desafio recuperado ao servidor.
6. O servidor compara a resposta com o desafio original e autentica o peer se os valores forem correspondentes.

A chave privada nunca é transmitida ao servidor.

Após a autenticação, o peer pode acessar os eventos de descoberta e retransmissão de mensagens. O servidor também aplica limites de requisições aos eventos para reduzir abusos.

## 🔎 Descoberta de peers

Peers autenticados podem consultar outros peers conectados ao mesmo servidor.

A descoberta oferece duas operações:

- **Busca por chave pública:** verifica se existe um peer autenticado associado à chave pública informada.
- **Listagem de peers:** retorna os peers conectados utilizando os parâmetros de paginação `start` e `limit`.

A descoberta é limitada ao estado conhecido pelo servidor. Ela não representa uma lista global de usuários do OpenOrbit.

## 💬 Retransmissão de mensagens

O remetente identifica o destinatário por sua chave pública. O servidor verifica a autenticação do remetente, localiza o destinatário e encaminha o conteúdo recebido sem interpretá-lo ou modificá-lo.

O campo `content` é representado em hexadecimal e tratado como bytes opacos.

**Sobre a confirmação de entrega:** o evento `push.message.send.delivered` indica que o servidor conseguiu encaminhar a mensagem ao socket do destinatário. Isso não garante que a aplicação destinatária recebeu, persistiu ou processou o conteúdo.

O servidor não mantém uma fila persistente de mensagens. Se o destinatário não estiver conectado, o envio não poderá ser concluído.

## ⚠️ Tratamento de erros

Erros são comunicados pelo evento `exception`, utilizando uma estrutura padronizada:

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

## 🧪 Testes

O projeto utiliza Vitest para testes unitários e E2E.

```bash
# Executa os testes unitários
npm test

# Executa os testes em watch mode
npm run test:watch

# Executa os testes E2E
npm run test:e2e

# Gera relatório de cobertura
npm run test:cov
```

Os testes E2E inicializam a aplicação NestJS e realizam operações utilizando conexões WebSocket reais.

## 📊 Observabilidade

O projeto utiliza [NestJS Observe](https://observe.nestjs.com/) para instrumentação e monitoramento da aplicação.

A integração permite coletar logs, métricas e traces. As credenciais são configuradas por meio de `OBSERVE_APP_KEY` e `OBSERVE_APP_SECRET`.

## 🔗 Projetos relacionados

| Projeto | Descrição |
| --- | --- |
| [OpenOrbit App](https://github.com/diegoarauj0/openorbit-app) | Aplicação cliente que utiliza servidores Replay para descoberta e comunicação entre peers. |

## 📄 Licença

Este projeto está sob a licença MIT. Consulte o arquivo [LICENSE](./LICENSE) para mais informações.
