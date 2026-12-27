# VietZhong - Từ điển tiếng Trung (Hover Dictionary)

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Open Source](https://img.shields.io/badge/Open%20Source-Free%20%26%20Open%20Source-brightgreen)](LICENSE)
[![Chrome, Edge & Firefox](https://img.shields.io/badge/Chrome%20%7C%20Edge%20%7C%20Firefox-supported-4285F4.svg)](#cài-đặt-để-phát-triển--kiểm-thử)

**VietZhong** là tiện ích mở rộng mã nguồn mở, **hoàn toàn miễn phí** cho Chrome, Edge và Firefox, giúp tra cứu từ vựng tiếng Trung (giản thể & phồn thể) ngay trên trang web: di chuột qua chữ Hán để xem pinyin, từ loại, cấp độ HSK và nghĩa Việt/Anh; bôi đen để dịch câu; click chữ Hán để xem chiết tự và hoạt ảnh nét viết.

> **Miễn phí 100% – mã nguồn mở:** mọi tính năng đều miễn phí; không có gói trả phí, không quảng cáo, không cần tài khoản và không thu thập dữ liệu cá nhân. Toàn bộ mã nguồn được công khai tại đây theo [giấy phép MIT](LICENSE).

## Miễn phí & mã nguồn mở

*   **Miễn phí 100%:** không có bản Pro, không khóa tính năng, không giới hạn số lần tra cứu.
*   **Mã nguồn mở:** toàn bộ mã nguồn của tiện ích nằm trong repo này và được phát hành theo giấy phép MIT.
*   **Không quảng cáo, không tài khoản:** không cần đăng ký, không theo dõi người dùng, không có analytics.
*   **Ủng hộ là tùy chọn:** nếu muốn, bạn có thể ủng hộ tác giả qua mã QR trong phần Cài đặt; việc ủng hộ hoàn toàn tự nguyện và không mở khóa thêm tính năng nào.

## Tính năng nổi bật

*   **Tra cứu khi di chuột:** nhận diện đúng ký tự dưới con trỏ (kể cả nửa phải của chữ), tra cụm từ dài tới 22 ký tự, tự chuyển phồn thể sang giản thể. Popup hiển thị pinyin, từ loại, HSK (đã gộp 8/9 thành **HSK 7-9**), nghĩa tiếng Việt và tiếng Anh.
*   **Hoạt động trong iframe và Shadow DOM:** content script chạy trong mọi frame và có fallback hit-test chữ trong shadow root; nhận phím tắt đúng kể cả khi đang gõ trong input nằm trong shadow DOM.
*   **Vị trí popup ổn định:** giữ khoảng cách 4px, ưu tiên bên phải/bên trái theo quy tắc cố định trong REQUIREMENTS.md; ở cửa sổ nhỏ, popup tự chọn phía còn chỗ và giới hạn chiều cao thay vì che ký tự đang tra. Phím WASD nhích popup nhưng không để trôi khỏi màn hình.
*   **Thao tác nhanh:** C sao chép từ, 1 2 3 4 phát âm các thẻ tương ứng, W A S D di chuyển popup, Alt + Q bật/tắt tiện ích (đổi được trong Cài đặt).
*   **Phát âm:** giọng Microsoft Edge TTS chất lượng cao với 6 giọng tiếng phổ thông (mặc định Xiaoxiao; tự quay về Xiaoxiao nếu giọng đã chọn lỗi) và tốc độ 0,5x–2x (mặc định 1x), fallback giọng trình duyệt trên Firefox.
*   **Bôi đen dịch câu:** hiện nút dịch khi bôi đen chữ Hán; popup ngắn hiển thị Hán tự, pinyin, bản dịch VI/EN và nút phát âm. Văn bản dài mở modal riêng. Ngôn ngữ còn lại chỉ được dịch khi bạn bấm chuyển VI/EN (không tải trước cả hai).
*   **Chiết tự & nét viết:** click vào Hán tự trong popup để mở bảng chiết tự (bộ thủ, thành phần, nghĩa, gợi ý) kèm hoạt ảnh viết nét bằng Hanzi Writer.
*   **Báo lỗi từ vựng:** nút báo lỗi trong popup mở hộp thoại có focus trap, hỗ trợ bàn phím (Esc để đóng), có trạng thái đang gửi/thành công theo theme và cỡ chữ.
*   **Giao diện & cỡ chữ:** sáu giao diện Sáng, Tối, Catppuccin Mocha, Dracula, Gruvbox Dark và Tokyo Night đồng bộ popup tra từ, chiết tự, câu, báo lỗi, hướng dẫn, icon dịch và cả trang Cài đặt; màu chữ và điều khiển đạt tối thiểu WCAG 2.2 AA. Ba cỡ chữ Nhỏ/Trung bình/Lớn áp dụng cho popup, chiết tự, dịch câu, báo lỗi, hướng dẫn và bảng nét. Font Hán tự: hệ thống, Khải Thư tích hợp (FandolKai WOFF2) hoặc Tống Thể.
*   **Cài đặt:** chọn theme (Sáng là mặc định), font/cỡ chữ, tốc độ viết (có hoạt ảnh mẫu chữ 学), giọng phát âm và tốc độ phát âm (có nút nghe thử câu mẫu kèm pinyin), chế độ dữ liệu, đổi phím tắt (chặn trùng phím và báo rõ), hướng dẫn phím tắt cập nhật theo cấu hình thực tế và khôi phục cài đặt mặc định hai bước (không dùng hộp thoại chặn).

## Cách sử dụng

1. Cài tiện ích (xem phần Cài đặt để phát triển bên dưới) rồi ghim biểu tượng VietZhong lên thanh công cụ.
2. Nhấp biểu tượng để bật/tắt nhanh (đỏ = bật, xám = tắt) hoặc dùng Alt + Q (macOS: Option + Q).
3. Truy cập trang web có chữ Hán, di chuột qua từ để tra; bấm C để sao chép, 1–4 để phát âm, WASD để nhích popup.
4. Bôi đen một câu để hiện nút dịch; click chữ Hán trong popup để xem chiết tự/nét viết.
5. Mở Cài đặt (chuột phải biểu tượng → Tùy chọn, hoặc Alt + W) để chỉnh giao diện, giọng phát âm, phím tắt và hiệu năng.

## Quyền riêng tư & dịch vụ trực tuyến

Tiện ích hoạt động cục bộ cho phần tra từ, nhưng một số tính năng có gửi dữ liệu ra dịch vụ bên ngoài:

| Tính năng | Dịch vụ / địa chỉ | Dữ liệu gửi đi |
| --- | --- | --- |
| Dịch câu khi bôi đen | Google Translate không chính thức (translate.googleapis.com, clients5.google.com) | Văn bản được bôi đen (chỉ ngôn ngữ chính; ngôn ngữ kia gửi khi bạn bấm VI/EN) |
| Phát âm | Microsoft Edge TTS (speech.platform.bing.com) hoặc giọng sẵn có của trình duyệt | Từ/câu cần đọc |
| Hoạt ảnh nét viết | jsDelivr (cdn.jsdelivr.net/npm/hanzi-writer-data) | Mã ký tự cần tải dữ liệu nét |
| Báo lỗi từ vựng & góp ý | Formspree (formspree.io) | Nội dung báo cáo/góp ý bạn nhập |
| Cài đặt (giao diện, phím tắt, giọng và tốc độ phát âm) | chrome.storage.local trên máy | Không gửi đi đâu |

Các endpoint dịch của Google là dịch vụ không chính thức, có thể thay đổi hoặc ngừng hoạt động. Không có dữ liệu nào được gửi đi nếu bạn không dùng tính năng tương ứng. Tiện ích không thu thập thông tin cá nhân, không có analytics.

## Lưu trữ & hiệu năng

*   **Chế độ Nhanh (mặc định):** từ điển được nạp vào **IndexedDB** và truy vấn theo khóa, không giữ toàn bộ 87.000+ mục trong RAM thường trực. Trong lần khởi tạo IndexedDB đầu tiên, một bản seed trong bộ nhớ được dùng tạm để popup vẫn tra được ngay.
*   **Chế độ Siêu nhanh:** nạp toàn bộ JSON từ điển vào RAM để tra cứu tức thì, đổi lại tốn thêm bộ nhớ (khoảng vài chục MB sau khi parse). Chế độ này phù hợp máy khỏe hoặc khi cần tra liên tục.
*   Font Khải Thư đã được chuyển sang WOFF2 (~4.3MB thay vì ~7.5MB OTF) và chỉ tải khi cần hiển thị Hán tự.

## Cấu trúc thư mục

```
extension/
├── manifest.json               # Manifest V3 (content script chạy mọi frame, lệnh Alt+W)
├── background.js               # Service worker: IndexedDB, tra từ, TTS
├── content.js                  # Bắt sự kiện chuột/bàn phím, định vị popup, highlight
├── offscreen.html / offscreen.js  # Phát audio Edge TTS (Chrome)
├── options.html / options.css  # Trang Cài đặt (theme đồng bộ, xem trước, giọng và tốc độ phát âm)
├── options/
│   ├── api.js                  # Giá trị mặc định dùng chung
│   ├── theme-init.js           # Áp theme trước khi vẽ trang
│   ├── main.js                 # Nạp cài đặt vào form
│   └── ui-bind.js              # Sự kiện, phím tắt, xem trước âm thanh/nét viết, khôi phục mặc định, toast
├── modules/
│   ├── config/state.js         # Cấu hình runtime + subscribe thay đổi
│   ├── utils/                  # dom-utils (hit-test, offset ký tự), text-utils (Han/HSK)
│   ├── services/               # dictionary, translator (Google), tts
│   └── ui/                     # hover-popup, report, sentence, stroke, guide, decomposition
├── css/                        # common, hover-popup, stroke-popup, sentence-popup, report-modal, guide-panel, decomposition
├── data/
│   ├── dictionary.json         # ~87k mục từ (HSK 8/9 đã gộp thành 7-9)
│   ├── t2s.json                # Ánh xạ phồn thể → giản thể
│   └── decompostion/           # details.json, radicals.json, specials.json
├── fonts/                      # FandolKai + 2 subset Hán tự mở rộng (WOFF2)
├── icons/                      # Icon bật/tắt, icon UI, QR ủng hộ
└── lib/hanzi-writer.min.js     # Thư viện hoạt ảnh nét viết
```

## Cài đặt để phát triển / kiểm thử

1. Mở chrome://extensions (hoặc edge://extensions), bật **Developer mode**.
2. Chọn **Load unpacked** và trỏ tới thư mục extension/.
3. Thay đổi mã nguồn xong bấm **Reload** trên thẻ tiện ích và tải lại trang web đang thử.
4. Có thể nạp thử bằng Chromium headless với --load-extension=.../extension.

Đóng gói ZIP chỉ thực hiện khi có yêu cầu; script tham khảo nằm ở scripts/build.js, đầu ra đặt trong versions/.

## Yêu cầu bắt buộc (REQUIREMENTS.md)

Các quy tắc cốt lõi về khoảng cách popup 4px, vị trí ngang charRight - 8 / charLeft - popupWidth + 8 (không canh giữa), hệ thống token màu dùng chung và ngưỡng tương phản WCAG 2.2 AA (nền tối giữ #1b1b1d / rgba(27,27,29,0.96) với viền rgba(255,255,255,0.12)), ưu tiên IndexedDB và cấu trúc dữ liệu chiết tự được ghi trong REQUIREMENTS.md. Vui lòng đọc trước khi đóng góp thay đổi.

## Đóng góp

VietZhong là dự án cộng đồng, luôn chào đón mọi đóng góp dù nhỏ:

*   **Báo lỗi:** mở [issue mới](https://github.com/HoanDC-Git/Chinese_Hover_Dictionary/issues/new/choose) và chọn mẫu *Bug report*.
*   **Góp ý dữ liệu:** báo từ sai, thiếu nghĩa/pinyin/chiết tự bằng mẫu *Dictionary data*.
*   **Đề xuất tính năng:** dùng mẫu *Feature request* để mô tả vấn đề và mong muốn.
*   **Gửi mã nguồn:** tạo pull request kèm mô tả thay đổi và cách bạn đã kiểm tra trên trình duyệt.

Trước khi sửa mã nguồn, vui lòng đọc [REQUIREMENTS.md](REQUIREMENTS.md) để nắm các quy tắc cốt lõi của dự án.

## Giấy phép

Mã nguồn VietZhong được phát hành theo **giấy phép MIT** – xem file [LICENSE](LICENSE). Bạn được tự do sử dụng, nghiên cứu, sửa đổi, chia sẻ và đóng góp cho dự án.

*   **Font:** FandolKai và các subset VZ Hanzi Ext/VZ Hanzi Rare đi kèm giấy phép SIL Open Font License 1.1 trong `extension/fonts/LICENSE-VZHanzi.txt`.
*   **Hanzi Writer:** thư viện và dữ liệu nét viết thuộc dự án mã nguồn mở Hanzi Writer, tuân theo giấy phép riêng của dự án đó.
