[GithubCopilot]

<div align="center">

<img src="docs/images/app-icon.png" width="120" alt="Childhood Translator app icon" />

# Childhood Translator

**Understand the need behind the behavior. Start a better conversation.**

A psychologically grounded AI communication support tool for caregivers of
children and adolescents.

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](./LICENSE)
[![Taro](https://img.shields.io/badge/Taro-4.1.10-07c160.svg)](https://taro-docs.jd.com/)
[![React](https://img.shields.io/badge/React-18-61dafb.svg)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178c6.svg)](https://www.typescriptlang.org/)
[![Azure](https://img.shields.io/badge/Azure-Functions%20%2B%20Static%20Web%20Apps-0078D4.svg)](https://azure.microsoft.com/)

</div>

---

## Portable architecture

This folder is a clean, GitHub-ready source distribution. It contains no Git
history, local environment file, deployed cloud resource, subscription
identifier, tenant identifier, access token, API key, or personal account
configuration.

This copy is the Qwen migration workspace. The server-side runtime can select
Alibaba Cloud Model Studio through `MODEL_PROVIDER=alibaba-qwen` while retaining
the Azure OpenAI adapter for compatibility. No model API key is included. See
[`docs/QWEN_MODEL_PROVIDER.md`](docs/QWEN_MODEL_PROVIDER.md) for the provider
configuration, account boundary, validation status, and deployment checklist.

The original Taro, React, Zustand, and Supabase-compatible application structure
is retained. The guarded analysis implementation is separated into:

- a platform-neutral TypeScript Core under `api/src/core`;
- provider-neutral OpenAI-compatible model adapters under `api/src/adapters/model`;
- Azure Functions host adapters under `api/src/adapters/hosts`;
- the original Supabase Edge Functions under `supabase/functions`.

The frontend calls a stable analysis client and can use either the original
Supabase analysis function or the portable HTTP API. Analysis execution and
optional Supabase history persistence are independent.

See [`PORTABLE_ARCHITECTURE.md`](PORTABLE_ARCHITECTURE.md) for the module
boundaries, configuration rules, and third-party handoff procedure.

---

## Origin and acknowledgement

Childhood Translator did not begin as a Hackathon concept. It grew from the
frontline family and youth work of the **Childhood Translator Team at Kunshan
Lucheng Anxing Youth Social Work Service Center**
（童年翻译器项目组，昆山鹿城安星青少年社会工作服务中心）.

The organization supports young people and their families through life
education, social learning, and well-being programs. Social workers and
educators brought the original problem into focus: caregivers often care deeply
about a child, yet struggle to understand what may be happening beneath a
difficult moment or to find a constructive way to begin the next conversation.

We are grateful to the original team for its practical experience, product
foundation, and continued commitment to children and families. The Microsoft
Hackathon 2026 work builds on that foundation. It does not replace the NGO's
contribution or claim ownership of its frontline insight.

The current engineering extension was developed for **Microsoft Hackathon 2026,
AI for Good in a Responsible Way**, with an emphasis on psychological grounding,
safety boundaries, privacy, and controlled evaluation.

---

## What the product does

A caregiver describes a recent interaction without including identifying
details. Childhood Translator helps the caregiver:

- separate observable facts from interpretations;
- consider a small number of tentative emotional or situational hypotheses;
- understand needs or concerns that still require confirmation;
- prepare three natural, ready-to-say conversation options;
- choose two low-pressure relationship actions that do not force disclosure;
- add new context in a follow-up turn; and
- rewrite a sentence that may sound blaming, threatening, or difficult to hear.

The product supports caregivers of children aged 6 to 18 and adapts language to
the selected age range and situation frequency.

> Childhood Translator is a communication support prototype. It does not
> diagnose a child, replace professional care, or provide emergency assistance.

<div align="center">
<img src="docs/images/poster.png" width="640" alt="Childhood Translator project poster" />
</div>

---

## Current Hackathon capabilities

| Capability | Current implementation |
| --- | --- |
| Psychologically grounded analysis | Eleven reviewable Framework Cards guide uncertainty, age adaptation, nonviolent communication, caregiver support, boundaries, and safety. |
| Dual pipeline modes | The same codebase retains the Single-Call baseline and the Multi-Stage Risk Analyst, Response Author, and Output Reviewer pipeline. |
| Three-layer defense | Input constraints and risk routing, model-layer grounding with strict structured output, and guarded release checks. |
| Multi-turn support | Initial analysis, follow-up context, and caregiver wording rewrite use the same guarded pipeline with bounded history. |
| Bilingual experience | Simplified Chinese and English are supported across the home page, results, errors, loading states, and multi-turn interactions. |
| Actionable output | Normal results contain exactly three ready-to-say scripts and two separate, low-pressure relationship actions. |
| Controlled pilot | Azure Static Web Apps authentication, individually assigned `pilot` access, same-origin API routing, and bilingual feedback forms. |

Psychology and partner review materials, including Framework Cards, evaluation
criteria, representative cases, and Scenario Cards, are indexed in
[`docs/psychology-review/README.md`](docs/psychology-review/README.md).

---

## Dual pipeline modes

The two implementations intentionally live in the same codebase. Long-lived
branches are not used as product variants because shared safety fixes, schemas,
Framework Cards, UI behavior, and tests would drift over time.

| Mode | API route | Model calls | Intended use |
| --- | --- | ---: | --- |
| `single-call` | `POST /api/analyze` | 0 for explicit urgent risk; otherwise up to 2 | Baseline comparison and lower-latency fallback |
| `multi-stage` | `POST /api/analyze-v2` | 0 for explicit urgent, 1 for semantic urgent, 3 for the full path | Semantic risk analysis, independent output review, and technical trace |

The H5 client selects the route at build time:

```env
TARO_APP_ANALYSIS_API_URL=http://localhost:7072
TARO_APP_ANALYSIS_PIPELINE_MODE=single-call
```

Change only the mode to compare the same UI against the Multi-Stage pipeline:

```env
TARO_APP_ANALYSIS_PIPELINE_MODE=multi-stage
```

The default is `single-call` for backward compatibility. An invalid or missing
mode also resolves to `single-call`.

---

## Responsible AI engineering

The Hackathon version turns psychological and communication requirements into
an explicit processing pipeline instead of relying on a single prompt.

### Layer 1: input constraints and risk routing

- Validate the request and reject descriptions that are too short.
- Normalize age, frequency, locale, request type, and bounded conversation
  history.
- Detect explicit urgent-safety signals before ordinary analysis.
- In `multi-stage` mode, use a separate strict-schema semantic risk call for
  indirect and contextual signals.
- Keep family names, schools, phone numbers, and other identifying information
  out of tests, source code, and recommended user input.

### Layer 2: model grounding and structured generation

- Assemble relevant psychological Framework Cards for the request.
- Distinguish facts, hypotheses, alternatives, caregiver concerns, and child
  needs.
- Use the configured model provider's strict structured outputs.
- Require concise, age-aware, non-diagnostic, and directly usable language.
- Treat emotions, motives, and developmental explanations as hypotheses rather
  than facts.

### Layer 3: output filtering and controlled repair

- Reject coercive, shaming, threatening, diagnostic, or unsupported guidance.
- Prevent ordinary communication suggestions from appearing in urgent results.
- Enforce exactly three ready-to-say scripts and two relationship actions for
  normal results.
- In `single-call` mode, allow at most one controlled rewrite when the result
  violates the output contract.
- In `multi-stage` mode, use an independent reviewer that approves, revises
  once within the same call, or blocks the candidate before final code checks.
- Return an explicit error rather than silently weakening a safety requirement.

The Framework Cards are engineering drafts for review by qualified child
psychology, school psychology, counseling, family education, or youth-service
professionals. They must not be represented as expert-approved until that review
is recorded. See
[`docs/psychology-review/README.md`](docs/psychology-review/README.md).

---

## Architecture

```text
Caregiver
   |
   v
Taro + React H5 pilot
   |
   |  Static Web Apps authentication and pilot role
   v
Azure Static Web Apps
   |
   |  POST /api/analyze or /api/analyze-v2
   v
Azure Functions
   |
   +--> 1. Input Contract
   |
   +--> 2. Risk Gate
   |       +--> deterministic explicit-urgent pre-check
   |       +--> optional semantic risk call in multi-stage mode
   |
   +--> 3. Psychological Grounding Assembly
   |       +--> 11 Framework Cards
   |
   +--> 4. Structured Generation
   |       +--> Qwen through a strict OpenAI-compatible JSON Schema request
   |
   +--> 5. Output Guard
           +--> single-call: deterministic checks + bounded rewrite
           +--> multi-stage: LLM reviewer + deterministic final checks
   |
   v
Localized result
   +--> facts and hypotheses
   +--> three ready-to-say scripts
   +--> two relationship actions
   +--> follow-up context or wording rewrite
```

The deployed Function reads the selected model provider and secret from
server-side application settings. No model API key or Function key is placed in
the browser bundle. Application logs record operational metadata such as locale,
request type, safety level, and pipeline version, not the family description.

The original Supabase analysis path remains available as a baseline and
compatibility fallback when `TARO_APP_ANALYSIS_API_URL` is not configured.

---

## Technology stack

| Layer | Technology |
| --- | --- |
| Cross-platform client | Taro 4, React 18, TypeScript |
| Styling | Tailwind CSS 3 and semantic theme variables |
| Build | Vite |
| State | Zustand |
| Hackathon API | Azure Functions, Node.js 22, TypeScript |
| AI inference | Alibaba Cloud Model Studio Qwen through a server-side OpenAI-compatible adapter |
| Pilot hosting | Azure Static Web Apps Standard |
| Infrastructure | Azure Developer CLI and Bicep |
| Observability | Application Insights with sanitized logs |
| Feedback | Microsoft Forms and Power Automate |
| Baseline compatibility | Supabase Edge Functions and Postgres |
| Quality gates | Biome, TypeScript, oxlint, ast-grep, and Node test runner |

---

## Portable distribution status

This source distribution does not include or identify an existing deployed
endpoint, subscription, tenant, cloud resource, or invited-user list. A
receiving organization must deploy the application to resources it owns.

The source has been validated for:

- invited-user sign-in and unauthenticated redirect;
- initial analysis, follow-up context, and wording rewrite;
- Simplified Chinese and English interfaces;
- short-input validation without a model call;
- retryable network-error handling with input preservation;
- bilingual Microsoft Forms feedback links;
- a 390 px mobile-width layout without horizontal overflow;
- touch targets of approximately 47 to 64 px; and
- complete scrolling through long result pages.

Android and iOS physical-device sign-in and keyboard checks remain deployment
validation tasks for the receiving organization.

---

## Run the portable version locally

### Prerequisites

- Node.js 22 for the Azure Functions runtime
- pnpm 10 or later
- Azure Functions Core Tools
- An Alibaba Cloud Model Studio account, activated Qwen service, Workspace ID,
  and API key from the same region

### 1. Install dependencies

```bash
git clone https://github.com/<owner>/<repository>.git
cd <repository>
pnpm install
cd api
pnpm install
cd ..
```

### 2. Configure the API

Copy `api/local.settings.example.json` to `api/local.settings.json`, then set:

```json
{
  "MODEL_PROVIDER": "alibaba-qwen",
  "MODEL_BASE_URL": "https://<workspace-id>.cn-beijing.maas.aliyuncs.com/compatible-mode/v1",
  "MODEL_NAME": "qwen3.7-plus",
  "MODEL_API_KEY": "<set-only-in-api/local.settings.json>",
  "ALLOWED_ORIGINS": "http://localhost:10086"
}
```

Use a Workspace ID and API key created in the same Alibaba Cloud region. Do not
commit `local.settings.json`, and never expose `MODEL_API_KEY` through a
`TARO_APP_*` browser environment variable.

### 3. Start the Azure Function

```bash
cd api
pnpm build
pnpm start:dual
```

### 4. Start the H5 client

In a second terminal, configure the local API, select a pipeline, and run Taro:

```bash
TARO_APP_ANALYSIS_API_URL=http://localhost:7072 \
TARO_APP_ANALYSIS_PIPELINE_MODE=single-call \
TARO_APP_DEV_PORT=10086 \
pnpm dev:h5
```

On PowerShell:

```powershell
$env:TARO_APP_ANALYSIS_API_URL = "http://localhost:7072"
$env:TARO_APP_ANALYSIS_PIPELINE_MODE = "single-call"
$env:TARO_APP_DEV_PORT = "10086"
pnpm dev:h5
```

Use `multi-stage` instead of `single-call` to call `/api/analyze-v2`. Both API
routes are hosted by the same Azure Functions process.

Open:

```text
http://localhost:10086/#/pages/home/index
```

Additional API configuration, local budget safeguards, and privacy behavior are
documented in [`api/README.md`](api/README.md).

---

## Build, test, and deploy

```bash
# H5 production build
pnpm build:h5

# Azure Static Web Apps release bundle
pnpm build:h5:azure

# API type check and tests
cd api
pnpm check
pnpm test
pnpm build
```

The API test suite currently covers input normalization, bounded history,
urgent-risk detection, severity stabilization, prompt assembly, structured
result validation, connection actions, and output safety rules.

Azure infrastructure is defined in `infra/main.bicep` and orchestrated through
`azure.yaml`. The deployment creates or configures:

- Azure Static Web Apps Standard;
- Azure Functions Flex Consumption;
- Storage used by the Function deployment;
- Application Insights;
- a managed identity role assignment for Function deployment Storage;
- secure server-side model provider settings; and
- role-protected application and API routes.

---

## Original open-source baseline

The original open-source project remains important to this repository. It
provided the Taro client, visual language, voice interaction, Supabase services,
data model, cross-platform build work, and the initial product experience.

The original repository is:

```text
https://github.com/asb999/Childhood-Translator
```

The baseline can still run without the Azure Hackathon API. When
`TARO_APP_ANALYSIS_API_URL` is blank, the client retains the original Supabase
`analyze-event` path. Existing speech-to-text and text-to-speech services also
remain available through their original environment-based configuration.

This compatibility is intentional. The Hackathon work extends the project with
a guarded Azure analysis path while respecting the value of the original
implementation and keeping the open-source baseline usable.

---

## Repository structure

```text
.
|-- api/                         # Azure Functions guarded analysis pipeline
|-- config/                      # Taro build configuration
|-- docs/                        # Product, research, and Framework Card drafts
|-- infra/                       # Azure Bicep infrastructure
|-- scripts/                     # Build and quality scripts
|-- src/
|   |-- client/                  # Azure and Supabase client adapters
|   |-- components/              # Voice, collaboration, and feedback UI
|   |-- i18n.ts                  # Simplified Chinese and English UI copy
|   |-- pages/                   # Home and result experiences
|   `-- store/                   # Analysis state and bounded history
|-- staticwebapp.config.json     # Authentication, routes, and security headers
|-- azure.yaml                   # Azure Developer CLI service definition
`-- DEVELOPMENT_PROGRESS.md      # Detailed Hackathon implementation status
```

---

## Review and evaluation roadmap

The next quality stage is professional calibration:

1. Review 3 to 5 representative cases with the NGO partner and a qualified
   psychology, counseling, family education, or youth-service professional.
2. Revise the evaluation criteria and Framework Cards where reviewers disagree.
3. Review the remaining cases and relationship actions.
4. Establish a versioned Golden Set with required behaviors and prohibited
   outputs.
5. Combine deterministic checks, model-based evaluation, and human review for
   regression testing.

The project will not describe Framework Cards or generated guidance as
professionally approved until the appropriate reviewer records that approval.

---

## Privacy and safety boundaries

- Do not enter names, schools, addresses, phone numbers, or other identifying
  information.
- Do not copy real family descriptions into source code, tests, issues, or
  documentation.
- Generated emotions and needs are possibilities to explore, not facts about a
  child.
- The product does not diagnose mental health, developmental, attachment, or
  behavioral conditions.
- Urgent safety concerns require appropriate real-world support and must not be
  handled as an ordinary communication exercise.
- The current pilot is access-controlled and intended for limited evaluation,
  not unrestricted public use.

---

## Contributors and stewardship

We respectfully acknowledge:

- the **Childhood Translator Team** and **Kunshan Lucheng Anxing Youth Social
  Work Service Center**, for originating and sustaining the project through
  frontline work with young people and families;
- the social workers, educators, caregivers, and future professional reviewers
  who contribute practical and ethical guidance;
- the original open-source maintainers and contributors who made the baseline
  implementation available; and
- Microsoft Hackathon 2026 participants who developed the guarded AI pipeline,
  bilingual experience, Azure pilot, and evaluation materials.

Any future public claim about outcomes, professional endorsement, or field
effectiveness should be reviewed with the NGO partner and supported by evidence.

---

## License

This repository is available under the [MIT License](./LICENSE).

The license governs the source code. Organization names, logos, professional
endorsements, and statements about partnership must not be used in a way that
implies approval beyond what the relevant organization has explicitly granted.

---

<div align="center">

**Technology should support the next conversation, not speak over the people in it.**

</div>
