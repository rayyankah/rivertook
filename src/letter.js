// A short letter to a land office, in the language of the reader. It states what the pictures show and asks for a
// check. It never claims the land.
export const LANGUAGES = { en: 'English', bn: 'বাংলা (Bangla)', es: 'Español (Spanish)' };
const LOCALE = { en: 'en-GB', bn: 'bn-BD', es: 'es' };
const TEXT = {
  en: {
    title: 'Request to check when a river moved', to: 'To', from: 'From', land: 'Land', date: 'Date', sign: 'Signature',
    office: 'The land office', name: '(your name)', plot: '(village, plot and record number)',
    ask: 'I ask you to check your records for this land. Public satellite pictures (Landsat, U.S. Geological Survey) show the following.',
    place: (p, m) => `Place: ${p}, a square of ${m} metres.`,
    lost: (a, b) => `The place was land on ${a} and under water on ${b}.`,
    back: (a, b) => `It was still under water on ${a} and was land again on ${b}.`,
    still: a => `It was still under water in the latest picture, on ${a}.`,
    washed: 'The pictures show the river washing the bank away up to this place.',
    newbed: 'The pictures show the river cutting a new bed, while the land between it and the old river was still standing.',
    close: 'The pictures do not show who owns the land. Their official names are listed with this letter, so that anyone can look at them.',
    please: 'Please tell me whether your records show the same dates, and which rule applies to this land.', pictures: 'Pictures'
  },
  bn: {
    title: 'নদী কবে সরেছে তা যাচাইয়ের আবেদন', to: 'বরাবর', from: 'আবেদনকারী', land: 'জমি', date: 'তারিখ', sign: 'স্বাক্ষর',
    office: 'ভূমি অফিস', name: '(আপনার নাম)', plot: '(গ্রাম, দাগ ও খতিয়ান নম্বর)',
    ask: 'এই জমির বিষয়ে আপনাদের নথি যাচাই করার অনুরোধ করছি। সবার জন্য উন্মুক্ত স্যাটেলাইট ছবিতে (ল্যান্ডস্যাট, ইউ.এস. জিওলজিক্যাল সার্ভে) নিচের বিষয়গুলো দেখা যায়।',
    place: (p, m) => `স্থান: ${p}, ${m} মিটার বর্গাকার জায়গা।`,
    lost: (a, b) => `${a} তারিখে জায়গাটি স্থলভূমি ছিল এবং ${b} তারিখে পানির নিচে ছিল।`,
    back: (a, b) => `${a} তারিখেও এটি পানির নিচে ছিল এবং ${b} তারিখে আবার স্থলভূমি ছিল।`,
    still: a => `সর্বশেষ ছবিতে, ${a} তারিখে, এটি পানির নিচেই ছিল।`,
    washed: 'ছবিতে দেখা যায়, নদী পাড় ভাঙতে ভাঙতে এই জায়গা পর্যন্ত এসেছে।',
    newbed: 'ছবিতে দেখা যায়, নদী নতুন খাত তৈরি করেছে, আর পুরোনো নদী ও এই জায়গার মাঝের জমি তখনও টিকে ছিল।',
    close: 'জমির মালিক কে, ছবিতে তা দেখা যায় না। ছবিগুলোর সরকারি নাম এই চিঠির সঙ্গে দেওয়া আছে, যাতে যে কেউ সেগুলো দেখতে পারেন।',
    please: 'আপনাদের নথিতে একই তারিখ আছে কি না এবং এই জমির ক্ষেত্রে কোন নিয়ম প্রযোজ্য, অনুগ্রহ করে জানাবেন।', pictures: 'ছবি'
  },
  es: {
    title: 'Solicitud para comprobar cuándo se movió un río', to: 'Para', from: 'De', land: 'Terreno', date: 'Fecha', sign: 'Firma',
    office: 'La oficina de tierras', name: '(su nombre)', plot: '(pueblo, parcela y número de registro)',
    ask: 'Le pido que revise sus registros sobre este terreno. Las imágenes públicas de satélite (Landsat, Servicio Geológico de los Estados Unidos) muestran lo siguiente.',
    place: (p, m) => `Lugar: ${p}, un cuadrado de ${m} metros de lado.`,
    lost: (a, b) => `El lugar era tierra firme el ${a} y estaba bajo el agua el ${b}.`,
    back: (a, b) => `Seguía bajo el agua el ${a} y volvía a ser tierra firme el ${b}.`,
    still: a => `Seguía bajo el agua en la última imagen, del ${a}.`,
    washed: 'Las imágenes muestran que el río fue arrancando la orilla hasta llegar a este lugar.',
    newbed: 'Las imágenes muestran que el río abrió un cauce nuevo mientras la tierra entre este y el río antiguo seguía en pie.',
    close: 'Las imágenes no muestran quién es el dueño del terreno. Sus nombres oficiales acompañan esta carta para que cualquiera pueda verlas.',
    please: 'Le ruego que me diga si sus registros muestran las mismas fechas y qué norma se aplica a este terreno.', pictures: 'Imágenes'
  }
};

// Returns the letter as parts, so the page can draw it, print it and copy it from the same words.
export function letter({ lang = 'en', name, plot, office, lat, lon, metres, lost, back, latest, today, ids }) {
  const t = TEXT[lang] ?? TEXT.en;
  const day = d => new Intl.DateTimeFormat(LOCALE[lang], { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${d}T00:00:00Z`));
  const facts = [t.place(`${lat.toFixed(5)}, ${lon.toFixed(5)}`, metres), t.lost(day(lost.after), day(lost.before)), back ? t.back(day(back.after), day(back.before)) : t.still(day(latest))];
  if (lost.how?.word === 'washed away') facts.push(t.washed);
  if (lost.how?.word === 'new bed') facts.push(t.newbed);
  return { title: t.title, head: [[t.date, day(today)], [t.to, office || t.office], [t.from, name || t.name], [t.land, plot || t.plot]], ask: t.ask, facts, close: t.close, please: t.please, sign: t.sign, pictures: `${t.pictures}: ${ids.join(', ')}` };
}
export const asText = l => [l.title, '', ...l.head.map(([a, b]) => `${a}: ${b}`), '', l.ask, '', ...l.facts.map(f => `- ${f}`), '', l.close, l.please, '', `${l.sign}: ____________________`, '', l.pictures].join('\n');
// The readings behind the answer, for a surveyor or a spreadsheet.
export function asTable(pictures, state) {
  return ['date,picture,share_under_water,share_visible,reading', ...pictures.map((p, i) => [p.date, p.id, p.water == null ? '' : p.water.toFixed(2), p.seen.toFixed(2), p.hidden ? 'hidden' : state.get(p.date) ? 'water' : 'land'].join(','))].join('\r\n') + '\r\n';
}
