# Security and Responsible Handoff

## Supported source distribution

Only committed source files and configuration templates are intended for
sharing. Build outputs, dependency folders, local settings, cloud resources,
and credentials are not part of the source distribution.

## Never commit

- `.env` or environment-specific variants;
- `api/local.settings.json`;
- Azure subscription or tenant identifiers;
- Azure, Supabase, MiniMax, or other provider API keys;
- access tokens, refresh tokens, cookies, certificates, or private keys;
- production connection strings or deployed private endpoints;
- real caregiver or child descriptions;
- personal email addresses or account identifiers.

## Deployment ownership

Every receiving organization must create and operate its own cloud resources,
identity configuration, secrets, budgets, logging policy, and data-retention
policy. The source code does not grant access to any existing Microsoft,
Supabase, mini-program, or model-provider account.

## Reporting a vulnerability

Do not include secrets, personal data, or real family content in a public issue.
Use the private security-reporting channel configured by the repository owner.
