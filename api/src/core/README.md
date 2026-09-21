# Analysis Core

This directory contains the platform-neutral Childhood Translator analysis
domain.

It may depend on:

- TypeScript language features;
- standard JavaScript and Web API types;
- local Core contracts, schemas, framework cards, and pipeline modules.

It must not depend on:

- `@azure/*`;
- `@supabase/*`;
- `@tarojs/*`;
- `process.env` or `Deno.env`;
- HTTP framework request or response objects;
- cloud resource identifiers, credentials, or deployment configuration.

Model access is provided through `StructuredModelClient`. Host and provider
implementations belong under `api/src/adapters`.
