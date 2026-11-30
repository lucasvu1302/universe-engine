import type { CosmicEventData } from '@/simulation/core/types';

export const COSMIC_EVENTS: CosmicEventData[] = [
  {
    id: "cosmic-big-bang",
    type: "BIG_BANG",
    timeGyrAgo: 13.8,
    title: "Vụ Nổ Lớn (The Big Bang)",
    titleEn: "The Big Bang",
    subtitle: "Khởi Sinh Của Không Gian, Thời Gian & Vật Chất (13.8 Tỷ Năm Trước)",
    subtitleEn: "Origin of Spacetime, Energy & Matter (13.8 Billion Years Ago)",
    description:
      "Toàn bộ vũ trụ quan sát được bắt đầu từ một điểm kỳ dị vô hạn đặc và nóng. Trong một phần tỷ của giây, sự giãn nở lạm phát (Cosmic Inflation) kéo dài không-thời gian với vận tốc vượt xa ánh sáng, khai sinh trường Higgs, hạt quark và photon.",
    descriptionEn:
      "The observable universe erupts from an ultra-hot, ultra-dense state. Within a fraction of a nanosecond, cosmic inflation stretches spacetime exponentially, seeding quantum fluctuations into quarks, photons, and future galaxies.",
    scientificFact:
      "Bức xạ nền vi sóng vũ trụ (CMB) ngày nay đo được ở nhiệt độ 2.725 Kelvin chính là tàn dư ánh sáng cổ xưa nhất của vũ trụ, được giải phóng 380.000 năm sau Big Bang khi các nguyên tử hydro đầu tiên kết hợp.",
    scientificFactEn:
      "The Cosmic Microwave Background (CMB) at 2.725 K is relic light released 380,000 years after the Big Bang when electrons and protons first combined into neutral hydrogen.",
    durationSeconds: 15,
    primaryColor: "#ffffff",
    secondaryColor: "#f59e0b"
  },
  {
    id: "cosmic-star-birth",
    type: "STAR_BIRTH",
    timeGyrAgo: 13.6,
    title: "Sự Ra Đời Của Ngôi Sao Đầu Tiên",
    titleEn: "Cosmic Dawn & First Stars",
    subtitle: "Quần Thể Sao III & Kết Thúc Thời Kỳ Tối Tăm Của Vũ Trụ",
    subtitleEn: "Population III Supergiants End the Cosmic Dark Ages",
    description:
      "Dưới sức hút của lực hấp dẫn, các đám mây khí hydro và heli nguyên thủy sụp đổ tạo thành các 'mầm sao' (protostars). Khi nhiệt độ vùng lõi vượt 10 triệu độ K, phản ứng nhiệt hạch bắt đầu bùng nổ, thắp sáng toàn vũ trụ.",
    descriptionEn:
      "Primordial clouds of pristine hydrogen and helium collapse under gravity into massive protostars. Once core temperatures exceed 10 million K, thermonuclear fusion ignites and floods the cosmos with starlight.",
    scientificFact:
      "Những ngôi sao thế hệ đầu tiên (Population III) có thể nặng gấp hàng trăm lần Mặt Trời và cháy hết nhiên liệu chỉ trong vài triệu năm trước khi nổ tung thành siêu tân tinh khổng lồ.",
    scientificFactEn:
      "First-generation Population III stars reached hundreds of solar masses, burning furiously for only a few million years before exploding as pair-instability supernovae.",
    durationSeconds: 15,
    primaryColor: "#38bdf8",
    secondaryColor: "#818cf8"
  },
  {
    id: "cosmic-supernova",
    type: "SUPERNOVA",
    timeGyrAgo: 10.0,
    title: "Vụ Nổ Siêu Tân Tinh (Supernova)",
    titleEn: "Core-Collapse Supernova",
    subtitle: "Lò Luyện Kim Vũ Trụ & Nguồn Gốc Của Các Nguyên Tố Nặng",
    subtitleEn: "Cosmic Crucible Forging the Elements of Life",
    description:
      "Khi một ngôi sao khổng lồ cạn kiệt nhiên liệu, lõi sắt sụp đổ trong một phần nghìn giây tạo thành sóng xung kích xé toạc các tầng ngoài với năng lượng tương đương toàn bộ thiên hà phát ra.",
    descriptionEn:
      "When a massive star exhausts its nuclear fuel, its iron core collapses in milliseconds, rebounding in a cataclysmic shockwave that briefly outshines an entire galaxy.",
    scientificFact:
      "Tất cả vàng, bạc, bạch kim và các nguyên tố nặng hơn sắt trong vũ trụ - kể cả hemoglobin trong máu của bạn - đều được tôi luyện trong những vụ nổ siêu tân tinh hoặc va chạm sao neutron.",
    scientificFactEn:
      "Iron in your blood, calcium in your bones, and heavy elements like gold and platinum were forged inside stellar cores, supernovae, and neutron-star mergers.",
    durationSeconds: 15,
    primaryColor: "#ec4899",
    secondaryColor: "#e11d48"
  },
  {
    id: "cosmic-planet-formation",
    type: "PLANET_FORMATION",
    timeGyrAgo: 4.6,
    title: "Hình Thành Đĩa Tiền Hành Tinh & Hệ Mặt Trời",
    titleEn: "Protoplanetary Disk & Solar System Birth",
    subtitle: "Từ Bụi Sao Đến Các Thế Giới Đá & Khổng Lồ Khí",
    subtitleEn: "From Stardust Grains to Rocky Worlds & Gas Giants",
    description:
      "Đĩa bồi tụ xoay quanh Mặt Trời sơ sinh. Các hạt bụi tĩnh điện dính kết thành sỏi, sỏi va chạm kết tụ thành vi thể hành tinh (planetesimals), và cuối cùng là các hành tinh đá như Trái Đất và Sao Hỏa.",
    descriptionEn:
      "A swirling protoplanetary disk surrounds the young T Tauri Sun. Dust grains coagulate into pebbles, planetesimals, and ultimately rocky terrestrial planets and gas giants.",
    scientificFact:
      "Định luật bảo toàn mômen động lượng giải thích tại sao mọi hành tinh trong Hệ Mặt Trời đều quay quanh Mặt Trời theo cùng một mặt phẳng hoàng đạo và cùng một chiều ngược chiều kim đồng hồ.",
    scientificFactEn:
      "Conservation of angular momentum flattens the collapsing solar nebula, aligning all eight planets in nearly the same ecliptic plane and prograde orbital direction.",
    durationSeconds: 15,
    primaryColor: "#f97316",
    secondaryColor: "#d97706"
  },
  {
    id: "cosmic-galaxy-collision",
    type: "GALAXY_COLLISION",
    timeGyrAgo: 0,
    title: "Va Chạm Thiên Hà: Milky Way & Tiên Nữ (Andromeda)",
    titleEn: "Milky Way & Andromeda Galactic Merger",
    subtitle: "Vũ Điệu Hấp Dẫn 4 Tỷ Năm Nữa (Milkomeda)",
    subtitleEn: "Gravitational Choreography 4.5 Billion Years Ahead (Milkomeda)",
    description:
      "Thiên hà Tiên Nữ đang lao về phía Dải Ngân Hà với tốc độ 110 km/s. Trong 4 tỷ năm nữa, hai thiên hà khổng lồ sẽ hòa quyện vào nhau, kéo theo những đuôi thủy triều chứa hàng tỷ ngôi sao và tạo nên một thiên hà elip khổng lồ.",
    descriptionEn:
      "Andromeda approaches the Milky Way at 110 km/s. In ~4.5 billion years, the two spirals will sweep out sweeping tidal tails of stars and merge into a giant elliptical galaxy.",
    scientificFact:
      "Mặc dù có hơn 1.000 tỷ ngôi sao tham gia vào vụ va chạm, khoảng cách trung bình giữa các ngôi sao lên tới hàng năm ánh sáng nên xác suất hai ngôi sao đâm trực diện vào nhau gần như bằng 0!",
    scientificFactEn:
      "Despite over a trillion stars mingling during the merger, interstellar distances are so vast that the probability of any two individual stars colliding head-on is virtually zero.",
    durationSeconds: 15,
    primaryColor: "#a855f7",
    secondaryColor: "#6366f1"
  }
];
