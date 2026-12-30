// Bump the version when this public asset changes so Safari and other browsers
// don't keep showing the pre-fallback placeholder from a cached response.
const spriteUrl = `${import.meta.env.BASE_URL}images/madora-fashion-fallback-sprite.jpg?v=3`;

function imageTileIndex(label: string) {
  const value = label.toLowerCase();
  if (/men|shirt|tee|t-shirt/.test(value)) return /t-shirt|tee/.test(value) ? 8 : 1;
  if (/blazer|jacket|coat/.test(value)) return 2;
  if (/dress/.test(value)) return 3;
  if (/blouse|women|woman|saree|kurta|ethnic/.test(value)) return 0;
  if (/trouser|pant|bottom/.test(value)) return 5;
  if (/shoulder bag|handbag|purse|bag/.test(value)) return /shoulder/.test(value) ? 9 : 6;
  if (/earring|jewell?ery|jewellery/.test(value)) return /necklace/.test(value) ? 10 : 7;
  if (/necklace|pendant/.test(value)) return 10;
  if (/belt|accessor/.test(value)) return 11;
  if (/sunglass|eyewear|glass/.test(value)) return 12;
  if (/atelier|collection|fashion/.test(value)) return 14;
  return 15;
}

export function getFallbackFashionImage(label: string): React.CSSProperties {
  const index = imageTileIndex(label);
  const column = index % 4;
  const row = Math.floor(index / 4);
  return {
    backgroundImage: `url("${spriteUrl}")`,
    backgroundSize: '400% 400%',
    backgroundPosition: `${column * (100 / 3)}% ${row * (100 / 3)}%`,
    backgroundRepeat: 'no-repeat',
  };
}
