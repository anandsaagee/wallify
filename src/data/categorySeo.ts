export interface CategorySeoData {
  name: string;
  slug: string;
  h1: string;
  metaTitle: string;
  metaDescription: string;
  metaKeywords?: string;
  snippet: string;
}

export const CATEGORY_SEO: Record<string, CategorySeoData> = {
  All: {
    name: 'All',
    slug: '',
    h1: 'Premium Wall Posters',
    metaTitle: 'WallifyStore – Malayalam Movie, Anime & Car Wall Posters Online India',
    metaDescription:
      'Shop Malayalam movie posters, Mohanlal & Mammootty Mollywood prints, anime & car movie posters for wall and room makeover. 300 GSM matte finish, fast Kerala delivery!',
    metaKeywords:
      'malayalam movie posters, movie posters for wall, malayalam movie wallposters, wall posters malayalam movie, malayalam posters room, room makeover wall posters malayalam movie, mollywood posters, mohanlal, mammootty, anime posters, car posters',
    snippet:
      "Transform your room makeover with India's sharpest HD movie posters for wall decor — spanning Malayalam movie posters, Mohanlal & Mammootty Mollywood classics, anime, and supercars.",
  },
  Anime: {
    name: 'Anime',
    slug: 'anime',
    h1: 'Premium Anime Wall Posters',
    metaTitle: 'Buy Anime Posters Online India – Jujutsu Kaisen, One Piece, Naruto | WallifyStore',
    metaDescription:
      'Buy aesthetic anime wall posters online in India. High definition prints of Jujutsu Kaisen, Demon Slayer, Attack on Titan, Berserk, and Solo Leveling on 300 GSM matte paper.',
    snippet:
      'Level up your room aesthetics with crisp anime wall art. Featuring fan-favorite heroes, iconic manga panels, and epic battle sequences.',
  },
  Automotive: {
    name: 'Automotive',
    slug: 'automotive',
    h1: 'Car, JDM, Supercar & F1 Wall Posters',
    metaTitle: 'Car Posters India – JDM, Porsche, Supercars & F1 Art | WallifyStore',
    metaDescription:
      'Shop 600+ car & automotive wall posters online in India. JDM (GTR, Supra, RX-7), Porsche 911, Ferrari, BMW, Formula 1 & superbike prints on 300 GSM matte paper.',
    metaKeywords:
      'car posters india, car posters for room, automotive wall posters, jdm posters india, porsche 911 poster, nissan skyline gtr poster, supra wall poster, f1 posters india, supercar posters framed',
    snippet:
      'Explore 600+ automotive wall posters printed on 300 GSM matte paper — from JDM legends (Skyline GT-R, Supra MK4, RX-7) and Porsche 911 GT3 specs to Ferrari, BMW M, Formula 1, and superbikes with free prepaid India shipping.',
  },
  Mollywood: {
    name: 'Mollywood',
    slug: 'mollywood',
    h1: 'Malayalam Movie & Mollywood Wall Posters',
    metaTitle: 'Malayalam Movie Posters – Mohanlal & Mammootty Wall Posters | WallifyStore',
    metaDescription:
      'Shop Malayalam movie posters, Mollywood posters featuring Mohanlal & Mammootty, and movie posters for wall & room makeover in 300 GSM HD matte finish.',
    metaKeywords:
      'malayalam movie posters, malayalam movie wallposters, wall posters malayalam movie, malayalam posters room, room makeover wall posters malayalam movie, mollywood posters, mohanlal posters, mammootty posters, movie posters for wall',
    snippet:
      'Shop iconic Malayalam movie posters for wall decor and room makeovers. Featuring Mohanlal, Mammootty, Fahadh Faasil, Dulquer Salmaan, and timeless Mollywood cult classics on 300 GSM matte paper.',
  },
  Hollywood: {
    name: 'Hollywood',
    slug: 'hollywood',
    h1: 'Premium Hollywood & Cinema Posters',
    metaTitle: 'Movie Posters for Wall – Classic & Modern Hollywood Wall Art | WallifyStore',
    metaDescription:
      'Discover vintage and modern movie posters for wall & room makeover. From Godfather, Pulp Fiction, Christopher Nolan, and Fight Club to Marvel and DC prints.',
    metaKeywords:
      'movie posters for wall, hollywood movie posters, room makeover wall posters, cinema wall art india',
    snippet:
      'Iconic cinema for true cinephiles. Relive greatest films, movie posters for wall makeovers, and cult favorites framed for your home theater or room.',
  },
  Football: {
    name: 'Football',
    slug: 'football',
    h1: 'Premium Football & Sports Posters',
    metaTitle: 'Football Posters Online India – Ronaldo, Messi & Club Wall Art | WallifyStore',
    metaDescription:
      'Shop football wall posters online in India. High resolution prints of Cristiano Ronaldo, Lionel Messi, Neymar, Real Madrid, Manchester United, and iconic match moments.',
    snippet:
      'Bring stadium energy directly to your walls. Legendary GOAT moments, iconic celebrations, and football club heritage in vivid color.',
  },
  Quotes: {
    name: 'Quotes',
    slug: 'quotes',
    h1: 'Motivational & Inspirational Quote Posters',
    metaTitle: 'Motivational Quote Posters for Study & Office – Aesthetic Wall Art | WallifyStore',
    metaDescription:
      'Shop minimalist motivational and mindset quote posters online. Modern typography wall prints designed for bedrooms, study tables, gyms, and home offices.',
    snippet:
      'Fuel daily focus and mental resilience. Clean typography quote prints designed to keep you inspired every time you look up.',
  },
  Abstract: {
    name: 'Abstract',
    slug: 'abstract',
    h1: 'Modern Abstract Wall Posters',
    metaTitle: 'Modern Abstract Posters & Aesthetic Wall Prints | WallifyStore',
    metaDescription:
      'Explore aesthetic abstract art posters online in India. Modern geometric shapes, neutral boho tones, and contemporary artwork printed on archival matte paper.',
    snippet:
      'Elevate modern interior decor with curated abstract prints. Rich textures, warm minimalism, and expressive contemporary art forms.',
  },
  Spiritual: {
    name: 'Spiritual',
    slug: 'spiritual',
    h1: 'Spiritual & Peaceful Wall Posters',
    metaTitle: 'Spiritual Wall Posters Online – Calm & Serene Room Decor | WallifyStore',
    metaDescription:
      'Find serene spiritual and devotional wall posters. Calm meditation artwork, deities, and sacred symbols crafted with elegant peaceful aesthetics.',
    snippet:
      'Infuse your sanctuary with serenity, calm mindfulness, and positive spiritual vibrations in timeless artistic renditions.',
  },
  Tamil: {
    name: 'Tamil',
    slug: 'tamil',
    h1: 'Premium Tamil Movie Wall Posters',
    metaTitle: 'Tamil Movie Posters Online – Kollywood Mass & Classic Film Art | WallifyStore',
    metaDescription:
      'Celebrate Kollywood with premium Tamil movie posters. Featuring Rajinikanth, Kamal Haasan, Thalapathy Vijay, Ajith Kumar, and iconic Tamil cinema blockbusters.',
    snippet:
      'Pure Kollywood mass and emotion. Celebrate superstar legacy, high-energy blockbusters, and iconic dialogues captured on premium prints.',
  },
  Music: {
    name: 'Music',
    slug: 'music',
    h1: 'Vintage & Modern Music Band Posters',
    metaTitle: 'Music Band Posters Online India – Rock, Hip Hop & Pop Wall Art | WallifyStore',
    metaDescription:
      'Buy music wall posters online in India. Vintage rock band prints, hip-hop icons, classic album covers, and pop legends on premium fade-resistant matte paper.',
    snippet:
      'Turn your wall into a personal music hall of fame. Vintage album art, rock anthems, and hip-hop legends in rich detail.',
  },
};
