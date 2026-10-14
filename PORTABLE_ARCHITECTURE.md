# Portable Architecture and Handoff

## Purpose

This distribution keeps compatibility with the original
`asb999/Childhood-Translator` application while separating the guarded analysis
logic from a specific model provider or serverless host.

The Taro and React application remains the product shell. Supabase remains
available for the original analysis fallback, speech functions, and optional
history storage. Azure is an additional analysis host, not a requirement for
using the frontend framework.

## Module boundaries

```text
Taro + React UI
        |
        v
Frontend Analysis Client
        |
        +-- Legacy Supabase Analysis
        |
        +-- Portable HTTP Analysis API
                  |
                  v
             Pipeline Core
                  |
                  v
        StructuredModelClient
                  |
                  +-- Azure OpenAI adapter
                  +-- Alibaba Cloud Model Studio Qwen adapter
```

The API source is organized as:

```text
api/src/
  core/
    contracts.ts
    modelClient.ts
    framework/
    pipeline/
  adapters/
    model/
      azureOpenAiModelClient.ts
      alibabaQwenModelClient.ts
      openAiCompatibleModelClient.ts
      createModelClient.ts
    hosts/
      azureFunctions/
```

The original Supabase functions remain under:

```text
supabase/functions/
  analyze-event/
  speech-to-text/
  text-to-speech/
```

## Compatibility decisions

1. Taro, React, Zustand, and the original page structure are retained.
2. The legacy Supabase `analyze-event` function remains the default when
   `TARO_APP_ANALYSIS_API_URL` is empty.
3. Single-Call and Multi-Stage routes share the same Core.
4. Multi-turn and rewrite controls are enabled only when the portable API is
   configured.
5. Analysis execution and history persistence are independent. Portable API
   results can still be stored in Supabase when Supabase is configured.
6. The V1 fields `severityLevel`, `emotionTags`, `needHint`, and `suggestions`
   remain present for original UI compatibility.
7. `MODEL_PROVIDER` is allowlisted by the server-side factory. The current
   values are `alibaba-qwen` and `azure-openai`; an unknown provider fails
   closed during configuration.

## Adding another model provider

Implement `StructuredModelClient` from:

```text
api/src/core/modelClient.ts
```

The adapter and shared transport are responsible for:

- authentication;
- endpoint and model configuration;
- structured-output request formatting;
- timeout handling;
- provider error normalization;
- usage and budget telemetry that does not log caregiver content.

The adapter must not add provider-specific types to Core contracts.

## Safe configuration

This repository contains templates only:

- `.env.example`;
- `api/local.settings.example.json`.

Create local, ignored copies before running the project. Use resources owned by
the receiving organization. Never commit:

- subscription, tenant, or resource identifiers;
- API keys, tokens, cookies, certificates, or connection strings;
- deployed endpoint names associated with a real organization;
- personal email addresses or account identifiers;
- real family descriptions or production data.

The included Bicep example deploys the Azure Functions host and receives the
model provider, base URL, model name, and API key as deployment parameters. The
API key is an `@secure()` parameter and becomes a server-side Function App
setting. It must never be exposed through a `TARO_APP_*` client variable.

For Alibaba Cloud Model Studio, the receiving organization must create its own
account, activate Model Studio, and create the Workspace ID and API key in the
same region. See `docs/QWEN_MODEL_PROVIDER.md`.

## Recommended GitHub handoff

1. Create a new private repository owned by the intended organization.
2. Copy this folder without `node_modules`, `dist`, `.env`, or
   `api/local.settings.json`.
3. Review `LICENSE` and confirm the project-code license with the NGO.
4. Commit `THIRD-PARTY-NOTICES.md` with the source.
5. Enable secret scanning and push protection.
6. Create new model-provider, Supabase, Azure host, and mini-program resources
   under the receiving organization's accounts.
7. Grant collaborators only the access required for their role.

## Validation before every release

Run:

```powershell
pnpm install --frozen-lockfile
pnpm lint
pnpm build:h5

pnpm --dir api install --frozen-lockfile
pnpm --dir api check
pnpm --dir api test
```

Then scan tracked files for secrets and confirm that ignored local files are not
present in the release package.
