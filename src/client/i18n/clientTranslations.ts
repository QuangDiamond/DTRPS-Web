import { translatePlaceNameViToEn, tryTranslatePlaceNameViToEn } from '@/client/i18n/placeNameEn';

export { translatePlaceNameViToEn };

export type ClientLanguage = 'vi' | 'en';

/**
 * Từ điển dịch chính xác UI khu Du khách Web (Tiếng Việt → English).
 * Admin và Đối tác không dùng bộ này. Dữ liệu từ DB/API giữ nguyên.
 */
const EXACT_VI_TO_EN: Record<string, string> = {
  // Điều hướng & Chung
  'Trang chủ': 'Home',
  'Khám phá': 'Explore',
  'Chuyến đi': 'Trips',
  'Yêu thích': 'Favorites',
  'Hồ sơ': 'Profile',
  'Tài khoản': 'Account',
  'Hồ sơ của tôi': 'My profile',
  'Đăng nhập': 'Sign in',
  'Đăng ký': 'Sign up',
  'Đăng xuất': 'Sign out',
  'Thông báo': 'Notifications',
  'Cài đặt': 'Settings',
  'Cài đặt ứng dụng': 'App settings',
  'Chỉnh sửa hồ sơ': 'Edit profile',
  'Chỉnh sửa': 'Edit',
  'Sở thích du lịch': 'Travel preferences',
  'Đổi mật khẩu': 'Change password',
  'Quay lại': 'Back',
  Đóng: 'Close',
  Hủy: 'Cancel',
  'Hủy bỏ': 'Cancel',
  'Hủy thay đổi': 'Cancel changes',
  Lưu: 'Save',
  'Lưu thay đổi': 'Save changes',
  'Xác nhận': 'Confirm',
  Xóa: 'Delete',
  'Xóa tất cả': 'Clear all',
  'Thử lại': 'Retry',
  'Thử tải lại': 'Try reloading',
  'Xem tất cả': 'See all',
  'Xem chi tiết': 'View details',
  'Sao chép': 'Copy',
  'Chia sẻ': 'Share',
  'Đang tải…': 'Loading…',
  'Đang tải...': 'Loading...',
  'Đang tải thêm…': 'Loading more…',
  'Đang mở…': 'Opening…',

  // Trang chủ
  'Việt Nam theo cách': 'Vietnam, your own',
  'của riêng bạn': 'way',
  'Tìm địa điểm, nhận gợi ý cá nhân hóa và để SmartTravel sắp xếp lịch trình theo sở thích, ngân sách của bạn.':
    'Discover places, get personalized AI suggestions, and let SmartTravel organize your itinerary by your interests and budget.',
  'Lập kế hoạch': 'Plan a trip',
  'Lập kế hoạch chuyến đi': 'Plan a trip',
  'Khám phá địa điểm': 'Explore places',
  'Được tài trợ': 'Sponsored',
  'Đối tác đã xác minh': 'Verified partner',
  'Mới trên SmartTravel': 'New on SmartTravel',
  'Khám phá ngay': 'Explore now',
  'CHUYẾN ĐI SẮP TỚI': 'UPCOMING TRIP',
  'Chuyến đi sắp tới': 'Upcoming trip',
  'ĐANG DIỄN RA': 'IN PROGRESS',
  'Đang tải chuyến đi': 'Loading trips',
  'Xem chuyến đi': 'View trip',
  Còn: 'In',
  'ngày nữa': 'days',
  'Hoàn thiện sở thích du lịch': 'Complete travel preferences',
  'Càng hiểu bạn, gợi ý càng sát: chế độ ăn, người đi cùng, nhu cầu đặc biệt…':
    'The more we know you, the better our suggestions: diet, companions, special needs…',
  'Thiết lập sở thích': 'Set preferences',
  'Vừa cập nhật': 'Just updated',
  'VỪA CẬP NHẬT': 'JUST UPDATED',
  'Mới có trên SmartTravel': 'New on SmartTravel',
  'Cách hoạt động': 'How it works',
  'Lịch trình hoàn chỉnh chỉ với 3 bước': 'A complete itinerary in 3 steps',
  '3 bước để có lịch trình hoàn chỉnh': '3 steps to a complete itinerary',
  'Cho chúng tôi biết bạn thích gì': 'Tell us what you like',
  'Chọn điểm đến, ngân sách, người đi cùng và kiểu trải nghiệm bạn mong muốn.':
    'Choose destination, budget, companions, and your preferred travel style.',
  'AI gợi ý kèm % phù hợp': 'AI picks with match %',
  'Mỗi địa điểm có độ phù hợp và lý do được gợi ý, bạn tự do thêm hay bỏ.':
    'Each place includes a match score and reason — freely add or remove.',
  'Lịch trình tự chia theo ngày': 'Auto day-by-day schedule',
  'Hệ thống sắp xếp thứ tự, giờ giấc và cảnh báo nếu một ngày quá dày.':
    'Automatically arranges order, timing, and warns if a day is too packed.',
  'Bắt đầu ngay': 'Get started',
  'Dành cho doanh nghiệp': 'For businesses',
  'Đưa địa điểm của bạn đến hàng nghìn du khách': 'Bring your venue to thousands of travellers',
  'Đăng ký đối tác, được xác minh và xuất hiện ở khu nổi bật trên trang chủ cùng gợi ý chuyến đi.':
    'Register as a partner, get verified, and appear in featured home spots and trip recommendations.',
  'Trở thành đối tác': 'Become a partner',
  'địa điểm': 'places',
  'tỉnh thành': 'provinces',
  'gợi ý': 'suggestions',
  'Tìm địa điểm, ví dụ: Chùa Hương, Hồ Tây…': 'Search places, e.g. West Lake…',
  'Tìm địa điểm, ví dụ: Chùa Hương, Hồ Tây...': 'Search places, e.g. West Lake...',
  'gợi ý theo sở thích': 'personalized picks',
  // 34 tỉnh/thành Việt Nam (bản thường & chữ hoa)
  'Hà Nội': 'Ha Noi',
  Huế: 'Hue',
  'Hải Phòng': 'Hai Phong',
  'Đà Nẵng': 'Da Nang',
  'TP. Hồ Chí Minh': 'Ho Chi Minh City',
  'Cần Thơ': 'Can Tho',
  'Lai Châu': 'Lai Chau',
  'Điện Biên': 'Dien Bien',
  'Sơn La': 'Son La',
  'Lạng Sơn': 'Lang Son',
  'Quảng Ninh': 'Quang Ninh',
  'Thanh Hóa': 'Thanh Hoa',
  'Nghệ An': 'Nghe An',
  'Hà Tĩnh': 'Ha Tinh',
  'Cao Bằng': 'Cao Bang',
  'Tuyên Quang': 'Tuyen Quang',
  'Lào Cai': 'Lao Cai',
  'Thái Nguyên': 'Thai Nguyen',
  'Phú Thọ': 'Phu Tho',
  'Bắc Ninh': 'Bac Ninh',
  'Hưng Yên': 'Hung Yen',
  'Ninh Bình': 'Ninh Binh',
  'Quảng Trị': 'Quang Tri',
  'Quảng Ngãi': 'Quang Ngai',
  'Gia Lai': 'Gia Lai',
  'Khánh Hòa': 'Khanh Hoa',
  'Lâm Đồng': 'Lam Dong',
  'Đắk Lắk': 'Dak Lak',
  'Đồng Nai': 'Dong Nai',
  'Tây Ninh': 'Tay Ninh',
  'Vĩnh Long': 'Vinh Long',
  'Đồng Tháp': 'Dong Thap',
  'Cà Mau': 'Ca Mau',
  'An Giang': 'An Giang',
  'Việt Nam': 'Vietnam',

  // Danh mục tham chiếu cố định từ DB (nhóm loại hình, loại hình con, sở thích, phương tiện, nhu cầu)
  'Lưu trú': 'Stays',
  'Ẩm thực': 'Food & Drink',
  'Vui chơi & Tham quan': 'Attractions',
  'Mua sắm & Đặc sản': 'Shopping & Specialties',
  'Khách sạn': 'Hotel',
  'Nhà hàng': 'Restaurant',
  'Quán cà phê': 'Cafe',
  'Quán ăn địa phương': 'Local Eatery',
  'Di tích & Di sản': 'Heritage & History',
  'Khu vui chơi': 'Amusement Park',
  'Công viên': 'Park',
  'Danh lam thắng cảnh': 'Scenic Spot',
  'Điểm check-in': 'Check-in Spot',
  'Chợ đêm': 'Night Market',
  'Cửa hàng đặc sản': 'Specialty Store',
  'Cửa hàng lưu niệm': 'Souvenir Shop',
  'Làng nghề': 'Craft Village',
  'Thiên nhiên & Ngoài trời': 'Nature & Outdoors',
  'Văn hóa & Lịch sử': 'Culture & History',
  'Chụp ảnh': 'Photography',
  'Mua sắm': 'Shopping',
  'Cuộc sống về đêm': 'Nightlife',
  Biển: 'Beach',
  'Máy bay': 'Flight',
  'Tàu hỏa': 'Train',
  'Xe khách': 'Bus',
  'Đi bộ': 'Walking',
  'Ăn chay': 'Vegetarian',
  'Phù hợp trẻ em': 'Kid-friendly',
  'Phù hợp người lớn tuổi': 'Senior-friendly',
  'Thân thiện với thú cưng': 'Pet-friendly',
  'Người khuyết tật': 'Accessible',
  'Nhóm đông người': 'Large group',
  'Hạn chế vận động mạnh': 'Low physical effort',
  'Ưu tiên không gian yên tĩnh': 'Quiet space preferred',

  // Cụm ngắn / tách node trong JSX
  'Xin chào,': 'Hello,',
  Mới: 'New',
  người: 'people',
  'sở thích': 'preferences',
  'loại hình': 'categories',
  ngày: 'days',
  'Những nơi đáng khám phá': 'Places worth exploring',
  'Tìm địa điểm theo tên, ví dụ: Chùa Hương, Hồ Tây...':
    'Search places by name, e.g. Huong Pagoda, West Lake...',
  'Tìm địa điểm du lịch, món ăn, khách sạn…': 'Search places, food, hotels…',

  // Hồ sơ & Chỉnh sửa hồ sơ & Đổi mật khẩu
  'Du khách': 'Traveller',
  'Đối tác': 'Partner',
  'Quản trị viên': 'Admin',
  'Điểm đã lưu': 'Saved places',
  'HÀNH TRÌNH & YÊU THÍCH': 'TRIPS & FAVORITES',
  'CÀI ĐẶT & TIỆN ÍCH': 'SETTINGS & UTILITIES',
  'Khám phá Việt Nam theo cách thông minh nhất ✨': 'Explore Vietnam the smartest way ✨',
  'Đổi ảnh đại diện': 'Change avatar',
  'Cập nhật thông tin cá nhân & ảnh': 'Update personal info & photo',
  'Quản lý lịch trình & vé máy bay': 'Manage itineraries & bookings',
  'Quản lý kế hoạch & lịch trình': 'Manage plans & itineraries',
  'Bộ sưu tập điểm đến & quán ăn': 'Saved places & restaurants',
  'Trải nghiệm, ngân sách, phong cách': 'Experiences, budget & style',
  'Trải nghiệm, phong cách, yêu cầu đặc biệt': 'Experiences, style & special needs',
  'Cập nhật thời tiết & gợi ý hành trình': 'Weather alerts & itinerary updates',
  'Cập nhật đánh giá, chuyến đi & hệ thống': 'Reviews, trips & system updates',
  'Bảo mật tài khoản': 'Account security',
  'Đổi mật khẩu đăng nhập': 'Update login password',
  'Ngôn ngữ, giao diện, thông báo': 'Language, notifications & support',
  'Thông báo, định vị, hỗ trợ': 'Notifications, permissions & support',
  'Khu vực đối tác': 'Partner portal',
  'Đăng ký và quản lý địa điểm kinh doanh': 'Register and manage your business venues',
  'Trang quản trị': 'Admin panel',
  'Dành cho quản trị viên': 'For administrators',
  'Trợ giúp & Hỗ trợ': 'Help & Support',
  'Tổng đài cứu hộ du lịch 24/7 & FAQ': '24/7 Travel Support Hotline & FAQ',
  'Đăng xuất khỏi thiết bị này': 'Sign out from this device',
  'Nhấn để thay đổi ảnh đại diện (lưu ngay)': 'Click to change avatar (saves immediately)',
  '(Tối đa 5MB, JPG/PNG/WEBP)': '(Max 5MB, JPG/PNG/WEBP)',
  'Gỡ ảnh đại diện': 'Remove avatar',
  'Đã xác minh': 'Verified',
  'Không thể đổi': 'Cannot be changed',
  'Sở thích du lịch yêu thích': 'Favorite travel preferences',
  'Trải nghiệm, ngân sách, phương tiện, phong cách': 'Experiences, budget, transport & style',
  'Thông tin hồ sơ giúp AI thiết kế lộ trình cá nhân hóa chính xác hơn theo phong cách của bạn.':
    'Your profile helps AI design more accurate personalized itineraries tailored to your style.',
  'Thay đổi ảnh đại diện': 'Change avatar',
  'Họ và tên': 'Full name',
  'Nhập họ và tên': 'Enter full name',
  'Địa chỉ Email': 'Email address',
  'Số điện thoại': 'Phone number',
  'Ví dụ 0912345678 hoặc +84912345678': 'e.g. 0912345678 or +84912345678',
  'Ngày sinh': 'Date of birth',
  'Đổi mật khẩu thành công!': 'Password changed successfully!',
  'Bạn vẫn đang đăng nhập trên thiết bị này. Các thiết bị khác đã được đăng xuất — hãy dùng mật khẩu mới khi đăng nhập lại.':
    'You stay signed in on this device. Other devices have been signed out — use your new password to sign in again.',
  'Về trang cá nhân': 'Back to profile',
  'Bảo vệ tài khoản của bạn': 'Protect your account',
  'Quên mật khẩu?': 'Forgot password?',
  'Độ an toàn:': 'Strength:',
  'Lưu mật khẩu mới': 'Save new password',
  'Mật khẩu hiện tại': 'Current password',
  'Nhập mật khẩu hiện tại': 'Enter current password',
  'Mật khẩu mới': 'New password',
  'Nhập mật khẩu mới': 'Enter new password',
  'Xác nhận mật khẩu mới': 'Confirm new password',
  'Nhập lại mật khẩu mới': 'Re-enter new password',
  'Tối thiểu 8 ký tự': 'At least 8 characters',
  'Có ít nhất 1 chữ in hoa (A-Z)': 'At least 1 uppercase letter (A-Z)',
  'Có ít nhất 1 chữ thường (a-z)': 'At least 1 lowercase letter (a-z)',
  'Có ít nhất 1 số (0-9)': 'At least 1 number (0-9)',
  'Khác mật khẩu hiện tại': 'Different from current password',
  'Chưa nhập': 'Not entered',
  'Yếu (Weak)': 'Weak',
  'Trung bình (Medium)': 'Medium',
  'Khá mạnh (Strong)': 'Strong',

  // Khám phá & Bộ lọc
  'Khám phá Việt Nam': 'Explore Vietnam',
  'Bạn muốn khám phá': 'Where do you want to',
  'nơi nào tiếp theo?': 'explore next?',
  'Bạn muốn đi đâu?': 'Where do you want to go?',
  'Chọn tỉnh thành bạn yêu thích và tìm những trải nghiệm đáng nhớ khắp Việt Nam.':
    'Pick your favorite province and discover memorable experiences across Vietnam.',
  'Đang tải danh sách tỉnh thành...': 'Loading provinces...',
  'Tỉnh/thành phù hợp': 'Matching provinces',
  'Gõ tên và chọn gợi ý': 'Type a name and pick a suggestion',
  'Đi khắp Việt Nam, theo cách của bạn': 'Travel across Vietnam, your way',
  'Gợi ý:': 'Suggested:',
  'CẢM HỨNG CHO CHUYẾN ĐI': 'TRIP INSPIRATION',
  'Xem mọi loại hình': 'View all categories',
  'KHÁM PHÁ ĐIỂM ĐẾN': 'EXPLORE DESTINATIONS',
  'Điều gì khiến bạn hứng thú?': 'What interests you?',
  'Tất cả địa điểm': 'All places',
  'Mặc định': 'Default',
  'Đánh giá cao': 'Top rated',
  'Phổ biến': 'Popular',
  'Bộ lọc': 'Filters',
  'Tinh chỉnh trải nghiệm': 'Refine experience',
  'Chọn loại hình và đánh giá yêu thích': 'Choose preferred categories and ratings',
  'Loại hình trải nghiệm': 'Experience categories',
  'Loại hình': 'Category',
  'Đánh giá tối thiểu': 'Minimum rating',
  'Lọc đánh giá trên các địa điểm đã tải.': 'Filters ratings across loaded places.',
  'Chưa tìm thấy điểm đến phù hợp': 'No matching places found',
  'Hãy thử chọn tỉnh/thành khác hoặc điều chỉnh bộ lọc. Những địa điểm phù hợp có thể nằm ở trang kết quả tiếp theo.':
    'Try another province or adjust filters. Matching places may appear on the next page.',
  'Khám phá tất cả': 'Explore all',
  'Sắp xếp áp dụng trên các địa điểm đã tải.': 'Sorting applies to loaded places.',
  'Nhập tên tỉnh/thành phố...': 'Enter province/city name...',
  'Nhập tỉnh/thành, ví dụ: Đà Nẵng': 'Enter province/city, e.g. Da Nang',
  'Đặt lại': 'Reset',
  'Xem kết quả': 'Show results',

  // Chi tiết địa điểm
  'Chi tiết điểm đến': 'Place details',
  'Chi Tiết Điểm Đến': 'Place Details',
  'Chi tiết địa điểm': 'Place details',
  'Đang mở cửa': 'Open now',
  'Đã đóng cửa': 'Closed',
  'Giờ mở cửa': 'Opening hours',
  'Giờ mở cửa hôm nay': "Today's opening hours",
  'Mở cả ngày, tất cả các ngày trong tuần': 'Open all day, every day',
  'Giá tham khảo': 'Reference price',
  'Bảng giá tham khảo': 'Reference price list',
  'Chưa có thông tin giá.': 'No price information yet.',
  'Giá tham khảo, có thể thay đổi theo thời điểm.': 'Reference prices, subject to change.',
  'Miễn phí': 'Free',
  'Chưa cập nhật': 'Not updated',
  'Điện thoại': 'Phone',
  'Trang web': 'Website',
  'Giới thiệu': 'About',
  'Giới thiệu điểm đến': 'About this place',
  'Thông tin thực tế': 'Practical info',
  'Thời tiết hôm nay': "Today's weather",
  'Vị trí & Đường đi': 'Location & Directions',
  'Mở Bản Đồ': 'Open Map',
  'Mở bản đồ': 'Open Map',
  'Chỉ đường': 'Directions',
  'Đánh giá địa điểm': 'Place reviews',
  'Viết đánh giá': 'Write a review',
  'Gửi đánh giá': 'Submit review',
  'Báo cáo đánh giá': 'Report review',
  'Bạn đã báo cáo đánh giá này': 'You have reported this review',
  'Không tìm thấy địa điểm': 'Place not found',
  'Đăng nhập để viết đánh giá cho địa điểm này.': 'Sign in to write a review for this place.',
  'Chưa có đánh giá nào cho địa điểm này. Hãy là người đầu tiên!':
    'No reviews yet for this place. Be the first!',
  'Ảnh trước': 'Previous photo',
  'Ảnh tiếp theo': 'Next photo',

  // Yêu thích
  'Địa điểm yêu thích': 'Favorite places',
  'Chưa có địa điểm yêu thích': 'No favorite places yet',
  'Sắp xếp:': 'Sort:',
  'Sắp xếp': 'Sort',
  'Mới lưu gần đây': 'Recently saved',
  'Tên A - Z': 'Name A - Z',
  'Sẵn sàng lên đường?': 'Ready to go?',
  'Bạn muốn kết hợp các điểm yêu thích này vào một lịch trình thông minh?':
    'Want to combine these favorite places into a smart itinerary?',
  'Tạo chuyến đi từ danh sách này': 'Create a trip from this list',
  'Bỏ yêu thích': 'Remove favorite',

  // Chuyến đi & Lập kế hoạch & Lịch trình
  'Chuyến đi của tôi': 'My trips',
  'Các kế hoạch đã lưu trong tài khoản Smart Travel': 'Saved plans in your SmartTravel account',
  'Đang tải các chuyến đi từ Backend...': 'Loading your trips...',
  'Tạo kế hoạch để bắt đầu hành trình của bạn.': 'Create a plan to start your journey.',
  'Bạn có dự định mới?': 'Have a new trip in mind?',
  'Lên kế hoạch, chọn địa điểm và để Backend sắp lịch trình.':
    'Plan your trip, pick places, and let SmartTravel build your schedule.',
  'Lên lịch mới': 'New trip',
  'Tạo chuyến đi mới': 'Create new trip',
  'Mở chuyến đi': 'Open trip',
  'Sửa kế hoạch': 'Edit plan',
  'Xóa kế hoạch': 'Delete plan',
  'Xem địa điểm đã chọn': 'View selected places',
  'Xem danh sách địa điểm': 'View suggested places',
  'Chưa hoàn tất': 'Ongoing',
  'Đã kết thúc': 'Finished',
  'Thời gian': 'Duration',
  'Số người': 'Group size',
  'Tất cả': 'All',
  'Đang diễn ra': 'In progress',
  'Sắp tới': 'Upcoming',
  'Đã hoàn thành': 'Completed',
  'Kết thúc': 'Finished',
  'Tạo lịch trình du lịch cá nhân hóa': 'Create a personalized travel itinerary',
  'Chọn điểm đến, ngân sách và sở thích để bắt đầu hành trình.':
    'Choose your destination, budget, and preferences to start your journey.',
  'Điểm đến mơ ước': 'Dream destination',
  'Chọn tỉnh/thành du lịch': 'Choose a province/city',
  'Điểm đến': 'Destination',
  'Thời gian chuyến đi': 'Trip dates',
  'Chọn ngày bắt đầu và số ngày': 'Pick start date and duration',
  'Ngày đi': 'Start date',
  'Số ngày': 'Number of days',
  'Bạn đồng hành': 'Travel companions',
  'Số lượng và kiểu nhóm du lịch': 'Group size and travel style',
  'Tùy chỉnh thành viên:': 'Custom group size:',
  'Ngân sách dự kiến': 'Estimated budget',
  'Tổng ngân sách cho cả chuyến đi': 'Total budget for the entire trip',
  'Nhập ngân sách (VND)': 'Enter budget (VND)',
  'Hoặc kéo để chọn': 'Or drag to choose',
  'Tối đa 1 tỷ': 'Up to 1B VND',
  'Cá nhân hóa chuyến đi của bạn': 'Personalize your trip',
  'Dựa trên sở thích bạn đã thiết lập — dùng cho mọi chuyến đi mới.':
    'Based on your saved preferences — applied to all new trips.',
  'Bạn chưa thiết lập sở thích cá nhân hóa. Thiết lập ngay để Smart Travel gợi ý đúng gu của bạn hơn.':
    "You haven't set your travel preferences yet. Set them now for better AI recommendations.",
  'Thiết lập ngay': 'Set up now',
  'Nhịp độ chuyến đi (Travel Pace)': 'Travel Pace',
  'AI đề xuất địa điểm; hệ thống xếp lịch sau khi bạn chọn địa điểm':
    'AI suggests places; the system schedules your itinerary after you select them',
  'Ngân sách chuyến đi': 'Trip budget',
  'Tổng chi phí dự kiến': 'Total estimated cost',
  'Ngân sách kế hoạch': 'Planned budget',
  'Chi phí dự kiến': 'Estimated cost',
  'Chưa có hoạt động': 'No activities yet',
  'Ngày này chưa được sắp xếp địa điểm.': 'No places scheduled for this day yet.',
  'Chỉnh sửa hoạt động': 'Edit activity',
  'Khung giờ tham quan': 'Visit time',
  'Giờ bắt đầu': 'Start time',
  'Giờ kết thúc': 'End time',
  'HÀNH TRÌNH CỦA BẠN': 'YOUR ITINERARY',
  'Lịch trình từng ngày': 'Day-by-day itinerary',
  'Địa điểm đã chọn': 'Selected places',
  'Các ngày trong chuyến đi': 'Trip days',
  'Đánh giá của bạn': 'Your review',
  'Về tổng quan': 'Back to overview',
  'Xem tất cả các ngày': 'View all days',
  'Các hoạt động trong ngày': 'Activities of the day',
  'Ngày tham quan đã hoàn thành': 'Day completed',
  'Ngày trước': 'Previous day',
  'Ngày tiếp theo': 'Next day',
  'Chi tiết lịch trình': 'Itinerary details',
  'Yêu cầu đặc biệt': 'Special needs',
  'Bạn có yêu cầu đặc biệt nào không? (Chọn nếu có)':
    'Do you have any special needs? (Select if applicable)',

  // Bản đồ & Dẫn đường
  'Ô tô': 'Car',
  'Xe máy': 'Motorbike',
  'Bắt đầu đi': 'Start',
  'Bắt đầu dẫn đường': 'Start navigation',
  'Thoát dẫn đường': 'Exit navigation',
  'Tuyến đường Goong': 'Goong route',
  'Tuyến nhanh nhất': 'Fastest route',
  'Tính lại đường': 'Recalculate',
  'Lấy GPS': 'Get GPS',
  'Chọn vị trí của tôi': 'Pick my location',
  'Dùng GPS thật': 'Use real GPS',
  'Đổi cây xăng': 'Change station',
  'Về tuyến chính': 'Back to main route',
  'Cây xăng gần bạn (≤ 5 km)': 'Nearby gas stations (≤ 5 km)',
  'Bỏ qua': 'Skip',
  'Hoàn thành ngày': 'Complete day',

  // Cài đặt
  'NGÔN NGỮ': 'LANGUAGE',
  'Ngôn ngữ': 'Language',
  'Chọn ngôn ngữ hiển thị cho giao diện du khách': 'Choose display language for traveller UI',
  'THÔNG BÁO & ĐỊNH VỊ': 'NOTIFICATIONS & LOCATION',
  'Bật thông báo': 'Enable notifications',
  'Hiện thông báo nổi & trên thanh trạng thái': 'Show banners & status-bar alerts',
  'Nhắc trước ngày khởi hành & đánh giá chuyến': 'Remind before departure & trip review',
  'Thông báo đẩy': 'Push notifications',
  'Tin tức & ưu đãi khách sạn, điểm đến': 'Important updates about your trips & account',
  'Nhắc nhở lịch trình & Chuyến đi': 'Trip & itinerary reminders',
  'Thông báo trước giờ khởi hành 2 giờ': 'Remind before departure & trip review',
  'Cập nhật thời tiết điểm đến': 'Destination weather alerts',
  'Dự báo mưa bão hoặc nắng đẹp tại VN': 'Alerts when bad weather affects your itinerary',
  'Dịch vụ định vị': 'Location services',
  'Dùng khi theo dõi hành trình trên bản đồ': 'Used for live navigation on the map',
  'HỖ TRỢ & THÔNG TIN': 'SUPPORT & INFO',
  'Tổng đài hỗ trợ': 'Support hotline',
  'Email hỗ trợ': 'Support email',
  'Phiên bản ứng dụng': 'App version',
  'Đã lưu cài đặt.': 'Settings saved.',
  'Đã chuyển sang Tiếng Việt.': 'Switched to Vietnamese.',
  'Switched to English.': 'Switched to English.',

  // Thông báo
  'Đọc tất cả': 'Mark all read',
  'Chưa đọc': 'Unread',
  'Thời tiết': 'Weather',
  'Đánh giá': 'Reviews',
  Khác: 'Other',
  // Chuỗi mới: Gợi ý yêu thích, bộ lọc Chuyến đi, Thêm địa điểm vào ngày & GPS
  'Đã lấy GPS': 'GPS acquired',
  'Thêm địa điểm': 'Add place',
  'Tiếp tục lập kế hoạch': 'Continue planning',
  'Xem lại hành trình': 'Review itinerary',
  'Đã lên kế hoạch': 'Planned',
  'Bản nháp': 'Draft',
  'Đang mở...': 'Opening...',
  'Đang thêm...': 'Adding...',
  'Đang tải các chuyến đi của bạn...': 'Loading your trips...',
  'Bạn chưa có chuyến đi nào.': 'You have no trips yet.',
  'Hiện không có chuyến đi nào đang diễn ra.': 'No ongoing trips right now.',
  'Bạn chưa có chuyến đi nào đã lên kế hoạch.': 'No planned trips yet.',
  'Bạn không có bản nháp nào đang lưu dở.': 'No draft trips saved.',
  'Lên kế hoạch, chọn địa điểm và để SmartTravel sắp xếp lịch trình cho bạn.':
    'Plan your trip, pick places, and let SmartTravel organize your itinerary.',
  'Nhập tên địa điểm...': 'Enter place name...',
  'Đang tải danh sách địa điểm...': 'Loading places...',
  'Không tìm thấy địa điểm phù hợp. Thử nhập từ khóa khác.':
    'No matching places found. Try another keyword.',
  'Các địa điểm đã có trong lịch trình được ẩn để tránh trùng lặp.':
    'Places already in the itinerary are hidden to avoid duplicates.',
  // Hộp thoại xác nhận bắt đầu sớm & lỗi tuần tự ngày
  'Bắt đầu chuyến đi sớm?': 'Start trip early?',
  'Bắt đầu ngay hôm nay': 'Start today',
  'Về tổng quan lịch trình': 'Back to itinerary overview',
  'Chúc mừng bạn đã hoàn thành toàn bộ lịch trình! Quay về tổng quan để xem lại và đánh giá chuyến đi.':
    'Congratulations on completing your itinerary! Return to the overview to review and rate your trip.',
  // Xem trước chặng trong ngày trên bản đồ live & chi tiết ngày
  'Lấy GPS từ trình duyệt và chỉ đường đến từng địa điểm bằng Goong Maps. Tiến độ được lưu trên SmartTravel.':
    'Get GPS from your browser and navigate to each stop with Goong Maps. Progress is saved on SmartTravel.',
  'Lộ trình trong ngày · Bấm để xem vị trí': 'Day route · Tap to preview on map',
  'Tiếp tục bám theo': 'Recenter',
  'Địa điểm này chưa có tọa độ trên bản đồ.': 'This place does not have map coordinates yet.',
  // Hồ sơ & Cài đặt GPS / Thông báo
  'Chưa có chi phí ước tính': 'No estimated cost',
  'Chưa ước tính': 'Not estimated',
  'Chưa có ước tính': 'Not estimated',
  đến: 'to',
  'Ngôn ngữ, thông báo, định vị': 'Language, notifications, location',
  'Dịch vụ định vị GPS đang tắt trong Cài đặt': 'GPS location service is turned off in Settings',
  'Dịch vụ định vị GPS đang tắt': 'GPS location service is off',
  'Bạn đã tắt Dịch vụ định vị trong Cài đặt ứng dụng. Bật lại để tự động xác định vị trí và chỉ đường.':
    'You turned off Location Services in App Settings. Turn it back on to automatically detect your location and navigate.',
  'Bật định vị GPS': 'Enable GPS location',
  'Mở Cài đặt': 'Open Settings',
  'Đã bật dịch vụ định vị GPS. Đang lấy vị trí...': 'GPS location enabled. Acquiring location...',
  'Dịch vụ định vị GPS đang tắt trong Cài đặt. Hãy bật lại để lấy vị trí.':
    'GPS location service is turned off in Settings. Turn it back on to get your location.',
  // Bản đồ trong Plan & Bản đồ ngoài Khám phá
  'Vệ tinh': 'Satellite',
  'Bản đồ': 'Map',
  'Cây xăng gần': 'Nearby gas',
  'Đang tìm...': 'Searching...',
  'Dừng đi': 'Stop',
  'Đang đọc': 'Voice on',
  'Tắt tiếng': 'Muted',
  'Toàn tuyến': 'Full route',
  'Rẽ qua': 'Detour',
  'Đổi sang': 'Switch',
  'Đang chọn': 'Selected',
  'Tuyến đường Goong Maps': 'Goong Maps route',
  'ĐANG THEO DÕI': 'TRACKING',
  'ĐÃ HOÀN THÀNH': 'COMPLETED',
  'CHƯA BẮT ĐẦU': 'NOT STARTED',
  'Đã đến · Tiếp tục': 'Arrived · Next',
  'Điểm tiếp theo': 'Next stop',
  'Bạn đã đến nơi': 'You have arrived',
  'Bạn đã chệch tuyến': 'Off route',
  'Bạn đã tới cây xăng': 'Arrived at gas station',
  'Đang tính lại đường...': 'Recalculating route...',
  'Đang tính lại tuyến đường...': 'Recalculating route...',
  'Đã kiểm tra lại — Bạn đang ở tuyến đường tối ưu nhất.':
    'Route checked — You are already on the fastest route.',
  'Đã cập nhật tuyến đường mới theo vị trí hiện tại.': 'Route updated for your current location.',
  'Đã cập nhật lại tuyến tới cây xăng theo vị trí hiện tại.':
    'Gas station route updated for your current location.',
  'Đang tính...': 'Calculating...',
  'Đang chờ tuyến đường mới': 'Waiting for new route',
  'Đang tính tuyến đường bám phố...': 'Calculating street route...',
  'Chưa có tuyến đường. Bật GPS để tính tuyến Goong.':
    'No route yet. Enable GPS to calculate a Goong route.',
  'Chưa có GPS nên chưa thể chỉ đường.': 'No GPS signal yet to start directions.',
  'Vị trí GPS có vẻ không đúng': 'GPS location looks inaccurate',
  'Đang tìm cây xăng gần vị trí của bạn...': 'Searching for nearby gas stations...',
  'Không tìm thấy cây xăng nào trong bán kính 5 km.': 'No gas stations found within 5 km.',
  'Chưa có vị trí GPS để tìm cây xăng gần bạn.': 'No GPS location to search nearby gas stations.',
  'Chưa có vị trí GPS để chỉ đường tới cây xăng.': 'No GPS location to navigate to gas station.',
  'Đang dùng vị trí bạn chọn trên bản đồ': 'Using your picked location on the map',
  'Đang lấy GPS hiện tại...': 'Acquiring current GPS...',
  'Chưa bật định vị': 'Location not enabled',
  'Goong cung cấp tuyến và thời gian dự kiến. Bạn tự xác nhận đã đến địa điểm; không tự động đánh dấu chỉ dựa vào GPS.':
    'Goong provides routes and estimated travel times. Confirm arrival manually; stops are not auto-completed from GPS.',
  // Nhãn thời tiết từ WeatherCodeMapper (BE)
  'Trời quang': 'Clear sky',
  'Nhiều mây': 'Cloudy',
  'Sương mù': 'Foggy',
  'Mưa phùn': 'Drizzle',
  Mưa: 'Rain',
  'Mưa đóng băng': 'Freezing rain',
  Tuyết: 'Snow',
  'Mưa rào': 'Rain showers',
  'Mưa tuyết rào': 'Snow showers',
  'Giông bão': 'Thunderstorm',
  'Không rõ': 'Unknown',
  'Hôm nay': 'Today',
  'Tiếng Việt': 'Tiếng Việt',
  'Đang tải dự báo thời tiết...': 'Loading weather forecast...',
  'Không tải được dự báo thời tiết.': 'Could not load weather forecast.',

  // Lập & sửa kế hoạch nhiều tỉnh, phương tiện, ăn uống, lưu trú, ưu tiên (PlanTripPage / EditTripPlanPage)
  'Hãy đặt tên cho chuyến đi.': 'Please enter a trip name.',
  'Hãy chọn điểm đến.': 'Please select a destination.',
  'Ngày bắt đầu không thể ở trong quá khứ.': 'Start date cannot be in the past.',
  'Số người phải từ 1 đến 20.': 'Group size must be between 1 and 20.',
  'Hãy chọn ít nhất một phương tiện.': 'Please select at least one transport mode.',
  'Ngân sách phải lớn hơn 0 và không vượt quá 1 tỷ đồng.':
    'Budget must be greater than 0 and not exceed 1 billion VND.',
  'Không tải được danh mục trải nghiệm.': 'Could not load experience categories.',
  'Đặt tên chuyến đi': 'Name your trip',
  'Tên chuyến đi': 'Trip name',
  'Có thể chọn nhiều tỉnh/thành': 'You can select multiple provinces/cities',
  'Thêm tỉnh/thành': 'Add province/city',
  'Không tải được tỉnh/thành': 'Could not load provinces/cities',
  'Bớt một ngày': 'Remove one day',
  'Thêm một ngày': 'Add one day',
  'Tổng số người, tính cả bạn': 'Total people, including you',
  'Ví dụ: 10000000': 'Example: 10000000',
  'Phương tiện': 'Transport',
  'Có thể chọn nhiều phương tiện': 'You can select multiple transport modes',
  'Ăn uống': 'Dining',
  'Lựa chọn ăn chay được lấy mặc định từ hồ sơ sở thích':
    'Vegetarian option is prefilled from your preference profile',
  'Phong cách ăn uống': 'Dining style',
  'Lựa chọn phong cách ăn uống': 'Choose your dining style',
  'Nghỉ ngơi': 'Accommodation',
  'Chọn loại lưu trú hoặc để trống để xem tất cả': 'Choose lodging type or leave empty to view all',
  'Ưu tiên gợi ý': 'Suggestion priority',
  'Chọn tiêu chí dùng để xếp hạng địa điểm': 'Choose criteria for ranking places',
  'Đang tải dữ liệu hỗ trợ...': 'Loading supporting data...',
  'Không tải được danh mục hỗ trợ. Vui lòng tải lại trang trước khi tạo kế hoạch.':
    'Could not load supporting categories. Please reload the page before creating a plan.',
  'Nhịp độ chuyến đi': 'Trip pace',
  'Tần suất và mật độ hoạt động': 'Activity frequency and density',
  'Đang lưu kế hoạch...': 'Saving plan...',
  'Xem gợi ý chuyến đi': 'View trip suggestions',
  'Từ 1 đến 20 người.': 'From 1 to 20 people.',
  'Tổng ngân sách tính cho cả nhóm.': 'Total budget for the entire group.',
  'Mọi phong cách': 'All styles',
  'Có thể chọn nhiều phong cách': 'You can select multiple styles',
  'Ẩm thực địa phương': 'Local cuisine',
  'Ẩm thực quốc tế': 'International cuisine',
  'Hải sản': 'Seafood',
  'Đồ ăn nhanh': 'Fast food',
  'Bánh ngọt': 'Pastries',
  'Ưu tiên độ phù hợp của địa điểm': 'Prioritize place match score',
  'Ưu tiên chi phí phù hợp ngân sách': 'Prioritize budget fit',
  'Đường dẫn kế hoạch không hợp lệ.': 'Invalid plan URL.',
  'Hãy nhập tên kế hoạch.': 'Please enter a plan name.',
  'Tên kế hoạch tối đa 255 ký tự.': 'Plan name can be at most 255 characters.',
  'Hãy chọn ngày đi và ngày về.': 'Please select start and end dates.',
  'Ngày về phải bằng hoặc sau ngày đi.': 'End date must be on or after start date.',
  'Ngân sách phải là số không âm.': 'Budget must be a non-negative number.',
  'Hãy chọn tối đa 50 loại hình trải nghiệm.': 'Please select at most 50 experience types.',
  'Thông tin chung': 'General info',
  'Tên đã khóa vì kế hoạch có lịch trình': 'Name is locked because the plan has an itinerary',
  'Tên và mô tả kế hoạch': 'Plan name and description',
  'Điểm đến & thời gian': 'Destination & dates',
  'Điểm đến đã khóa — ngày đi/ngày về vẫn sửa được':
    'Destination is locked — start/end dates can still be edited',
  'Tỉnh/thành, ngày đi và ngày về': 'Provinces/cities, start and end dates',
  'Số người & ngân sách': 'Group size & budget',
  'Ngân sách cho cả nhóm': 'Budget for the whole group',
  'Để trống nếu chưa có': 'Leave blank if undecided',
  'Dùng để gợi ý địa điểm cho chuyến đi': 'Used to suggest places for the trip',
  'Đang lưu...': 'Saving...',
  'Đang tải kế hoạch...': 'Loading plan...',
  'Chỉ sửa được kế hoạch ở trạng thái Bản nháp hoặc Đã lên kế hoạch.':
    'Only plans in Draft or Planned status can be edited.',
  'Về danh sách chuyến đi': 'Back to trips',
  'Kế hoạch đã có lịch trình nên không đổi được tên và điểm đến. Ngày đi/ngày về vẫn sửa được, trừ khi rút ngắn mà cắt mất ngày đã có hoạt động — khi đó cần xóa hoạt động ở những ngày đó trước.':
    'This plan already has an itinerary, so name and destination cannot be changed. Dates can still be edited unless shortening removes days with activities — remove those activities first.',
  'Tên kế hoạch': 'Plan name',
  'Mô tả': 'Description',
  'Tỉnh/thành trong chuyến đi': 'Provinces/cities in trip',
  'Ngày về': 'End date',
  'Hiện chưa có danh mục trải nghiệm.': 'No experience categories available yet.',

  // Trang Yêu thích (FavoritesPage)
  'Bỏ chọn địa điểm': 'Deselect place',
  'Chọn địa điểm để thêm vào chuyến đi': 'Select places to add to a trip',
  'Không tìm thấy địa điểm phù hợp': 'No matching places found',
  'Thử chọn danh mục khác.': 'Try choosing another category.',
  'Bấm vào biểu tượng trái tim ở màn Khám phá để lưu địa điểm.':
    'Tap the heart icon on Explore to save places.',
  'Bấm vào ô tròn trên mỗi địa điểm để chọn, rồi thêm vào chuyến đi hoặc tạo chuyến đi mới từ đây.':
    'Select places using the circle on each card, then add them to an existing trip or create a new one.',
  'Chọn chuyến đi để thêm địa điểm': 'Choose a trip to add places',
  Xoá: 'Remove',
  'Thêm vào chuyến đi có sẵn': 'Add to existing trip',
  'Thêm vào chuyến đi nào?': 'Which trip would you like to add to?',
  'Bạn chưa có chuyến đi nào còn sửa được (Bản nháp/Đã lên kế hoạch).':
    'You have no editable trips (Draft/Planned) yet.',

  // Địa điểm đã chọn & Tổng quan lịch trình & Bản đồ ngày (SelectedPlacesPage / ItineraryOverviewPage / DailyItineraryMap)
  'Ô tô / Xe máy': 'Car / Motorbike',
  'Chưa có giá tham khảo': 'No reference price yet',
  'Thiếu mã kế hoạch hợp lệ. Hãy tạo kế hoạch trước.':
    'Missing valid plan ID. Please create a plan first.',
  'Vui lòng chọn ít nhất một địa điểm để tạo lịch trình.':
    'Please select at least one place to generate an itinerary.',
  'Lịch trình được tự động sắp xếp từ các địa điểm Traveller đã chọn.':
    'Itinerary automatically arranged from your selected places.',
  'Kế hoạch của tôi': 'My plan',
  'Chưa cập nhật địa chỉ': 'Address not updated',
  'Đang tối ưu lịch trình...': 'Optimizing itinerary...',
  'Tự động tạo lịch trình': 'Auto-generate itinerary',
  'Bỏ địa điểm đã chọn': 'Remove selected place',
  'Bỏ địa điểm': 'Remove place',
  'Đang tải các địa điểm đã chọn ...': 'Loading selected places...',
  'Tạo kế hoạch mới': 'Create new plan',
  'Chưa có địa điểm nào': 'No places selected yet',
  'Hãy chọn ít nhất một địa điểm trước khi tạo lịch trình.':
    'Please select at least one place before generating an itinerary.',
  'Chọn địa điểm': 'Select places',
  'Cộng các giá tham khảo đã có': 'Sum of available reference prices',
  'Chỉ những địa điểm đã chọn mới được đưa vào lịch trình. Hệ thống sẽ xếp theo ngày, giờ mở cửa, khoảng cách ước lượng và nhịp độ.':
    'Only selected places are included. The system schedules by day, opening hours, estimated distance, and pace.',
  'Hệ thống đang tính toán thời gian di chuyển, phân bổ địa điểm theo khu vực và kiểm tra các khung giờ phù hợp.':
    'Calculating travel times, clustering places by area, and checking suitable time slots.',
  'Đã hủy': 'Cancelled',
  'Tỷ lệ ngân sách dự kiến': 'Estimated budget ratio',
  'Vượt ngân sách dự kiến': 'Over estimated budget',
  'Còn lại so với ngân sách': 'Remaining budget',
  'Chưa có khung giờ phù hợp': 'No suitable time slot yet',
  '[Cảnh báo lịch trình]': '[Schedule warning]',
  'Đổi giờ': 'Change time',
  'Thay địa điểm': 'Replace place',
  'Hoán đổi': 'Swap',
  'Không xác định được tỉnh/thành của chuyến đi.': 'Could not determine trip province/city.',
  'Không xác định được mã tỉnh/thành của chuyến đi.': 'Could not determine trip province code.',
  'Vui lòng chọn một địa điểm để thêm vào ngày.': 'Please select a place to add to the day.',
  'Vui lòng chọn giờ bắt đầu và giờ kết thúc.': 'Please select start and end times.',
  'Giờ kết thúc phải sau giờ bắt đầu.': 'End time must be after start time.',
  'Tỉnh/thành thêm địa điểm': 'Province/city to add place',
  'Hãy chọn hoạt động cần hoán đổi.': 'Please choose an activity to swap.',
  'Hãy chọn địa điểm thay thế.': 'Please choose a replacement place.',
  'Cách chỉnh sửa': 'Edit mode',
  'Tỉnh/thành thay địa điểm': 'Province/city to replace place',
  'Thiếu mã kế hoạch hợp lệ. Hãy mở lịch trình từ chuyến đi của bạn.':
    'Missing valid plan ID. Please open the itinerary from your trips.',
  'Lịch trình của bạn': 'Your itinerary',
  'Chưa tìm thấy lịch trình đã tạo': 'No generated itinerary found',
  'Không thể tải lịch trình': 'Could not load itinerary',
  'Kế hoạch này chưa có lịch trình ACTIVE, hoặc lịch trình không thể truy cập. Hãy kiểm tra địa điểm đã chọn và tạo lịch trình.':
    'This plan has no ACTIVE itinerary or it is inaccessible. Check selected places and generate an itinerary.',
  'Tạo kế hoạch': 'Create plan',
  'Thời lượng': 'Duration',
  'Hoạt động': 'Activities',
  'Ngân sách': 'Budget',
  'Tùy chỉnh từng điểm dừng theo cách của bạn.': 'Customize each stop your way.',
  'Theo dõi các điểm dừng trong hành trình.': 'Track the stops along your journey.',
  'Đi nhanh tới ngày': 'Jump to day',
  'Danh sách ngày': 'Days list',
  'Bạn có thể đổi giờ, thay địa điểm hoặc hoán đổi các hoạt động trước khi khởi hành.':
    'You can change times, replace places, or swap activities before departure.',
  'Chỉnh sửa chỉ khả dụng trước khi chuyến đi bắt đầu.':
    'Editing is only available before the trip starts.',
  'Chi phí chỉ là ước tính; có thể chưa bao gồm lưu trú, ăn uống, đi lại và các dịch vụ chưa có giá.':
    'Costs are estimates only; lodging, dining, transport, and unpriced services may not be included.',
  '. Bạn nên cân nhắc chuyển các địa điểm xa sang ngày khác.':
    '. Consider moving distant places to another day.',
  'Bạn vẫn có thể sử dụng hoặc chỉnh sửa lịch trình này.':
    'You can still use or edit this itinerary.',
  'Chặng di chuyển dài': 'Long travel leg',
  'Tìm địa điểm trong chuyến đi': 'Search places in trip',
  'Đang tìm địa điểm...': 'Searching places...',
  'Không tìm thấy địa điểm khác. Thử nhập tên cụ thể.':
    'No other places found. Try entering a specific name.',
  'Các địa điểm đã có trong lịch trình được ẩn khỏi kết quả thay thế.':
    'Places already in the itinerary are hidden from replacement results.',
  'Chọn địa điểm muốn đổi vị trí': 'Choose place to swap with',
  'Chọn ngày và địa điểm...': 'Choose day and place...',
  'Không có hoạt động khác để hoán đổi.': 'No other activities to swap.',
  'VỊ TRÍ SAU KHI HOÁN ĐỔI': 'POSITIONS AFTER SWAP',
  'Hai địa điểm đổi vị trí nhưng giữ nguyên khung giờ. Hệ thống kiểm tra giờ mở cửa và thời gian di chuyển trước khi lưu.':
    'The two places swap positions while keeping time slots. Opening hours and travel time are checked before saving.',
  'Thay đổi được kiểm tra trước khi lưu. Chi phí và thời gian di chuyển sẽ được cập nhật theo dữ liệu hiện có.':
    'Changes are validated before saving. Costs and travel times will update with available data.',
  'Lịch trình có một số điểm cần lưu ý': 'This itinerary has a few notes',
  'Hệ thống vẫn giữ toàn bộ địa điểm đã chọn. Bạn có thể điều chỉnh lịch trình để chuyến đi thuận tiện hơn.':
    'All selected places were kept. You can adjust the itinerary for a smoother trip.',
  'Đang tải lịch trình ...': 'Loading itinerary...',
  'Đã lưu thay đổi lịch trình.': 'Itinerary changes saved.',
  'Lịch trình chưa có ngày hoặc hoạt động nào.': 'This itinerary has no days or activities yet.',
  '· Xe máy': '· Motorbike',
  '· Ô tô': '· Car',
  'Vị trí của tôi': 'My location',
  'Chưa có tọa độ để hiển thị bản đồ.': 'No coordinates available to display the map.',
  'Vị trí hiện tại của bạn': 'Your current location',
  'Đang tải tuyến đường...': 'Loading route...',
  'Chưa tải được tuyến đường thực tế. Đường nét đứt chỉ mang tính minh họa.':
    'Could not load actual road route. Dashed line is illustrative only.',
  'Chưa có tuyến chỉ đường cho phương tiện đã chọn. Đường nét đứt chỉ mang tính minh họa.':
    'No route available for the selected transport mode. Dashed line is illustrative only.',
  'Bấm vào ghim trên bản đồ để xem hoạt động tương ứng trong lịch trình.':
    'Click a pin on the map to view the corresponding itinerary activity.',

  // Live Map sidebar & Auto GPS retry (TripLiveMapPage / useGpsTracker)
  'Thiếu mã kế hoạch hoặc số ngày hợp lệ.': 'Missing valid plan ID or day number.',
  'Bạn đã chệch tuyến, đang tính lại đường': 'Off route, recalculating...',
  'Đi thẳng': 'Go straight',
  'Không tìm thấy ngày trong lịch trình.': 'Day not found in itinerary.',
  'Đã dùng vị trí bạn chọn trên bản đồ để chỉ đường.':
    'Using your selected map location for directions.',
  'Thu gọn bảng thông tin': 'Collapse info panel',
  'Mở rộng bảng thông tin': 'Expand info panel',
  'Về chi tiết ngày': 'Back to day details',
  'ĐANG DI CHUYỂN': 'ON THE WAY',
  'Đóng bản đồ': 'Close map',
  'Tắt giọng đọc': 'Mute voice guidance',
  'Bật giọng đọc': 'Enable voice guidance',
  'Ẩn thanh thông tin': 'Hide info bar',
  'Hiện thanh thông tin': 'Show info bar',
  'Xem tuyến Goong': 'View Goong route',
  'Chưa có địa chỉ': 'No address yet',
  'Ngày này không có địa điểm tham quan.': 'No stops scheduled for this day.',
  'Đã xử lý tất cả địa điểm của ngày.': 'All stops for today have been handled.',
  'Phương tiện chỉ đường': 'Navigation vehicle',
  'Đóng bản đồ?': 'Close map?',
  'Tiến độ đã được lưu trên Backend. Bạn có thể trở lại và tiếp tục hành trình sau.':
    'Progress has been saved. You can come back and continue your trip later.',
  'Ở lại': 'Stay',
  'Về lịch trình': 'Back to itinerary',
  'Bỏ qua địa điểm này?': 'Skip this stop?',
  'Giữ địa điểm': 'Keep stop',
  'Các địa điểm của ngày đã được hoàn thành hoặc bỏ qua. Tiến độ sẽ được lưu vĩnh viễn.':
    'All stops for today are completed or skipped. Progress will be saved permanently.',
  'Để sau': 'Later',
  'Xem bản đồ': 'View map',
  'Đang tải hành trình và tiến độ thực tế...': 'Loading route and live progress...',
  'Bấm lên bản đồ để chọn vị trí của bạn': 'Click on the map to pick your location',
  'Đã đến — xem lại trước khi tiếp tục': 'Arrived — review before continuing',
  'Đang lấy vị trí chính xác để chỉ đường...': 'Getting accurate location for directions...',
  'Đã đến': 'Arrived',
  'Tiếp tục': 'Continue',
  'Về chi tiết lịch trình': 'Back to itinerary details',
  'Bạn chưa cấp quyền vị trí. Hãy bật định vị cho trang Web trong trình duyệt.':
    'Location permission denied. Please enable location access for this site in your browser.',
  'Thiết bị chưa xác định được vị trí GPS.': 'Device could not determine GPS location.',
  'Lấy GPS quá thời gian chờ.': 'GPS request timed out.',
  'Trình duyệt không hỗ trợ định vị GPS.': 'Browser does not support GPS.',
  'GPS yêu cầu HTTPS hoặc localhost.': 'GPS requires HTTPS or localhost.',
  'Đang lấy vị trí chính xác...': 'Getting accurate location...',
  'GPS báo vị trí ngoài Việt Nam nên có vẻ không đúng (VPN hoặc giả lập vị trí?).':
    'GPS reported a location outside Vietnam (VPN or mock location?).',
  'Bỏ qua vị trí GPS nhảy bất thường, đang chờ xác nhận...':
    'Ignored abnormal GPS jump, waiting for confirmation...',

  // Nhóm tùy chọn lập kế hoạch & sở thích (planTrip.ts, TravelPreferencesPage, InterestChips)
  '1 người': '1 person',
  'Cặp đôi': 'Couple',
  '2 người lớn': '2 adults',
  'Gia đình': 'Family',
  'Có trẻ nhỏ': 'With kids',
  'Nhóm bạn': 'Friends',
  '3+ người': '3+ people',
  'Tiết kiệm': 'Budget',
  '< 5 triệu': '< 5M VND',
  '~3.500.000 đ': '~3,500,000 VND',
  'Tiêu chuẩn': 'Standard',
  '~8.000.000 đ': '~8,000,000 VND',
  'Sang trọng': 'Luxury',
  '> 12 triệu': '> 12M VND',
  '~15.000.000 đ': '~15,000,000 VND',
  'Bãi biển': 'Beach',
  'Văn hóa & Di sản': 'Culture & Heritage',
  'Thiên nhiên & Sinh thái': 'Nature & Eco',
  'Mua sắm & Chợ đêm': 'Shopping & Night Markets',
  'Phiêu lưu & Khám phá': 'Adventure & Discovery',
  'Nghỉ dưỡng & Spa': 'Resort & Spa',
  'Thư giãn': 'Relaxed',
  '2-3 điểm/ngày': '2–3 stops/day',
  'Thong thả tận hưởng, không hối hả, nhiều thời gian tự do cafe ngắm cảnh.':
    'Unwind at an easy pace with plenty of free time for cafes and sightseeing.',
  'Cân bằng': 'Balanced',
  '3-4 điểm/ngày': '3–4 stops/day',
  'Hài hòa giữa nghỉ ngơi, ẩm thực và tham quan các địa danh tiêu biểu.':
    'A balanced mix of rest, local food, and iconic landmarks.',
  'Khám phá tối đa': 'Packed',
  '5-6 điểm/ngày': '5–6 stops/day',
  'Trải nghiệm phong phú, tận dụng trọn vẹn từng khoảnh khắc trong ngày.':
    'Full-packed experiences making the most of every moment of the day.',
  'Bạn mong muốn điều gì từ chuyến đi này?': 'What do you want from this trip?',
  'Chọn cảm xúc hoặc mục đích bạn hướng đến.': 'Choose the vibe or goal you are looking for.',
  'Thư giãn & chữa lành': 'Relax & recharge',
  'Khám phá & phiêu lưu': 'Explore & adventure',
  'Gắn kết người thân': 'Bond with loved ones',
  'Vui chơi & giải trí': 'Fun & entertainment',
  'Tìm hiểu văn hóa': 'Discover local culture',
  'Tạo kỷ niệm lãng mạn': 'Create romantic memories',
  'Bạn thích du lịch theo phong cách nào?': 'What is your travel style?',
  'Hãy chọn cách bạn thích tận hưởng hành trình.': 'Choose how you enjoy your journey.',
  'Yên tĩnh, nhẹ nhàng': 'Quiet & gentle',
  'Năng động, sôi nổi': 'Active & lively',
  'Tự do, ngẫu hứng': 'Free & spontaneous',
  'Có kế hoạch rõ ràng': 'Well-planned',
  'Thoải mái, tiện nghi': 'Comfortable & convenient',
  'Gần gũi địa phương': 'Authentic & local',
  'Trải nghiệm nào khiến bạn hào hứng?': 'Which experiences excite you?',
  'Chọn những hoạt động mà bạn thực sự muốn thử.': 'Select activities you truly want to try.',
  'Khám phá thiên nhiên': 'Explore nature',
  'Thưởng thức ẩm thực': 'Enjoy local cuisine',
  'Chụp ảnh, check-in': 'Photography & check-in',
  'Hoạt động ngoài trời': 'Outdoor activities',
  'Nghệ thuật & văn hóa': 'Arts & culture',
  'Nghỉ dưỡng & chăm sóc': 'Wellness & relaxation',
  'Bạn muốn mang điều gì về sau chuyến đi?': 'What do you want to bring back from this trip?',
  'Điều khiến một chuyến đi trở nên đáng nhớ.': 'What makes a trip truly memorable.',
  'Những bức ảnh đẹp': 'Beautiful photos',
  'Câu chuyện & kiến thức': 'Stories & insights',
  'Trải nghiệm khó quên': 'Unforgettable experiences',
  'Kỷ niệm cùng mọi người': 'Memories with loved ones',
  'Đang tải sở thích…': 'Loading preferences...',
  'Không tải được danh sách sở thích. Vui lòng thử tải lại trang.':
    'Could not load preferences. Please reload the page.',
  'Hiện chưa có sở thích nào.': 'No preferences available yet.',
  'Hãy chọn ít nhất một mục hoặc bấm "Bỏ qua".':
    'Please select at least one option or click "Skip".',
  'Hoàn tất': 'Finish',
  'Đã lưu sở thích. SmartTravel sẽ gợi ý điểm đến và lịch trình phù hợp hơn với bạn.':
    'Preferences saved. SmartTravel will tailor destinations and itineraries better for you.',

  // Chi tiết địa điểm & gợi ý (PlaceDetailsPage, SuggestionDetailPage, SuggestedPlacesPage, GeneratingTripPage)
  'Tuỳ chọn đánh giá': 'Review options',
  'Khách Smart Travel': 'SmartTravel Guest',
  'Xem ảnh phóng to': 'View enlarged photo',
  'Thứ 2': 'Monday',
  'Thứ 3': 'Tuesday',
  'Thứ 4': 'Wednesday',
  'Thứ 5': 'Thursday',
  'Thứ 6': 'Friday',
  'Thứ 7': 'Saturday',
  'Chủ nhật': 'Sunday',
  'Thứ Hai': 'Monday',
  'Thứ Ba': 'Tuesday',
  'Thứ Tư': 'Wednesday',
  'Thứ Năm': 'Thursday',
  'Thứ Sáu': 'Friday',
  'Thứ Bảy': 'Saturday',
  'Chủ Nhật': 'Sunday',
  'Vé vào cổng': 'Entrance ticket',
  'Giá phòng / đêm': 'Room rate / night',
  'Giá món / bữa ăn': 'Meal price',
  'Giá đồ uống': 'Drink price',
  'Mở cả ngày': 'Open 24 hours',
  'Đóng cửa hôm nay': 'Closed today',
  'Cả ngày': 'All day',
  'Chưa có giá': 'No price yet',
  'Đã sao chép địa chỉ.': 'Address copied.',
  'Không thể sao chép địa chỉ lúc này.': 'Could not copy address right now.',
  'Đã sao chép thông tin địa điểm.': 'Place info copied.',
  'Phóng to ảnh địa điểm': 'Enlarge place photo',
  'Xem đánh giá địa điểm': 'View place reviews',
  'Phóng to': 'Zoom in',
  'Sao chép địa chỉ': 'Copy address',
  'Chưa có mô tả cho địa điểm này.': 'No description available for this place yet.',
  'Thu gọn': 'Show less',
  'Xem thêm': 'Show more',
  'Đang mở': 'Open now',
  'Đóng cửa': 'Closed',
  Giá: 'Price',
  '(hôm nay)': '(today)',
  'đánh giá': 'reviews',
  'Đã gửi báo cáo. Cảm ơn bạn! Admin sẽ xem xét và báo kết quả.':
    'Report submitted. Thank you! Admin will review and notify you.',
  Ảnh: 'Photos',
  'Liên hệ': 'Contact',
  'Thiếu mã kế hoạch hoặc mã địa điểm hợp lệ.': 'Missing valid plan ID or place ID.',
  'Ảnh sau': 'Next photo',
  'Địa điểm du lịch': 'Travel destination',
  'Địa điểm này chưa có phần giới thiệu.': 'This place does not have a description yet.',
  'Đang cập nhật...': 'Updating...',
  'Đã chọn · Bỏ khỏi kế hoạch': 'Selected · Remove from plan',
  'Thêm vào kế hoạch': 'Add to plan',
  'Đóng ảnh': 'Close photo',
  'Đang tải thông tin địa điểm ...': 'Loading place details...',
  'Quay lại danh sách': 'Back to list',
  'Chưa có điểm đánh giá.': 'No ratings yet.',
  'Giá từ': 'From',
  'Giá do địa điểm cung cấp, không phải báo giá chính thức cho cả chuyến đi.':
    'Prices are provided by the venue and are not an official quote for the entire trip.',
  'Chưa cập nhật giờ mở cửa.': 'Opening hours not updated yet.',
  'Địa điểm chưa có đánh giá.': 'This place has no reviews yet.',
  'API chi tiết địa điểm hiện chỉ trả điểm trung bình và số lượt đánh giá, chưa cung cấp nội dung từng nhận xét.':
    'Place detail currently shows average rating and review count only.',
  'Địa điểm chưa có ảnh.': 'No photos available for this place yet.',
  'Thông tin liên hệ': 'Contact information',
  'Chưa cập nhật số điện thoại': 'Phone number not updated',
  'Chưa có website': 'No website available',
  'Đang xác nhận kế hoạch chuyến đi': 'Confirming trip plan',
  'Đã xác nhận kế hoạch được lưu': 'Trip plan confirmed',
  'Đang đọc sở thích trải nghiệm của bạn': 'Reading your travel preferences',
  'Đã tải sở thích trải nghiệm': 'Travel preferences loaded',
  'SmartTravel đang tìm và xếp hạng địa điểm phù hợp':
    'SmartTravel is finding and ranking matching places',
  'SmartTravel đã xếp hạng các địa điểm': 'SmartTravel has ranked the places',
  'Đang chuẩn bị màn hình lựa chọn địa điểm': 'Preparing place selection screen',
  'Sẵn sàng để bạn chọn địa điểm': 'Ready for you to select places',
  'Không có planId hợp lệ. Hãy tạo kế hoạch trước.':
    'Missing valid plan ID. Please create a plan first.',
  'Chưa thể chuẩn bị danh sách địa điểm': 'Could not prepare place list',
  'Địa điểm cho chuyến đi đã sẵn sàng!': 'Places for your trip are ready!',
  'Đang chuẩn bị hành trình hoàn hảo...': 'Preparing your ideal journey...',
  'Kế hoạch đã lưu nếu bước xác nhận bên dưới đã hoàn tất. Bạn có thể thử tải lại danh sách.':
    'Your plan is saved if the confirmation step below completed. You can try reloading the list.',
  'Đang chuẩn bị danh sách địa điểm phù hợp với chuyến đi của bạn.':
    'Preparing places tailored to your trip.',
  'Đang xác nhận thông tin chuyến đi đã lưu trên hệ thống.': 'Verifying your saved trip details.',
  Chờ: 'Pending',
  'Xem địa điểm gợi ý': 'View suggested places',
  'Đang chuẩn bị danh sách địa điểm...': 'Preparing place list...',
  'Quay lại trang chuyến đi?': 'Return to trips page?',
  'Kế hoạch đã được lưu . Quay lại sẽ không xóa kế hoạch này.':
    'Your plan is saved. Going back will not delete it.',
  'Hành trình cá nhân hóa': 'Personalized journey',
  'Đang tổng hợp thông tin địa điểm': 'Gathering place details',
  'Thông tin chuyến đi': 'Trip details',
  'SmartTravel đang gợi ý địa điểm phù hợp với sở thích và ngân sách. Lịch trình sẽ được tạo sau khi bạn chọn địa điểm.':
    'SmartTravel is recommending places matching your preferences and budget. Your itinerary will be generated after you pick places.',
  'Địa điểm': 'Places',
  'Gợi ý': 'Suggestions',
  'Đã chọn · Bỏ chọn': 'Selected · Deselect',
  'Chưa có đánh giá': 'No reviews yet',
  'Địa điểm dành cho chuyến đi': 'Places for this trip',
  'SmartTravel tạm thời không khả dụng; hệ thống dùng loại hình và ngân sách để xếp hạng.':
    'AI ranking is temporarily unavailable; places are ranked by category and budget.',
  'Địa điểm được xếp hạng theo mức độ phù hợp với chuyến đi.':
    'Places are ranked by how well they fit your trip.',
  'Danh sách gợi ý': 'Suggested list',
  'Tất cả tỉnh/thành': 'All provinces/cities',
  'Chọn địa điểm để tiếp tục': 'Select places to continue',
  'Vì sao gợi ý?': 'Why recommended?',
  'Đã chọn': 'Selected',
  'Đang tải kế hoạch và các địa điểm ...': 'Loading plan and places...',
  'Địa điểm gợi ý cho chuyến đi': 'Recommended places for this trip',
  'Yêu thích ở điểm đến': 'Favorites at destination',
  'Địa điểm bạn đã thả tim trong chuyến đi, kèm % phù hợp.':
    'Places you favorited for this trip, with match scores.',
  'Tỉnh/thành': 'Province/City',
  'Tất cả loại hình': 'All categories',
  'Chưa có kết quả phù hợp.': 'No matching results found.',
  'Thiên nhiên': 'Nature',
  'Văn hóa': 'Culture',
  'Văn hoá': 'Culture',
  'Biển đảo': 'Islands & Coast',
  'Vui chơi': 'Entertainment',
  'Nghỉ dưỡng': 'Resorts',
  'Rất phù hợp': 'Great match',
  'Phù hợp': 'Good match',
  'Khá phù hợp': 'Fair match',

  // Thêm địa điểm & Chi tiết ngày & Đánh giá & Báo cáo & Phản hồi (AddLocationPage, ItineraryDetailPage, StopReviewCard, ReportReviewDialog, TripFeedbackModal)
  Sáng: 'Morning',
  Chiều: 'Afternoon',
  '14:00 (Sau bữa trưa)': '14:00 (After lunch)',
  Tối: 'Evening',
  '19:00 (Sau bữa tối)': '19:00 (After dinner)',
  'Đã thêm': 'Added',
  'Tìm tên địa điểm, quán ăn, danh lam...': 'Search places, restaurants, attractions...',
  'Tìm địa điểm': 'Search places',
  'Xoá từ khoá': 'Clear search',
  'Xóa từ khóa': 'Clear search',
  'Bỏ địa điểm đã chọn?': 'Deselect this place?',
  'Bỏ chọn': 'Deselect',
  'LỊCH TRÌNH ĐANG CHỈNH SỬA': 'EDITING ITINERARY',
  'Vị trí chèn vào': 'Insert position',
  'Chọn ngày': 'Select day',
  'Chọn khung giờ': 'Select time slot',
  'Gợi ý địa điểm lân cận': 'Nearby place suggestions',
  'Tối ưu thời gian di chuyển từ điểm trước': 'Optimize travel time from previous stop',
  'Lưu vào lịch trình': 'Save to itinerary',
  'Đã tham quan': 'Visited',
  'Đã bỏ qua': 'Skipped',
  'Không tìm thấy lịch trình đang hoạt động của kế hoạch này.':
    'No active itinerary found for this plan.',
  'Đã sao chép nội dung lịch trình ngày.': 'Day itinerary copied.',
  'Trình duyệt không hỗ trợ chia sẻ hoặc sao chép.': 'Browser does not support sharing or copying.',
  'Không thể chia sẻ nội dung lúc này.': 'Could not share content right now.',
  'Chia sẻ lịch trình ngày': 'Share day itinerary',
  'Chọn ngày tham quan': 'Choose day',
  'Tiến độ của ngày này đã được lưu vào tài khoản.':
    'Progress for this day has been saved to your account.',
  'Đang bắt đầu ngày...': 'Starting day...',
  'Tiếp tục chỉ đường Goong Maps': 'Continue Goong Maps navigation',
  'Chặng di chuyển dài. Hãy cân nhắc điều chỉnh thứ tự địa điểm.':
    'Long travel leg. Consider adjusting the stop order.',
  'Ngày này không thuộc lịch trình đang hoạt động.':
    'This day does not belong to the active itinerary.',
  'Lưu ý về lịch trình': 'Itinerary notes',
  'Ngày này chưa có hoạt động được sắp xếp.': 'No activities scheduled for this day yet.',
  'Giờ tham quan, thời gian di chuyển và chi phí do ước tính. Lịch trình được sắp bằng thuật toán, không phải AI.':
    'Visit times, travel durations, and costs are estimates arranged by our scheduling algorithm.',
  'GPS cần quyền vị trí và kết nối HTTPS hoặc localhost.':
    'GPS requires location permission and HTTPS or localhost.',
  'Hãy chọn số sao cho địa điểm này.': 'Please select a star rating for this place.',
  Bạn: 'You',
  'Số sao': 'Rating',
  'Chia sẻ cảm nhận của bạn về địa điểm này...': 'Share your experience about this place...',
  'Cảm nhận về địa điểm': 'Your review',
  'Xoá ảnh': 'Remove photo',
  '· đã đủ': '· max reached',
  'Đang gửi...': 'Submitting...',
  'Đang gửi…': 'Sending...',
  'Gửi nhận xét': 'Submit review',
  'Đang tải đánh giá...': 'Loading reviews...',
  'Đã gửi nhận xét': 'Review submitted',
  'Bạn đã ghé thăm địa điểm này trong chuyến đi của mình — hãy chia sẻ trải nghiệm nhé!':
    'You visited this place on your trip — feel free to share your experience!',
  'Thêm ảnh': 'Add photo',
  'Đánh giá không sửa/xóa lại được sau khi gửi. Đi lại địa điểm này bạn sẽ đánh giá thêm được.':
    'Reviews cannot be edited or deleted after submission. Visiting again lets you leave another review.',
  'Vui lòng chọn lý do báo cáo.': 'Please select a report reason.',
  'Vui lòng ghi rõ lý do khi chọn "Khác".': 'Please specify a reason when choosing "Other".',
  'Lý do báo cáo': 'Report reason',
  '(bắt buộc)': '(required)',
  '(không bắt buộc)': '(optional)',
  'Mô tả thêm để admin xử lý nhanh hơn…': 'Add details to help admin review faster...',
  'Gửi báo cáo': 'Submit report',
  'Đánh giá của': 'Review by',
  'có vấn đề gì? Admin sẽ xem xét và báo kết quả cho bạn.':
    'has an issue? Admin will review and notify you.',
  'Hãy chọn số sao đánh giá.': 'Please select a star rating.',
  'Đánh giá chuyến đi': 'Rate this trip',
  'Chia sẻ cảm nhận của bạn về chuyến đi này...': 'Share your thoughts about this trip...',
  'Nhận xét chuyến đi': 'Trip feedback',
  'Cảm ơn bạn đã đánh giá!': 'Thank you for your feedback!',
  'Nhận xét của bạn giúp chúng tôi cải thiện trải nghiệm chuyến đi.':
    'Your feedback helps us improve future trip experiences.',
  'Chuyến đi của bạn đã hoàn thành. Hãy chấm sao và chia sẻ cảm nhận của bạn.':
    'Your trip is complete. Rate it and share your experience.',

  // Tài khoản, Đăng nhập, Đăng ký, Quên/Đổi mật khẩu, Welcome (LoginPage, RegisterPage, ForgotPasswordPage, ChangePasswordPage, AuthParts, WelcomePage, EditProfilePage)
  'Thông tin': 'Details',
  'Xác thực email': 'Verify email',
  'Mật khẩu': 'Password',
  'Tạo tài khoản': 'Create account',
  'Nhập họ tên và email — chúng tôi sẽ gửi mã xác thực 6 số.':
    'Enter your full name and email — we will send a 6-digit verification code.',
  'Nhập mã 6 số trong email vừa nhận để xác nhận địa chỉ.':
    'Enter the 6-digit code from your email to confirm your address.',
  'Đặt mật khẩu': 'Set password',
  'Bước cuối: tạo mật khẩu để đăng nhập lần sau.':
    'Final step: create a password for future sign-ins.',
  'Tạo tài khoản đối tác': 'Create partner account',
  'Nhập họ tên người đại diện và email doanh nghiệp — chúng tôi sẽ gửi mã 6 số.':
    'Enter representative name and business email — we will send a 6-digit code.',
  'Tạo mật khẩu. Đăng nhập xong bạn điền hồ sơ doanh nghiệp để Admin duyệt.':
    'Create a password. After signing in, complete your business profile for Admin approval.',
  'Họ tên phải có ít nhất 2 ký tự': 'Full name must be at least 2 characters',
  'Email không hợp lệ': 'Invalid email address',
  'Mật khẩu nhập lại chưa khớp': 'Passwords do not match',
  'Đăng ký thành công': 'Registration successful',
  'Tạo tài khoản đối tác thành công! Đăng nhập để điền hồ sơ doanh nghiệp.':
    'Partner account created! Sign in to submit your business profile.',
  'Đăng ký tài khoản thành công! Hãy đăng nhập bằng mật khẩu vừa tạo.':
    'Account created! Sign in with your new password.',
  'Đăng ký Đối tác': 'Partner Sign Up',
  'Mã xác thực sẽ được gửi tới email này': 'A verification code will be sent to this email',
  'Tạo mật khẩu': 'Create password',
  'Nhập lại mật khẩu': 'Confirm password',
  'Tài khoản SmartTravel của bạn đã sẵn sàng.': 'Your SmartTravel account is ready.',
  'lấy lại mật khẩu': 'reset password',
  'Gửi mã xác thực': 'Send verification code',
  'Mật khẩu khớp': 'Passwords match',
  'Đăng ký tài khoản thành công!': 'Account created successfully!',
  'Hãy đăng nhập bằng email': 'Sign in with email',
  'và mật khẩu bạn vừa tạo.': 'and the password you just created.',
  'Đăng nhập ngay': 'Sign in now',
  'Các bước': 'Steps',
  'Mã xác thực 6 số': '6-digit verification code',
  'Từ 8 ký tự': 'At least 8 characters',
  'Có chữ hoa': 'Uppercase letter',
  'Có chữ thường': 'Lowercase letter',
  'Có chữ số': 'Number',
  'Đã gửi mã mới, vui lòng kiểm tra hộp thư (cả mục Spam / Quảng cáo).':
    'New code sent. Please check your inbox (and Spam/Promotions folder).',
  'Mã đã hết hạn': 'Code expired',
  'Gửi lại mã': 'Resend code',
  'Đăng nhập Google chưa được cấu hình (thiếu VITE_GOOGLE_CLIENT_ID).':
    'Google Sign-In is not configured.',
  'Chào mừng bạn! Trả lời vài câu hỏi để SmartTravel gợi ý đúng gu bạn.':
    'Welcome! Answer a few questions so SmartTravel can tailor recommendations for you.',
  'Đang đăng nhập với Google…': 'Signing in with Google...',
  'Tiếp tục với Google': 'Continue with Google',
  'Mã 6 số đã được gửi tới': 'A 6-digit code was sent to',
  'Đổi email': 'Change email',
  'Không thấy mã? Kiểm tra mục Spam / Quảng cáo — mã có thể đến sau 1–2 phút.':
    "Didn't receive the code? Check Spam/Promotions — it may take 1–2 minutes.",
  hoặc: 'or',
  'Nhập địa chỉ email hợp lệ': 'Enter a valid email address',
  'Vui lòng nhập mật khẩu': 'Please enter your password',
  'Đăng nhập Đối tác': 'Partner Sign In',
  'Phiên đăng nhập đã tạm dừng': 'Session paused',
  'Phiên đăng nhập đã hết hạn': 'Session expired',
  'Bạn đã không thao tác trong 30 phút nên tab này đã được đăng xuất để bảo vệ tài khoản. Đăng nhập lại để tiếp tục — bạn sẽ quay về đúng trang đang xem.':
    'You were inactive for 30 minutes, so you were signed out for security. Sign in again to continue right where you left off.',
  'Phiên làm việc đã hết hạn hoặc tài khoản vừa đăng xuất ở nơi khác. Vui lòng đăng nhập lại để tiếp tục.':
    'Your session expired or was signed out elsewhere. Please sign in again to continue.',
  'Dành cho chủ địa điểm, doanh nghiệp đăng địa điểm trên SmartTravel.':
    'For place owners and businesses listing venues on SmartTravel.',
  'Nhập mật khẩu': 'Enter password',
  'Chưa có tài khoản đối tác?': "Don't have a partner account?",
  'Chưa có tài khoản?': "Don't have an account?",
  'Ghi nhớ đăng nhập': 'Remember me',
  'Khám phá ngay, chưa cần đăng nhập': 'Explore now without signing in',
  'Xác thực': 'Verify',
  'Quên mật khẩu': 'Forgot password',
  'Nhập email đã đăng ký — chúng tôi sẽ gửi mã 6 số để đặt lại mật khẩu.':
    'Enter your registered email — we will send a 6-digit code to reset your password.',
  'Nhập mã 6 số trong email vừa nhận.': 'Enter the 6-digit code from your email.',
  'Tạo mật khẩu mới. Các thiết bị đang đăng nhập sẽ được đăng xuất để an toàn.':
    'Create a new password. Other signed-in devices will be logged out for security.',
  'Vui lòng nhập email hợp lệ': 'Please enter a valid email',
  'Đã đặt lại mật khẩu. Hãy đăng nhập bằng mật khẩu mới.':
    'Password reset. Please sign in with your new password.',
  'Tạo mật khẩu mới': 'Create new password',
  'Nếu email này đã đăng ký, mã sẽ được gửi tới hộp thư của bạn.':
    'If this email is registered, a code will be sent to your inbox.',
  'Đặt lại mật khẩu': 'Reset password',
  'Quay lại đăng nhập': 'Back to sign in',
  'Ẩn mật khẩu': 'Hide password',
  'Hiển thị mật khẩu': 'Show password',
  'Hiện mật khẩu': 'Show password',
  'Vui lòng nhập đầy đủ các trường mật khẩu.': 'Please fill in all password fields.',
  'Mật khẩu mới phải khác mật khẩu hiện tại.':
    'New password must be different from your current password.',
  'Mật khẩu xác nhận chưa trùng khớp.': 'Confirmation password does not match.',
  'Mật khẩu trùng khớp hoàn toàn': 'Passwords match',
  'Mật khẩu xác nhận chưa trùng khớp': 'Confirmation password does not match',
  'Mật khẩu mới phải có tối thiểu 8 ký tự, bao gồm chữ hoa, chữ thường và số. Thêm ký tự đặc biệt để bảo vệ chuyến đi và thông tin cá nhân tốt hơn.':
    'New password must be at least 8 characters with uppercase, lowercase, and a number. Add a symbol for extra security.',
  'Khám phá điểm đến': 'Discover destinations',
  'Hàng trăm địa điểm có ảnh, giờ mở cửa, giá và bản đồ.':
    'Hundreds of places with photos, opening hours, prices, and maps.',
  'Gợi ý theo sở thích': 'Tailored recommendations',
  'Chọn dịch vụ, loại hình bạn thích để nhận gợi ý phù hợp.':
    'Pick your favorite styles and services for personalized suggestions.',
  'Lập lịch trình': 'Build itineraries',
  'Sắp xếp chuyến đi theo ngày, lưu địa điểm yêu thích.':
    'Organize trips day by day and save your favorite spots.',
  'Chào mừng · SmartTravel': 'Welcome · SmartTravel',
  'Lên kế hoạch du lịch Việt Nam dễ dàng hơn': 'Plan your Vietnam trip with ease',
  'Khám phá ngay, chưa cần tài khoản': 'Explore now, no account needed',

  // Trang chủ, Khám phá, Thời tiết, Trạng thái chuyến đi, Hồ sơ & Chung
  'Gợi ý địa điểm kèm % phù hợp': 'Place suggestions with match scores',
  'Chưa có chuyến đi nào sắp tới': 'No upcoming trips yet',
  'Lưu và theo dõi chuyến đi của bạn': 'Save and track your trips',
  'Tạo một kế hoạch mới, SmartTravel sẽ gợi ý địa điểm và chia lịch trình giúp bạn.':
    'Create a new plan and SmartTravel will suggest places and build your itinerary.',
  'Đăng nhập để tạo kế hoạch, nhận gợi ý cá nhân hóa và xem lịch trình theo ngày.':
    'Sign in to create plans, get personalized suggestions, and view daily itineraries.',
  'Tạo chuyến đi': 'Create trip',
  'theo sở thích': 'for your taste',
  'Địa chỉ đang cập nhật': 'Address updating',
  'Không tìm thấy tỉnh/thành phù hợp trong danh sách của hệ thống.':
    'No matching province/city found.',
  'Tìm kiếm trong danh sách tỉnh thành': 'Search provinces/cities',
  'Xóa tỉnh đã chọn': 'Clear selected province',
  'Danh sách tỉnh thành gợi ý': 'Suggested provinces/cities',
  'Tỉnh/thành từ hệ thống': 'Available provinces/cities',
  'Đang tìm những địa điểm thú vị...': 'Finding great places...',
  'Sắp xếp địa điểm đã tải': 'Sort loaded places',
  'Chế độ hiển thị': 'View mode',
  'Dạng lưới': 'Grid view',
  'Dạng danh sách': 'List view',
  'Đang tải thêm...': 'Loading more...',
  'Xem thêm địa điểm': 'Load more places',
  'Đối tác nổi bật': 'Featured partners',
  'Tiếp tục tự chuyển': 'Resume slideshow',
  'Dừng tự chuyển': 'Pause slideshow',
  'Đối tác trước': 'Previous partner',
  'Đối tác tiếp theo': 'Next partner',
  'Chọn đối tác': 'Select partner',
  'Tìm địa điểm theo tên, ví dụ: Chùa Hương, Hồ Tây…':
    'Search places by name, e.g., Huong Pagoda, West Lake...',
  'Đang tìm…': 'Searching...',
  'Gần đây nhất': 'Nearest',
  'Cà phê & Chill': 'Coffee & Chill',
  'Chưa có dự báo thời tiết cho địa điểm này.': 'No weather forecast available for this location.',
  'Dự báo 7 ngày tới': '7-day forecast',
  'Theo giờ': 'Hourly',
  'Dữ liệu thời tiết có thể đã cũ do không kết nối được nguồn dự báo.':
    'Weather data may be outdated due to connection issues.',
  'Đang áp dụng...': 'Applying...',
  'Áp dụng': 'Apply',
  'Đề xuất điều chỉnh — bạn chọn, hệ thống không tự sửa lịch':
    'Suggested adjustment — you choose, the system will not auto-edit your schedule',
  'Đã áp dụng': 'Applied',
  'Về bản nháp': 'Move to draft',
  'Đưa kế hoạch về bản nháp?': 'Move this plan back to draft?',
  'Chốt kế hoạch': 'Confirm plan',
  'Chốt kế hoạch này? Sau khi chốt vẫn sửa được thông tin, nhưng không quay lại bản nháp được.':
    'Confirm this plan? You can still edit details, but cannot revert to draft.',
  'Bắt đầu chuyến đi': 'Start trip',
  'Bắt đầu chuyến đi? Khi chuyến đi đang diễn ra, bạn không sửa hoặc xóa kế hoạch được nữa.':
    'Start this trip? While in progress, you can no longer edit or delete the plan.',
  'Hoàn thành chuyến đi': 'Complete trip',
  'Đánh dấu chuyến đi đã hoàn thành? Không thể đổi trạng thái sau bước này.':
    'Mark this trip as completed? Status cannot be changed afterward.',
  'Hủy kế hoạch': 'Cancel plan',
  'Hủy kế hoạch này? Kế hoạch đã hủy không mở lại được, nhưng vẫn được lưu trong mục Đã kết thúc.':
    'Cancel this plan? Cancelled plans cannot be reopened, but remain saved under Finished.',
  'Chưa rõ': 'Unknown',
  'Bạn chưa có chuyến đi nào đã kết thúc.': 'You have no finished trips yet.',
  'Chưa đặt ngân sách': 'No budget set',
  'Đang kiểm tra...': 'Checking...',
  'Đã sao chép thông tin chuyến đi.': 'Trip info copied.',
  'Không thể chia sẻ chuyến đi.': 'Could not share trip.',
  'Lọc chuyến đi theo trạng thái': 'Filter trips by status',
  'Trình duyệt không hỗ trợ định vị GPS để tính đường đi.':
    'Browser does not support GPS for route calculation.',
  'Bạn cần cho phép quyền vị trí trên trình duyệt để xem đường đi từ vị trí hiện tại.':
    'Please allow browser location permission to get directions from your current location.',
  'Không lấy được vị trí GPS hiện tại. Vui lòng thử lại.':
    'Could not get current GPS location. Please try again.',
  'Trình duyệt không hỗ trợ định vị GPS để bắt đầu đi.':
    'Browser does not support GPS to start navigation.',
  'Không thể theo dõi vị trí GPS. Vui lòng kiểm tra quyền vị trí.':
    'Could not track GPS location. Please check location permissions.',
  'Đóng chỉ đường': 'Close directions',
  'Đã hiển thị tuyến đường trên bản đồ Goong.': 'Route displayed on Goong Maps.',
  'Họ tên phải có từ 2 đến 150 ký tự': 'Full name must be between 2 and 150 characters',
  'Số điện thoại không hợp lệ': 'Invalid phone number',
  'Ngày sinh phải ở trong quá khứ': 'Date of birth must be in the past',
  'Thông tin hồ sơ giúp hệ thống gợi ý chuyến đi phù hợp hơn với phong cách của bạn.':
    'Profile details help tailor trip recommendations to your travel style.',
  'Xem các mục trước': 'View previous items',
  'Đã cập nhật ảnh đại diện': 'Avatar updated',
  'Bạn có chắc chắn muốn đăng xuất?': 'Are you sure you want to sign out?',
  'Đăng nhập để lưu địa điểm yêu thích': 'Sign in to save favorite places',
  'Chưa chọn ngày': 'No date selected',
  'Chỉ nhận ảnh JPG, PNG hoặc WEBP': 'Only JPG, PNG, or WEBP images are supported',
  'Ảnh tối đa 5MB': 'Image must be at most 5MB',
  'Màn hình đang được phát triển': 'Screen in development',
  'Giao diện đã có trên app mobile và sẽ được đưa lên web cùng API ở các bước tiếp theo.':
    'This feature is already on mobile and will be brought to web soon.',
  'Thêm vào yêu thích': 'Add to favorites',
  'Đóng thông báo': 'Close announcement',
  'SmartTravel — Trang chủ': 'SmartTravel — Home',
  'Điều hướng chính': 'Main navigation',
  'Chuyển sang Tiếng Việt': 'Switch to Vietnamese',
  'Đăng nhập để nhận thông báo': 'Sign in to receive notifications',
  'Lên đầu trang': 'Back to top',
  'Thanh điều hướng dưới': 'Bottom navigation',

  // Phân trang, Thông báo, Lightbox, Báo cáo đánh giá, Google & lỗi mạng
  Trước: 'Previous',
  Sau: 'Next',
  'chuyến đi': 'trips',
  'Đang cập nhật trực tiếp': 'Live updates',
  'Đang kết nối lại…': 'Reconnecting…',
  'Đánh dấu tất cả đã đọc': 'Mark all as read',
  'Nhóm thông báo': 'Notification categories',
  'Không còn thông báo chưa đọc': 'No unread notifications',
  'Chưa có thông báo': 'No notifications yet',
  'Kết quả duyệt và các thay đổi mới sẽ hiện ở đây.': 'Updates and new alerts will appear here.',
  'Niêm yết': 'Listings',
  'Quảng cáo': 'Ads',
  'Ảnh chính': 'Cover photo',
  'Không kết nối được máy chủ, vui lòng kiểm tra mạng và thử lại':
    'Could not reach the server. Please check your network and try again.',
  'Máy chủ phản hồi quá lâu, vui lòng thử lại': 'Server response timed out. Please try again.',
  'Không thể xử lý yêu cầu, vui lòng thử lại': 'Unable to process the request. Please try again.',
  'Spam / quảng cáo': 'Spam / advertising',
  'Rao vặt, chèn link, lặp đi lặp lại': 'Classifieds, spam links, or repetitive posts',
  'Ngôn từ xúc phạm, thù ghét': 'Offensive or hateful language',
  'Chửi bới, công kích cá nhân': 'Profanity or personal attacks',
  'Nội dung hoặc ảnh phản cảm': 'Inappropriate content or photos',
  'Bạo lực, khiêu dâm, gây sốc': 'Violence, explicit, or shocking content',
  'Sai sự thật / không liên quan': 'Misleading or irrelevant',
  'Nói về nơi khác, thông tin bịa đặt': 'About another place or fabricated information',
  'Đánh giá giả': 'Fake review',
  'Chưa từng đến, đối thủ chơi xấu, mua đánh giá':
    'Never visited, competitor sabotage, or paid review',
  'Lộ thông tin cá nhân': 'Privacy violation',
  'Số điện thoại, địa chỉ, ảnh người khác': "Another person's phone number, address, or photo",
  'Ghi rõ lý do bên dưới': 'Specify the reason below',
  'Không tải được đăng nhập Google': 'Could not load Google Sign-In',
  'Không tải được đăng nhập Google, kiểm tra mạng rồi thử lại':
    'Could not load Google Sign-In. Check your connection and try again.',
  'Google chưa cấp quyền đăng nhập, vui lòng thử lại':
    'Google did not grant sign-in permission. Please try again.',
  'Đăng nhập Google không thành công, vui lòng thử lại': 'Google Sign-In failed. Please try again.',
  'Chuyển sang cổng': 'Switch to portal',
  'Đã có tài khoản?': 'Already have an account?',
  'Tự chuyển tới trang đăng nhập sau': 'Redirecting to sign in in',
  'Gửi lại sau': 'Resend in',
  'Ít nhất 8 ký tự, gồm chữ hoa, chữ thường và số':
    'At least 8 characters with uppercase, lowercase, and a number',

  // Đánh giá, Lịch trình, Bản đồ, Khám phá, Yêu thích & Gợi ý (các nhãn còn thiếu)
  'Ghi chú': 'Notes',
  'Chưa tốt': 'Poor',
  'Bình thường': 'Okay',
  'Tuyệt vời': 'Excellent',
  'Đánh giá của bạn cho “': 'Your review for “',
  'Cảm ơn bạn đã đánh giá “': 'Thank you for reviewing “',
  'Bản đồ ngày': 'Day map',
  'địa điểm trên bản đồ': 'places on map',
  'địa điểm thiếu tọa độ. Chưa thể vẽ đầy đủ tuyến đường.':
    'places are missing coordinates. Full route cannot be drawn yet.',
  'Tuyến đường theo thứ tự lịch trình': 'Route ordered by itinerary',
  'Điểm chính:': 'Main stop:',
  'Đang dẫn đường tới cây xăng': 'Navigating to gas station',
  'Quay lại tuyến đi': 'Back to route',
  'đánh giá)': 'reviews)',
  'lượt đánh giá)': 'reviews)',
  'lượt đánh giá trên hệ thống': 'reviews on SmartTravel',
  'Không tìm thấy địa điểm nào có tên “': 'No places found matching “',
  'Xem thêm kết quả (': 'View more results (',
  'Không có tỉnh/thành nào phù hợp với “': 'No provinces/cities match “',
  'Đã tải': 'Loaded',
  'điểm đã lưu)': 'saved places)',
  'địa điểm đã chọn sẽ được thêm vào chuyến đi bạn chọn bên dưới. Chỉ địa điểm cùng tỉnh/thành với chuyến đi mới thêm được — địa điểm khác tỉnh sẽ được báo rõ và bỏ qua.':
    'selected places will be added to the trip you choose below. Only places in the same province/city can be added — others will be reported and skipped.',
  'Địa điểm đã chọn sẽ tự động xếp vào khung giờ phù hợp trên lịch trình':
    'Selected places will be scheduled into suitable time slots automatically',
  'Kế hoạch đang ở trạng thái “': 'This plan is currently “',
  '” nên không sửa được.': '” and cannot be edited.',
  'Ngân sách (': 'Budget (',
  'Thời gian di chuyển dự kiến:': 'Estimated travel time:',
  'Không tìm thấy ngày': 'Day not found',
  'Lịch trình · Phiên bản': 'Itinerary · Version',
  'hoạt động': 'activities',
  'hoạt động ·': 'activities ·',
  'Chi phí ngày:': 'Daily cost:',
  'Tổng chuyến đi:': 'Trip total:',
  '% ngân sách dự kiến': '% of estimated budget',
  'Di chuyển dự kiến:': 'Estimated travel:',
  'Di chuyển dự kiến ·': 'Estimated travel ·',
  'Lưu ý về lịch trình ngày': 'Schedule notes for day',
  'Tổng thời gian di chuyển dự kiến là': 'Total estimated travel time is',
  'chặng di chuyển dài hơn': 'leg longer than',
  'chặng di chuyển dài hơn 60 phút.': 'legs longer than 60 min.',
  'ngày có tổng thời gian di chuyển trên 2 giờ.': 'days with total travel time over 2 hours.',
  'địa điểm chưa có khung giờ phù hợp.': 'places without a suitable time slot.',
  'địa điểm chưa có khung giờ phù hợp. Hãy sử dụng chức năng đổi giờ hoặc hoán đổi hoạt động để điều chỉnh.':
    'places do not fit a suitable time slot yet. Use change time or swap activity to adjust.',
  '• Có lưu ý về lịch trình tại': '• Schedule notes on',
  'ngày. Vui lòng xem chi tiết bên dưới.': 'days. See details below.',
  'Đã hoàn thành ngày': 'Completed day',
  'Thêm địa điểm vào Ngày': 'Add place to Day',
  'Đã chọn:': 'Selected:',
  'Khung giờ mới:': 'New time slot:',
  'Phiên bản': 'Version',
  'Lịch trình được sắp xếp bằng thuật toán. Thời gian di chuyển là ước lượng.':
    'Itinerary is arranged algorithmically. Travel times are estimates.',
  '? Lịch trình và các địa điểm đã chọn của kế hoạch cũng bị xóa. Không thể hoàn tác.':
    '? The itinerary and selected places will also be deleted. This cannot be undone.',
  'Đang tạo chuyến đi từ': 'Creating a trip from',
  'địa điểm yêu thích đã chọn — địa điểm sẽ được thêm sẵn sau khi tạo, điểm đến đã điền sẵn theo tỉnh/thành của các địa điểm đó (vẫn chọn thêm được).':
    'selected favorite places — places will be pre-added after creation, and destinations are prefilled from their provinces (you can select more).',
  'ngày ·': 'days ·',
  'đêm · Về ngày': 'nights · Return',
  'địa điểm đã thêm vào kế hoạch': 'places added to plan',
  'Phương tiện:': 'Transport:',
  'Chưa nhân theo số người, chưa tính di chuyển và các chi phí khác.':
    'Not multiplied by group size; excludes transport and other costs.',
  'tính chi phí dự kiến khi tạo lịch trình.':
    'calculates estimated costs when generating the itinerary.',
  '% phù hợp': '% match',
  'Bạn có thể thêm hoặc bỏ địa điểm.': 'You can add or remove places.',
  'Cần khoảng': 'Need about',
  'điểm · Có': 'places ·',
  'ứng viên · SmartTravel gợi ý': 'candidates · SmartTravel suggests',
  'điểm trên bản đồ': 'places on map',
  'Xem tất cả (': 'View all (',
  'Yêu thích (': 'Favorites (',
  'Hình ảnh': 'Photos',
  'Tọa độ:': 'Coordinates:',
  'Xem địa điểm đã chọn (': 'View selected places (',
  'Bắt đầu chuyến đi — Ngày': 'Start trip — Day',
  'Hoàn thành Ngày': 'Complete Day',
};

function translateDurationViToEn(text: string): string {
  return text
    .replace(/(\d+)\s+giờ\s+(\d+)\s+phút/g, '$1 hr $2 min')
    .replace(/(\d+)\s+giờ/g, '$1 hr')
    .replace(/(\d+)\s+phút/g, '$1 min')
    .replace(/\(([+-]?\d+)p\)/g, '($1 min)');
}

export function translateClientViToEn(input: string): string {
  const normalized = input.replace(/\s+/g, ' ').trim();
  if (!normalized) return input;
  const exact = EXACT_VI_TO_EN[normalized];
  if (exact) return exact;

  let m: RegExpMatchArray | null;
  if ((m = normalized.match(/^Xin chào,\s*(.+?)\s*👋$/))) {
    return `Hello, ${m[1] === 'bạn' ? 'there' : m[1]} 👋`;
  }
  if ((m = normalized.match(/^(Thứ [2-7]|Chủ nhật)\s*\(hôm nay\)$/i))) {
    const dayEn = EXACT_VI_TO_EN[m[1]] ?? m[1];
    return `${dayEn} (today)`;
  }
  if ((m = normalized.match(/^Còn\s+(\d+)\s+ngày nữa$/))) {
    return `${m[1]} days left`;
  }
  if ((m = normalized.match(/^(\d+)\s+địa điểm từ hệ thống$/))) {
    return `${m[1]} places available`;
  }
  if ((m = normalized.match(/^\((\d+)\s+điểm đã lưu\)$/))) {
    return `(${m[1]} saved places)`;
  }
  if ((m = normalized.match(/^\((\d+)\s+đánh giá\)$/))) {
    return `(${m[1]} reviews)`;
  }
  if ((m = normalized.match(/^đến\s+(.+)$/))) {
    return `to ${translatePlaceNameViToEn(m[1])}`;
  }
  if ((m = normalized.match(/^(\d+)\s+sở thích$/))) {
    return `${m[1]} preferences`;
  }
  if ((m = normalized.match(/^(\d+)\s+điểm$/))) {
    return `${m[1]} places`;
  }
  if ((m = normalized.match(/^(\d+)\s+sắp tới$/))) {
    return `${m[1]} upcoming`;
  }
  if ((m = normalized.match(/^(\d+)\s+người$/))) {
    return `${m[1]} ${Number(m[1]) === 1 ? 'person' : 'people'}`;
  }
  if ((m = normalized.match(/^(\d+)\s+loại hình$/))) {
    return `${m[1]} categories`;
  }
  if ((m = normalized.match(/^(\d+)\s+đánh giá$/))) {
    return `${m[1]} reviews`;
  }
  if ((m = normalized.match(/^(\d+)\s+chưa đọc$/))) {
    return `${m[1]} unread`;
  }
  if ((m = normalized.match(/^Địa điểm tại\s+(.+)$/))) {
    const p = m[1].trim();
    return `Places in ${EXACT_VI_TO_EN[p] ?? translatePlaceNameViToEn(p)}`;
  }
  if ((m = normalized.match(/^Điểm đến tại\s+(.+)$/))) {
    const p = m[1].trim();
    return `Destinations in ${EXACT_VI_TO_EN[p] ?? translatePlaceNameViToEn(p)}`;
  }
  if ((m = normalized.match(/^Yêu thích tại\s+(.+)$/))) {
    const p = m[1].trim();
    return `Favorites in ${EXACT_VI_TO_EN[p] ?? translatePlaceNameViToEn(p)}`;
  }
  if ((m = normalized.match(/^Yêu thích của bạn tại\s+(.+)$/))) {
    const p = m[1].trim();
    return `Your favorites in ${EXACT_VI_TO_EN[p] ?? translatePlaceNameViToEn(p)}`;
  }
  if ((m = normalized.match(/^Đối tác tại\s+(.+)$/))) {
    const p = m[1].trim();
    return `Partners in ${EXACT_VI_TO_EN[p] ?? translatePlaceNameViToEn(p)}`;
  }
  if ((m = normalized.match(/^Địa điểm bạn đã thả tim tại\s+(.+?),\s*kèm % phù hợp\.?$/))) {
    const p = m[1].trim();
    return `Places you favorited in ${EXACT_VI_TO_EN[p] ?? translatePlaceNameViToEn(p)}, with match score.`;
  }
  if ((m = normalized.match(/^Tìm địa điểm tại\s+(.+)$/))) {
    const p = m[1].trim();
    return `Search places in ${EXACT_VI_TO_EN[p] ?? translatePlaceNameViToEn(p)}`;
  }
  if ((m = normalized.match(/^Tất cả\s+(.+)$/))) {
    const g = m[1].trim();
    return `All ${EXACT_VI_TO_EN[g] ?? translatePlaceNameViToEn(g)}`;
  }
  if ((m = normalized.match(/^(\d+)\s+chuyến đi$/))) {
    return `${m[1]} ${Number(m[1]) === 1 ? 'trip' : 'trips'}`;
  }
  if ((m = normalized.match(/^(\d+)\s+ngày$/))) {
    return `${m[1]} ${Number(m[1]) === 1 ? 'day' : 'days'}`;
  }
  if ((m = normalized.match(/^(\d+)\s+địa điểm$/))) {
    return `${m[1]} ${Number(m[1]) === 1 ? 'place' : 'places'}`;
  }
  if ((m = normalized.match(/^(\d+)\s+tỉnh\/thành(?:\s+phố)?$/))) {
    return `${m[1]} provinces/cities`;
  }
  if ((m = normalized.match(/^(\d+)\s+Ngày\s+(\d+)\s+Đêm$/))) {
    return `${m[1]}D${m[2]}N`;
  }
  if ((m = normalized.match(/^(\d+)\s+kết quả phù hợp trong\s+(\d+)\s+địa điểm đã tải$/))) {
    return `${m[1]} matching results out of ${m[2]} loaded places`;
  }
  if ((m = normalized.match(/^Xem\s+(\d+)\s+địa điểm đã chọn$/))) {
    return `View ${m[1]} selected ${Number(m[1]) === 1 ? 'place' : 'places'}`;
  }
  if ((m = normalized.match(/^Xem tất cả\s*\((\d+)\)$/))) {
    return `View all (${m[1]})`;
  }
  if ((m = normalized.match(/^Bắt đầu chuyến đi\s*[—–-]\s*Ngày\s+(\d+)$/))) {
    return `Start trip — Day ${m[1]}`;
  }
  if ((m = normalized.match(/^Tiếp tục ngày\s+(\d+)$/i))) {
    return `Continue Day ${m[1]}`;
  }
  if ((m = normalized.match(/^Đã hoàn thành ngày\s+(\d+)$/i))) {
    return `Completed Day ${m[1]}`;
  }
  if ((m = normalized.match(/^Thêm địa điểm vào Ngày\s+(\d+)$/i))) {
    return `Add place to Day ${m[1]}`;
  }
  if ((m = normalized.match(/^Thêm vào Ngày\s+(\d+)$/i))) {
    return `Add to Day ${m[1]}`;
  }
  if ((m = normalized.match(/^Tìm địa điểm tại\s+(.+)$/))) {
    return `Search places in ${EXACT_VI_TO_EN[m[1].trim()] ?? m[1]}`;
  }
  if ((m = normalized.match(/^Sang Ngày\s+(\d+)$/i))) {
    return `Go to Day ${m[1]}`;
  }
  if (
    (m = normalized.match(
      /^Tiến độ đã lưu thành công\.\s*Bạn có thể chuyển sang Ngày\s+(\d+)\s+ngay bây giờ\.$/,
    ))
  ) {
    return `Progress saved. You can move on to Day ${m[1]} now.`;
  }
  if ((m = normalized.match(/^Bắt đầu Ngày\s+(\d+)\s+sớm\?$/i))) {
    return `Start Day ${m[1]} early?`;
  }
  if (
    (m = normalized.match(
      /^Chuyến đi dự kiến khởi hành vào\s+(.+?)\.\s*Nếu bắt đầu ngay hôm nay\s*\((.+?)\),\s*toàn bộ lịch trình sẽ tự cập nhật sang\s+(.+?)\s*[–-]\s*(.+?)\s+để đồng bộ dự báo thời tiết\.$/,
    ))
  ) {
    return `This trip is scheduled to start on ${m[1]}. Starting today (${m[2]}) will automatically shift the entire itinerary to ${m[3]} – ${m[4]} to sync the weather forecast.`;
  }
  if (
    (m = normalized.match(
      /^Ngày\s+(\d+)\s+dự kiến vào\s+(.+?)\.\s*Bạn có chắc muốn bắt đầu sớm ngay hôm nay không\?$/,
    ))
  ) {
    return `Day ${m[1]} is scheduled for ${m[2]}. Are you sure you want to start it early today?`;
  }
  if ((m = normalized.match(/^Bạn cần hoàn thành Ngày\s+(\d+)\s+trước\.?$/))) {
    return `Please complete Day ${m[1]} first.`;
  }
  if ((m = normalized.match(/^Hãy hoàn thành Ngày\s+(\d+)\s+trước\.?$/))) {
    return `Please complete Day ${m[1]} first.`;
  }
  if (
    (m = normalized.match(/^Ngày\s+(\d+)\s+đang thực hiện\.\s*Hãy hoàn thành ngày đó trước\.?$/))
  ) {
    return `Day ${m[1]} is currently in progress. Please complete it first.`;
  }
  if ((m = normalized.match(/^Đang xem vị trí:\s*(.+?)\s*\(đi sau chặng hiện tại\)$/))) {
    return `Previewing location: ${translatePlaceNameViToEn(m[1])} (after current stop)`;
  }
  if ((m = normalized.match(/^Đang xem vị trí:\s*(.+)$/))) {
    return `Previewing location: ${translatePlaceNameViToEn(m[1])}`;
  }
  if ((m = normalized.match(/^Đang xem chặng hiện tại:\s*(.+)$/))) {
    return `Viewing current stop: ${translatePlaceNameViToEn(m[1])}`;
  }
  // Bản đồ Live & bản đồ ngoài Khám phá (các chuỗi động có số/tên địa điểm)
  if ((m = normalized.match(/^ĐANG DI CHUYỂN\s*·\s*NGÀY\s+(\d+)$/i))) {
    return `ON THE WAY · DAY ${m[1]}`;
  }
  if ((m = normalized.match(/^ĐÃ HOÀN THÀNH\s*·\s*NGÀY\s+(\d+)$/i))) {
    return `COMPLETED · DAY ${m[1]}`;
  }
  if ((m = normalized.match(/^CHƯA BẮT ĐẦU\s*·\s*NGÀY\s+(\d+)$/i))) {
    return `NOT STARTED · DAY ${m[1]}`;
  }
  if ((m = normalized.match(/^LỊCH TRÌNH\s*·\s*NGÀY\s+(\d+)$/i))) {
    return `ITINERARY · DAY ${m[1]}`;
  }
  if ((m = normalized.match(/^Đổi tuyến\s*\((\d+)\)$/))) {
    return `Routes (${m[1]})`;
  }
  if ((m = normalized.match(/^Sau\s+(.+)$/))) {
    return `In ${m[1]}`;
  }
  if ((m = normalized.match(/^Còn\s+(.+?)\s*·\s*(.+?)\s*·\s*thời gian dự kiến$/))) {
    return `${m[1]} left · ${translateDurationViToEn(m[2])} · estimated`;
  }
  if ((m = normalized.match(/^Còn\s+(.+)$/))) {
    return `${m[1]} left`;
  }
  if ((m = normalized.match(/^(.+?)\s*·\s*giờ dự kiến$/))) {
    return `${m[1]} · scheduled`;
  }
  if ((m = normalized.match(/^GPS đã bật\s*·\s*sai số khoảng\s+(\d+)\s*m$/))) {
    return `GPS active · accuracy ~${m[1]} m`;
  }
  if ((m = normalized.match(/^GPS chưa chính xác\s*·\s*sai số khoảng\s+(\d+)\s*m$/))) {
    return `Low GPS accuracy · ~${m[1]} m`;
  }
  if (
    (m = normalized.match(/^Đang tìm vị trí chính xác\s*\(hiện sai số khoảng\s+(\d+)\s*m\)\.{3}$/))
  ) {
    return `Acquiring accurate location (currently ~${m[1]} m)...`;
  }
  if ((m = normalized.match(/^(.+?)\s+Đang thử lại\.{3}$/))) {
    const prefix = EXACT_VI_TO_EN[m[1].trim()] ?? m[1].trim();
    return `${prefix} Retrying...`;
  }
  if ((m = normalized.match(/^Đã hoàn thành:\s*(.+)$/))) {
    return `Completed: ${translatePlaceNameViToEn(m[1])}`;
  }
  if ((m = normalized.match(/^Đã bỏ qua:\s*(.+)$/))) {
    return `Skipped: ${translatePlaceNameViToEn(m[1])}`;
  }
  if ((m = normalized.match(/^Đã tới\s+(.+?)\s*·\s*Tiếp tục đi$/))) {
    return `Arrived at ${translatePlaceNameViToEn(m[1])} · Continue`;
  }
  if ((m = normalized.match(/^Hoàn thành Ngày\s+(\d+)\?$/))) {
    return `Complete Day ${m[1]}?`;
  }
  if ((m = normalized.match(/^Đã hoàn thành Ngày\s+(\d+)$/))) {
    return `Completed Day ${m[1]}`;
  }
  if ((m = normalized.match(/^Đã bắt đầu Ngày\s+(\d+)\.\s*Đang lấy vị trí GPS\.{3}$/))) {
    return `Started Day ${m[1]}. Getting GPS location...`;
  }
  if ((m = normalized.match(/^Bỏ qua\s*[“"](.+?)[”"]\s*và chuyển tới địa điểm tiếp theo\?$/))) {
    return `Skip "${translatePlaceNameViToEn(m[1])}" and move to the next stop?`;
  }
  if ((m = normalized.match(/^(\d+)%\s+ngân sách$/))) {
    return `${m[1]}% of budget`;
  }
  if ((m = normalized.match(/^Có\s+(\d+)\s+địa điểm chưa có giá\.$/))) {
    return `${m[1]} ${Number(m[1]) === 1 ? 'place has' : 'places have'} no reference price.`;
  }
  if (
    (m = normalized.match(
      /^Đã chọn\s+(\d+)\s+địa điểm\s*[—–-]\s*thêm vào chuyến đi có sẵn hoặc tạo chuyến đi mới\.$/,
    ))
  ) {
    return `Selected ${m[1]} ${Number(m[1]) === 1 ? 'place' : 'places'} — add to an existing trip or create a new one.`;
  }
  if ((m = normalized.match(/^Xoá\s*[“"](.+?)[”"]\s*khỏi danh sách yêu thích\?$/))) {
    return `Remove "${translatePlaceNameViToEn(m[1])}" from favorites?`;
  }
  if ((m = normalized.match(/^Bạn có chắc muốn bỏ\s*[“"](.+?)[”"]\s*khỏi kế hoạch\?$/))) {
    return `Are you sure you want to remove "${translatePlaceNameViToEn(m[1])}" from the plan?`;
  }
  if ((m = normalized.match(/^Đã thêm\s+(\d+)\s+địa điểm vào chuyến đi\.$/))) {
    return `Added ${m[1]} ${Number(m[1]) === 1 ? 'place' : 'places'} to the trip.`;
  }
  if ((m = normalized.match(/^Đã thêm\s+(\d+)\/(\d+)\s+địa điểm phù hợp\.$/))) {
    return `Added ${m[1]}/${m[2]} matching places.`;
  }
  if ((m = normalized.match(/^Đã lưu kế hoạch\s*[“"](.+?)[”"]\.$/))) {
    return `Saved plan "${translatePlaceNameViToEn(m[1])}".`;
  }
  if ((m = normalized.match(/^Đã tạo chuyến đi và thêm\s+(\d+)\s+địa điểm yêu thích\.$/))) {
    return `Created trip and added ${m[1]} favorite ${Number(m[1]) === 1 ? 'place' : 'places'}.`;
  }
  if ((m = normalized.match(/^Xem chi tiết\s+(.+)$/))) {
    return `View details for ${translatePlaceNameViToEn(m[1])}`;
  }
  if ((m = normalized.match(/^Bỏ\s+(.+?)\s+khỏi kế hoạch$/))) {
    return `Remove ${translatePlaceNameViToEn(m[1])} from plan`;
  }
  if ((m = normalized.match(/^Đang dẫn đường tới cây xăng\s+(.+)$/))) {
    return `Navigating to gas station ${translatePlaceNameViToEn(m[1])}`;
  }
  if ((m = normalized.match(/^Quay lại tuyến đi\s+(.+)$/))) {
    return `Back to route to ${translatePlaceNameViToEn(m[1])}`;
  }
  if ((m = normalized.match(/^Về tuyến đi\s+(.+)$/))) {
    return `Back to route to ${translatePlaceNameViToEn(m[1])}`;
  }
  if ((m = normalized.match(/^Tuyến tới\s+(.+)$/))) {
    return `Route to ${translatePlaceNameViToEn(m[1])}`;
  }
  if ((m = normalized.match(/^Đi tới\s+(.+)$/))) {
    return `Head to ${translatePlaceNameViToEn(m[1])}`;
  }
  if ((m = normalized.match(/^Cách\s+(.+)$/))) {
    return `${m[1]} away`;
  }
  if ((m = normalized.match(/^(\d+)\s*\/\s*(\d+)\s+địa điểm$/))) {
    return `${m[1]}/${m[2]} places`;
  }
  if ((m = normalized.match(/^(\d+)\s+phút trước$/))) {
    return `${m[1]} min ago`;
  }
  if ((m = normalized.match(/^(\d+)\s+giờ trước$/))) {
    return `${m[1]} hr ago`;
  }
  if ((m = normalized.match(/^(\d+)\s+ngày trước$/))) {
    return `${m[1]}d ago`;
  }
  if (normalized === 'Vừa xong') {
    return 'Just now';
  }
  if ((m = normalized.match(/^Mã hết hạn sau\s+(.+)$/))) {
    return `Code expires in ${m[1]}`;
  }
  if ((m = normalized.match(/^Mật khẩu mới chưa đủ mạnh:\s*(.+?)\.?$/))) {
    return `New password is too weak: ${EXACT_VI_TO_EN[m[1].trim()] ?? m[1]}.`;
  }
  if ((m = normalized.match(/^Không tải được\s+(.+?):\s*(.+)$/))) {
    const thingMap: Record<string, string> = {
      'dữ liệu bộ lọc': 'filter options',
      'địa điểm': 'places',
      'danh sách yêu thích': 'favorites',
      'đánh giá': 'reviews',
      'sở thích đã lưu': 'saved preferences',
    };
    const thing = thingMap[m[1].trim()] ?? m[1].trim();
    return `Could not load ${thing}: ${m[2]}`;
  }
  if ((m = normalized.match(/^Đã thêm\s+(\d+)\s+địa điểm vào Ngày\s+(\d+)\s*[–-]\s*(.+?)\.?$/))) {
    const slot = EXACT_VI_TO_EN[m[3].trim()] ?? m[3].trim();
    return `Added ${m[1]} ${Number(m[1]) === 1 ? 'place' : 'places'} to Day ${m[2]} – ${slot}.`;
  }
  if ((m = normalized.match(/^Bạn đã chọn\s+(\d+)\s+địa điểm nhưng chưa lưu vào lịch trình\.$/))) {
    return `You selected ${m[1]} ${Number(m[1]) === 1 ? 'place' : 'places'} not yet saved to the itinerary.`;
  }
  if ((m = normalized.match(/^(.+?)\s*—\s*Ngày\s+(\d+)$/))) {
    return `${translatePlaceNameViToEn(m[1].trim())} — Day ${m[2]}`;
  }
  if ((m = normalized.match(/^Ngày tham quan:\s*(.+)$/))) {
    return `Visit date: ${m[1]}`;
  }
  if ((m = normalized.match(/^Chi phí dự kiến:\s*(.+)$/))) {
    return `Estimated cost: ${m[1]}`;
  }
  if ((m = normalized.match(/^Tiếp tục hành trình Ngày\s+(\d+)$/))) {
    return `Continue Day ${m[1]} journey`;
  }
  if (
    (m = normalized.match(
      /^Đã chuyển\s*[“"](.+?)[”"]\s*sang\s+(.+?)\.\s*Xem trong mục Đã kết thúc\.$/,
    ))
  ) {
    const status = EXACT_VI_TO_EN[m[2].trim()] ?? m[2].trim();
    return `Moved "${translatePlaceNameViToEn(m[1])}" to ${status}. View in Finished.`;
  }
  if ((m = normalized.match(/^Đã chuyển\s*[“"](.+?)[”"]\s*sang\s+(.+?)\.?$/))) {
    const status = EXACT_VI_TO_EN[m[2].trim()] ?? m[2].trim();
    return `Moved "${translatePlaceNameViToEn(m[1])}" to ${status}.`;
  }
  if ((m = normalized.match(/^Đã xóa kế hoạch\s*[“"](.+?)[”"]\.$/))) {
    return `Deleted plan "${translatePlaceNameViToEn(m[1])}".`;
  }
  if ((m = normalized.match(/^Thao tác với\s+(.+)$/))) {
    return `Actions for ${translatePlaceNameViToEn(m[1])}`;
  }
  if ((m = normalized.match(/^Địa điểm đã chọn của\s+(.+)$/))) {
    return `Selected places for ${translatePlaceNameViToEn(m[1])}`;
  }
  if ((m = normalized.match(/^Danh sách địa điểm cho\s+(.+)$/))) {
    return `Place list for ${translatePlaceNameViToEn(m[1])}`;
  }
  if ((m = normalized.match(/^Đã tạo chuyến đi và thêm\s+(\d+)\s+địa điểm yêu thích\.$/))) {
    return `Created trip and added ${m[1]} favorite ${Number(m[1]) === 1 ? 'place' : 'places'}.`;
  }
  if (
    (m = normalized.match(
      /^Đã tạo chuyến đi,\s*thêm được\s+(\d+)\/(\d+)\s+địa điểm yêu thích\s*\(phần còn lại khác tỉnh\/thành\)\.$/,
    ))
  ) {
    return `Created trip and added ${m[1]}/${m[2]} favorites (others were in a different province).`;
  }
  if (
    (m = normalized.match(
      /^Không địa điểm nào thuộc\s+(.+?)\s*\(điểm đến của\s*"(.+?)"\)\s*nên không thêm được\.\s*Hãy chọn chuyến đi khác hoặc địa điểm khác\.$/,
    ))
  ) {
    return `No selected places belong to ${translatePlaceNameViToEn(m[1])} (destination of "${translatePlaceNameViToEn(m[2])}"), so none could be added. Choose another trip or other places.`;
  }
  if ((m = normalized.match(/^Đã bỏ qua\s+(\d+)\s+địa điểm không thuộc\s+(.+?):\s*(.+?)\.?$/))) {
    return `Skipped ${m[1]} ${Number(m[1]) === 1 ? 'place' : 'places'} outside ${translatePlaceNameViToEn(m[2])}: ${m[3]}.`;
  }
  if ((m = normalized.match(/^(\d+(?:\.\d+)?)\/5\s*·\s*(\d+)\s+đánh giá$/))) {
    return `${m[1]}/5 · ${m[2]} reviews`;
  }
  if ((m = normalized.match(/^(.+?)\s*·\s*Xếp hạng\s*#(\d+)$/))) {
    const lbl = EXACT_VI_TO_EN[m[1].trim()] ?? m[1].trim();
    return `${lbl} · Rank #${m[2]}`;
  }
  if ((m = normalized.match(/^Địa điểm đã chọn\s*#(\d+)$/))) {
    return `Selected place #${m[1]}`;
  }
  if ((m = normalized.match(/^Bỏ chọn\s+(.+)$/))) {
    return `Deselect ${translatePlaceNameViToEn(m[1])}`;
  }
  if ((m = normalized.match(/^Chọn\s+(.+)$/))) {
    return `Select ${translatePlaceNameViToEn(m[1])}`;
  }
  if ((m = normalized.match(/^(.+?)\s*•\s*(\d+)\s+ngày\s*•\s*(\d+)\s+người$/))) {
    const left = translateClientViToEn(m[1].trim());
    return `${left} • ${m[2]} ${Number(m[2]) === 1 ? 'day' : 'days'} • ${m[3]} ${Number(m[3]) === 1 ? 'person' : 'people'}`;
  }
  if ((m = normalized.match(/^(\d+(?:\.\d+)?)\s+trên\s+5\s+sao$/))) {
    return `${m[1]} out of 5 stars`;
  }
  if ((m = normalized.match(/^(.+?)\s*·\s*Kế hoạch\s*#(\d+)$/))) {
    return `${translatePlaceNameViToEn(m[1].trim())} · Plan #${m[2]}`;
  }
  if ((m = normalized.match(/^(\d+)\/(\d+)\s+ảnh$/))) {
    return `${m[1]}/${m[2]} photos`;
  }
  if ((m = normalized.match(/^Phóng to ảnh đánh giá\s+(\d+)$/))) {
    return `Zoom review photo ${m[1]}`;
  }
  if ((m = normalized.match(/^Phóng to ảnh\s+(\d+)$/))) {
    return `Zoom photo ${m[1]}`;
  }
  if ((m = normalized.match(/^Xem ảnh\s+(\d+)$/))) {
    return `View photo ${m[1]}`;
  }
  if ((m = normalized.match(/^Ảnh\s+(\d+)\s+của\s+(.+)$/))) {
    return `Photo ${m[1]} of ${translatePlaceNameViToEn(m[2])}`;
  }
  if ((m = normalized.match(/^(.+?)\s*-\s*ảnh\s+(\d+)$/))) {
    return `${translatePlaceNameViToEn(m[1])} - photo ${m[2]}`;
  }
  if ((m = normalized.match(/^Xem các địa điểm tại\s+(.+)$/))) {
    return `View places in ${translatePlaceNameViToEn(m[1])}`;
  }
  if ((m = normalized.match(/^Loại hình đại diện\s*·\s*Xem các địa điểm\s+(.+)$/))) {
    const cat = EXACT_VI_TO_EN[m[1].trim()] ?? translatePlaceNameViToEn(m[1].trim());
    return `Primary category · View ${cat} places`;
  }
  if ((m = normalized.match(/^Xem các địa điểm\s+(.+)$/))) {
    const cat = EXACT_VI_TO_EN[m[1].trim()] ?? translatePlaceNameViToEn(m[1].trim());
    return `View ${cat} places`;
  }
  if ((m = normalized.match(/^Từ\s+(.+)$/))) {
    return `From ${EXACT_VI_TO_EN[m[1].trim()] ?? m[1]}`;
  }
  if ((m = normalized.match(/^(.+?)\s*\(ghé tạm\)$/))) {
    return `${translatePlaceNameViToEn(m[1])} (detour stop)`;
  }
  if ((m = normalized.match(/^Bản đồ Goong\s*-\s*(.+)$/))) {
    return `Goong Map - ${translatePlaceNameViToEn(m[1])}`;
  }
  if ((m = normalized.match(/^Bạn đã tới cây xăng\s+(.+)$/))) {
    return `Arrived at gas station ${translatePlaceNameViToEn(m[1])}`;
  }
  if ((m = normalized.match(/^Bạn đã đến\s+(.+)$/))) {
    return `You arrived at ${translatePlaceNameViToEn(m[1])}`;
  }
  if ((m = normalized.match(/^Đi thẳng tới\s+(.+)$/))) {
    return `Go straight to ${translatePlaceNameViToEn(m[1])}`;
  }
  if ((m = normalized.match(/^Tiếp tục đi tới\s+(.+?)\.\s*(.+)$/))) {
    return `Continue to ${translatePlaceNameViToEn(m[1])}. ${m[2]}`;
  }
  if (
    (m = normalized.match(
      /^Trình duyệt báo bạn đang ở \((.+?)\),\s*ngoài Việt Nam\.\s*Có thể do VPN,\s*giả lập vị trí hoặc định vị theo IP\.\s*Hệ thống vẫn đang tiếp tục dò lại GPS\.$/,
    ))
  ) {
    return `Your browser reports location (${m[1]}), outside Vietnam (possibly due to VPN, mock location, or IP positioning). Still scanning for GPS.`;
  }
  if (
    (m = normalized.match(
      /^GPS chưa chính xác \(sai số khoảng (\d+) m\) nên đường đi có thể lệch\.\s*Ra chỗ thoáng hoặc dùng điện thoại để có GPS tốt hơn\.$/,
    ))
  ) {
    return `Low GPS accuracy (~${m[1]} m), so the route may drift. Move to an open area or use a mobile device for better GPS.`;
  }
  if ((m = normalized.match(/^Hành trình\s+(.+)$/))) {
    return `${translatePlaceNameViToEn(m[1])} Itinerary`;
  }
  if ((m = normalized.match(/^Thông báo,\s*(\d+)\s+chưa đọc$/))) {
    return `Notifications, ${m[1]} unread`;
  }
  if ((m = normalized.match(/^Lọc\s+(.+)$/))) {
    const inner = EXACT_VI_TO_EN[m[1].trim()] ?? m[1].trim();
    return `Filter ${inner}`;
  }
  if ((m = normalized.match(/^Phân trang\s+(.+)$/))) {
    const inner = EXACT_VI_TO_EN[m[1].trim()] ?? m[1].trim();
    return `Pagination ${inner}`;
  }
  if ((m = normalized.match(/^Trang trước:\s*(.+)$/))) {
    const inner = EXACT_VI_TO_EN[m[1].trim()] ?? m[1].trim();
    return `Previous page: ${inner}`;
  }
  if ((m = normalized.match(/^Số thứ\s+(\d+)$/))) {
    return `Digit ${m[1]}`;
  }
  if (
    normalized.length <= 35 &&
    !/[.?!;,\n]/.test(normalized) &&
    /^(?:(?:khoảng|tầm|~)\s*)?[\d\s\-–~+()·]*(?:\d+\s+(?:giờ|phút)|\([+-]?\d+p\))[\d\s\-–~+()·]*(?:\d+\s+(?:giờ|phút)|\([+-]?\d+p\))?$/i.test(
      normalized,
    )
  ) {
    return translateDurationViToEn(normalized);
  }
  if (/^Giá trung bình một bữa ăn\s*[–-]\s*giá tham khảo$/i.test(normalized)) {
    return 'Average meal price – reference price';
  }
  if (/^Giá phòng mỗi đêm\s*[–-]\s*giá tham khảo$/i.test(normalized)) {
    return 'Room rate per night – reference price';
  }
  if (/^Giá vé vào cổng\s*[–-]\s*giá tham khảo$/i.test(normalized)) {
    return 'Entrance ticket – reference price';
  }
  if (/^Giá đồ uống trung bình\s*[–-]\s*giá tham khảo$/i.test(normalized)) {
    return 'Average drink price – reference price';
  }
  if ((m = normalized.match(/^Dự báo thời tiết\s+(\d+)\s+ngày$/))) {
    return `${m[1]}-day weather forecast`;
  }
  if ((m = normalized.match(/^Tuyến\s+(\d+)$/))) {
    return `Route ${m[1]}`;
  }
  if ((m = normalized.match(/^Du lịch\s+(.+?)\s+(\d+)\s+ngày$/i))) {
    return `${translatePlaceNameViToEn(m[1])} ${m[2]}-day trip`;
  }
  if ((m = normalized.match(/^Ngày\s+(\d+)\s*·\s*(.+)$/))) {
    const right = EXACT_VI_TO_EN[m[2].trim()] ?? translatePlaceNameViToEn(m[2].trim());
    return `Day ${m[1]} · ${right}`;
  }
  if ((m = normalized.match(/^Ngày\s+(\d+)$/))) {
    return `Day ${m[1]}`;
  }
  if ((m = normalized.match(/^(.+?)\s*·\s*(\d+)\s+ngày$/))) {
    return `${translatePlaceNameViToEn(m[1])} · ${m[2]} ${Number(m[2]) === 1 ? 'day' : 'days'}`;
  }
  if ((m = normalized.match(/^\+\s*(.+)$/))) {
    const inner = EXACT_VI_TO_EN[m[1].trim()];
    if (inner) return `+ ${inner}`;
  }
  if ((m = normalized.match(/^Khu vực trung tâm,\s*(.+)$/i))) {
    return `Central area, ${translatePlaceNameViToEn(m[1].trim())}`;
  }
  if ((m = normalized.match(/^Trung tâm thành phố,\s*(.+)$/i))) {
    return `City center, ${translatePlaceNameViToEn(m[1].trim())}`;
  }
  // Chuỗi ghép dạng "Khách sạn · Hà Nội" → dịch cả phần trái và phần phải (tỉnh/thành)
  if ((m = normalized.match(/^([^·]+?)\s*·\s*(.+)$/))) {
    const rawLeft = m[1].trim();
    const rawRight = m[2].trim();
    const left = EXACT_VI_TO_EN[rawLeft] ?? translatePlaceNameViToEn(rawLeft);
    const right = EXACT_VI_TO_EN[rawRight] ?? translatePlaceNameViToEn(rawRight);
    if (left !== rawLeft || right !== rawRight) return `${left} · ${right}`;
  }
  // Chuẩn hóa tên địa điểm / tên riêng ngắn; câu văn, mô tả & nhận xét trả về nguyên để autoTranslate dịch
  return tryTranslatePlaceNameViToEn(input) ?? input;
}
