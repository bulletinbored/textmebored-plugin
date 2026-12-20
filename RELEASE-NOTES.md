# textmebored 1.1.0

- Added full English and Italian localization for the plugin UI, API responses, and notifications.
- Added client-side i18n support with English fallbacks.
- Fixed API endpoints to work correctly when served directly.
- Centralized new-message notification and email handling in `functions.php`, now used by both the JSON API and the conversation page.
- Fixed notification and email links to point to the sender's conversation.
- Improved CSRF token handling with the current validation helper.
- Fixed message sending, user lookup, and conversation loading in the JS client.
- Fixed duplicate Messages icon in the topbar and stabilized the navbar item ID.
- Hardened error handling for failed AJAX requests.
