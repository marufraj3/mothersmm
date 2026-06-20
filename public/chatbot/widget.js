/**
 * MotherSMM AI Chatbot Widget — embeddable script
 * Usage:
 *   <script src="https://YOUR-DOMAIN/chatbot/widget.js" data-key="YOUR_PUBLIC_KEY" async></script>
 *
 * The script:
 *   1. Reads data-key from itself
 *   2. Calls /api/chatbot/init?key=... to get widget config (colors, greeting, suggestions)
 *   3. Builds the floating chat widget DOM (vanilla JS, framework-free)
 *   4. Handles user messages → POST /api/chatbot/message → renders reply
 *   5. Persists sessionToken in localStorage
 *
 * Theme matches the user's screenshot:
 *   - Purple (#6c5ce7) header with rounded top
 *   - White body with markdown rendering
 *   - Suggestion chips (light indigo)
 *   - Purple send button, "Powered by MotherSMM" footer
 */
(function () {
  'use strict';

  var script = document.currentScript;
  var PUBLIC_KEY = script && script.dataset.key;
  if (!PUBLIC_KEY) {
    console.error('[MotherSMM Chatbot] Missing data-key attribute');
    return;
  }

  var API_BASE = script.src.replace(/\/chatbot\/widget\.js.*$/, '');
  var INIT_URL = API_BASE + '/api/chatbot/init?key=' + encodeURIComponent(PUBLIC_KEY);
  var MSG_URL = API_BASE + '/api/chatbot/message';
  var HISTORY_URL = API_BASE + '/api/chatbot/history';
  var FEEDBACK_URL = API_BASE + '/api/chatbot/feedback';
  var STORAGE_KEY = 'msm_chatbot_session_' + PUBLIC_KEY;

  // ─── State ──────────────────────────────────────────────────────
  var config = null;
  var sessionToken = null;
  var isOpen = false;
  var isLoading = false;
  var messages = [];

  try {
    var saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      var parsed = JSON.parse(saved);
      if (parsed.token) sessionToken = parsed.token;
      else localStorage.removeItem(STORAGE_KEY);
    }
  } catch (e) { }

  // ─── i18n ───────────────────────────────────────────────────────
  var UI_STRINGS = {
    en: { placeholder: 'Type a message...', online: 'Online', newChat: 'New chat', powered: 'Powered by', greeting: 'Hi! How can I help you today?' },
    bn: { placeholder: 'মেসেজ লিখুন...', online: 'অনলাইন', newChat: 'নতুন চ্যাট', powered: 'পাওয়ার্ড বাই', greeting: 'হাই! আমি আপনাকে কীভাবে সাহায্য করতে পারি?' },
    ar: { placeholder: 'اكتب رسالة...', online: 'متصل', newChat: 'محادثة جديدة', powered: 'مدعوم من', greeting: 'مرحباً! كيف يمكنني مساعدتك؟' },
    hi: { placeholder: 'संदेश लिखें...', online: 'ऑनलाइन', newChat: 'नई चैट', powered: 'द्वारा संचालित', greeting: 'नमस्ते! मैं आपकी कैसे मदद कर सकता हूँ?' },
    vi: { placeholder: 'Nhập tin nhắn...', online: 'Trực tuyến', newChat: 'Cuộc trò chuyện mới', powered: 'Cung cấp bởi', greeting: 'Xin chào! Tôi có thể giúp gì cho bạn?' },
    th: { placeholder: 'พิมพ์ข้อความ...', online: 'ออนไลน์', newChat: 'แชทใหม่', powered: 'ขับเคลื่อนโดย', greeting: 'สวัสดี! ฉันช่วยอะไรได้บ้าง' },
    zh: { placeholder: '输入消息...', online: '在线', newChat: '新对话', powered: '技术支持', greeting: '您好！有什么可以帮您的吗？' },
    ja: { placeholder: 'メッセージを入力...', online: 'オンライン', newChat: '新しいチャット', powered: '提供', greeting: 'こんにちは！お手伝いしましょうか' },
    ko: { placeholder: '메시지 입력...', online: '온라인', newChat: '새 채팅', powered: '제공', greeting: '안녕하세요! 무엇을 도와드릴까요?' },
    es: { placeholder: 'Escribe un mensaje...', online: 'En línea', newChat: 'Nuevo chat', powered: 'Impulsado por', greeting: '¡Hola! ¿Cómo puedo ayudarte?' },
    fr: { placeholder: 'Tapez un message...', online: 'En ligne', newChat: 'Nouveau chat', powered: 'Propulsé par', greeting: 'Bonjour ! Comment puis-je vous aider ?' },
    de: { placeholder: 'Nachricht eingeben...', online: 'Online', newChat: 'Neuer Chat', powered: 'Bereitgestellt von', greeting: 'Hallo! Wie kann ich helfen?' },
    pt: { placeholder: 'Digite uma mensagem...', online: 'Online', newChat: 'Nova conversa', powered: 'Fornecido por', greeting: 'Olá! Como posso ajudar?' },
    ru: { placeholder: 'Введите сообщение...', online: 'Онлайн', newChat: 'Новый чат', powered: 'Работает на', greeting: 'Здравствуйте! Чем могу помочь?' },
    tr: { placeholder: 'Mesaj yazın...', online: 'Çevrimiçi', newChat: 'Yeni sohbet', powered: 'Tarafından desteklenmektedir', greeting: 'Merhaba! Size nasıl yardımcı olabilirim?' },
    it: { placeholder: 'Scrivi un messaggio...', online: 'Online', newChat: 'Nuova chat', powered: 'Offerto da', greeting: 'Ciao! Come posso aiutarti?' },
    id: { placeholder: 'Ketik pesan...', online: 'Online', newChat: 'Obrolan baru', powered: 'Didukung oleh', greeting: 'Hai! Ada yang bisa saya bantu?' },
    ms: { placeholder: 'Taip mesej...', online: 'Dalam talian', newChat: 'Sembang baru', powered: 'Dikuasakan oleh', greeting: 'Hai! Boleh saya bantu?' },
    nl: { placeholder: 'Typ een bericht...', online: 'Online', newChat: 'Nieuwe chat', powered: 'Mogelijk gemaakt door', greeting: 'Hallo! Hoe kan ik helpen?' },
    pl: { placeholder: 'Napisz wiadomość...', online: 'Online', newChat: 'Nowy czat', powered: 'Obsługiwane przez', greeting: 'Cześć! W czym mogę pomóc?' },
    uk: { placeholder: 'Введіть повідомлення...', online: 'Онлайн', newChat: 'Новий чат', powered: 'Працює на', greeting: 'Привіт! Чим можу допомогти?' },
    fa: { placeholder: 'پیام بنویسید...', online: 'آنلاین', newChat: 'گفتگوی جدید', powered: 'قدرت گرفته از', greeting: 'سلام! چطور می‌تونم کمکتون کنم؟' },
    ur: { placeholder: 'پیغام لکھیں...', online: 'آن لائن', newChat: 'نئی چیٹ', powered: 'تقویت یافتہ', greeting: 'ہیلو! میں آپ کی کیسے مدد کر سکتا ہوں؟' },
  };

  function detectLang() {
    var htmlLang = (document.documentElement.lang || '').slice(0, 2).toLowerCase();
    if (htmlLang && UI_STRINGS[htmlLang]) return htmlLang;
    var navLang = (navigator.language || 'en').slice(0, 2).toLowerCase();
    return UI_STRINGS[navLang] ? navLang : 'en';
  }
  var LANG = detectLang();
  var i18n = UI_STRINGS[LANG] || UI_STRINGS['en'];

  // ─── Helpers ─────────────────────────────────────────────────────
  function escapeHtml(s) {
    return String(s || '')
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function formatBotMessage(text) {
    text = escapeHtml(String(text || ''));
    // Bold **text** → <strong>
    text = text.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
    // Headers ### text → <strong>
    text = text.replace(/^###\s+(.+)$/gm, '<strong>$1</strong>');
    text = text.replace(/^##\s+(.+)$/gm, '<strong>$1</strong>');
    // Bullets
    text = text.replace(/^[-•]\s+(.+)$/gm, '<li>$1</li>');
    text = text.replace(/(<li>[\s\S]+?<\/li>)/g, '<ul>$1</ul>');
    // Line breaks
    text = text.replace(/\n\n+/g, '</p><p>');
    text = text.replace(/\n/g, '<br>');
    // Auto-link raw URLs
    text = text.replace(/(?<![">])(https?:\/\/[^\s<]+)/g, function (url) {
      try {
        var u = new URL(url);
        var name = u.hostname + (u.pathname && u.pathname !== '/' ? u.pathname.slice(0, 18) : '');
        return '<a href="' + url + '" target="_blank" rel="noopener" style="color:#6c5ce7;text-decoration:underline;font-weight:500">' + escapeHtml(name) + '</a>';
      } catch (e) { return url; }
    });
    return '<p>' + text + '</p>';
  }

  // ─── Styles ──────────────────────────────────────────────────────
  function injectStyles(color) {
    var css = `
      #msm-chatbot * { box-sizing: border-box; margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; }
      #msm-chatbot-btn {
        position: fixed; bottom: 24px; right: 24px; z-index: 99998;
        width: 62px; height: 62px; border-radius: 50%;
        border: none; cursor: pointer;
        background: linear-gradient(135deg, ${color} 0%, ${color}dd 100%);
        color: #fff; box-shadow: 0 6px 24px ${color}55;
        transition: transform 0.25s, box-shadow 0.25s;
        display: flex; align-items: center; justify-content: center;
      }
      #msm-chatbot-btn:hover { transform: scale(1.08); box-shadow: 0 10px 32px ${color}66; }
      #msm-chatbot-btn svg { width: 28px; height: 28px; stroke: currentColor; fill: none; }
      #msm-chatbot-btn.hidden { display: none !important; }

      #msm-chatbot-window {
        position: fixed; bottom: 100px; right: 24px; z-index: 99999;
        width: 380px; height: 600px; max-height: calc(100vh - 140px);
        background: #fff; border-radius: 20px; overflow: hidden;
        box-shadow: 0 20px 60px rgba(0,0,0,0.18), 0 0 0 1px rgba(0,0,0,0.04);
        display: none; flex-direction: column;
        animation: msm-slide-in 0.32s cubic-bezier(0.34, 1.56, 0.64, 1);
      }
      #msm-chatbot-window.open { display: flex; }
      @keyframes msm-slide-in {
        from { opacity: 0; transform: translateY(20px) scale(0.96); }
        to { opacity: 1; transform: translateY(0) scale(1); }
      }

      #msm-chatbot-header {
        background: linear-gradient(135deg, ${color} 0%, ${color}dd 100%);
        color: #fff; padding: 14px 16px; display: flex; align-items: center; gap: 10px;
        flex-shrink: 0;
      }
      #msm-chatbot-header .avatar {
        width: 40px; height: 40px; border-radius: 50%; background: rgba(255,255,255,0.18);
        display: flex; align-items: center; justify-content: center; font-size: 22px; flex-shrink: 0;
        overflow: hidden;
      }
      #msm-chatbot-header .avatar img { width: 100%; height: 100%; object-fit: cover; }
      #msm-chatbot-header .meta { flex: 1; min-width: 0; }
      #msm-chatbot-header .name { font-weight: 600; font-size: 15px; }
      #msm-chatbot-header .status { font-size: 12px; opacity: 0.9; display: flex; align-items: center; gap: 6px; }
      #msm-chatbot-header .status::before { content: ''; width: 8px; height: 8px; border-radius: 50%; background: #4ade80; box-shadow: 0 0 8px #4ade80; }
      #msm-chatbot-header .actions { display: flex; gap: 4px; }
      #msm-chatbot-header .actions button {
        width: 32px; height: 32px; border: none; background: rgba(255,255,255,0.15);
        color: #fff; border-radius: 8px; cursor: pointer; font-size: 16px;
        display: flex; align-items: center; justify-content: center;
        transition: background 0.2s;
      }
      #msm-chatbot-header .actions button:hover { background: rgba(255,255,255,0.3); }
      #msm-chatbot-header .actions button svg { width: 16px; height: 16px; stroke: currentColor; fill: none; }

      #msm-chatbot-messages {
        flex: 1; overflow-y: auto; padding: 16px; background: #f8f9fc;
        scroll-behavior: smooth;
      }
      #msm-chatbot-messages::-webkit-scrollbar { width: 6px; }
      #msm-chatbot-messages::-webkit-scrollbar-thumb { background: #d1d5db; border-radius: 3px; }
      #msm-chatbot-messages::-webkit-scrollbar-thumb:hover { background: #9ca3af; }

      .msm-msg { max-width: 85%; margin-bottom: 12px; animation: msm-fade-in 0.3s ease-out; }
      @keyframes msm-fade-in { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: translateY(0); } }
      .msm-msg.bot { background: #fff; color: #1f2937; padding: 12px 14px; border-radius: 16px 16px 16px 4px; align-self: flex-start; box-shadow: 0 1px 3px rgba(0,0,0,0.05); font-size: 14px; line-height: 1.55; }
      .msm-msg.user { background: ${color}; color: #fff; padding: 10px 14px; border-radius: 16px 16px 4px 16px; align-self: flex-end; margin-left: auto; font-size: 14px; line-height: 1.45; }
      .msm-msg.system { background: #fef3c7; color: #78350f; padding: 8px 12px; border-radius: 12px; font-size: 12px; text-align: center; align-self: center; }
      .msm-msg.bot p { margin: 0; }
      .msm-msg.bot p + p { margin-top: 6px; }
      .msm-msg.bot ul { margin: 4px 0 4px 18px; }
      .msm-msg.bot li { margin-bottom: 2px; }
      .msm-msg.bot strong { font-weight: 600; }

      .msm-feedback { display: flex; gap: 6px; margin-top: 6px; }
      .msm-feedback button { font-size: 14px; background: transparent; border: 1px solid #e5e7eb; border-radius: 6px; padding: 2px 8px; cursor: pointer; transition: all 0.2s; }
      .msm-feedback button:hover { background: #f3f4f6; }
      .msm-feedback button.active-up { background: #dcfce7; border-color: #86efac; }
      .msm-feedback button.active-down { background: #fee2e2; border-color: #fca5a5; }

      .msm-suggestions { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 10px; }
      .msm-chip {
        background: #eef2ff; color: ${color}; border: 1px solid ${color}33;
        padding: 7px 12px; border-radius: 14px; font-size: 12.5px; font-weight: 500;
        cursor: pointer; transition: all 0.2s;
      }
      .msm-chip:hover { background: ${color}; color: #fff; transform: translateY(-1px); }

      #msm-chatbot-typing {
        display: none; padding: 12px 14px; background: #fff; border-radius: 16px 16px 16px 4px;
        width: fit-content; margin-bottom: 12px; box-shadow: 0 1px 3px rgba(0,0,0,0.05);
      }
      #msm-chatbot-typing.active { display: flex; gap: 4px; }
      #msm-chatbot-typing span { width: 8px; height: 8px; background: #9ca3af; border-radius: 50%; animation: msm-typing 1.4s infinite; }
      #msm-chatbot-typing span:nth-child(2) { animation-delay: 0.2s; }
      #msm-chatbot-typing span:nth-child(3) { animation-delay: 0.4s; }
      @keyframes msm-typing { 0%, 60%, 100% { transform: translateY(0); opacity: 0.4; } 30% { transform: translateY(-6px); opacity: 1; } }

      #msm-chatbot-input-area {
        flex-shrink: 0; padding: 12px 14px; border-top: 1px solid #e5e7eb; background: #fff;
        display: flex; gap: 8px; align-items: flex-end;
      }
      #msm-chatbot-input {
        flex: 1; border: 1px solid #e5e7eb; border-radius: 14px; padding: 10px 14px;
        font-size: 14px; resize: none; max-height: 100px; min-height: 40px; outline: none;
        font-family: inherit; line-height: 1.4;
      }
      #msm-chatbot-input:focus { border-color: ${color}; box-shadow: 0 0 0 3px ${color}1a; }
      #msm-chatbot-send {
        width: 40px; height: 40px; border: none; border-radius: 50%; cursor: pointer;
        background: linear-gradient(135deg, ${color} 0%, ${color}dd 100%); color: #fff;
        display: flex; align-items: center; justify-content: center;
        box-shadow: 0 2px 8px ${color}55; transition: transform 0.15s;
      }
      #msm-chatbot-send:hover { transform: scale(1.08); }
      #msm-chatbot-send:disabled { opacity: 0.5; cursor: not-allowed; }
      #msm-chatbot-send svg { width: 18px; height: 18px; fill: currentColor; }

      #msm-chatbot-footer {
        flex-shrink: 0; padding: 8px; text-align: center; font-size: 11px; color: #9ca3af;
        background: #fff; border-top: 1px solid #f3f4f6;
      }
      #msm-chatbot-footer a { color: #6b7280; text-decoration: none; font-weight: 500; }

      /* Greeting bubble */
      #msm-chatbot-greeting {
        position: fixed; bottom: 100px; right: 24px; z-index: 99997;
        background: #fff; color: #1f2937; padding: 12px 36px 12px 14px;
        border-radius: 16px 16px 4px 16px; max-width: 260px;
        box-shadow: 0 8px 30px rgba(0,0,0,0.12); font-size: 13.5px; line-height: 1.45;
        cursor: pointer; display: none; border-left: 3px solid ${color};
        animation: msm-slide-in 0.4s cubic-bezier(0.34, 1.56, 0.64, 1);
      }
      #msm-chatbot-greeting.show { display: block; }
      #msm-chatbot-greeting .close-greet {
        position: absolute; top: 6px; right: 6px; width: 20px; height: 20px;
        border: none; background: transparent; cursor: pointer; font-size: 14px; color: #9ca3af;
      }

      @media (max-width: 600px) {
        #msm-chatbot-window { right: 0; bottom: 0; width: 100%; height: 100%; max-height: 100%; border-radius: 0; }
        #msm-chatbot-btn { bottom: 18px; right: 18px; width: 56px; height: 56px; }
        #msm-chatbot-greeting { right: 18px; max-width: 220px; bottom: 86px; }
      }
    `;
    var style = document.createElement('style');
    style.id = 'msm-chatbot-styles';
    style.textContent = css;
    document.head.appendChild(style);
  }

  // SVG icons
  var ICON_CHAT = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"/></svg>';
  var ICON_CLOSE = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12"/></svg>';
  var ICON_SEND = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor"><path d="M3.478 2.405a.75.75 0 00-.926.94l2.432 7.905H13.5a.75.75 0 010 1.5H4.984l-2.432 7.905a.75.75 0 00.926.94 60.519 60.519 0 0018.445-8.986.75.75 0 000-1.218A60.517 60.517 0 003.478 2.405z"/></svg>';
  var ICON_PLUS = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M12 4v16m8-8H4"/></svg>';

  // ─── Build DOM ───────────────────────────────────────────────────
  function buildWidget() {
    injectStyles(config.brandColor);

    var wrapper = document.createElement('div');
    wrapper.id = 'msm-chatbot';

    // Toggle button
    var btn = document.createElement('button');
    btn.id = 'msm-chatbot-btn';
    btn.innerHTML = ICON_CHAT;
    btn.title = config.botName;
    btn.onclick = toggleChat;

    // Greeting bubble
    var greet = document.createElement('div');
    greet.id = 'msm-chatbot-greeting';
    var greetText = (config.greetingMessage || i18n.greeting).slice(0, 90);
    greet.innerHTML = escapeHtml(greetText) +
      '<button class="close-greet" title="Close">✕</button>';
    greet.onclick = function (e) {
      if (e.target.classList.contains('close-greet')) {
        greet.classList.remove('show');
        try { localStorage.setItem('msm_greet_dismissed_' + PUBLIC_KEY, String(Date.now())); } catch (_) { }
        return;
      }
      toggleChat();
    };

    // Chat window
    var win = document.createElement('div');
    win.id = 'msm-chatbot-window';
    var avatarHtml = config.widgetIconUrl
      ? '<div class="avatar"><img src="' + escapeHtml(config.widgetIconUrl) + '" alt=""></div>'
      : '<div class="avatar">🤖</div>';
    win.innerHTML =
      '<div id="msm-chatbot-header">' +
        avatarHtml +
        '<div class="meta">' +
          '<div class="name">' + escapeHtml(config.botName) + '</div>' +
          '<div class="status">' + escapeHtml(i18n.online) + '</div>' +
        '</div>' +
        '<div class="actions">' +
          '<button id="msm-chatbot-new" title="' + escapeHtml(i18n.newChat) + '">' + ICON_PLUS + '</button>' +
          '<button id="msm-chatbot-close" title="Close">' + ICON_CLOSE + '</button>' +
        '</div>' +
      '</div>' +
      '<div id="msm-chatbot-messages"></div>' +
      '<div id="msm-chatbot-typing"><span></span><span></span><span></span></div>' +
      '<div id="msm-chatbot-input-area">' +
        '<textarea id="msm-chatbot-input" placeholder="' + escapeHtml(i18n.placeholder) + '" rows="1"></textarea>' +
        '<button id="msm-chatbot-send">' + ICON_SEND + '</button>' +
      '</div>' +
      '<div id="msm-chatbot-footer">' + escapeHtml(i18n.powered) + ' <a href="' + escapeHtml(config.panelDomain || '/') + '" target="_blank" rel="noopener">' + escapeHtml(config.panelName) + '</a></div>';

    wrapper.appendChild(win);
    wrapper.appendChild(greet);
    wrapper.appendChild(btn);
    document.body.appendChild(wrapper);

    // Wire events
    document.getElementById('msm-chatbot-close').onclick = function () { toggleChat(false); };
    document.getElementById('msm-chatbot-new').onclick = newChat;
    document.getElementById('msm-chatbot-send').onclick = sendMessage;
    var input = document.getElementById('msm-chatbot-input');
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        sendMessage();
      }
    });
    input.addEventListener('input', function () {
      input.style.height = 'auto';
      input.style.height = Math.min(input.scrollHeight, 100) + 'px';
    });

    // Show greeting if not dismissed within cooldown
    var showGreeting = config.showGreeting !== false;
    if (showGreeting) {
      var cooldownMs = (config.greetingIntervalHours || 24) * 3600000;
      var last = 0;
      try { last = parseInt(localStorage.getItem('msm_greet_dismissed_' + PUBLIC_KEY) || '0', 10); } catch (_) { }
      if (Date.now() - last > cooldownMs) {
        setTimeout(function () {
          if (!isOpen) greet.classList.add('show');
        }, 2500);
      }
    }
  }

  function toggleChat(force) {
    isOpen = typeof force === 'boolean' ? force : !isOpen;
    var win = document.getElementById('msm-chatbot-window');
    var btn = document.getElementById('msm-chatbot-btn');
    if (isOpen) {
      win.classList.add('open');
      btn.classList.add('hidden');
      document.getElementById('msm-chatbot-greeting').classList.remove('show');
      // Lazy-load history
      if (messages.length === 0 && sessionToken) {
        loadHistory();
      } else if (messages.length === 0) {
        addBotMessage(config.greetingMessage || i18n.greeting, null);
        renderSuggestions(config.suggestions || []);
      }
      setTimeout(function () { document.getElementById('msm-chatbot-input').focus(); }, 100);
    } else {
      win.classList.remove('open');
      btn.classList.remove('hidden');
    }
  }

  function newChat() {
    sessionToken = null;
    messages = [];
    try { localStorage.removeItem(STORAGE_KEY); } catch (e) { }
    document.getElementById('msm-chatbot-messages').innerHTML = '';
    addBotMessage(config.greetingMessage || i18n.greeting, null);
    renderSuggestions(config.suggestions || []);
  }

  // ─── Messages ────────────────────────────────────────────────────
  function addBotMessage(text, messageId) {
    var container = document.getElementById('msm-chatbot-messages');
    var div = document.createElement('div');
    div.className = 'msm-msg bot';
    div.innerHTML = formatBotMessage(text);
    if (messageId && config.collectFeedback !== false) {
      var fb = document.createElement('div');
      fb.className = 'msm-feedback';
      var up = document.createElement('button');
      up.innerHTML = '👍';
      var down = document.createElement('button');
      down.innerHTML = '👎';
      up.onclick = function () { sendFeedback(messageId, 1, up, down); };
      down.onclick = function () { sendFeedback(messageId, -1, up, down); };
      fb.appendChild(up); fb.appendChild(down);
      div.appendChild(fb);
    }
    container.appendChild(div);
    container.scrollTop = container.scrollHeight;
    messages.push({ role: 'assistant', content: text });
  }
  function addUserMessage(text) {
    var container = document.getElementById('msm-chatbot-messages');
    var div = document.createElement('div');
    div.className = 'msm-msg user';
    div.textContent = text;
    container.appendChild(div);
    container.scrollTop = container.scrollHeight;
    messages.push({ role: 'user', content: text });
  }
  function addSystemMessage(text) {
    var container = document.getElementById('msm-chatbot-messages');
    var div = document.createElement('div');
    div.className = 'msm-msg system';
    div.textContent = text;
    container.appendChild(div);
    container.scrollTop = container.scrollHeight;
  }

  function renderSuggestions(suggestions) {
    if (!suggestions || !suggestions.length) return;
    var container = document.getElementById('msm-chatbot-messages');
    var div = document.createElement('div');
    div.className = 'msm-suggestions';
    suggestions.forEach(function (s) {
      var chip = document.createElement('button');
      chip.className = 'msm-chip';
      chip.textContent = s.text || s;
      chip.onclick = function () {
        var input = document.getElementById('msm-chatbot-input');
        input.value = s.text || s;
        document.querySelectorAll('.msm-suggestions').forEach(function (el) { el.remove(); });
        sendMessage();
      };
      div.appendChild(chip);
    });
    container.appendChild(div);
    container.scrollTop = container.scrollHeight;
  }

  function showTyping(show) {
    var el = document.getElementById('msm-chatbot-typing');
    if (el) el.classList.toggle('active', show);
    if (show) {
      var container = document.getElementById('msm-chatbot-messages');
      container.scrollTop = container.scrollHeight;
    }
  }

  function sendMessage() {
    if (isLoading) return;
    var input = document.getElementById('msm-chatbot-input');
    var text = (input.value || '').trim();
    if (!text) return;
    addUserMessage(text);
    input.value = '';
    input.style.height = 'auto';
    document.querySelectorAll('.msm-suggestions').forEach(function (el) { el.remove(); });

    isLoading = true;
    document.getElementById('msm-chatbot-send').disabled = true;
    showTyping(true);

    fetch(MSG_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        publicKey: PUBLIC_KEY,
        sessionToken: sessionToken,
        message: text,
        lang: LANG,
        visitor: {
          userAgent: navigator.userAgent,
          lang: navigator.language,
        },
      }),
    })
      .then(function (r) { return r.json(); })
      .then(function (data) {
        if (data.error) throw new Error(data.error);
        sessionToken = data.sessionToken;
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify({ token: sessionToken, ts: Date.now() }));
        } catch (e) { }
        showTyping(false);
        addBotMessage(data.reply, data.messageId);
        if (data.suggestions && data.suggestions.length > 0) {
          renderSuggestions(data.suggestions);
        }
      })
      .catch(function (err) {
        showTyping(false);
        addSystemMessage('⚠️ ' + (err.message || 'Connection error. Please try again.'));
      })
      .finally(function () {
        isLoading = false;
        document.getElementById('msm-chatbot-send').disabled = false;
      });
  }

  function sendFeedback(messageId, value, upBtn, downBtn) {
    upBtn.disabled = true; downBtn.disabled = true;
    if (value > 0) upBtn.classList.add('active-up');
    else downBtn.classList.add('active-down');
    fetch(FEEDBACK_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        publicKey: PUBLIC_KEY,
        sessionToken: sessionToken,
        messageId: messageId,
        feedback: value,
      }),
    }).catch(function () { });
  }

  function loadHistory() {
    if (!sessionToken) return;
    fetch(HISTORY_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ publicKey: PUBLIC_KEY, sessionToken: sessionToken }),
    })
      .then(function (r) { return r.json(); })
      .then(function (data) {
        if (data.messages && data.messages.length > 0) {
          data.messages.forEach(function (m) {
            if (m.role === 'user') addUserMessage(m.content);
            else if (m.role === 'assistant') addBotMessage(m.content, m.id);
            else addSystemMessage(m.content);
          });
        } else {
          addBotMessage(config.greetingMessage || i18n.greeting, null);
          renderSuggestions(config.suggestions || []);
        }
      })
      .catch(function () {
        addBotMessage(config.greetingMessage || i18n.greeting, null);
        renderSuggestions(config.suggestions || []);
      });
  }

  // ─── Init ────────────────────────────────────────────────────────
  fetch(INIT_URL)
    .then(function (r) { return r.json(); })
    .then(function (data) {
      if (data.error) {
        console.error('[MotherSMM Chatbot] Init failed:', data.error);
        return;
      }
      config = data;
      if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', buildWidget);
      } else {
        buildWidget();
      }
    })
    .catch(function (err) {
      console.error('[MotherSMM Chatbot] Failed to load init:', err);
    });

  // Expose minimal API
  window.MotherSMMChatbot = {
    open: function () { toggleChat(true); },
    close: function () { toggleChat(false); },
    toggle: toggleChat,
    newChat: newChat,
  };
})();
