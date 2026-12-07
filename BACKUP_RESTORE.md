# Backup and restore

1. Supabase Pro: Project Settings → Database → Backups. Daily backups are included; Point-in-time recovery is optional. The Free plan has no backups.
2. Restore test (do this before the first client goes live and then every quarter): create a second, empty Supabase project, restore the latest backup into it, sign in with a test account and confirm leads, invoices and payments are present. Delete the test project afterwards.
3. Owners can also download their own data from Organisation Settings → "Download your data" (JSON). It is a convenience copy, not a replacement for database backups. It does not include uploaded documents.
4. Uploaded documents live in the private `org-files` bucket and are not part of database backups; export them separately if you need them.
