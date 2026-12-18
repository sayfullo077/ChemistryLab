/**
 * Menyudagi kichik davriy jadval uchun ixcham joylashuv (x, y, turkum) — to'liq ma'lumot (elements.json)
 * faqat jadval ochilganda yuklanadi. Moslik unit testda tekshiriladi.
 * Format: har element uchun 5 belgi — xx yy k (k — CATS indeksi, 16-lik).
 */
export const MINI_CATS = ["alkali", "alkaline-earth", "transition", "post-transition", "metalloid", "nonmetal", "halogen", "noble-gas", "lanthanide", "actinide", "unknown"] as const;
export const MINI_LAYOUT = '0101518017010200202113024140251502516025170261802701030020311303314034150351603517036180370104002041030420404205042060420704208042090421004211042120421304314044150441604517046180470105002051030520405205052060520705208052090521005211052120521305314053150541605417056180570106002061030980409805098060980709808098090981009811098120981309814098150981609817098040620506206062070620806209062100621106212062130631406315063160631706618067010700207103109041090510906109071090810909109101091110912109131091410915109161091710904072050720607207072080720907a1007a1107a120721307a140731507a1607a1707a1807a';

/** Element belgilari tartib raqami bo'yicha (devordagi jadval uchun) */
export const MINI_SYMBOLS = 'H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr Rb Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Sb Te I Xe Cs Ba La Ce Pr Nd Pm Sm Eu Gd Tb Dy Ho Er Tm Yb Lu Hf Ta W Re Os Ir Pt Au Hg Tl Pb Bi Po At Rn Fr Ra Ac Th Pa U Np Pu Am Cm Bk Cf Es Fm Md No Lr Rf Db Sg Bh Hs Mt Ds Rg Cn Nh Fl Mc Lv Ts Og'.split(' ');

export function miniCells(): { z: number; x: number; y: number; cat: (typeof MINI_CATS)[number] }[] {
  const out = [];
  for (let k = 0; k < MINI_LAYOUT.length; k += 5) {
    out.push({
      z: k / 5 + 1,
      x: Number(MINI_LAYOUT.slice(k, k + 2)),
      y: Number(MINI_LAYOUT.slice(k + 2, k + 4)),
      cat: MINI_CATS[parseInt(MINI_LAYOUT[k + 4]!, 16)]!,
    });
  }
  return out;
}
