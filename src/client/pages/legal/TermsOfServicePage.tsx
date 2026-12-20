import { useClientI18n } from '@/client/i18n/clientI18nContext';
import { legalLabels } from '@/shared/legal';
import LegalPageLayout, { LEGAL_EMAIL, type LegalSection } from './LegalPageLayout';

const contact = <a className="break-all" href={`mailto:${LEGAL_EMAIL}`}>{LEGAL_EMAIL}</a>;

const sections: Record<'vi' | 'en', LegalSection[]> = {
  vi: [
    {
      title: 'Tài khoản của bạn',
      body: 'Cung cấp thông tin chính xác, cập nhật khi có thay đổi và bảo vệ mật khẩu, mã xác thực và quyền truy cập tài khoản. Hãy liên hệ với SmartTravel nếu bạn nghi ngờ tài khoản bị sử dụng trái phép.',
    },
    {
      title: 'Sử dụng dịch vụ',
      body: 'Sử dụng SmartTravel đúng pháp luật. Bạn không được mạo danh, gửi thư rác, quấy rối, gian lận, đăng nội dung trái phép, truy cập tài khoản của người khác hoặc can thiệp hoạt động của dịch vụ. SmartTravel có thể hạn chế tài khoản hoặc xử lý nội dung vi phạm.',
    },
    {
      title: 'Gợi ý chuyến đi và thông tin địa điểm',
      body: 'SmartTravel có thể sử dụng OpenAI Embeddings cùng các tiêu chí xếp hạng để gợi ý địa điểm. Gợi ý, lịch trình và tuyến đường là công cụ hỗ trợ lập kế hoạch. Kết quả có thể bỏ sót địa điểm hoặc chưa phản ánh đầy đủ nhu cầu và tình hình thực tế. Giá, giờ mở cửa, thực đơn, khả năng tiếp cận, tình trạng đường và chỗ trống có thể thay đổi. Hãy kiểm tra trực tiếp với nơi cung cấp dịch vụ và xem điều kiện thực tế trước khi đi.',
    },
    {
      title: 'Đánh giá và nội dung người dùng',
      body: 'Hãy đánh giá trung thực dựa trên trải nghiệm của bạn. Chỉ gửi nội dung và hình ảnh bạn có quyền chia sẻ. Không đăng thông tin riêng tư của người khác, nội dung giả mạo hoặc nội dung xâm phạm quyền của bên thứ ba. Khi gửi đánh giá và ảnh, bạn cho phép SmartTravel lưu, hiển thị và kiểm duyệt chúng trong phạm vi vận hành dịch vụ. SmartTravel có thể ẩn hoặc gỡ nội dung vi phạm.',
    },
    {
      title: 'Niêm yết và quảng cáo của đối tác',
      body: 'Đối tác chịu trách nhiệm về tính chính xác, quyền sử dụng ảnh và nội dung, cũng như việc cung cấp dịch vụ thực tế tại địa điểm. SmartTravel có thể xét duyệt niêm yết, bản chỉnh sửa và nội dung quảng cáo, hoặc hạn chế hiển thị khi cần xử lý vi phạm. Vị trí tài trợ có thể được gắn nhãn quảng cáo hoặc tài trợ.',
    },
    {
      title: 'Thanh toán và hoàn tiền cho đối tác',
      body: <>Gói quảng cáo của đối tác được thanh toán qua liên kết PayOS. Hệ thống chỉ kích hoạt quyền lợi khi xác nhận giao dịch đáp ứng điều kiện, bao gồm đúng số tiền. Giao dịch bất thường có thể cần đối soát. Nếu cần xem xét hoàn tiền, hãy gửi mã đơn và lý do tới {contact}. Hệ thống chỉ cho quản trị viên ghi nhận hoàn tiền đối với giao dịch đã thành công. Khi một khoản hoàn được chấp thuận, việc chuyển tiền được thực hiện thủ công và quản trị viên ghi nhận lý do, mã tham chiếu. Gói đang hoạt động có thể bị hủy khi ghi nhận hoàn tiền. Một giao dịch bất thường chưa kích hoạt quyền lợi sẽ không làm hủy gói đang chạy của đối tác.</>,
    },
    {
      title: 'Quyền sở hữu trí tuệ',
      body: 'Thương hiệu, giao diện, phần mềm và nội dung thuộc SmartTravel hoặc chủ sở hữu tương ứng. Tôn trọng quyền tác giả và quyền sử dụng của từng nội dung. Điều khoản này không chuyển quyền sở hữu nội dung bạn đăng cho SmartTravel.',
    },
    {
      title: 'Tính khả dụng của dịch vụ',
      body: 'Tính năng có thể thay đổi hoặc gián đoạn do bảo trì, kết nối hoặc dịch vụ tích hợp. Hãy lưu riêng thông tin cần thiết và xác nhận lại lịch trình, địa điểm và phương tiện khi chuyến đi phụ thuộc vào chúng.',
    },
    {
      title: 'Liên hệ',
      body: <>Gửi câu hỏi về điều khoản, nội dung hoặc giao dịch đối tác tới {contact}.</>,
    },
  ],
  en: [
    {
      title: 'Your account',
      body: 'Provide accurate information, keep it up to date, and protect your password, verification codes, and account access. Contact SmartTravel if you suspect someone has accessed your account without permission.',
    },
    {
      title: 'Acceptable use',
      body: 'Use SmartTravel lawfully. Do not impersonate others, send spam, harass people, commit fraud, post unlawful material, access someone else’s account, or disrupt the service. SmartTravel may restrict accounts or act on content that violates these terms.',
    },
    {
      title: 'Trip suggestions and destination information',
      body: 'SmartTravel may use OpenAI Embeddings alongside ranking criteria to suggest places. Suggestions, itineraries, and routes are planning aids. They can miss places or fail to reflect your needs or local conditions. Prices, opening hours, menus, accessibility, road conditions, and availability can change. Confirm important details directly with the provider and check local conditions before travelling.',
    },
    {
      title: 'Reviews and user content',
      body: 'Review places honestly based on your own experience. Only submit text and images you have the right to share. Do not post another person’s private information, deceptive material, or content that infringes third-party rights. By submitting reviews and photos, you permit SmartTravel to store, display, and moderate them as needed to operate the service. SmartTravel may hide or remove content that violates these terms.',
    },
    {
      title: 'Partner listings and advertising',
      body: 'Partners are responsible for accurate listings and ads, rights to their images and other content, and the services they provide at their locations. SmartTravel may review listings, revisions, and ad content or limit visibility to address violations. Sponsored placements may carry an advertising or sponsorship label.',
    },
    {
      title: 'Partner payments and refunds',
      body: <>Partners pay for advertising packages through PayOS checkout links. The system only activates benefits once it confirms the transaction meets the payment conditions, including the required amount. Unusual transactions may need reconciliation. To request refund review, email the order reference and reason to {contact}. The system allows administrators to record refunds only for successful payments. For an approved refund, the transfer is made manually and an administrator records a reason and reference. Recording a refund can cancel the active package. A flagged transaction that never activated benefits does not cancel the partner’s running package.</>,
    },
    {
      title: 'Intellectual property',
      body: 'SmartTravel branding, interfaces, software, and content belong to SmartTravel or their respective rights holders. Respect the rights and permissions that apply to each item. These terms do not transfer ownership of content you submit to SmartTravel.',
    },
    {
      title: 'Service availability',
      body: 'Features may change or be interrupted by maintenance, connectivity, or service providers. Keep a separate copy of essential information and confirm your itinerary, destinations, and transport when your trip depends on them.',
    },
    {
      title: 'Contact',
      body: <>Send questions about these terms, content, or partner transactions to {contact}.</>,
    },
  ],
};

export default function TermsOfServicePage() {
  const { lang } = useClientI18n();
  return <LegalPageLayout title={legalLabels[lang].terms} sections={sections[lang]} />;
}
