import { useClientI18n } from '@/client/i18n/clientI18nContext';
import { legalLabels } from '@/shared/legal';
import LegalPageLayout, { LEGAL_EMAIL, type LegalSection } from './LegalPageLayout';

const googlePolicy = 'https://developers.google.com/terms/api-services-user-data-policy';
const contact = <a className="break-all" href={`mailto:${LEGAL_EMAIL}`}>{LEGAL_EMAIL}</a>;

const sections: Record<'vi' | 'en', LegalSection[]> = {
  vi: [
    {
      title: 'Tài khoản và hồ sơ',
      body: 'SmartTravel xử lý email, tên hiển thị, ảnh đại diện, số điện thoại và ngày sinh nếu bạn cung cấp và thông tin xác minh để quản lý tài khoản, hồ sơ và quyền truy cập. Mật khẩu tài khoản được lưu dưới dạng mã băm BCrypt. SmartTravel cấp mã truy cập và mã làm mới phiên riêng. Máy chủ lưu bản băm của mã làm mới để kiểm tra phiên.',
    },
    {
      title: 'Đăng nhập bằng Google',
      body: <>
        Đây là một lựa chọn đăng nhập dành cho du khách. Web yêu cầu các quyền cơ bản openid, email và profile. Máy chủ dùng mã do Google cấp để xác minh và đọc email, trạng thái xác minh email, tên và ảnh đại diện nếu có. Email dùng để tìm hoặc tạo tài khoản SmartTravel. Tên và đường dẫn ảnh có thể được lưu trong hồ sơ. Tên và ảnh có thể hiển thị cùng đánh giá công khai của bạn. Luồng này không yêu cầu quyền truy cập Gmail, Drive hay danh bạ và không gửi dữ liệu đăng nhập Google vào luồng gợi ý hoặc quảng cáo.
        {' '}Phạm vi sử dụng dữ liệu Google được giới hạn theo các mục đích đã mô tả và các yêu cầu áp dụng của <a href={googlePolicy}>Chính sách dữ liệu người dùng của Dịch vụ API Google</a>. Nếu phạm vi hoặc mục đích sử dụng thay đổi, SmartTravel sẽ thông báo và xin lại sự đồng ý khi chính sách Google yêu cầu. Bạn có thể thu hồi quyền truy cập của SmartTravel trong phần quản lý kết nối của tài khoản Google và liên hệ SmartTravel để yêu cầu xóa dữ liệu đã lưu.
      </>,
    },
    {
      title: 'Sở thích, chuyến đi và gợi ý địa điểm',
      body: 'SmartTravel lưu sở thích du lịch, kế hoạch, lịch trình và địa điểm yêu thích để hiển thị và dùng lại trong tài khoản. Khi tính gợi ý ngữ nghĩa, máy chủ có thể gửi đến OpenAI Embeddings văn bản mô tả địa điểm và văn bản tổng hợp từ các lựa chọn chuyến đi, chẳng hạn loại trải nghiệm, nhu cầu đã chọn, phương tiện, nhịp độ và mức ngân sách. Mô-đun này chuyển văn bản thành vector để so sánh và xếp hạng. Yêu cầu embedding được tạo từ các trường phục vụ gợi ý, không đưa tên tài khoản, email hoặc mã đăng nhập vào nội dung đó.',
    },
    {
      title: 'Vị trí và Goong Maps',
      body: 'Khi bạn dùng tính năng cần vị trí hiện tại và cấp quyền cho trình duyệt, SmartTravel sử dụng tọa độ GPS để hiển thị vị trí, hỗ trợ dẫn đường và theo dõi tiến độ di chuyển trên màn hình. Khi một tính năng cần tra cứu bản đồ, tìm điểm lân cận hoặc tính tuyến đường, truy vấn tìm kiếm, địa chỉ hoặc tọa độ liên quan có thể được gửi tới Goong Maps. Bạn có thể tắt quyền vị trí trong trình duyệt hoặc thiết bị. Một số tính năng dùng vị trí trực tiếp sẽ bị giới hạn.',
    },
    {
      title: 'Đánh giá và hình ảnh tải lên',
      body: 'SmartTravel xử lý điểm sao, nội dung đánh giá, hình ảnh, thông tin người đăng và báo cáo đánh giá để hiển thị và kiểm duyệt nội dung. Đánh giá được hiển thị có thể kèm tên, ảnh đại diện và ảnh bạn đính kèm. Tính năng tải ảnh đại diện, ảnh địa điểm và ảnh đánh giá sử dụng Cloudinary để lưu và phục vụ tệp ảnh. Chỉ tải lên nội dung bạn có quyền chia sẻ.',
    },
    {
      title: 'Đối tác và thanh toán PayOS',
      body: 'SmartTravel xử lý hồ sơ doanh nghiệp, mã số thuế, thông tin liên hệ, niêm yết và nội dung quảng cáo để xét duyệt và quản lý dịch vụ đối tác. Nội dung niêm yết hoặc quảng cáo đã được công bố có thể hiển thị cho du khách. Khi đối tác mua gói quảng cáo, SmartTravel gửi PayOS mã đơn, số tiền, mô tả đơn, đường dẫn quay lại và thời điểm hết hạn để tạo liên kết thanh toán. SmartTravel lưu thông tin đối soát như số tiền, trạng thái và mã tham chiếu giao dịch khi có.',
    },
    {
      title: 'Lưu trữ trên trình duyệt',
      body: 'Web dùng localStorage cho tùy chọn ngôn ngữ, một số cài đặt và phiên đăng nhập được ghi nhớ. Khi không chọn ghi nhớ, luồng đăng nhập thông thường dùng sessionStorage cho phiên. Bản nháp lập kế hoạch và trạng thái tạm thời của một số luồng cũng có thể được lưu trong trình duyệt. Bạn có thể đăng xuất hoặc xóa dữ liệu trang web trong trình duyệt. Xóa dữ liệu trên thiết bị không xóa thông tin đã lưu trong tài khoản.',
    },
    {
      title: 'Chia sẻ, lưu giữ và bảo vệ dữ liệu',
      body: 'Dữ liệu được sử dụng để vận hành các tính năng nêu trên, hỗ trợ người dùng và quản lý giao dịch. Các dịch vụ tích hợp nhận dữ liệu liên quan tới chức năng của họ như mô tả trong chính sách này. SmartTravel sử dụng xác thực và phân quyền để giới hạn truy cập các chức năng quản lý. Thời gian lưu giữ phụ thuộc vào loại hồ sơ, mục đích sử dụng, nhu cầu đối soát và nghĩa vụ pháp lý áp dụng.',
    },
    {
      title: 'Quyền riêng tư và yêu cầu xóa tài khoản',
      body: <>Bạn có thể xem và chỉnh sửa một số dữ liệu trong hồ sơ. Để đề nghị truy cập, chỉnh sửa hoặc xóa dữ liệu cá nhân, bao gồm xóa tài khoản SmartTravel, hãy gửi yêu cầu tới {contact}. Hãy nêu email liên kết với tài khoản và nội dung yêu cầu. SmartTravel có thể cần xác minh bạn là chủ tài khoản trước khi xử lý. Một số hồ sơ có thể cần được giữ theo nghĩa vụ pháp lý áp dụng.</>,
    },
  ],
  en: [
    {
      title: 'Account and profile',
      body: 'SmartTravel handles your email address, display name, profile picture, phone number and date of birth if supplied, and verification information to manage your account, profile, and access. Account passwords are stored as BCrypt hashes. SmartTravel issues its own access and refresh tokens. The server stores a hash of the refresh token to validate sessions.',
    },
    {
      title: 'Google Sign-In',
      body: <>
        Travellers can choose to sign in with Google. The web flow requests the basic openid, email, and profile scopes. The server uses a Google-issued token to verify sign-in and read your email, email verification status, name, and profile picture when available. Your email is used to find or create your SmartTravel account. Your name and picture URL may be saved to your profile and displayed alongside your public reviews. This flow does not request access to Gmail, Drive, or contacts, and it does not send Google sign-in data to the recommendation or advertising flows.
        {' '}Our use of Google data is limited to the purposes described here and the applicable requirements of the <a href={googlePolicy}>Google API Services User Data Policy</a>. If the scope or purpose changes, SmartTravel will notify you and request fresh consent where Google requires it. You can revoke SmartTravel’s access in your Google Account connections and contact SmartTravel to request deletion of data already saved.
      </>,
    },
    {
      title: 'Travel preferences, trips, and recommendations',
      body: 'SmartTravel stores travel preferences, plans, itineraries, and favourite places so you can access and reuse them in your account. To calculate semantic matches, the server may send place descriptions and text derived from trip choices to OpenAI Embeddings. That text can reflect selected experiences, needs, transport, pace, and budget level. The integration converts text into vectors for comparison and ranking. The embedding request is built from fields used for recommendations and excludes account names, email addresses, and sign-in tokens.',
    },
    {
      title: 'Location and Goong Maps',
      body: 'When you use a feature that needs your current location and grant browser permission, SmartTravel uses GPS coordinates to display your position and assist with directions and on-screen trip progress. A map lookup, nearby search, or route calculation may send the relevant search query, address, or coordinates to Goong Maps. You can turn off location access in your browser or device settings. This limits some live location features.',
    },
    {
      title: 'Reviews and image uploads',
      body: 'SmartTravel processes star ratings, review text, photos, author details, and review reports to display and moderate content. Published reviews may include your display name, avatar, and attached photos. Profile, place, and review image uploads use Cloudinary to store and serve image files. Only upload material you have the right to share.',
    },
    {
      title: 'Partners and PayOS payments',
      body: 'SmartTravel processes business profiles, tax identifiers, contact information, listings, and ad content to review and manage partner services. Published listings and ads may be shown to travellers. When a partner purchases an advertising package, SmartTravel sends PayOS the order code, amount, description, return and cancellation links, and expiry to create a checkout link. SmartTravel keeps reconciliation information such as the amount, status, and transaction reference when available.',
    },
    {
      title: 'Browser storage',
      body: 'The web app uses localStorage for your language, some settings, and remembered sessions. The standard sign-in flow uses sessionStorage when you do not choose to be remembered. Planning drafts and temporary state for some features may also be stored in the browser. You can sign out or clear site data in your browser. Clearing data on your device does not remove information saved to your account.',
    },
    {
      title: 'Sharing, retention, and security',
      body: 'SmartTravel uses data to operate the features described here, support users, and manage transactions. Integrated services receive the data relevant to their functions as described in this policy. SmartTravel uses authentication and role-based access to limit access to management functions. Retention depends on the type and purpose of the record, reconciliation needs, and applicable legal obligations.',
    },
    {
      title: 'Privacy rights and account deletion requests',
      body: <>You can view and edit some information in your profile. To request access, correction, or deletion of personal data, including deletion of your SmartTravel account, email {contact} with your account email and what you want changed or removed. SmartTravel may need to verify account ownership before acting. Some records may need to be kept under applicable legal obligations.</>,
    },
  ],
};

export default function PrivacyPolicyPage() {
  const { lang } = useClientI18n();
  return <LegalPageLayout title={legalLabels[lang].privacy} sections={sections[lang]} />;
}
