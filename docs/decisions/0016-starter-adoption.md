# 0016 — Adoption, scaffolding and provenance

## Status

Accepted (2026-10)

## Decision

- `starter.manifest.json` records the starter's identity/version and the
  removable groups: `demo` (DemoHub, demo auth, demo build/deploy) and
  `reference` (the Resource feature).
- `pnpm adopt --remove-demo [--remove-reference] [--dry-run]` deletes the
  listed files, package scripts and i18n keys and rewrites marker regions
  (`starter:<group>-start` / `-else` / `-end`) inside shared files. All markers
  are validated before the first write; the manifest records what was
  removed.
- `pnpm gen feature <name>` scaffolds a feature from
  `scripts/templates/feature` with name/path safety and a dry run.
- `pnpm adopt:check` and `pnpm gen:check` prove both in temporary copies of
  the repository against every gate.

## Why

A manual removal checklist drifts from the code; adopters ended up deleting
files until the build passed. Scaffolding by copy-paste spreads mistakes.

## Consequences

- Shared files that mention demo/reference code carry markers; keep them
  balanced (adoption fails loudly otherwise).
- Removing the reference feature must not drop shared-infrastructure
  coverage below its floors, so infrastructure has direct tests.

## Change guidance

When adding demo or reference code, list its files in the manifest or wrap
its references in markers, then run `pnpm adopt:check`.

## Amendment (2026-10): provenance, Markdown, product scenario, generators

- The first adoption records the starter commit (`starterRevision`) in the
  manifest; the manifest's `adoption` field also tells agents whether they
  maintain the starter or build a product (`AGENTS.md`).
- Markdown regions (`<!-- starter:<group>-start -->` lines) let adoption
  remove docs about removed code; `pnpm docs:check` keeps instructions
  accurate after adoption.
- `pnpm adopt:check` runs each adopted project's own `pnpm verify` (without
  the adoption check, so verification never recurses) and adds a `product`
  scenario that generates a domain feature and page after adoption.
- `pnpm gen` covers features, components, pages and flows with one
  validated plan/apply core and `starter:gen` markers in the existing
  registries; `pnpm gen:check` no longer depends on removable code.

## Amendment (2026-12): ownership, not folder names

- Adoption deletes only what is provably the starter's and unchanged.
  `starter.baseline.json` holds fingerprints of every removable file, region
  and text, written by `pnpm adopt:baseline` and checked in CI. Before, it
  deleted folders by name, together with whatever a product had put there.
- It plans first and changes nothing when something is in the way: an edited
  or unknown file, a link, an unclear marker, an import that would break. The
  preview is the plan the run applies. A failed or killed run is undone or
  completed on the next start.
- Groups that are already gone are left out of the plan, so repeating a
  command does nothing, also when the product has reused the names since.
- The record keeps three things apart: the starter's release, its commit if
  that is known, and the product's commit. `null` means unknown: a copy made
  from a template has a history of its own, and records written before
  1.0.0-rc.2 did not name the release.
- `--after-update` finishes a commit taken from the starter: it resolves the
  markers that came with it, removes files, texts and scripts of groups the
  product does not have, and rewrites an old record. It never refuses because
  a product reuses the name of a group that is gone; such a place is left
  alone.
- `--profile` chooses the kind of product
  ([0019](0019-product-profiles.md)).
- Alternatives considered: comparing with the starter's Git history (a
  template or an archive has none), and a commit hash in the manifest (it
  would have to contain itself).
