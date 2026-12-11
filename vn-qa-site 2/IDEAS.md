# Ideas parked (not needed for the current milestone)

- Photo upload for letters: needs file storage and extra GDPR care. Today: user leaves a contact and photos go by Zalo.
- sitemap.xml for Google: only useful after launch; generate from answered questions.
- Search ranking (title matches first) and typo tolerance: current search is "all words appear". Revisit when there are >500 answered questions (consider trigram index).
- Automatic 12-month deletion: today it is a manual button on purpose (a wrong automatic delete is irreversible). Revisit with a scheduled function plus an email warning.
- Delete-by-email self-service link for askers.
- Admin: bulk approve; "imported" tag to filter starter content.
- Admin: Neon database backups/point-in-time restore: check what the Neon free plan offers.
- Rate limit for the public search/feed endpoints (not needed yet; reads are cheap).
- Zalo direct share URL: no documented plain-link format was found (only Zalo's script widget, which needs a third-party script). Revisit if Zalo documents one; today: phone share sheet + copy link.
- Email notification to askers (Month 3): BLOCKED on provider choice + API key + legal OK for collecting an opt-in email. Design ready: optional email field on the question form with its own unticked consent; stored in `question_contacts`; sent only when YOU tick "send" after verifying an answer; one email, no tracking pixels; unsubscribe = delete.
- Stats: add a weekly trend and per-day backlog graph once there are >100 questions.
- Weekly page: pick "question of the week" by hand instead of automatic.
- Board: "renew listing" button for posters (needs a poster token; skipped to avoid accounts). Photos on listings (needs storage + moderation).
- Leads: email/Zalo notification to admin on new lead (needs provider; BLOCKED like Month 3 email).
- Home: FAQ answers are plain text now; once the brand/email are final, replace the placeholders. A "most viewed this month" ranking would need a daily counts table (today it is all-time).
- Design: Czech language toggle and PWA are still paused (Month 6).
