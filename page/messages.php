<?php
include __DIR__.'/../../../views/header.php';
$baseUrl = rtrim(base_url(), '/');
render_header(pt('textmebored', 'messages')); ?>
    <nav aria-label="breadcrumb">
        <ol class="breadcrumb">
            <li class="breadcrumb-item"><a href="<?= url('home') ?>"><?= t('all_discussions') ?></a></li>
            <?php if (!empty($messages ?? null)): ?>
                <li class="breadcrumb-item"><a href="<?= $baseUrl ?>/messages"><?= escape(pt('textmebored', 'messages')) ?></a></li>
                <li class="breadcrumb-item active"><?= escape($otherUsername ?? pt('textmebored', 'conversation')) ?></li>
            <?php else: ?>
                <li class="breadcrumb-item active"><?= escape(pt('textmebored', 'messages')) ?></li>
            <?php endif; ?>
        </ol>
    </nav>

    <h1 class="page-title mb-3"><i class="fas fa-envelope me-2"></i><?= escape(pt('textmebored', 'messages')) ?></h1>

    <?php if (!empty($messages ?? null)): ?>
        <?php if (!empty($otherUsername ?? '')): ?>
            <a href="<?= $baseUrl ?>/messages" class="btn btn-sm btn-outline-secondary mb-3"><i class="fas fa-arrow-left me-1"></i><?= escape(pt('textmebored', 'back_to_conversations')) ?></a>
        <?php endif; ?>

        <?php
        $otherId = (int)($conversationUserId ?? 0);
        $otherAvatar = '';
        if (!empty($messages)) {
            if (!$otherId) {
                foreach ($messages as $m) {
                    if (($m['sender_id'] ?? 0) != ($_SESSION['user_id'] ?? 0)) {
                        $otherId = (int)($m['sender_id'] ?? 0);
                        break;
                    }
                }
            }
            if ($otherId && !empty($GLOBALS['pdo'])) {
                try {
                    $stmt = $GLOBALS['pdo']->prepare("SELECT avatar FROM users WHERE id = ?");
                    $stmt->execute([$otherId]);
                    $otherAvatar = $stmt->fetchColumn() ?: '';
                } catch (Throwable $e) {}
            }
        }
        ?>
        <div class="d-flex align-items-center gap-2 mb-3">
            <a href="<?= url('profile', ['user' => $otherUsername ?? '']) ?>" class="post-side-avatar">
                <?= render_avatar($otherUsername ?? '', $otherAvatar, 44) ?>
            </a>
            <a href="<?= url('profile', ['user' => $otherUsername ?? '']) ?>" class="fw-semibold"><?= escape($otherUsername ?? pt('textmebored', 'conversation')) ?></a>
        </div>

        <div class="card mb-3">
            <div class="card-body">
                <?php foreach ($messages as $m):
                    $mDate = $m['created_at'] ?? '';
                    $mFormattedDate = $mDate ? date('M j, Y H:i', strtotime($mDate)) : '';
                    $isMe = $m['sender_id'] == ($_SESSION['user_id'] ?? 0);
                ?>
                    <div class="d-flex mb-3 <?= $isMe ? 'justify-content-end' : 'justify-content-start' ?>">
                        <div class="card <?= $isMe ? 'bg-primary text-white' : 'bg-light' ?>" style="max-width: 70%;">
                            <div class="card-body py-2 px-3">
                                <p class="mb-1 small"><?= escape($m['content'] ?? '') ?></p>
                                <small class="<?= $isMe ? 'text-white-50' : 'text-muted' ?>"><i class="fas fa-clock me-1"></i><?= escape($mFormattedDate) ?></small>
                            </div>
                        </div>
                    </div>
                <?php endforeach; ?>
            </div>
        </div>
        <form method="POST" action="<?= $baseUrl ?>/messages?conversation=<?= (int)$conversationUserId ?>" class="card">
            <div class="card-body">
                <div class="input-group">
                    <input type="hidden" name="csrf_token" value="<?= generate_csrf_token() ?>">
                    <input type="text" name="content" class="form-control" placeholder="<?= escape(pt('textmebored', 'type_message')) ?>" required autocomplete="off">
                    <button type="submit" class="btn btn-brand"><i class="fas fa-paper-plane me-1"></i><?= escape(pt('textmebored', 'send')) ?></button>
                </div>
            </div>
        </form>
    <?php elseif (!empty($conversations ?? [])): ?>
        <div class="list-group">
            <?php foreach ($conversations as $c):
                $cDate = $c['last_message_at'] ?? '';
                $cFormattedDate = $cDate ? date('M j, Y H:i', strtotime($cDate)) : '';
            ?>
                <a href="<?= $baseUrl ?>/messages?conversation=<?= $c['other_user_id'] ?>" class="list-group-item list-group-item-action <?= ($c['unread_count'] ?? 0) > 0 ? 'list-group-item-warning' : '' ?>">
                    <div class="d-flex justify-content-between align-items-start">
                        <div>
                            <h6 class="mb-1"><?= escape($c['other_username'] ?? pt('textmebored', 'unknown_user')) ?></h6>
                            <p class="mb-1 small text-muted"><?= escape($c['last_message'] ?? '') ?></p>
                            <small class="text-muted"><i class="fas fa-clock me-1"></i><?= escape($cFormattedDate) ?></small>
                        </div>
                        <?php if (($c['unread_count'] ?? 0) > 0): ?>
                            <span class="badge bg-danger rounded-pill"><?= (int)$c['unread_count'] ?></span>
                        <?php endif; ?>
                    </div>
                </a>
            <?php endforeach; ?>
        </div>
                     <div class="mt-3">
                         <button class="btn btn-brand btn-sm textmebored-new-msg-btn"><i class="fas fa-envelope me-1"></i><?= escape(pt('textmebored', 'new_message')) ?></button>
                      </div>
                  <?php else: ?>
        <div class="card">
            <div class="card-body text-center py-5 text-muted">
                <i class="fas fa-inbox fa-2x mb-3"></i>
                <p class="mb-0"><?= escape(pt('textmebored', 'no_messages_hint')) ?></p>
                <button class="btn btn-brand btn-sm mt-3 textmebored-new-msg-btn"><i class="fas fa-envelope me-1"></i><?= escape(pt('textmebored', 'new_message')) ?></button>
            </div>
        </div>
    <?php endif; ?>
    <script nonce="<?= htmlspecialchars(csp_nonce(), ENT_QUOTES, 'UTF-8') ?>">
        document.querySelectorAll('.textmebored-new-msg-btn').forEach(function(btn) {
            btn.addEventListener('click', function() {
                if (window.textmebored && window.textmebored.newConversation) {
                    window.textmebored.newConversation();
                }
            });
        });
    </script>
<?php render_footer();