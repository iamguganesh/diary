# My Diary
The app uses Supabase project jbyzyqpyvclloeqbzzkv. The migration in supabase/migrations has already been applied. Only the publishable key belongs in the browser. Login sessions stay in memory. Legacy imports require confirmation.
Run node tests/cloud.cjs from this directory with Playwright and Chromium for the simulated browser test.
For email confirmations, set the Supabase Site URL and allowed redirect to https://iamguganesh.github.io/diary/ and verify delivery. Supabase's default sender limits delivery to team members. Users sign in with their password after confirmation.

## App updates
Before each future deployment, run `node release.cjs` once and include the updated index.html in the same commit as the changed scripts. It increments the release number and changes the public script URLs so Chrome fetches the new code. Run `node tests/updates.cjs`, `node tests/cloud.cjs` and `node tests/install.cjs`. Confirm the deployed release marker matches the local file. No Supabase migration is needed for the update mechanism.
