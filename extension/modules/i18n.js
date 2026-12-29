window.VZ = window.VZ || {};

// Shared UI localisation + preferred-language helpers for all extension pages.
// Text values are stored as [vi, en] pairs so every key always has both
// languages and cannot drift apart.
//
// The preferred language lives in chrome.storage.local as preferredLang
// ("vi" | "en"). UI strings come from STRINGS below; dictionary meanings use
// the *_vi / *_en fields in dictionary.json; decomposition data supports
// definition_vi/en, hint_vi/en (plus the legacy English "hint" field) and
// radical meaning_vi/en (optional label_vi/en). Missing fields fall back to the
// other language. Existing English POS values are mapped via POS_ALIASES.
window.VZ.i18n = (function () {
  "use strict";

  const STRINGS = {
    // ---------- Common ----------
    "common.close": ["Đóng", "Close"],
    "common.retry": ["Thử lại", "Retry"],
    "common.copy": ["Sao chép", "Copy"],
    "common.copied": ["Đã sao chép", "Copied"],
    "common.pronounce": ["Phát âm", "Pronounce"],
    "common.pronounceShortcut": [
      "Phát âm (Phím tắt: {key})",
      "Pronounce (Shortcut: {key})",
    ],
    "common.reportWord": ["Báo lỗi từ này", "Report this word"],
    "common.loading": ["Đang tải…", "Loading…"],

    // ---------- Content toasts / TTS ----------
    "toast.copied": ['Đã sao chép: "{text}"', 'Copied: "{text}"'],
    "tts.reloadAlert": [
      "Tiện ích mở rộng đã được cập nhật. Vui lòng tải lại (F5) trang này để tiếp tục sử dụng tính năng phát âm!",
      "The extension was updated. Please reload (F5) this page to continue using pronunciation.",
    ],

    // ---------- Part of speech ----------
    "pos.noun": ["danh từ", "noun"],
    "pos.verb": ["động từ", "verb"],
    "pos.adjective": ["tính từ", "adjective"],
    "pos.adverb": ["trạng từ", "adverb"],
    "pos.expression": ["cụm từ diễn đạt", "expression"],
    "pos.proper_noun": ["danh từ riêng", "proper noun"],
    "pos.pronoun": ["đại từ", "pronoun"],
    "pos.classifier": ["lượng từ", "classifier"],
    "pos.number": ["số từ", "number"],
    "pos.interjection": ["thán từ", "interjection"],
    "pos.conjunction": ["liên từ", "conjunction"],
    "pos.onomatopoeia": ["tượng thanh", "onomatopoeia"],
    "pos.preposition": ["giới từ", "preposition"],
    "pos.phrase": ["cụm từ", "phrase"],
    "pos.particle": ["trợ từ", "particle"],
    "pos.suffix": ["hậu tố", "suffix"],
    "pos.prefix": ["tiền tố", "prefix"],
    "pos.auxiliary": ["trợ động từ", "auxiliary"],
    "pos.numeral": ["số từ", "numeral"],
    "pos.determiner": ["từ hạn định", "determiner"],
    "pos.idiom": ["thành ngữ", "idiom"],
    "pos.phonetic_character": ["ký tự biểu âm", "phonetic character"],
    "pos.postposition": ["hậu giới từ", "postposition"],
    "pos.verb_phrase": ["cụm động từ", "verb phrase"],
    "pos.interrogative": ["từ nghi vấn", "interrogative"],
    "pos.interrogative_pronoun": ["đại từ nghi vấn", "interrogative pronoun"],
    "pos.number_classifier": ["số từ - lượng từ", "number-classifier"],
    "pos.numeral_classifier": ["số từ - lượng từ", "numeral-classifier"],
    "pos.proverb": ["tục ngữ", "proverb"],
    "pos.saying": ["câu nói", "saying"],
    "pos.categorized": ["từ phân loại", "categorized"],
    "pos.auxiliary_particle": ["trợ từ", "auxiliary particle"],
    "pos.verb_suffix": ["hậu tố động từ", "verb suffix"],

    // ---------- Stroke popup ----------
    "stroke.loading": ["Đang tải nét bút…", "Loading strokes…"],
    "stroke.noData": ["Không có dữ liệu nét bút", "No stroke data"],
    "stroke.noDataFor": [
      "Không có dữ liệu nét bút cho {char}",
      "No stroke data for {char}",
    ],

    // ---------- Decomposition ----------
    "decomp.title": ["Chiết tự:", "Decomposition:"],
    "decomp.strokeToggle": ["Nét bút", "Strokes"],
    "decomp.toggleStroke": ["Bật/tắt nét bút", "Toggle stroke animation"],
    "decomp.loading": [
      "Đang tải dữ liệu chiết tự…",
      "Loading decomposition data…",
    ],
    "decomp.loadErrorTitle": [
      "Không tải được dữ liệu chiết tự",
      "Couldn't load decomposition data",
    ],
    "decomp.missingTitle": [
      "Chưa có dữ liệu chiết tự",
      "No decomposition data yet",
    ],
    "decomp.loadErrorDesc": [
      "Dữ liệu có thể đang được khởi tạo. Bạn thử lại sau vài giây nhé.",
      "The data may still be initializing. Please try again in a few seconds.",
    ],
    "decomp.missingDesc": [
      "Chưa có dữ liệu chiết tự cho “{char}”.",
      "No decomposition data for “{char}”.",
    ],
    "decomp.tip": ["Mẹo ghi nhớ", "Memory tip"],
    "radical.fu.label": ["Bộ phụ", "Left 阝"],
    "radical.fu.meaning": ["Gò đất", "Mound, earth"],
    "radical.yi.label": ["Bộ ấp", "Right 阝"],
    "radical.yi.meaning": ["Vùng đất, làng", "Land, village"],

    // ---------- Guide panel ----------
    "guide.title": ["Tiện ích Tra Từ Chữ Hán", "Chinese Hover Dictionary"],
    "guide.howToLabel": ["Cách dùng:", "How to use:"],
    "guide.howToText": [
      "Di chuột qua chữ Hán trên trang để dịch từ vựng.",
      "Hover over Chinese text on a page to look up words.",
    ],
    "guide.hoverStroke": [
      "Giữ chuột ở Hán tự trên popup để xem nét bút",
      "Hover a Chinese character in the popup to preview its strokes",
    ],
    "guide.clickDecomp": [
      "Click vào chữ Hán trên popup để xem chiết tự",
      "Click a Chinese character in the popup to view its decomposition",
    ],
    "guide.movePopup": ["Di chuyển Popup", "Move popup"],
    "guide.copyText": ["Sao chép chữ", "Copy text"],
    "guide.pronounce": ["Phát âm", "Pronounce"],
    "guide.toggleActive": ["Bật/Tắt tiện ích", "Toggle extension"],
    "guide.settingsHint": [
      "💡 Nhấn <b>{keys}</b> (hoặc chuột phải vào icon ➔ Tùy chọn) để mở trang cài đặt.",
      "💡 Press <b>{keys}</b> (or right-click the icon ➔ Options) to open settings.",
    ],

    // ---------- Sentence translation ----------
    "sentence.selectionTitle": ["Dịch đoạn văn này", "Translate this text"],
    "sentence.modalTitle": ["Dịch đoạn văn", "Translate text"],
    "sentence.loading": ["Đang dịch...", "Translating..."],
    "sentence.errorTitle": ["Không thể dịch", "Couldn't translate"],
    "sentence.errorDesc": [
      "Dịch vụ dịch tạm thời không phản hồi. Kiểm tra kết nối mạng rồi thử lại.",
      "The translation service isn't responding. Check your connection and try again.",
    ],
    "sentence.hanzi": ["Hán tự", "Chinese"],
    "sentence.pinyin": ["Pinyin", "Pinyin"],
    "sentence.meaning": ["Dịch nghĩa", "Translation"],
    "sentence.copyHanzi": ["Sao chép Hán tự", "Copy Chinese"],
    "sentence.copyPinyin": ["Sao chép pinyin", "Copy pinyin"],
    "sentence.copyTranslation": ["Sao chép bản dịch", "Copy translation"],
    "sentence.rewind": ["Lùi 5 giây", "Rewind 5 seconds"],
    "sentence.forward": ["Tới 5 giây", "Forward 5 seconds"],
    "sentence.pause": ["Tạm dừng", "Pause"],
    "sentence.play": ["Phát", "Play"],
    "sentence.replay": ["Phát lại", "Replay"],
    "sentence.hidePinyin": ["Ẩn pinyin", "Hide pinyin"],
    "sentence.showPinyin": ["Hiển thị pinyin", "Show pinyin"],
    "sentence.translationLang": ["Ngôn ngữ dịch", "Translation language"],
    "sentence.translateToVi": ["Dịch sang tiếng Việt", "Translate to Vietnamese"],
    "sentence.translateToEn": ["Dịch sang tiếng Anh", "Translate to English"],
    "sentence.copy": ["Sao chép", "Copy"],
    "sentence.translateError": [
      "Không thể dịch. Vui lòng thử lại.",
      "Couldn't translate. Please try again.",
    ],

    // ---------- Report modal ----------
    "report.title": ["Báo cáo lỗi từ vựng", "Report a vocabulary issue"],
    "report.intro": [
      "Phản hồi của bạn giúp chúng tôi cải thiện từ điển. Vui lòng cho biết vấn đề của từ:",
      "Your feedback helps improve the dictionary. What is wrong with this word?",
    ],
    "report.option.wrongMeaning": ["Sai nghĩa", "Wrong meaning"],
    "report.option.audioError": ["Lỗi âm thanh", "Audio error"],
    "report.option.missingStrokes": [
      "Không có hoạt ảnh nét bút",
      "Missing stroke animation",
    ],
    "report.option.wrongDecomp": ["Chiết tự sai", "Wrong decomposition"],
    "report.option.other": ["Khác", "Other"],
    "report.placeholder.wrongMeaning": [
      "Ví dụ: Nghĩa của từ này nên là...",
      "Example: The meaning should be...",
    ],
    "report.placeholder.audioError": [
      "Ví dụ: Giọng đọc bị méo tiếng...",
      "Example: The audio is distorted...",
    ],
    "report.placeholder.missingStrokes": [
      "Nhập thêm chi tiết nếu cần...",
      "Add more details if needed...",
    ],
    "report.placeholder.wrongDecomp": [
      "Ví dụ: Chữ này nên được chiết tự thành...",
      "Example: This character should decompose as...",
    ],
    "report.placeholder.other": [
      "Mô tả chi tiết vấn đề bạn gặp phải...",
      "Describe the issue in detail...",
    ],
    "report.cancel": ["Hủy", "Cancel"],
    "report.submit": ["Gửi báo cáo", "Send report"],
    "report.sending": ["Đang gửi...", "Sending..."],
    "report.loadingTitle": ["Đang gửi báo cáo...", "Sending report..."],
    "report.loadingText": ["Vui lòng chờ trong giây lát.", "Please wait a moment."],
    "report.successTitle": [
      "Đã gửi báo cáo thành công!",
      "Report sent successfully!",
    ],
    "report.successText": [
      "Cảm ơn sự đóng góp của bạn!",
      "Thank you for your contribution!",
    ],
    "report.noDetails": ["Không có chi tiết", "No details"],
    "report.selectIssue": [
      "Vui lòng chọn ít nhất một vấn đề.",
      "Please select at least one issue.",
    ],
    "report.sendFailed": [
      "Gặp lỗi khi gửi, hãy thử lại sau.",
      "Failed to send. Please try again later.",
    ],
    "report.messageHeader": [
      "Báo cáo lỗi cho từ: {word}\n\nChi tiết:",
      "Issue report for word: {word}\n\nDetails:",
    ],

    // ---------- Options page ----------
    "options.pageTitle": ["Cài đặt từ điển chữ Hán", "Chinese Dictionary Settings"],
    "options.h1": ["Cài Đặt Tiện Ích", "Extension Settings"],
    "options.subtitle": [
      "Tùy chỉnh hiển thị, âm thanh, phím tắt và hiệu năng tra từ. Mọi thay đổi được lưu ngay.",
      "Customize display, audio, shortcuts, and lookup performance. Changes are saved instantly.",
    ],
    "options.autosave": ["Tự động lưu", "Auto-saved"],
    "options.autosaveTitle": [
      "Cài đặt được lưu tự động",
      "Settings are saved automatically",
    ],
    "options.github.title": [
      "Mở kho mã nguồn trên GitHub để đóng góp",
      "Open the GitHub repository to contribute",
    ],
    "options.language.label": ["Ngôn ngữ ưu tiên", "Preferred language"],
    "options.language.groupAria": ["Chọn ngôn ngữ ưu tiên", "Choose preferred language"],
    "options.language.desc": [
      "Áp dụng cho giao diện, loại từ, nghĩa và chú thích. Ngôn ngữ dịch câu có thể đổi trong popup dịch.",
      "Applies to the interface, parts of speech, meanings and notes. The sentence translation language can be changed in the translate popup.",
    ],
    "options.language.viTitle": ["Dùng tiếng Việt", "Use Vietnamese"],
    "options.language.enTitle": ["Dùng tiếng Anh", "Use English"],
    "lang.vi": ["Tiếng Việt", "Vietnamese"],
    "lang.en": ["Tiếng Anh", "English"],
    "options.appearance.title": ["Giao diện & hiển thị", "Appearance & display"],
    "options.appearance.desc": [
      "Chọn font, cỡ chữ, giao diện và xem trước.",
      "Choose font, text size, theme and preview.",
    ],
    "options.font.label": ["Font chữ", "Font"],
    "options.font.system": ["Mặc Định Hệ Thống", "System Default"],
    "options.font.fandol": ["Khải Thư Tích Hợp", "Embedded KaiTi"],
    "options.font.serif": ["Tống Thể (Minh Thể)", "Serif (Songti)"],
    "options.fontSize.label": ["Kích thước chữ", "Text size"],
    "options.fontSize.desc": [
      "Áp dụng cho toàn bộ popup.",
      "Applies to all popups.",
    ],
    "options.fontSize.small": ["Nhỏ", "Small"],
    "options.fontSize.medium": ["Trung bình (Mặc định)", "Medium (Default)"],
    "options.fontSize.large": ["To", "Large"],
    "options.strokeSpeed.label": ["Tốc độ viết", "Writing speed"],
    "options.strokeSpeed.desc": [
      "Thay đổi tốc độ hoạt ảnh của nét viết.",
      "Change the stroke animation speed.",
    ],
    "options.strokeSpeed.slow": ["Chậm (x0.5)", "Slow (x0.5)"],
    "options.strokeSpeed.normal": ["Bình thường (x1.0)", "Normal (x1.0)"],
    "options.strokeSpeed.fast": ["Nhanh (x1.5)", "Fast (x1.5)"],
    "options.preview.title": ["Giao diện mẫu", "Theme preview"],
    "options.preview.current": ["Đang xem: {theme}", "Previewing: {theme}"],
    "options.preview.currentDefault": [
      "Đang xem: {theme} (Mặc định)",
      "Previewing: {theme} (Default)",
    ],
    "options.strokePreview.aria": [
      "Hoạt ảnh mẫu chữ 学 theo tốc độ viết hiện tại",
      "Sample stroke animation for 学 at the current writing speed",
    ],
    "options.strokePreview.ariaSpeed": [
      "Hoạt ảnh mẫu chữ 学, tốc độ {speed}",
      "Sample stroke animation for 学, speed {speed}",
    ],
    "options.strokePreview.loading": ["Đang tải nét…", "Loading strokes…"],
    "options.strokePreview.error": [
      "Không tải được nét mẫu",
      "Couldn't load stroke sample",
    ],
    "options.themes.title": ["Bộ giao diện", "Themes"],
    "options.themes.aria": ["Chọn giao diện", "Choose a theme"],
    "options.themes.default": ["Mặc định", "Default"],
    "options.theme.light": ["Sáng", "Light"],
    "options.theme.dark": ["Tối", "Dark"],
    "options.theme.catppuccin": ["Catppuccin Mocha", "Catppuccin Mocha"],
    "options.theme.dracula": ["Dracula", "Dracula"],
    "options.theme.gruvbox": ["Gruvbox Dark", "Gruvbox Dark"],
    "options.theme.tokyo": ["Tokyo Night", "Tokyo Night"],
    "options.behavior.title": [
      "Hiệu năng & dịch câu",
      "Performance & translation",
    ],
    "options.behavior.desc": [
      "Cách nạp dữ liệu và bôi đen để dịch câu.",
      "Data loading and selection translation.",
    ],
    "options.memory.label": ["Tốc độ xử lý", "Processing speed"],
    "options.memory.desc": [
      "“Siêu nhanh” giữ dữ liệu trong RAM; “Nhanh” phù hợp máy yếu.",
      "“Ultra fast” keeps data in RAM; “Fast” suits weaker devices.",
    ],
    "options.memory.db": ["Nhanh (Tiết kiệm RAM)", "Fast (RAM-saving)"],
    "options.memory.ram": ["Siêu nhanh", "Ultra fast"],
    "options.selectionToggle.title": [
      "Bôi đen để dịch câu",
      "Translate selected text",
    ],
    "options.selectionToggle.desc": [
      "Hiện biểu tượng dịch nhanh khi bôi đen một câu hoặc cụm từ tiếng Trung.",
      "Show a quick translate button when selecting Chinese text.",
    ],
    "options.selectionToggle.aria": [
      "Bật tính năng bôi đen dịch câu",
      "Enable selection translation",
    ],
    "options.guide.title": ["Hướng dẫn nhanh", "Quick guide"],
    "options.guide.desc": [
      "Vài thao tác hữu ích khi popup đang mở.",
      "Useful controls while the popup is open.",
    ],
    "options.guide.copy.title": ["Sao chép & phát âm", "Copy & pronounce"],
    "options.guide.copy.prefix": ["Nhấn", "Press"],
    "options.guide.copy.mid": ["để sao chép chữ; nhấn", "to copy; press"],
    "options.guide.copy.suffix": [
      "để nghe các thẻ tương ứng.",
      "to hear the matching card.",
    ],
    "options.guide.nudge.title": ["Di chuyển popup", "Move popup"],
    "options.guide.nudge.prefix": ["Dùng", "Use"],
    "options.guide.nudge.suffix": [
      "để nhích popup theo ý muốn.",
      "to nudge the popup.",
    ],
    "options.guide.decomp.title": [
      "Xem nét & chiết tự",
      "Strokes & decomposition",
    ],
    "options.guide.decomp.text": [
      "Trỏ chuột vào Hán tự để xem nét viết; click vào Hán tự để mở bảng chiết tự.",
      "Hover a Chinese character for stroke order; click it to open the decomposition panel.",
    ],
    "options.audio.title": ["Âm thanh & phát âm", "Audio & pronunciation"],
    "options.audio.desc": [
      "Giọng đọc và tốc độ phát âm cho tra từ và dịch câu.",
      "Voice and speaking rate for lookups and sentence translation.",
    ],
    "options.audio.voice": ["Giọng phát âm", "Voice"],
    "options.voice.xiaoxiao": [
      "Xiaoxiao (Nữ, ấm áp — Mặc định)",
      "Xiaoxiao (Female, warm — Default)",
    ],
    "options.voice.xiaoyi": ["Xiaoyi (Nữ, sôi nổi)", "Xiaoyi (Female, lively)"],
    "options.voice.yunxi": [
      "Yunxi (Nam, trẻ trung, tươi sáng)",
      "Yunxi (Male, youthful, bright)",
    ],
    "options.voice.yunyang": [
      "Yunyang (Nam, chuyên nghiệp)",
      "Yunyang (Male, professional)",
    ],
    "options.voice.yunjian": ["Yunjian (Nam, mạnh mẽ)", "Yunjian (Male, strong)"],
    "options.voice.yunxia": ["Yunxia (Nam, dễ thương)", "Yunxia (Male, cute)"],
    "options.audio.rate": ["Tốc độ phát âm", "Speaking rate"],
    "options.audio.rateDecrease": [
      "Giảm tốc độ phát âm",
      "Decrease speaking rate",
    ],
    "options.audio.rateIncrease": [
      "Tăng tốc độ phát âm",
      "Increase speaking rate",
    ],
    "options.audio.rateAria": ["Tốc độ phát âm", "Speaking rate"],
    "options.audio.ratePresets": ["Tốc độ nhanh", "Quick speeds"],
    "options.audio.rateNote": ["Chuẩn", "Normal"],
    "options.audio.previewAria": [
      "Nghe thử giọng và tốc độ hiện tại",
      "Preview current voice and speed",
    ],
    "options.audio.previewStop": [
      "Dừng phát âm thanh mẫu",
      "Stop audio preview",
    ],
    "options.audio.previewPlaying": ["Đang phát…", "Playing…"],
    "options.audio.previewError": [
      "Không phát được âm thanh. Hãy thử lại.",
      "Couldn't play audio. Please try again.",
    ],
    "options.nudge.title": ["Di chuyển popup", "Move popup"],
    "options.nudge.desc": [
      "Nhấn vào ô phím rồi bấm phím mới để đổi.",
      "Click a key field and press a new key to change it.",
    ],
    "options.nudge.switchAria": [
      "Bật phím di chuyển popup",
      "Enable popup movement keys",
    ],
    "options.nudge.groupAria": ["Phím di chuyển popup", "Popup movement keys"],
    "options.nudge.up": ["Lên", "Up"],
    "options.nudge.left": ["Trái", "Left"],
    "options.nudge.down": ["Xuống", "Down"],
    "options.nudge.right": ["Phải", "Right"],
    "options.nudge.upAria": ["Phím di chuyển lên", "Move up key"],
    "options.nudge.leftAria": ["Phím di chuyển sang trái", "Move left key"],
    "options.nudge.downAria": ["Phím di chuyển xuống", "Move down key"],
    "options.nudge.rightAria": ["Phím di chuyển sang phải", "Move right key"],
    "options.quick.title": ["Thao tác nhanh", "Quick actions"],
    "options.quick.desc": [
      "Phím tắt thao tác nhanh và bật/tắt tiện ích.",
      "Shortcuts for quick actions and toggling the extension.",
    ],
    "options.quick.switchAria": [
      "Bật phím thao tác nhanh",
      "Enable quick action keys",
    ],
    "options.quick.copy": ["Sao chép chữ Hán", "Copy Chinese text"],
    "options.quick.copyDesc": [
      "Sao chép cụm từ đang tra cứu",
      "Copy the looked-up phrase",
    ],
    "options.quick.copyAria": ["Phím sao chép chữ Hán", "Copy Chinese text key"],
    "options.quick.card1": ["Thẻ 1", "Card 1"],
    "options.quick.card2": ["Thẻ 2", "Card 2"],
    "options.quick.card3": ["Thẻ 3", "Card 3"],
    "options.quick.card4": ["Thẻ 4", "Card 4"],
    "options.quick.cardDesc": ["Phát âm", "Pronounce"],
    "options.quick.card1Aria": [
      "Phím phát âm thẻ thứ nhất",
      "Pronounce card 1 key",
    ],
    "options.quick.card2Aria": [
      "Phím phát âm thẻ thứ hai",
      "Pronounce card 2 key",
    ],
    "options.quick.card3Aria": [
      "Phím phát âm thẻ thứ ba",
      "Pronounce card 3 key",
    ],
    "options.quick.card4Aria": [
      "Phím phát âm thẻ thứ tư",
      "Pronounce card 4 key",
    ],
    "options.quick.active": [
      "Bật / Tắt Tiện Ích",
      "Enable / disable extension",
    ],
    "options.quick.activeDesc": [
      "Tắt tạm thời khi không cần tra từ",
      "Temporarily disable when you don't need lookups",
    ],
    "options.quick.modifierAria": [
      "Phím bổ trợ để bật tắt tiện ích",
      "Modifier key for extension toggle",
    ],
    "options.quick.activeAria": ["Phím bật tắt tiện ích", "Extension toggle key"],
    "options.support.title": ["Hỗ trợ & ủng hộ", "Support & donate"],
    "options.support.desc": [
      "Gửi góp ý cho tác giả hoặc ủng hộ dự án tiếp tục phát triển.",
      "Send feedback or support the project.",
    ],
    "options.feedback.title": ["Góp ý & Báo lỗi", "Feedback & bug reports"],
    "options.feedback.desc": [
      "Nhập ý tưởng hoặc lỗi bạn gặp phải vào đây, tác giả sẽ nhận được ngay. Không cần đăng nhập.",
      "Share ideas or bugs here; the author receives them directly. No login required.",
    ],
    "options.feedback.placeholder": [
      "Gõ phản hồi của bạn...",
      "Write your feedback...",
    ],
    "options.feedback.aria": ["Nội dung phản hồi", "Feedback content"],
    "options.feedback.submit": ["Gửi phản hồi", "Send feedback"],
    "options.feedback.sending": ["Đang gửi...", "Sending..."],
    "options.feedback.success": [
      "Gửi thành công! Cảm ơn bạn.",
      "Sent successfully! Thank you.",
    ],
    "options.feedback.error": [
      "Gặp lỗi khi gửi, hãy thử lại sau.",
      "Failed to send. Please try again later.",
    ],
    "options.donate.title": ["Mời tác giả ly cafe ☕", "Buy the author a coffee ☕"],
    "options.donate.alt": ["Mã QR ủng hộ tác giả", "Author donation QR code"],
    "options.donate.desc": [
      "Quét mã QR để ủng hộ tác giả duy trì dự án nhé. Cảm ơn bạn rất nhiều!",
      "Scan the QR code to support the author. Thank you very much!",
    ],
    "options.privacy.title": [
      "Quyền riêng tư & dịch vụ trực tuyến",
      "Privacy & online services",
    ],
    "options.privacy.desc": [
      "Minh bạch những gì được lưu trên máy và khi nào dữ liệu rời trình duyệt.",
      "Transparency about local data and when data leaves the browser.",
    ],
    "options.privacy.local.html": [
      "<strong>Lưu trên máy:</strong> cài đặt (giao diện, phím tắt, giọng phát âm) chỉ nằm trong <code>chrome.storage.local</code>, không gửi đi đâu.",
      "<strong>Stored locally:</strong> settings (theme, shortcuts, voice) stay in <code>chrome.storage.local</code> and are never sent anywhere.",
    ],
    "options.privacy.translate.html": [
      "<strong>Dịch câu:</strong> khi bôi đen để dịch, nội dung được gửi tới các endpoint Google Translate không chính thức (<code>translate.googleapis.com</code>, <code>clients5.google.com</code>). Ngôn ngữ còn lại chỉ được dịch khi bạn bấm chuyển VI/EN.",
      "<strong>Sentence translation:</strong> selected text is sent to unofficial Google Translate endpoints (<code>translate.googleapis.com</code>, <code>clients5.google.com</code>). The other language is fetched only when you switch VI/EN.",
    ],
    "options.privacy.tts.html": [
      "<strong>Phát âm:</strong> giọng đọc dùng Microsoft Edge TTS (<code>speech.platform.bing.com</code>) hoặc giọng sẵn có của trình duyệt.",
      "<strong>Pronunciation:</strong> audio uses Microsoft Edge TTS (<code>speech.platform.bing.com</code>) or the browser's built-in voices.",
    ],
    "options.privacy.strokes.html": [
      "<strong>Nét viết:</strong> dữ liệu Hanzi Writer được tải từ <code>cdn.jsdelivr.net</code> khi xem hoạt ảnh nét.",
      "<strong>Strokes:</strong> Hanzi Writer data is loaded from <code>cdn.jsdelivr.net</code> when viewing stroke animations.",
    ],
    "options.privacy.feedback.html": [
      "<strong>Báo lỗi & góp ý:</strong> nội dung báo lỗi hoặc phản hồi được gửi qua Formspree (<code>formspree.io</code>) tới tác giả.",
      "<strong>Reports & feedback:</strong> report or feedback content is sent via Formspree (<code>formspree.io</code>) to the author.",
    ],
    "options.footer.note": [
      "Cài đặt được lưu tự động trên trình duyệt của bạn.",
      "Settings are saved automatically in your browser.",
    ],
    "options.restore": [
      "Khôi phục cài đặt mặc định",
      "Restore default settings",
    ],
    "options.restoreConfirm": [
      "Nhấn lần nữa để khôi phục cài đặt",
      "Click again to restore defaults",
    ],
    "options.restoreDone": [
      "Đã khôi phục cài đặt mặc định",
      "Default settings restored",
    ],
    "options.toast.saved": ["Đã lưu cài đặt!", "Settings saved!"],
    "options.modifier.none": ["KHÔNG", "NONE"],
    "options.keyConflict": [
      "Phím {key} đã được dùng cho “{label}”. Hãy chọn phím khác.",
      "The key {key} is already used for “{label}”. Choose another key.",
    ],
    "keys.moveUp": ["Di chuyển lên", "Move up"],
    "keys.moveDown": ["Di chuyển xuống", "Move down"],
    "keys.moveLeft": ["Di chuyển sang trái", "Move left"],
    "keys.moveRight": ["Di chuyển sang phải", "Move right"],
    "keys.copy": ["Sao chép chữ Hán", "Copy Chinese text"],
    "keys.speak1": ["Thẻ 1", "Card 1"],
    "keys.speak2": ["Thẻ 2", "Card 2"],
    "keys.speak3": ["Thẻ 3", "Card 3"],
    "keys.speak4": ["Thẻ 4", "Card 4"],
    "keys.toggleActive": ["Bật / tắt tiện ích", "Enable / disable extension"],
  };

  const LANG_INDEX = { vi: 0, en: 1 };
  const POS_ALIASES = {
    noun: "noun",
    verb: "verb",
    adjective: "adjective",
    adj: "adjective",
    adverb: "adverb",
    adv: "adverb",
    expression: "expression",
    "proper noun": "proper_noun",
    pronoun: "pronoun",
    classifier: "classifier",
    "measure word": "classifier",
    measure: "classifier",
    number: "number",
    interjection: "interjection",
    intj: "interjection",
    conjunction: "conjunction",
    conj: "conjunction",
    onomatopoeia: "onomatopoeia",
    onom: "onomatopoeia",
    preposition: "preposition",
    phrase: "phrase",
    particle: "particle",
    suffix: "suffix",
    prefix: "prefix",
    auxiliary: "auxiliary",
    numeral: "numeral",
    determiner: "determiner",
    idiom: "idiom",
    "phonetic character": "phonetic_character",
    postposition: "postposition",
    "verb phrase": "verb_phrase",
    interrogative: "interrogative",
    "interrogative pronoun": "interrogative_pronoun",
    "number-classifier": "number_classifier",
    "numeral-classifier": "numeral_classifier",
    proverb: "proverb",
    saying: "saying",
    "auxiliary particle": "auxiliary_particle",
    "verb suffix": "verb_suffix",
    categorized: "categorized",
    // Common abbreviations that may appear in future dictionary updates.
    n: "noun",
    "n.": "noun",
    v: "verb",
    "v.": "verb",
    "adj.": "adjective",
    "adv.": "adverb",
    "prep.": "preposition",
    "conj.": "conjunction",
    "pron.": "pronoun",
    "interj.": "interjection",
    "num.": "numeral",
    "cl.": "classifier",
    "clf.": "classifier",
    mw: "classifier",
    "aux.": "auxiliary",
    "part.": "particle",
    "phr.": "phrase",
    "expr.": "expression",
    "prop. n.": "proper_noun",
    "prop.n.": "proper_noun",
    pn: "proper_noun",
  };

  const THEME_KEY_BY_ID = {
    light: "options.theme.light",
    dark: "options.theme.dark",
    "catppuccin-mocha": "options.theme.catppuccin",
    dracula: "options.theme.dracula",
    "gruvbox-dark": "options.theme.gruvbox",
    "tokyo-night-night": "options.theme.tokyo",
  };

  let currentLang = "vi";

  function normalizeLang(value) {
    return value === "en" ? "en" : "vi";
  }

  function setLang(value) {
    currentLang = normalizeLang(value);
    return currentLang;
  }

  function getLang() {
    return currentLang;
  }

  function getOtherLang(value) {
    return normalizeLang(value) === "vi" ? "en" : "vi";
  }

  function t(key, vars, lang) {
    const code = lang ? normalizeLang(lang) : currentLang;
    const pair = STRINGS[key];
    const template =
      pair ? pair[LANG_INDEX[code]] || pair[0] : key;
    if (!vars) return template;
    return template.replace(/\{(\w+)\}/g, (_, name) =>
      Object.prototype.hasOwnProperty.call(vars, name) ? String(vars[name]) : `{${name}}`,
    );
  }

  function pickLocalized(obj, keys, lang = currentLang) {
    if (!obj) return "";
    const bases = Array.isArray(keys) ? keys : [keys];
    const preferred = normalizeLang(lang);
    const other = getOtherLang(preferred);
    for (const code of [preferred, other]) {
      for (const base of bases) {
        const val = obj[`${base}_${code}`];
        if (typeof val === "string" && val.trim()) return val.trim();
      }
    }
    return "";
  }

  function trimText(value) {
    return typeof value === "string" ? value.trim() : "";
  }

  function getMeaningRows(meaningVi, meaningEn, lang = currentLang) {
    const preferred = normalizeLang(lang);
    const values = [
      { lang: "vi", text: trimText(meaningVi) },
      { lang: "en", text: trimText(meaningEn) },
    ].filter((row) => row.text);
    if (!values.length) return [];
    values.sort((a, b) => {
      if (a.lang === preferred) return -1;
      if (b.lang === preferred) return 1;
      return 0;
    });
    return values.map((row, index) => ({
      ...row,
      primary: index === 0,
      secondary: index > 0,
    }));
  }

  function getFieldRows(obj, bases, lang = currentLang) {
    if (!obj) return [];
    const list = Array.isArray(bases) ? bases : [bases];
    const vi = list
      .map((base) => obj[`${base}_vi`])
      .find((value) => trimText(value)) || "";
    const en = list
      .map((base) => obj[`${base}_en`])
      .find((value) => trimText(value)) || "";
    return getMeaningRows(vi, en, lang);
  }

  function localizePosList(pos, lang) {
    if (!pos) return [];
    const raw = String(pos).trim();
    if (!raw) return [];
    const parts = raw.split(/\s*(?:\/|,|;)\s*/).filter(Boolean);
    const seen = new Set();
    const out = [];
    for (const part of parts) {
      const lower = part.toLowerCase();
      if (lower === "none" || lower === "null") continue;
      const canonical =
        POS_ALIASES[lower] || POS_ALIASES[lower.replace(/\.+$/, "")];
      const label = canonical ? t(`pos.${canonical}`, null, lang) : part;
      const dedupeKey = label.toLowerCase();
      if (seen.has(dedupeKey)) continue;
      seen.add(dedupeKey);
      out.push(label);
    }
    return out;
  }

  function localizePos(pos, lang) {
    return localizePosList(pos, lang).join(" / ");
  }

  function splitSenseGroups(text) {
    const raw = trimText(text);
    if (!raw) return [];
    return raw
      .split(/\s*[;；]\s*/)
      .map((group) => group.trim())
      .filter(Boolean);
  }

  // Dictionary rule: the POS list follows the order of the semicolon-separated
  // meaning groups (commas separate senses inside one POS group). If the counts
  // don't line up (legacy exceptions), fall back to the flat chip layout.
  function getPosMeaningGroups(pos, meaningVi, meaningEn, lang = currentLang) {
    const posLabels = localizePosList(pos, lang);
    const meaningRows = getMeaningRows(meaningVi, meaningEn, lang);
    if (posLabels.length <= 1) {
      return { grouped: false, posLabels, meaningRows };
    }
    const viGroups = splitSenseGroups(meaningVi);
    const enGroups = splitSenseGroups(meaningEn);
    const aligned =
      (!viGroups.length || viGroups.length === posLabels.length) &&
      (!enGroups.length || enGroups.length === posLabels.length);
    if (!aligned) {
      return { grouped: false, posLabels, meaningRows };
    }
    const groups = posLabels.map((posLabel, index) => ({
      posLabel,
      rows: getMeaningRows(
        viGroups[index] || "",
        enGroups[index] || "",
        lang,
      ),
    }));
    return { grouped: true, groups };
  }

  function themeLabel(themeId) {
    const key = THEME_KEY_BY_ID[themeId];
    return key ? t(key) : themeId;
  }

  function applyI18n(root) {
    const scope = root || document;
    if (!scope || !scope.querySelectorAll) return;
    scope.querySelectorAll("[data-i18n]").forEach((el) => {
      const key = el.getAttribute("data-i18n");
      if (key) el.textContent = t(key);
    });
    scope.querySelectorAll("[data-i18n-html]").forEach((el) => {
      const key = el.getAttribute("data-i18n-html");
      if (key) el.innerHTML = t(key);
    });
    const attrs = [
      ["data-i18n-title", "title"],
      ["data-i18n-aria-label", "aria-label"],
      ["data-i18n-placeholder", "placeholder"],
      ["data-i18n-alt", "alt"],
    ];
    attrs.forEach(([dataAttr, attr]) => {
      scope.querySelectorAll(`[${dataAttr}]`).forEach((el) => {
        const key = el.getAttribute(dataAttr);
        if (key) el.setAttribute(attr, t(key));
      });
    });
  }

  return {
    normalizeLang,
    getOtherLang,
    setLang,
    getLang,
    t,
    pickLocalized,
    getMeaningRows,
    getFieldRows,
    localizePosList,
    localizePos,
    getPosMeaningGroups,
    themeLabel,
    apply: applyI18n,
    keys: Object.keys(STRINGS),
  };
})();
