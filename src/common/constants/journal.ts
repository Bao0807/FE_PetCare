import { BRAND_NAME } from './brand';
import { ROUTES } from './routes';

export interface JournalSection {
  heading: string;
  paragraphs: string[];
  bullets?: string[];
}

export interface JournalRelatedLink {
  label: string;
  href: string;
  description: string;
}

export interface StaticJournalArticle {
  id: string;
  slug: string;
  category: string;
  title: string;
  metaDescription: string;
  excerpt: string;
  readTimeMinutes: number;
  publishedAt: string;
  updatedAt: string;
  authorName: string;
  sourceName: string;
  keywords: string[];
  coverImage: string;
  coverAlt: string;
  sections: JournalSection[];
  relatedLinks: JournalRelatedLink[];
}

export const STATIC_JOURNAL_ARTICLES: StaticJournalArticle[] = [
  {
    id: 'jrn_01',
    slug: 'cham-soc-da-long-va-tam-meo-khong-stress',
    category: 'Liệu pháp Spa & Da lông',
    title: 'Cách tắm và chăm sóc da lông cho mèo đô thị không bị stress',
    metaDescription:
      'Hướng dẫn chi tiết cách tắm mèo tại nhà và chăm sóc da lông giảm rụng, tránh stress chuẩn thú y từ Beokie PetCare.',
    excerpt:
      'Mèo sống trong căn hộ đô thị rất dễ căng thẳng khi tiếp xúc với nước và tiếng máy sấy lớn. Nắm vững quy trình chải lông, chọn sữa tắm pH phù hợp và kỹ thuật spa êm dịu giúp bé luôn thoải mái.',
    readTimeMinutes: 5,
    publishedAt: '2026-11-15',
    updatedAt: '2026-12-20',
    authorName: `Đội ngũ Chuyên môn ${BRAND_NAME}`,
    sourceName: BRAND_NAME,
    keywords: [
      'cách tắm cho mèo không bị stress',
      'chăm sóc da lông mèo đô thị',
      'spa tắm mèo Beokie PetCare',
    ],
    coverImage: '/images/journal-editorial.webp',
    coverAlt: 'Chăm sóc lông và dinh dưỡng cho mèo trong ánh nắng sáng tại Beokie PetCare',
    sections: [
      {
        heading: 'Vì sao mèo nuôi trong nhà dễ stress khi tắm?',
        paragraphs: [
          'Khác với chó, phần lớn mèo rất nhạy cảm với tiếng nước xả mạnh, mùi hương liệu nồng và việc bị giữ chặt đột ngột trong không gian lạ. Nếu trải nghiệm tắm đầu tiên quá gấp gáp, mèo sẽ hình thành phản xạ sợ nước kéo dài.',
          'Ngoài ra, môi trường máy lạnh và ít vận động ở chung cư dễ làm da mèo khô nhẹ, tăng rụng lông và hình thành búi lông (hairball) nếu không được chải gỡ định kỳ.',
        ],
      },
      {
        heading: '4 bước chuẩn bị trước khi tắm giúp mèo hợp tác hơn',
        paragraphs: [
          'Sự chuẩn bị yên tĩnh quyết định hơn 70% thành công của một buổi vệ sinh da lông cho mèo.',
        ],
        bullets: [
          'Cắt gọn đầu móng trước 15 phút và chải gỡ lông rối bằng lược chuyên dụng để lông không bết chặt khi gặp nước.',
          'Pha nước ấm khoảng 37–38°C sẵn trong chậu thay vì xả vòi hoa sen trực tiếp vào mặt hoặc tai mèo.',
          'Sử dụng sữa tắm trung tính (pH khoảng 6.5–7.2) dành riêng cho mèo, không dùng dầu gội của người gây kích ứng da.',
          'Chuẩn bị khăn thấm siêu mềm và máy sấy độ ồn thấp; giữ phòng kín gió trong suốt quá trình làm khô.',
        ],
      },
      {
        heading: 'Khi nào nên đưa mèo đi Spa chuyên nghiệp?',
        paragraphs: [
          'Với mèo lông dài (Anh lông dài, Ba Tư, Ragdoll) hoặc mèo dễ hoảng loạn khi sấy, bạn nên đặt lịch spa định kỳ 3–4 tuần/lần tại cơ sở có phòng riêng tách biệt chó và mèo.',
          `Tại ${BRAND_NAME}, khách hàng có thể đặt trước khung giờ trống thực tế và check-in QR ngay tại quầy để bé không phải chờ đợi trong lồng quá lâu.`,
        ],
      },
    ],
    relatedLinks: [
      {
        label: 'Xem dịch vụ Spa & Cắt tỉa lông tại Beokie PetCare',
        href: ROUTES.SERVICES,
        description: 'So sánh thời lượng, bảng giá minh bạch và chọn gói phù hợp cho mèo.',
      },
      {
        label: 'Đặt lịch Spa khung giờ trống ngay',
        href: ROUTES.BOOKING,
        description: 'Giữ chỗ tức thì theo chi nhánh gần bạn kèm vé QR check-in nhanh.',
      },
      {
        label: 'Chọn sữa tắm & lược chải lông chính hãng',
        href: ROUTES.PRODUCTS,
        description: 'Ưu đãi giảm thêm 10% khi mua kèm lịch hẹn nhận trực tiếp tại quầy.',
      },
    ],
  },
  {
    id: 'jrn_02',
    slug: 'lich-kham-thu-y-va-tiem-phong-cho-con',
    category: 'Y khoa Thú y',
    title: 'Lịch khám thú y định kỳ & tiêm phòng chuẩn cho chó con năm đầu',
    metaDescription:
      'Tổng hợp lịch tiêm vaccine 5 bệnh, 7 bệnh, tiêm dại, tẩy giun và khám tổng quát cho chó con dưới 1 tuổi theo khuyến nghị Beokie PetCare.',
    excerpt:
      'Năm đầu đời là giai đoạn hệ miễn dịch của cún con hoàn thiện. Ghi nhớ đúng mốc tẩy giun, tiêm vaccine và theo dõi cân nặng giúp phòng ngừa hiệu quả các bệnh truyền nhiễm nguy hiểm.',
    readTimeMinutes: 6,
    publishedAt: '2026-11-22',
    updatedAt: '2026-12-22',
    authorName: `Bác sĩ Thú y ${BRAND_NAME}`,
    sourceName: BRAND_NAME,
    keywords: [
      'lịch tiêm phòng cho chó con',
      'khám thú y tổng quát chó con',
      'Beokie PetCare phòng khám thú y',
    ],
    coverImage: '/images/srv-puppy-care.webp',
    coverAlt: 'Bác sĩ thú y kiểm tra sức khỏe cho cún con tại phòng khám Beokie PetCare',
    sections: [
      {
        heading: 'Các mốc tiêm phòng và tẩy giun không thể bỏ qua',
        paragraphs: [
          'Trước mỗi mũi tiêm vaccine, bác sĩ cần kiểm tra thân nhiệt, nhịp thở, niêm mạc và thể trạng tổng thể để đảm bảo cún đủ sức khỏe tạo kháng thể tốt nhất.',
        ],
        bullets: [
          '4–6 tuần tuổi: Tẩy giun đợt đầu tiên, kiểm tra ký sinh trùng đường ruột và tư vấn chế độ ăn cai sữa.',
          '6–8 tuần tuổi: Tiêm mũi 1 vaccine phòng 5 bệnh hoặc 7 bệnh phổ biến (Care, Parvo, Viêm gan truyền nhiễm...).',
          '9–11 tuần tuổi: Nhắc lại mũi 2 vaccine tổng hợp và kiểm tra tăng trưởng cân nặng.',
          '12–16 tuần tuổi: Hoàn tất mũi 3 vaccine tổng hợp và tiêm phòng bệnh Dại theo quy định thú y.',
        ],
      },
      {
        heading: 'Dấu hiệu cần đưa thú cưng đi khám sớm hơn lịch hẹn',
        paragraphs: [
          'Ngoài lịch khám định kỳ 6 tháng/lần khi trưởng thành, chủ nuôi cần theo dõi thói quen ăn uống và vận động hằng ngày của bé.',
        ],
        bullets: [
          'Bỏ ăn trên 24 giờ, nôn ói liên tục hoặc tiêu chảy kéo dài.',
          'Lờ đờ, sốt cao, mũi khô nứt hoặc thở gấp bất thường khi nghỉ ngơi.',
          'Gãi tai liên tục, rụng lông thành mảng đỏ hoặc sụt cân nhanh không rõ nguyên nhân.',
        ],
      },
      {
        heading: 'Lưu trữ sổ sức khỏe và đặt lịch khám không phải chờ đợi',
        paragraphs: [
          `Với hệ thống hồ sơ thú cưng trực tuyến trên ${BRAND_NAME}, bạn có thể theo dõi lịch hẹn đã đặt, nhận thông báo nhắc lịch tái khám và check-in mã QR trực tiếp tại chi nhánh gần nhất.`,
        ],
      },
    ],
    relatedLinks: [
      {
        label: 'Đặt lịch Khám tổng quát & Tiêm phòng',
        href: ROUTES.BOOKING,
        description: 'Chọn bác sĩ, khung giờ trống thực tế và nhận vé QR check-in.',
      },
      {
        label: 'Tìm chi nhánh phòng khám Beokie gần bạn',
        href: ROUTES.BRANCHES,
        description: 'Xem địa chỉ, giờ mở cửa 08:00–21:00 và chỉ đường nhanh.',
      },
    ],
  },
  {
    id: 'jrn_03',
    slug: 'chon-hat-dinh-duong-cho-meo-trong-nha',
    category: 'Dinh dưỡng khoa học',
    title: 'Kinh nghiệm chọn hạt dinh dưỡng chuẩn y khoa cho mèo nuôi trong nhà',
    metaDescription:
      'Cách đọc bảng thành phần, tỷ lệ đạm, kiểm soát cân nặng và tiêu búi lông khi chọn thức ăn hạt cho mèo nuôi trong nhà tại Beokie PetCare.',
    excerpt:
      'Mèo sống trong nhà ít vận động hơn mèo ngoài trời đến 40%. Hiểu đúng nhu cầu năng lượng, chất xơ tiêu búi lông và khoáng chất cân bằng giúp phòng ngừa sỏi tiết niệu và béo phì.',
    readTimeMinutes: 5,
    publishedAt: '2026-12-01',
    updatedAt: '2026-12-26',
    authorName: `Chuyên gia Dinh dưỡng ${BRAND_NAME}`,
    sourceName: BRAND_NAME,
    keywords: [
      'chọn hạt dinh dưỡng cho mèo trong nhà',
      'thức ăn hạt mèo chính hãng',
      'dinh dưỡng thú cưng Beokie PetCare',
    ],
    coverImage: '/images/banner-shop-hero.webp',
    coverAlt: 'Thức ăn hạt và phụ kiện thú cưng chọn lọc tại Beokie PetCare',
    sections: [
      {
        heading: '3 tiêu chí vàng khi đọc bảng thành phần thức ăn hạt',
        paragraphs: [
          'Không phải loại hạt nào đắt nhất cũng phù hợp với mọi giống mèo. Điều quan trọng là sự tương thích với độ tuổi, tình trạng triệt sản và mức độ vận động thực tế.',
        ],
        bullets: [
          'Nguồn đạm động vật rõ ràng đứng đầu bảng thành phần kèm axit amin thiết yếu Taurine bảo vệ tim mạch và thị lực.',
          'Chất xơ tự nhiên (như vỏ hạt mã đề, bột củ cải đường) hỗ trợ đào thải búi lông nhẹ nhàng qua đường tiêu hóa.',
          'Hàm lượng khoáng chất Magie, Phốt pho được kiểm soát chặt để giảm nguy cơ kết tinh sỏi đường tiết niệu ở mèo uống ít nước.',
        ],
      },
      {
        heading: 'Kết hợp hạt khô và thức ăn ướt (Pate) đúng tỷ lệ',
        paragraphs: [
          'Mèo có tập tính uống ít nước hơn nhu cầu sinh học. Áp dụng phương pháp Mixed Feeding — kết hợp 70% hạt khô giúp làm sạch răng và 30% pate giàu độ ẩm — giúp tăng lượng nước nạp vào tự nhiên và kích thích vị giác.',
          'Khi đổi sang dòng hạt mới, luôn trộn chuyển tiếp dần trong 7 ngày (25% → 50% → 75% → 100%) để tránh rối loạn tiêu hóa.',
        ],
      },
    ],
    relatedLinks: [
      {
        label: 'Khám phá danh mục Thức ăn & Pate chính hãng',
        href: ROUTES.PRODUCTS,
        description: '100% hàng chính hãng, hạn sử dụng mới nhất và đánh giá từ khách đã mua.',
      },
      {
        label: 'Xem gói Combo Spa + Thức ăn tiết kiệm',
        href: ROUTES.CAMPAIGN_COMBO,
        description: 'Mua kèm thức ăn khi đặt lịch Spa để tiết kiệm hơn và miễn phí giao nhận tại quầy.',
      },
    ],
  },
  {
    id: 'jrn_04',
    slug: 'quy-trinh-spa-cat-tia-long-cho-meo-check-in-qr',
    category: 'Trải nghiệm O2O',
    title: 'Quy trình Spa cắt tỉa lông chó mèo không chờ đợi với Check-in QR tại Beokie',
    metaDescription:
      'Tìm hiểu trải nghiệm đặt lịch Spa thú cưng theo khung giờ thực tế, check-in mã QR 1 chạm và nhận phụ kiện tại quầy ở hệ thống Beokie PetCare.',
    excerpt:
      'Mô hình O2O tại Beokie PetCare kết nối mượt mà từ bước đặt khung giờ trực tuyến đến lúc quét mã QR check-in tại quầy, giúp giảm tối đa thời gian chờ đợi của cả chủ nuôi và thú cưng.',
    readTimeMinutes: 4,
    publishedAt: '2026-12-10',
    updatedAt: '2026-12-28',
    authorName: `Ban Biên tập ${BRAND_NAME}`,
    sourceName: BRAND_NAME,
    keywords: [
      'Beokie PetCare',
      'đặt lịch spa thú cưng check-in QR',
      'spa cắt tỉa lông chó mèo Thủ Đức',
    ],
    coverImage: '/images/srv-grooming-korean.webp',
    coverAlt: 'Gói cắt tỉa lông phong cách Hàn Quốc chuyên nghiệp tại Beokie PetCare',
    sections: [
      {
        heading: 'Tại sao giữ chỗ khung giờ thực tế lại quan trọng?',
        paragraphs: [
          'Tại nhiều tiệm thú cưng truyền thống, khách đến vào cuối tuần thường phải chờ 1–2 giờ hoặc để bé nằm lồng lâu gây căng thẳng. Hệ thống đặt lịch của Beokie PetCare hiển thị số slot trống theo thời gian thực tại từng chi nhánh.',
          'Ngay khi thanh toán hoặc xác nhận đặt lịch, khung giờ của bạn được giữ chỗ an toàn, tránh trùng lặp lịch và đảm bảo kỹ thuật viên sẵn sàng tiếp đón đúng giờ.',
        ],
      },
      {
        heading: 'Trải nghiệm 3 bước O2O chuẩn tại chi nhánh Beokie',
        paragraphs: [
          'Toàn bộ hành trình được số hóa gọn gàng nhưng vẫn giữ sự chăm sóc tận tâm trực tiếp.',
        ],
        bullets: [
          'Bước 1 — Đặt lịch online: Chọn dịch vụ Spa/Thú y, chi nhánh gần nhất (Quận 1, Phú Nhuận, Thủ Đức, Cầu Giấy) và giờ trống phù hợp.',
          'Bước 2 — Nhận vé QR tự động: Vé QR được gửi ngay trong tài khoản và email xác nhận; đến quầy chỉ cần đưa mã để nhân viên quét check-in trong 3 giây.',
          'Bước 3 — Mua kèm sản phẩm tại quầy: Đặt trước thức ăn, cát vệ sinh hay sữa tắm cùng lịch hẹn để hưởng ưu đãi mua kèm giảm thêm 10% và nhận ngay khi đón bé về.',
        ],
      },
    ],
    relatedLinks: [
      {
        label: 'Đặt lịch Spa & Check-in QR ngay',
        href: ROUTES.BOOKING,
        description: 'Kiểm tra khung giờ còn trống hôm nay tại 4 chi nhánh Beokie.',
      },
      {
        label: 'Xem hệ thống 4 chi nhánh Beokie PetCare',
        href: ROUTES.BRANCHES,
        description: 'TP. Thủ Đức, Quận 1, Phú Nhuận (TP.HCM) và Cầu Giấy (Hà Nội).',
      },
    ],
  },
  {
    id: 'jrn_05',
    slug: 'tiet-kiem-chi-phi-voi-combo-spa-va-thuc-an-o2o',
    category: 'Mẹo tiết kiệm',
    title: 'Bí quyết tối ưu chi phí nuôi thú cưng với Combo Spa & Phụ kiện O2O',
    metaDescription:
      'Cách kết hợp lịch Spa định kỳ cùng thức ăn, cát vệ sinh và voucher tích lũy tại Beokie PetCare để tiết kiệm 15–20% chi phí mỗi tháng.',
    excerpt:
      'Chăm sóc thú cưng bài bản không nhất thiết phải tốn kém nếu bạn lên lịch định kỳ hợp lý và tận dụng ưu đãi mua kèm tại quầy cùng gói Combo tiết kiệm của Beokie PetCare.',
    readTimeMinutes: 4,
    publishedAt: '2026-12-18',
    updatedAt: '2026-12-30',
    authorName: `Đội ngũ Tư vấn ${BRAND_NAME}`,
    sourceName: BRAND_NAME,
    keywords: [
      'combo spa thú cưng tiết kiệm',
      'ưu đãi mua kèm thức ăn thú cưng',
      'Beokie PetCare combo',
    ],
    coverImage: '/images/banner-combo-hero.webp',
    coverAlt: 'Gói Combo Spa và thức ăn thú cưng tiết kiệm tại Beokie PetCare',
    sections: [
      {
        heading: 'Gộp nhu cầu mua sắm định kỳ vào mỗi lần đưa bé đi Spa',
        paragraphs: [
          'Hầu hết chủ nuôi đều có 2 khoản chi lặp lại mỗi tháng: dịch vụ tắm vệ sinh/cắt móng và nhu yếu phẩm (hạt, pate, cát mèo). Khi đặt lẻ nhiều nơi, bạn vừa tốn phí vận chuyển vừa khó kiểm soát hạn sử dụng.',
          `Tại ${BRAND_NAME}, khi đặt dịch vụ kèm sản phẩm hoặc chọn gói Combo dựng sẵn, bạn được miễn phí nhận hàng tại quầy và nhận ưu đãi giảm giá trực tiếp trên đơn hàng.`,
        ],
      },
      {
        heading: '3 mẹo tối ưu ngân sách chăm sóc thú cưng mỗi tháng',
        paragraphs: [
          'Áp dụng đều đặn giúp bạn vừa tiết kiệm chi phí vừa bảo vệ sức khỏe lâu dài cho thú cưng:',
        ],
        bullets: [
          'Ưu tiên các gói Combo Dịch vụ + Dinh dưỡng được thiết kế đồng bộ theo giống chó hoặc mèo.',
          'Theo dõi mục Khuyến mãi Flash Sale và áp dụng mã voucher hợp lệ ở bước giỏ hàng.',
          'Khám định kỳ & tẩy giun đúng lịch giúp phòng tránh chi phí điều trị bệnh nặng về sau.',
        ],
      },
    ],
    relatedLinks: [
      {
        label: 'Săn gói Combo Spa & Sản phẩm tiết kiệm',
        href: ROUTES.CAMPAIGN_COMBO,
        description: 'Tổng hợp các gói Combo ưu đãi và mã giảm giá đang mở tại Beokie.',
      },
      {
        label: 'Xem sản phẩm Flash Sale & Bán chạy',
        href: ROUTES.PRODUCTS,
        description: 'Lọc theo chó/mèo, thương hiệu và mức giá phù hợp.',
      },
    ],
  },
];

export function getJournalArticleBySlug(slug: string): StaticJournalArticle | undefined {
  return STATIC_JOURNAL_ARTICLES.find((a) => a.slug === slug);
}
