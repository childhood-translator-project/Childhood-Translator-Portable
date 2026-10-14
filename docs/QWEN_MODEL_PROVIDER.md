# Alibaba Cloud Model Studio Qwen Provider

## Scope

This repository variant adds Alibaba Cloud Model Studio Qwen as a server-side
model provider while preserving the platform-neutral analysis Core, the Azure
OpenAI compatibility adapter, both bounded analysis pipelines, and the existing
Taro and Supabase compatibility paths.

The Qwen integration does not require a separate copy of the application or a
provider-specific fork of the Core. Provider selection occurs in the API
adapter layer through `MODEL_PROVIDER`.

## Account and service boundary

The repository does not include an Alibaba Cloud account, Model Studio
workspace, API key, billing arrangement, or deployed endpoint. A receiving
organization must:

1. Register or sign in to its own Alibaba Cloud account.
2. Activate Alibaba Cloud Model Studio and complete required account
   verification.
3. Create or select a Model Studio workspace in the intended region.
4. Create an API key in the same region as the workspace.
5. Enable the selected Qwen model and configure spending and quota alerts.

Workspace IDs, API keys, and compatible-mode base URLs are region-specific and
must not be mixed across regions.

## Server-side configuration

Copy `api/local.settings.example.json` to the ignored
`api/local.settings.json`, then configure values owned by the receiving
organization:

```json
{
  "MODEL_PROVIDER": "alibaba-qwen",
  "MODEL_BASE_URL": "https://<workspace-id>.cn-beijing.maas.aliyuncs.com/compatible-mode/v1",
  "MODEL_NAME": "qwen3.7-plus",
  "MODEL_API_KEY": "<server-side-secret>"
}
```

Never commit `api/local.settings.json`. Never expose `MODEL_API_KEY` through a
`TARO_APP_*` variable or browser bundle.

The provider factory also retains `azure-openai` for compatibility. Unknown
provider values fail closed instead of silently selecting another model.

## Runtime behavior

The shared OpenAI-compatible transport preserves:

- strict JSON Schema requests;
- bounded request timeouts;
- normalized configuration, authentication, throttling, upstream, truncation,
  empty-content, and invalid-JSON failures;
- process-local request and reported-token development budgets;
- usage logging without caregiver descriptions or complete model output.

The Single-Call pipeline keeps its deterministic urgent bypass and at most one
controlled repair attempt. The Multi-Stage pipeline keeps its deterministic
urgent bypass, semantic-risk path, author call, independent reviewer call, and
final deterministic guards. No provider adapter adds an unbounded retry loop.

## Validation status

The source was validated without a real customer credential:

- API TypeScript build passed.
- API tests passed, 56 of 56.
- Frontend TypeScript checking passed.
- `infra/main.bicep` compiled successfully with Azure CLI Bicep.

A live Qwen call and cloud deployment are intentionally not claimed. They
remain deployment tasks for the receiving organization after it supplies its
own account, same-region workspace, API key, billing state, and cloud
subscription.

## Pre-deployment checklist

1. Install dependencies from the committed lock files.
2. Run `pnpm lint` and `pnpm build:h5` at the repository root.
3. Run `pnpm check` and `pnpm test` under `api`.
4. Compile `infra/main.bicep`.
5. Run non-identifying smoke cases against `/api/analyze`.
6. Verify `/api/analyze-v2` call counts and urgent routing.
7. Exercise 401, 429, 5xx, timeout, truncation, and invalid-JSON failures.
8. Confirm logs contain no names, schools, addresses, contact details, or
   caregiver input text.
9. Evaluate representative anonymous cases before any broad rollout.
10. Use a limited canary and explicit rollback decision for production.
