export interface StaticJournalArticle {
  id: string;
  category: string;
  title: string;
  excerpt: string;
  readTimeMinutes: number;
  sourceName: string;
  coverImage: string;
  coverAlt: string;
  externalUrl: string;
}

export const STATIC_JOURNAL_ARTICLES: StaticJournalArticle[] = [
  {
    id: 'jrn_01',
    category: 'Liệu pháp Spa & Da lông',
    title: 'Chăm sóc da lông & thể trạng khỏe mạnh cho mèo đô thị',
    excerpt:
      'Lời khuyên từ chuyên gia về chế độ chăm sóc da lông, dinh dưỡng cân bằng và phòng ngừa stress cho mèo nuôi trong nhà.',
    readTimeMinutes: 4,
    sourceName: 'Royal Canin Việt Nam',
    coverImage: '/images/journal-editorial.webp',
    coverAlt: 'Chăm sóc lông và dinh dưỡng cho mèo trong ánh nắng sáng tại PetCare',
    externalUrl: 'https://www.royalcanin.com/vn/cats/health-and-wellbeing',
  },
  {
    id: 'jrn_02',
    category: 'Y khoa Thú y',
    title: 'Cẩm nang chăm sóc sức khỏe, thể trạng & phòng bệnh cho chó',
    excerpt:
      'Hướng dẫn khoa học về theo dõi cân nặng, lịch khám định kỳ và chế độ vận động hợp lý theo từng giai đoạn phát triển của cún.',
    readTimeMinutes: 5,
    sourceName: 'Royal Canin Việt Nam',
    coverImage: '/images/srv-puppy-care.webp',
    coverAlt: 'Bác sĩ thú y kiểm tra sức khỏe cho cún con tại phòng khám PetCare',
    externalUrl: 'https://www.royalcanin.com/vn/dogs/health-and-wellbeing',
  },
  {
    id: 'jrn_03',
    category: 'Dinh dưỡng khoa học',
    title: 'Phương pháp dinh dưỡng chuẩn y khoa theo từng giống & độ tuổi',
    excerpt:
      'Khám phá cách các chuyên gia thú y xây dựng công thức dinh dưỡng chính xác dựa trên nhu cầu sinh học thực tế của từng loài.',
    readTimeMinutes: 4,
    sourceName: 'Royal Canin Việt Nam',
    coverImage: '/images/banner-shop-hero.webp',
    coverAlt: 'Thức ăn hạt và phụ kiện thú cưng chọn lọc tại PetCare',
    externalUrl: 'https://www.royalcanin.com/vn/about-us/our-nutritional-approach',
  },
];
