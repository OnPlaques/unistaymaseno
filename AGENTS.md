# Repository rules

- Apply database changes using the platform migration tool; it owns the migration journal and generated schema files.
- Authorize shared approved property media through the caller-bound database helper with exact listing references; preserve separate owner/admin policies so private uploads remain restricted.
- Run live security integration tests with an ephemeral session supplied through environment variables; never store session tokens or mutate settled application records in tests.
- Keep Vite's plugins property as a literal array, using conditional spreads rather than chained array methods, so Cloudflare can update it during deployment.