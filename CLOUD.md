# My Diary
The app uses Supabase project jbyzyqpyvclloeqbzzkv. The migration in supabase/migrations has already been applied. Only the publishable key belongs in the browser. Login sessions stay in memory. Legacy imports require confirmation.
Run node tests/cloud.cjs from this directory with Playwright and Chromium for the simulated browser test.
For email confirmations, set the Supabase Site URL and allowed redirect to https://iamguganesh.github.io/diary/ and verify delivery. Supabase's default sender limits delivery to team members. Users sign in with their password after confirmation.
