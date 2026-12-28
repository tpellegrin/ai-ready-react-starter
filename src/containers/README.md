# Containers

The application shell: providers, routers, page layouts and route transitions.

- `composition/createApp.tsx` builds the dependencies; `main.tsx` renders the
  result.
- `App.tsx` puts `AppProviders` (theme, language, toasts) around the router and
  adds what the product has.
- `routing/` holds the route tables and what every route shares: error
  boundary, lazy loading, the flow shell.
- `Layouts/`, `RouteTransitions/`: shells that pages compose, one folder each.

<!-- starter:session-start -->

- `AppRouter.tsx` chooses the group of pages: public ones by the address, all
  others by the session. `session/` turns an API 401 into a session check.

<!-- starter:session-end -->

Rules:

- A new provider goes into `AppProviders` when every product needs it, and
  otherwise into `App`. Keep the order (ADR 0001).
- Do not change `BaseLayout` or the flow shell for one page: compose a layout
  in the view or beside its group (`src/views/<group>/common`).
- No product rules and no requests here.

See `docs/architecture.md` and `docs/routing.md`.
