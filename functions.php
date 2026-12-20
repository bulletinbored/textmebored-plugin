<?php
/**
 * Shared notification and e-mail handling for new private messages.
 * Used by both the JSON API and the server-rendered conversation page.
 */

if (!function_exists('textmebored_notify_new_message')) {
    function textmebored_notify_new_message(PDO $pdo, int $senderId, int $recipientId, string $content): void
    {
        $senderStmt = $pdo->prepare("SELECT username, email FROM users WHERE id = ?");
        $senderStmt->execute([$senderId]);
        $sender = $senderStmt->fetch(PDO::FETCH_ASSOC) ?: [];

        $recipientStmt = $pdo->prepare("SELECT username, email FROM users WHERE id = ?");
        $recipientStmt->execute([$recipientId]);
        $recipient = $recipientStmt->fetch(PDO::FETCH_ASSOC) ?: [];

        $senderName = (string)($sender['username'] ?? '');
        if ($senderName === '') {
            $senderName = 'Someone';
        }

        // The recipient's conversation is with the sender, so the link and the
        // notification carry the sender's id, not the recipient's.
        $pmLink = url('messages', ['conversation' => $senderId], true);

        $notifMsg = t('pm_notification', ['sender' => escape($senderName)]);
        try {
            create_notification($pdo, $recipientId, 'pm', $notifMsg, $notifMsg, $pmLink);
        } catch (Throwable $e) {
            error_log('textmebored: notification failed: ' . $e->getMessage());
        }

        $emailEnabled = App::getInstance()->config['email_notifications'] ?? true;
        if ($emailEnabled && !empty($recipient['email'])) {
            $subject = t('new_pm_subject', ['sender' => $senderName]);
            $body = t('new_pm_body', [
                'username' => escape($recipient['username'] ?? ''),
                'sender' => escape($senderName),
                'message' => escape(mb_substr($content, 0, 500)),
                'link' => $pmLink,
            ]);
            try {
                queue_email($recipient['email'], $subject, $body);
            } catch (Throwable $e) {
                error_log('textmebored: email notification failed: ' . $e->getMessage());
            }
        }
    }
}
