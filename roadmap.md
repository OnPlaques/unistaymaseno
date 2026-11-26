# Credential cleanup

## Selected security fixes

- [ ] Restrict review reads to the caller's own reviews, admins, and approved properties.
- [ ] Bind approved property media reads to eligible signed-in viewers and exact approved media references.
- [ ] Verify allowed and denied access, then update only the two selected findings.

## Earlier credential cleanup

- [x] Remove personal admin login details from the README and document safe credential handling.
- [x] Verify cleaned documentation: exposed password absent from current tracked files; personal email remains only in a protected historical migration.
- [ ] Remove the personal admin email from an immutable historical migration and clean prior GitHub commits: blocked by platform restrictions on migration edits and repository history changes.
- [ ] Rotate the exposed admin password: requires the account owner to change it.
- [ ] Add repository exclusions for local secret files: `.gitignore` is platform-managed and requires user configuration.