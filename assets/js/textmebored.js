(function () {
    'use strict';

    var currentPage = 1;
    var isLoading = false;
    var navItem = null;
    var toggle = null;
    var unreadBadge = null;
    var dropdown = null;
    var bellItem = null;
    var actionsContainer = null;
    var emptyMsg = null;

    var I18N = (window.textmebored && window.textmebored.i18n) || {};
    var I18N_DEFAULTS = {
        messages: 'Messages',
        conversation: 'Conversation',
        no_messages_short: 'No messages yet',
        no_messages_start: 'No messages yet. Start the conversation!',
        type_message: 'Type a message...',
        send: 'Send',
        new_message_title: 'New Message',
        to_username: 'To (username)',
        enter_username: 'Enter username',
        message: 'Message',
        unknown_user: 'Unknown',
        please_enter_recipient: 'Please enter a recipient',
        user_not_found: 'User not found',
        failed_to_send: 'Failed to send message',
        error_sending: 'Error sending message',
        error_resolving: 'Error resolving user',
        just_now: 'Just now',
        minutes_ago: '{n}m ago',
        hours_ago: '{n}h ago',
        view_all: 'View all',
        open_messages: 'Open messages'
    };
    function tr(key, params) {
        var text = I18N[key] || I18N_DEFAULTS[key] || key;
        if (params) {
            Object.keys(params).forEach(function (k) {
                text = text.replace(new RegExp('\\{' + k + '\\}', 'g'), params[k]);
            });
        }
        return text;
    }

    function escapeHtml(str) {
        if (!str) return '';
        return str
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    function formatTime(dateStr) {
        var date = new Date(dateStr);
        var now = new Date();
        var diff = Math.floor((now - date) / 1000);

        if (diff < 60) return tr('just_now');
        if (diff < 3600) return tr('minutes_ago', { n: Math.floor(diff / 60) });
        if (diff < 86400) return tr('hours_ago', { n: Math.floor(diff / 3600) });
        return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    }

    function closeDropdown() {
        if (dropdown) {
            dropdown.style.display = 'none';
        }
        document.removeEventListener('click', onDocClick);
    }

    function closeOtherDropdowns() {
        var otherDropdown = document.querySelector('.bellbored-panel');
        if (otherDropdown && otherDropdown.getAttribute('data-open') === '1') {
            otherDropdown.setAttribute('data-open', '0');
        }
    }

    function onDocClick(e) {
        if (navItem && !navItem.contains(e.target)) {
            closeDropdown();
        }
    }

    function renderConversations(conversations) {
        if (!bellItem) return;

        if (!conversations || conversations.length === 0) {
            bellItem.innerHTML = '';
            bellItem.appendChild(emptyMsg);
            bellItem.appendChild(actionsContainer);
            unreadBadge.style.display = 'none';
            return;
        }

        var unreadCount = 0;
        conversations.forEach(function (c) {
            unreadCount += parseInt(c.unread_count || 0, 10);
        });

        if (unreadCount > 0) {
            unreadBadge.textContent = unreadCount > 99 ? '99+' : unreadCount;
            unreadBadge.style.display = 'inline';
        } else {
            unreadBadge.style.display = 'none';
        }

        bellItem.innerHTML = '';

        conversations.forEach(function (c) {
            var item = document.createElement('li');
            item.className = 'dropdown-item' + (c.unread_count > 0 ? ' fw-semibold' : '');
            item.setAttribute('data-user-id', c.other_user_id);

            var title = document.createElement('div');
            title.className = 'text-truncate';
            title.textContent = c.other_username || tr('unknown_user');

            var message = document.createElement('div');
            message.className = 'small text-muted text-truncate';
            message.textContent = c.last_message || '';

            var time = document.createElement('div');
            time.className = 'small text-muted';
            time.textContent = formatTime(c.last_message_at);

            item.appendChild(title);
            item.appendChild(message);
            item.appendChild(time);

            item.style.cursor = 'pointer';
            item.addEventListener('click', function () {
                closeDropdown();
                openConversation(c.other_user_id, c.other_username);
            });

            bellItem.appendChild(item);
        });

        bellItem.appendChild(actionsContainer);
    }

    function fetchConversations() {
        if (isLoading) return;
        isLoading = true;

        var xhr = new XMLHttpRequest();
        xhr.open('GET', window.textmebored.apiUrl + '?action=conversations', true);
        xhr.setRequestHeader('Accept', 'application/json');
        xhr.onreadystatechange = function () {
            if (xhr.readyState !== 4) return;
            isLoading = false;

            if (xhr.status === 200) {
                try {
                    var data = JSON.parse(xhr.responseText);
                    if (data.success) {
                        renderConversations(data.conversations);
                    }
                } catch (e) {
                    console.error('textmebored: failed to parse conversations', e);
                }
            }
        };
        xhr.send();
    }

    function fetchMessages(userId) {
        var xhr = new XMLHttpRequest();
        xhr.open('GET', window.textmebored.apiUrl + '?action=messages&user_id=' + encodeURIComponent(userId), true);
        xhr.setRequestHeader('Accept', 'application/json');
        xhr.onreadystatechange = function () {
            if (xhr.readyState !== 4) return;

            if (xhr.status === 200) {
                try {
                    var data = JSON.parse(xhr.responseText);
                    if (data.success) {
                        renderConversationModal(data.messages, userId);
                    }
                } catch (e) {
                    console.error('textmebored: failed to parse messages', e);
                }
            }
        };
        xhr.send();
    }

    function renderConversationModal(messages, otherUserId) {
        var existing = document.getElementById('textmebored-conversation-modal');
        if (existing) {
            existing.remove();
        }

        var modal = document.createElement('div');
        modal.id = 'textmebored-conversation-modal';
        modal.className = 'textmebored-modal-overlay';

        var modalHtml = '<div class="textmebored-modal">';
        modalHtml += '<div class="textmebored-modal-header">';
        modalHtml += '<span class="textmebored-modal-title">' + escapeHtml(tr('conversation')) + '</span>';
        modalHtml += '<button class="textmebored-modal-close">&times;</button>';
        modalHtml += '</div>';
        modalHtml += '<div class="textmebored-modal-messages">';

        if (!messages || messages.length === 0) {
            modalHtml += '<div class="text-center text-muted py-4">' + escapeHtml(tr('no_messages_start')) + '</div>';
        } else {
            messages.forEach(function (m) {
                var isMe = m.sender_id == window.textmebored.currentUserId;
                modalHtml += '<div class="textmebored-message ' + (isMe ? 'textmebored-message--me' : 'textmebored-message--other') + '">';
                modalHtml += '<div class="textmebored-message-content">' + escapeHtml(m.content) + '</div>';
                modalHtml += '<div class="textmebored-message-time">' + formatTime(m.created_at) + '</div>';
                modalHtml += '</div>';
            });
        }

        modalHtml += '</div>';
        modalHtml += '<div class="textmebored-modal-input">';
        modalHtml += '<form class="textmebored-reply-form">';
        modalHtml += '<input type="hidden" name="csrf_token" value="' + escapeHtml(window.textmebored.csrfToken || '') + '">';
        modalHtml += '<input type="hidden" name="action" value="send">';
        modalHtml += '<input type="hidden" name="recipient_id" value="' + otherUserId + '">';
        modalHtml += '<input type="text" name="content" class="textmebored-reply-input" placeholder="' + escapeHtml(tr('type_message')) + '" required autocomplete="off">';
        modalHtml += '<button type="submit" class="textmebored-reply-btn"><i class="fas fa-paper-plane"></i></button>';
        modalHtml += '</form>';
        modalHtml += '</div>';
        modalHtml += '</div>';

        modal.innerHTML = modalHtml;
        document.body.appendChild(modal);

        var closeBtn = modal.querySelector('.textmebored-modal-close');
        closeBtn.addEventListener('click', function () {
            modal.remove();
            fetchConversations();
        });

        modal.addEventListener('click', function (e) {
            if (e.target === modal) {
                modal.remove();
                fetchConversations();
            }
        });

        var replyForm = modal.querySelector('.textmebored-reply-form');
        replyForm.addEventListener('submit', function (e) {
            e.preventDefault();
            var input = replyForm.querySelector('input[name="content"]');
            var content = input.value.trim();
            if (!content) return;

            var xhr = new XMLHttpRequest();
            xhr.open('POST', window.textmebored.apiUrl, true);
            xhr.setRequestHeader('Content-Type', 'application/x-www-form-urlencoded');
            xhr.setRequestHeader('Accept', 'application/json');
            xhr.onreadystatechange = function () {
                if (xhr.readyState === 4 && xhr.status === 200) {
                    input.value = '';
                    fetchMessages(otherUserId);
                }
            };
            xhr.send('action=send&recipient_id=' + encodeURIComponent(otherUserId) + '&content=' + encodeURIComponent(content) + '&csrf_token=' + encodeURIComponent(window.textmebored.csrfToken || ''));
        });

        var messagesContainer = modal.querySelector('.textmebored-modal-messages');
        messagesContainer.scrollTop = messagesContainer.scrollHeight;
    }

    function newConversation(prefillUsername) {
    var existing = document.getElementById('textmebored-compose-modal');
    if (existing) {
        existing.remove();
    }

    var modal = document.createElement('div');
    modal.id = 'textmebored-compose-modal';
    modal.className = 'textmebored-modal-overlay';

    var modalHtml = '<div class="textmebored-modal">';
    modalHtml += '<div class="textmebored-modal-header">';
    modalHtml += '<span class="textmebored-modal-title">' + escapeHtml(tr('new_message_title')) + '</span>';
    modalHtml += '<button class="textmebored-modal-close">&times;</button>';
    modalHtml += '</div>';
    modalHtml += '<div class="textmebored-modal-input" style="padding:16px;">';
    modalHtml += '<form class="textmebored-compose-form">';
    modalHtml += '<input type="hidden" name="csrf_token" value="' + escapeHtml(window.textmebored.csrfToken || '') + '">';
    modalHtml += '<input type="hidden" name="action" value="send">';
    var datalistId = 'textmebored-user-datalist';
    var datalistHtml = '<datalist id="' + datalistId + '">';
    if (window.textmebored && window.textmebored.users) {
        window.textmebored.users.forEach(function (u) {
            datalistHtml += '<option value="' + escapeHtml(u.username) + '">';
        });
    }
    datalistHtml += '</datalist>';
    modalHtml += datalistHtml;
    modalHtml += '<div class="mb-3" style="position:relative;"><label class="form-label">' + escapeHtml(tr('to_username')) + '</label><input type="text" name="to_username" id="textmebored-username" class="form-control" list="' + datalistId + '" placeholder="' + escapeHtml(tr('enter_username')) + '" required autocomplete="off"><div id="textmebored-user-suggestions" class="position-absolute" style="top:100%;left:0;right:0;background:white;border:1px solid #ccc;max-height:200px;overflow-y:auto;z-index:1100;display:none;"></div></div>';
    modalHtml += '<div class="mb-3"><label class="form-label">' + escapeHtml(tr('message')) + '</label><input type="text" name="content" class="form-control" placeholder="' + escapeHtml(tr('type_message')) + '" required autocomplete="off"></div>';
    modalHtml += '<button type="submit" class="btn btn-forum btn-sm"><i class="fas fa-paper-plane me-1"></i>' + escapeHtml(tr('send')) + '</button>';
    modalHtml += '</form>';
    modalHtml += '</div>';
    modalHtml += '</div>';

    modal.innerHTML = modalHtml;
    document.body.appendChild(modal);

    if (prefillUsername) {
        var prefillInput = modal.querySelector('#textmebored-username');
        if (prefillInput) {
            prefillInput.value = prefillUsername;
        }
    }

    var closeBtn = modal.querySelector('.textmebored-modal-close');
    closeBtn.addEventListener('click', function () {
        modal.remove();
    });

    modal.addEventListener('click', function (e) {
        if (e.target === modal) {
            modal.remove();
        }
    });

    var usernameInput = modal.querySelector('#textmebored-username');
    var suggestionsBox = modal.querySelector('#textmebored-user-suggestions');
    
    var debounceTimer;
    usernameInput.addEventListener('input', function() {
        clearTimeout(debounceTimer);
        var query = this.value.trim();
        suggestionsBox.innerHTML = '';
        suggestionsBox.style.display = 'none';
        
        if (query.length < 1) return;
        
        debounceTimer = setTimeout(function() {
            var xhr = new XMLHttpRequest();
            xhr.open('POST', window.textmebored.apiUrl, true);
            xhr.setRequestHeader('Content-Type', 'application/x-www-form-urlencoded');
            xhr.setRequestHeader('Accept', 'application/json');
            xhr.onreadystatechange = function () {
                if (xhr.readyState === 4 && xhr.status === 200) {
                    try {
                        var data = JSON.parse(xhr.responseText);
                        if (data.success && data.users && data.users.length > 0) {
                            data.users.forEach(function(user) {
                                var div = document.createElement('div');
                                div.className = 'p-2 cursor-pointer hover-bg-light';
                                div.textContent = user.username;
                                div.dataset.userId = user.id;
                                div.addEventListener('mousedown', function(e) { e.preventDefault(); });
                                div.addEventListener('click', function(e) {
                                    e.stopPropagation();
                                    usernameInput.value = user.username;
                                    suggestionsBox.style.display = 'none';
                                });
                                suggestionsBox.appendChild(div);
                            });
                            suggestionsBox.style.display = 'block';
                        }
                    } catch (err) {
                        // ignore
                    }
                }
            };
            xhr.send('action=search_users&query=' + encodeURIComponent(query) + '&csrf_token=' + encodeURIComponent(window.textmebored.csrfToken || ''));
        }, 300);
    });

    usernameInput.addEventListener('blur', function() {
        setTimeout(function() {
            suggestionsBox.style.display = 'none';
        }, 200);
    });

    var composeForm = modal.querySelector('.textmebored-compose-form');
    composeForm.addEventListener('submit', function(e) {
        e.preventDefault();
        var input = composeForm.querySelector('input[name="content"]');
        var content = input.value.trim();
        if (!content) return;

        var username = usernameInput.value.trim();
        if (!username) {
            alert(tr('please_enter_recipient'));
            return;
        }

        var resolveXhr = new XMLHttpRequest();
        resolveXhr.open('POST', window.textmebored.apiUrl, true);
        resolveXhr.setRequestHeader('Content-Type', 'application/x-www-form-urlencoded');
        resolveXhr.setRequestHeader('Accept', 'application/json');
        resolveXhr.onreadystatechange = function () {
            if (resolveXhr.readyState === 4) {
                if (resolveXhr.status !== 200) {
                    alert(tr('user_not_found'));
                    return;
                }
                try {
                    var rdata = JSON.parse(resolveXhr.responseText);
                    if (!rdata.success) {
                        alert(rdata.error || tr('user_not_found'));
                        return;
                    }
                    var recipientId = rdata.user_id;

                    var sendXhr = new XMLHttpRequest();
                    sendXhr.open('POST', window.textmebored.apiUrl, true);
                    sendXhr.setRequestHeader('Content-Type', 'application/x-www-form-urlencoded');
                    sendXhr.setRequestHeader('Accept', 'application/json');
                    sendXhr.onreadystatechange = function () {
                        if (sendXhr.readyState === 4) {
                            if (sendXhr.status !== 200) {
                                alert(tr('failed_to_send'));
                                return;
                            }
                            try {
                                var sdata = JSON.parse(sendXhr.responseText);
                                if (sdata.success) {
                                    modal.remove();
                                    openConversation(recipientId, username);
                                } else {
                                    alert(sdata.error || tr('failed_to_send'));
                                }
                            } catch (err) {
                                alert(tr('error_sending'));
                            }
                        }
                    };
                    sendXhr.send('action=send&recipient_id=' + encodeURIComponent(recipientId) + '&content=' + encodeURIComponent(content) + '&csrf_token=' + encodeURIComponent(window.textmebored.csrfToken || ''));
                } catch (err) {
                    alert(tr('error_resolving'));
                }
            }
        };
        resolveXhr.send('action=resolve_user&username=' + encodeURIComponent(username) + '&csrf_token=' + encodeURIComponent(window.textmebored.csrfToken || ''));
    });
    }

    function openConversation(userId, username) {
        window.location.href = window.textmebored.baseUrl + '/messages?conversation=' + encodeURIComponent(userId);
    }

    function createUI() {
        if (window.textmebored.currentUserId === 0) {
            return;
        }
        // Dropdowns are now enabled on every breakpoint (incl. mobile), matching
        // the in-app behavior the user expects.

        if (document.getElementById('textmebored-nav-anchor')) {
            return;
        }
        // Reuse the existing Messages icon in the topbar (rendered by the
        // plugin's navbar_icons hook) instead of injecting a duplicate
        // envelope icon after the user menu. Match on data/href rather than
        // the translated title, which changes with the active language.
        toggle = document.querySelector('.topbar-user a[data-mobile-tab="messages"]')
            || document.querySelector('.topbar-user a[href*="/messages"]');
        if (!toggle) {
            var userMenu = document.querySelector('.navbar-nav:last-child');
            if (!userMenu) return;

            navItem = document.createElement('li');
            navItem.className = 'nav-item textmebored-nav-item';

            toggle = document.createElement('a');
            toggle.className = 'nav-link nav-icon position-relative';
            toggle.href = window.textmebored.baseUrl + '/messages';
            toggle.innerHTML = '<i class="fas fa-envelope"></i>';

            navItem.appendChild(toggle);
            userMenu.appendChild(navItem);
        } else {
            navItem = toggle.closest('li') || toggle.parentNode;
        }
        toggle.id = 'textmebored-nav-anchor';
        navItem.id = 'textmebored-nav-item';
        // Make it a standard Bootstrap dropdown toggle so the caret matches the
        // notifications bell and Bootstrap handles positioning (no overflow).
        toggle.classList.add('dropdown-toggle');
        toggle.setAttribute('data-bs-toggle', 'dropdown');
        toggle.setAttribute('role', 'button');
        toggle.setAttribute('aria-expanded', 'false');

        dropdown = document.createElement('ul');
        dropdown.className = 'dropdown-menu dropdown-menu-end';
        dropdown.style.width = '320px';
        dropdown.style.maxHeight = '400px';
        dropdown.style.overflowY = 'auto';
        dropdown.innerHTML = '<li class="dropdown-header d-flex justify-content-between align-items-center"><span><i class="fas fa-envelope me-1"></i>' + escapeHtml(tr('messages')) + '</span><a class="small" href="' + window.textmebored.baseUrl + '/messages">' + escapeHtml(tr('view_all')) + '</a></li><li><hr class="dropdown-divider"></li><li class="textmebored-empty-msg dropdown-item-text text-center text-muted py-3">' + escapeHtml(tr('no_messages_short')) + '</li>';

        navItem.appendChild(dropdown);

        unreadBadge = toggle.querySelector('.nav-badge');
        if (!unreadBadge) {
            unreadBadge = document.createElement('span');
            unreadBadge.className = 'nav-badge';
            unreadBadge.style.display = 'none';
            toggle.appendChild(unreadBadge);
        }
        bellItem = dropdown;
        emptyMsg = dropdown.querySelector('.textmebored-empty-msg');

        actionsContainer = document.createElement('li');
        actionsContainer.className = 'textmebored-actions';

        var viewMessagesBtn = document.createElement('a');
        viewMessagesBtn.className = 'dropdown-item text-center';
        viewMessagesBtn.href = window.textmebored.baseUrl + '/messages';
        viewMessagesBtn.innerHTML = '<i class="fas fa-envelope me-2"></i>' + escapeHtml(tr('open_messages'));

        actionsContainer.appendChild(viewMessagesBtn);

        dropdown.appendChild(actionsContainer);

        // Bootstrap opens/closes the dropdown natively; we only lazy-load the
        // conversations the first time it is shown.
        toggle.addEventListener('shown.bs.dropdown', function () {
            if (!bellItem.querySelector('.dropdown-item[data-user-id]')) {
                fetchConversations();
            }
        });

        fetchConversations();
    }

    function init() {
        if (!document.getElementById('textmebored-nav-anchor')) {
            createUI();
        } else {
            navItem = document.getElementById('textmebored-nav-item');
            toggle = document.getElementById('textmebored-nav-anchor');
            dropdown = toggle.parentNode.querySelector('.dropdown-menu');
            unreadBadge = toggle.querySelector('.nav-badge');
            bellItem = dropdown;
            emptyMsg = dropdown.querySelector('.textmebored-empty-msg');

            actionsContainer = document.createElement('li');
            actionsContainer.className = 'textmebored-actions';

            var viewMessagesBtn = document.createElement('a');
            viewMessagesBtn.className = 'dropdown-item text-center';
            viewMessagesBtn.href = window.textmebored.baseUrl + '/messages';
            viewMessagesBtn.innerHTML = '<i class="fas fa-envelope me-2"></i>' + escapeHtml(tr('open_messages'));

            actionsContainer.appendChild(viewMessagesBtn);

            dropdown.appendChild(actionsContainer);

            toggle.addEventListener('shown.bs.dropdown', function () {
                if (!bellItem.querySelector('.dropdown-item[data-user-id]')) {
                    fetchConversations();
                }
            });

            fetchConversations();
        }

        var newMsgLink = document.getElementById('textmebored-new-msg');
        if (newMsgLink) {
            newMsgLink.addEventListener('click', function (e) {
                e.preventDefault();
                newConversation();
            });
        }
    }

    window.textmebored = window.textmebored || {};
    window.textmebored.newConversation = newConversation;
    window.textmebored.openConversation = openConversation;
    window.textmebored.init = init;

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();