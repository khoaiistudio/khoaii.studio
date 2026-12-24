/**
 * Shop-wide settings. Edit these texts to change the header, hero, footer and SEO.
 * Logo files: src/assets/brand/ (logo.webp = full logo, logo-mark.png = mascot icon),
 * favicons in public/ — regenerate them if the logo changes.
 */
export const site = {
  /** Shown in header, footer, browser tab and when shared on Zalo / Facebook. */
  name: 'Khoaii.studio',
  /** Brand slogan from the logo. */
  slogan: 'have a nice day ♡',
  /** Short line under the name in the footer and in the browser tab. */
  tagline: 'Móc khóa thú bông handmade',
  /** Used for Google results and link previews (≤ 160 characters). */
  description:
    'Móc khóa thú bông làm thủ công bằng tay: mèo, gấu, hổ, chim cánh cụt… nhỏ xinh để đeo balo, túi xách hoặc làm quà tặng.',

  hero: {
    eyebrow: 'Handmade · Personalized · Made with love',
    title: 'Thế giới nhỏ diệu kỳ, mời cậu ghé chơi!',
    intro:
      'Mỗi bé mèo đều được mình làm thủ công và hoàn thiện tỉ mỉ qua từng công đoạn. Người bạn nhỏ để mang theo bên mình và làm quà tặng cho những người thương yêu 💚\nBạn cũng có thể đặt làm một người bạn nhỏ theo ý thích, hoặc từ chính hình ảnh bé thú cưng thân yêu của mình, nhắn tin trực tiếp IG giúp Khoai ha! ^^',
    cta: 'Khám phá thế giới nhỏ',
    /** The 3D bag next to the text (src/components/KeychainBag.astro). */
    model: {
      alt: 'Ba bé móc khóa thú bông handmade treo trên chiếc túi nhung xanh',
      hint: 'Kéo để xoay, chạm vào một bé để xem gần',
      /** Button names, in the order the dolls hang: orange cat, tiger, calico. */
      dolls: ['Mèo cam', 'Hổ', 'Mèo tam thể'],
      all: 'Cả túi',
    },
  },

  /** "Liên hệ" button in the product popup. */
  contact: {
    label: 'Liên hệ với Khoaii',
    /** ig.me/m/<handle> opens an Instagram DM with the shop directly. */
    url: 'https://ig.me/m/khoaii.studio',
  },

  /**
   * Christmas decorations (holly on product cards).
   * 'auto' = show only between `from` and `to` (month-day, visitor's clock),
   * 'on' = always show, 'off' = never show.
   */
  noel: {
    mode: 'auto' as 'auto' | 'on' | 'off',
    from: '11-28',
    to: '12-31',
  },

  footer: {
    note: '',
  },
} as const;
