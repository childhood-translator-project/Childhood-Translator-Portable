# Third-Party Notices

This project uses third-party open-source packages. Ownership of those packages
remains with their respective authors. Their licenses do not transfer ownership
of the upstream projects.

Key direct runtime dependencies include:

| Package group | License |
| --- | --- |
| React and React DOM | MIT |
| Taro packages | MIT |
| Zustand | MIT |
| Supabase JavaScript clients | MIT |
| Azure Functions Node.js library | MIT |
| Azure Identity client | MIT |
| Babel runtime | MIT |

Key direct development dependencies include:

| Package group | License |
| --- | --- |
| TypeScript | Apache-2.0 |
| Vite, Babel, PostCSS, and Tailwind CSS | MIT |
| Biome | MIT OR Apache-2.0 |
| Lucide icon data | ISC |
| Material Design Icons data | Apache-2.0 |

The dependency lock files may also resolve permissively licensed transitive
packages under MIT, MIT-0, Apache-2.0, BSD, ISC, 0BSD, BlueOak, CC0, and
Python-2.0 terms. Notable transitive packages include `lightningcss` under
MPL-2.0 and `caniuse-lite` data under CC-BY-4.0.

The complete authoritative license text for each installed package is available
in that package's distribution. Generate an updated inventory after dependency
changes with:

```powershell
pnpm licenses list --json
pnpm --dir api licenses list --json
```

Do not remove upstream copyright, license, attribution, or NOTICE files.

## Online services

Alibaba Cloud Model Studio, Microsoft Azure, Supabase, and WeChat Mini Program
services are external online services, not bundled open-source dependencies.
Their accounts, workspaces, subscriptions, deployed resources, credentials,
quotas, billing arrangements, and service terms are not transferred with this
source repository. A receiving organization must create and manage its own
service resources.
