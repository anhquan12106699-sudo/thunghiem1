# Hướng dẫn triển khai & bàn giao trên Netlify

Thư mục này đã được cấu hình sẵn để **tự vận hành hoàn toàn** trên Netlify (không cần chạy lại script Python, không cần token GitHub, tự động nhận tên miền trường sau này).

## Cấu trúc thư mục
- `index.html`: Trang web chính (tự đổi URL sang `<tên-bài>-p<id>.html` và copy link đẹp).
- `netlify.toml`: Khai báo 2 Edge Functions cho Netlify.
- `netlify/edge-functions/article-seo.js`: Tự động đọc bài viết từ Supabase và chèn thẻ `og:title`, `og:description`, `og:image`, `og:url` khi có người/bot (Zalo, Facebook, Telegram...) mở link bài viết.
- `netlify/edge-functions/og-image.js`: Xuất ảnh `image_base64` từ Supabase thành link ảnh thật (`/og-image?id=<id>`) để Zalo/Facebook hiển thị được ảnh xem trước.

> **Lưu ý**: Nếu bạn có ảnh bìa mặc định `og-cover.jpg` (hoặc các file ảnh/tài liệu khác đi kèm `index.html`), hãy copy đặt chung vào thư mục này trước khi đưa lên Netlify.

---

## Cách đưa lên Netlify (1 lần duy nhất)
1. Đưa toàn bộ thư mục này lên GitHub (hoặc kéo thả / deploy qua Netlify CLI).
2. Trên **Netlify**: chọn **Add new site** → **Import an existing project** (kết nối repo GitHub vừa tạo).
3. Giữ nguyên cấu hình mặc định (**Build command**: để trống, **Publish directory**: `.`) rồi bấm **Deploy site**.

---

## Cách gắn tên miền của trường sau này (không cần sửa code)
1. Vào **Site configuration → Domain management → Add a domain** trên Netlify và nhập tên miền trường (ví dụ `toankinhte.hvtc.edu.vn`).
2. Nhờ bộ phận IT trường trỏ bản ghi DNS (**CNAME** hoặc **A**) theo hướng dẫn hiển thị trên Netlify.
3. Netlify tự cấp chứng chỉ HTTPS miễn phí. Toàn bộ link bài viết và ảnh xem trước sẽ **tự động đổi theo tên miền mới** mà không cần sửa bất kỳ dòng code nào.
