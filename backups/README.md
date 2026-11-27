# Database backups

SQL dumps (`sqlite3 .dump`) of the local D1 databases in `.wrangler/state`:

- `template-db-*.sql` — app data (`DB` binding)
- `template-wf-*.sql` — 007 workflow engine (`WF_DB` binding)

This repo is public, so the committed dumps are **scrubbed**: rows from
`session`, `account`, `verification`, `passkey`, `apikey`, `oauth_*` tokens /
clients / consents, and `wf_connector_client` / `_connection` / `_oauth_state`
are removed. After a restore you'll need to sign in again (sign up / reset
the password) and reconnect connectors. Full dumps live in `backups/full/`
(gitignored, local only).

## Restore (local)

Stop the dev servers, then replace the local D1 file with the dump:

```sh
S=.wrangler/state/v3/d1/miniflare-D1DatabaseObject
# template-db
rm -f $S/b75569b3446fc98eda7469a126f57b5d19768e016c0ce76723b09573fc09275a.sqlite*
sqlite3 $S/b75569b3446fc98eda7469a126f57b5d19768e016c0ce76723b09573fc09275a.sqlite < backups/template-db-local-<date>.sql
# template-wf
rm -f $S/cee6a1740b47ced53f83d9e2b94e95acce7e62132cb479aef7bef81e4e165565.sqlite*
sqlite3 $S/cee6a1740b47ced53f83d9e2b94e95acce7e62132cb479aef7bef81e4e165565.sqlite < backups/template-wf-local-<date>.sql
```
