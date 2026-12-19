# Directory client

The web app uses openapi-fetch with generated paths. Create one client per SSR request with an explicit trusted absolute API base URL. Browser calls default to /api via the local proxy.

With both repositories side by side, run from the API root in PowerShell:

```powershell
$env:DIRECTORY_OPENAPI_OUTPUT="$PWD/../logicMapple/codegen/openapi.json"
dotnet test LogicMapleAPI.slnx --filter FullyQualifiedName~ExportDirectoryContract
Remove-Item Env:DIRECTORY_OPENAPI_OUTPUT
```

The export uses the development TestServer and omits its temporary server URL. From the web repository root run:

```sh
npm --prefix codegen ci
npm --prefix codegen run generate
npm --prefix web ci
npm --prefix web run typecheck
```

Review the snapshot and generated schema together. CI regenerates from the committed snapshot and checks the diff. The generator uses its own TypeScript 5 peer dependency while the app uses TypeScript 6.
