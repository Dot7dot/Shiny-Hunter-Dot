// 遊戲版本清單（官方繁體中文名稱）。
// odds：色違機率的分母（例如 4096 代表 1/4096），null 代表不計算。
// maxDex：該版本之前（含）全國圖鑑的最大編號。noShiny：本作沒有色違。
const G = (id, zh, en, gen, odds, maxDex, extra = {}) => ({ id, zh, en, gen, odds, maxDex, ...extra });

export const GAMES = [
  G('red', '紅', 'Red', 1, null, 151, { noShiny: true }),
  G('green', '綠', 'Green', 1, null, 151, { noShiny: true }),
  G('blue', '藍', 'Blue', 1, null, 151, { noShiny: true }),
  G('yellow', '皮卡丘', 'Yellow', 1, null, 151, { noShiny: true }),

  G('gold', '金', 'Gold', 2, 8192, 251),
  G('silver', '銀', 'Silver', 2, 8192, 251),
  G('crystal', '水晶', 'Crystal', 2, 8192, 251),

  G('ruby', '紅寶石', 'Ruby', 3, 8192, 386),
  G('sapphire', '藍寶石', 'Sapphire', 3, 8192, 386),
  G('emerald', '綠寶石', 'Emerald', 3, 8192, 386),
  G('firered', '火紅', 'FireRed', 3, 8192, 386),
  G('leafgreen', '葉綠', 'LeafGreen', 3, 8192, 386),

  G('diamond', '鑽石', 'Diamond', 4, 8192, 493),
  G('pearl', '珍珠', 'Pearl', 4, 8192, 493),
  G('platinum', '白金', 'Platinum', 4, 8192, 493),
  G('heartgold', '心金', 'HeartGold', 4, 8192, 493),
  G('soulsilver', '魂銀', 'SoulSilver', 4, 8192, 493),

  G('black', '黑', 'Black', 5, 8192, 649),
  G('white', '白', 'White', 5, 8192, 649),
  G('black2', '黑2', 'Black 2', 5, 8192, 649),
  G('white2', '白2', 'White 2', 5, 8192, 649),

  G('x', 'X', 'X', 6, 4096, 721),
  G('y', 'Y', 'Y', 6, 4096, 721),
  G('omegaruby', '終極紅寶石', 'Omega Ruby', 6, 4096, 721),
  G('alphasapphire', '始源藍寶石', 'Alpha Sapphire', 6, 4096, 721),

  G('sun', '太陽', 'Sun', 7, 4096, 809),
  G('moon', '月亮', 'Moon', 7, 4096, 809),
  G('ultrasun', '究極之日', 'Ultra Sun', 7, 4096, 809),
  G('ultramoon', '究極之月', 'Ultra Moon', 7, 4096, 809),
  G('lets-go-pikachu', "Let's Go！皮卡丘", "Let's Go Pikachu", 7, 4096, 809),
  G('lets-go-eevee', "Let's Go！伊布", "Let's Go Eevee", 7, 4096, 809),

  G('sword', '劍', 'Sword', 8, 4096, 905),
  G('shield', '盾', 'Shield', 8, 4096, 905),
  G('bdiamond', '晶燦鑽石', 'Brilliant Diamond', 8, 4096, 905),
  G('spearl', '明亮珍珠', 'Shining Pearl', 8, 4096, 905),
  G('arceus', '寶可夢傳說 阿爾宙斯', 'Legends: Arceus', 8, 4096, 905),

  G('scarlet', '朱', 'Scarlet', 9, 4096, 1025),
  G('violet', '紫', 'Violet', 9, 4096, 1025),
  G('za', '寶可夢傳說 Z-A', 'Legends: Z-A', 9, 4096, 1025),

  G('go', 'Pokémon GO', 'Pokémon GO', 99, null, 1025),
];

export const DEFAULT_GAME = 'scarlet';
export const CUSTOM_GEN = 0; // 使用者自訂版本的 gen 值

const GEN_ZH = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
export const genLabel = (g) => (g === CUSTOM_GEN ? '自訂' : g === 99 ? '其他' : `第${GEN_ZH[g]}世代`);
