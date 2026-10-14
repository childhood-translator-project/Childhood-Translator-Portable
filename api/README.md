[GithubCopilot]

# Childhood-Translator Portable API

This folder contains two maintained analysis pipelines that share the same
platform-neutral Core, input contract, grounding assets, schemas, and final
safety invariants.

## Architecture

```text
src/
  core/
    contracts.ts
    modelClient.ts
    framework/
    pipeline/
  adapters/
    model/
      modelErrors.ts
      openAiCompatibleModelClient.ts
      alibabaQwenModelClient.ts
      createModelClient.ts
      azureOpenAiModelClient.ts
    hosts/
      azureFunctions/
```

`core` does not import Azure, Supabase, Taro, Node environment variables, or
Deno APIs. It receives a `StructuredModelClient` through dependency injection.
The model transport and Azure Functions HTTP handlers are adapters that can be
replaced without changing the analysis rules or pipeline. The active provider
is selected explicitly through `MODEL_PROVIDER`; the Qwen path uses Alibaba
Cloud Model Studio's OpenAI-compatible Chat Completions endpoint.

| Route | Pipeline | Model-call behavior |
| --- | --- | --- |
| `POST /api/analyze` | Single-Call baseline | 0 calls for explicit urgent risk; otherwise one generation call with at most one corrective rewrite |
| `POST /api/analyze-v2` | Multi-Stage | 0 calls for explicit urgent risk, 1 for semantic urgent risk, or 3 for Risk Analyst, structured generation, and Output Reviewer |

Both pipelines use the same five product stages:

1. Input Contract
2. Risk Gate
3. Psychological Grounding Assembly
4. Structured Generation
5. Output Guard

In Multi-Stage mode, Risk Gate adds a strict-schema semantic risk call and
Output Guard adds an independent strict-schema reviewer before deterministic
release checks. The orchestration is bounded and has no agent retry loop.

## Configuration

Copy `local.settings.example.json` to `local.settings.json` and configure it
with resources owned by the person or organization running the deployment:

| Setting | Required | Purpose |
| --- | --- | --- |
| `MODEL_PROVIDER` | Yes | `alibaba-qwen` for the Qwen migration branch |
| `MODEL_BASE_URL` | Yes | Regional Model Studio OpenAI-compatible base URL, without `/chat/completions` |
| `MODEL_NAME` | Yes | Qwen model identifier, initially `qwen3.7-plus` |
| `MODEL_API_KEY` | Yes | Server-side Model Studio API key; never expose it to the client |
| `MODEL_TIMEOUT_MS` | No | Request timeout, bounded from 5 to 60 seconds |
| `MODEL_MAX_REQUESTS_PER_PROCESS` | Local development | Stops new model calls after a process-local request limit |
| `MODEL_MAX_TOTAL_TOKENS_PER_PROCESS` | Local development | Stops new model calls after the process reaches a reported token limit |
| `ALLOWED_ORIGINS` | Yes | Comma-separated browser origins; use `*` only for local demos |

Create the API key in the same Model Studio region as `MODEL_BASE_URL`. For
China (Beijing), the recommended production URL is
`https://<workspace-id>.cn-beijing.maas.aliyuncs.com/compatible-mode/v1`.
Keep the key in `api/local.settings.json` for local development or in the
hosting platform's server-side secret store. Never add it to frontend
environment variables or source control.

The Azure OpenAI adapter remains available for compatibility. Selecting
`MODEL_PROVIDER=azure-openai` uses the existing `AZURE_OPENAI_*` settings, but
the included Bicep profile is intentionally configured for the Qwen migration.

## Commands

```powershell
pnpm install
pnpm check
pnpm test
pnpm build
```

Run locally with Azure Functions Core Tools:

```powershell
pnpm start
```

To use the isolated Hackathon ports:

```powershell
pnpm start:dual
```

Both HTTP routes are loaded by the same Function host. Pipeline selection is a
client or caller concern rather than a server deployment branch.

The deployed function uses anonymous trigger authorization because Azure Static Web Apps linked-backend authentication protects the public route. Do not expose the Function App without the linked-backend access restriction, and do not place a Function key in browser or mini-program source code.

The request remains backward compatible with the current frontend because only `eventDescription` is required. Age, locale, request type, child context, and previous turns can be added incrementally.

The development limits are process-local safeguards, not subscription billing controls. They reset when the
Function host restarts and do not replace Azure Cost Management budgets, deployment quotas, or production
rate limiting. The API logs provider, model, and token counts without logging
family descriptions.

## Privacy and logging

- The function does not persist requests or responses.
- Application logs record request type, locale, safety level, and pipeline version, not the family description.
- Production CORS origins must be explicitly configured.
- Real family descriptions must not be copied into source code, tests, or documentation.
