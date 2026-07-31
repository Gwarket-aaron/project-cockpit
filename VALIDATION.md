# Validation

## Automated package checks

Run:

```powershell
pwsh -File ./tests/validate-package.ps1
```

The check verifies required files, JavaScript syntax, local asset references, the absence of network requests and the absence of private source terms from the public package.

## Browser acceptance completed for the first version

The following local behaviors were verified on 2026-07-30:

- Phase notes remain after reload.
- A daily todo can be created and moved to resolved.
- A project can be moved to resolved and restored.
- Earlier single-note project data can migrate to the four-phase shape.

On 2026-07-31, a clean-browser smoke test confirmed that the synthetic demo data loaded without console errors. A phase note was saved and remained after reload, and the layout was inspected at a 390 by 844 viewport.

## Evidence boundary

These checks establish that the local first-version workflow functions. They do not establish team adoption, long-term reliability, accessibility conformance across all browser and assistive-technology combinations, or measurable productivity improvement.
