# My Diary
The app uses Supabase project jbyzyqpyvclloeqbzzkv. The migration in supabase/migrations has already been applied. Only the publishable key belongs in the browser. Stay signed in saves the Supabase session in browser storage on trusted devices. The separate unlock token stays in memory. The planner can only read and write tasks while locked. Provision a bcrypt verifier privately in diary_private.locks for each approved account. Never commit a password or verifier. Legacy imports require confirmation.
Run node tests/cloud.cjs from this directory with Playwright and Chromium for the simulated browser test.
For email confirmations, set the Supabase Site URL and allowed redirect to https://iamguganesh.github.io/diary/ and verify delivery. Supabase's default sender limits delivery to team members. Users sign in with their password after confirmation.

## App updates
Before each future deployment, run `node release.cjs` once and include the updated index.html in the same commit as the changed scripts. It increments the release number and changes the public script URLs so Chrome fetches the new code. Run `node tests/updates.cjs`, `node tests/cloud.cjs` and `node tests/install.cjs`. Confirm the deployed release marker matches the local file. No Supabase migration is needed for the update mechanism.

## Daily tools
The planner_entries table stores each account's daily tools. Expenses, health and blood pressure also require the diary unlock header. Reminder dates use device local time. The banner appears in the open planner. An optional calendar file contains the reminder text and an alarm for the event time. Calendar apps control alert delivery and any later changes to imported events.
Run node tests/tools.cjs for the mobile planner tests with a simulated backend.

## Diary Sync
Open companion in Android Studio with SDK 35, JDK 17 and Gradle 8.11.1. Keep signing material outside this repository. Health Connect 1.1.0 reads seven local calendar days on launch or Sync now. The optional hourly job requires supported background access and can be delayed by Android or lost on reboot. No raw samples, routes or diary login are needed. The locked diary's Activity screen issues a random write-only credential. Copy it privately and use Disconnect to revoke it. Generating a new code replaces the previous one. Sync replaces imported daily totals including missing metrics, leaving manual entries alone. Disconnect before deleting recent dates to prevent reimport.

## Health Dashboard
Unlock Diary and open Health Dashboard. Activity & pairing manages the existing Diary Sync connection. The dashboard uses only synced steps, distance and active calories. The 1, 7 and 30 day charts end on the selected date. Earlier manual health logs and goals are retained in storage and are no longer loaded or displayed.

## Group actions
Grouped supports multi-file upload, assignment of saved photos to a named group, and group removal. The change_photo_group RPC checks the current photo, dates, group and attachment state against the confirmed selection in one transaction. Ungrouping preserves date ranges. Group deletion ungroups note attachments and removes standalone photos and their stories. Storage cleanup uses the returned unreferenced filenames in batches after the transaction. If cleanup fails, the app reports that storage files may remain.
