import type { MoveVfxStyle, PokemonMoveSpec } from '../types/domain';

export interface PokemonMovePair {
  readonly normalMove: PokemonMoveSpec;
  readonly ultimateMove: PokemonMoveSpec;
}

const VFX_PALETTES: Readonly<Record<MoveVfxStyle, readonly [string, string]>> = {
  thunderbolt: ['#eab308', '#fef08a'],
  flamethrower: ['#ea580c', '#fde047'],
  fireblast: ['#dc2626', '#fdba74'],
  'hydro-stream': ['#2563eb', '#93c5fd'],
  'vine-leaf': ['#16a34a', '#86efac'],
  'solar-beam': ['#65a30d', '#fef9c3'],
  blizzard: ['#0891b2', '#cffafe'],
  'psychic-wave': ['#db2777', '#f9a8d4'],
  'shadow-claw': ['#6b21a8', '#d8b4fe'],
  'slash-rush': ['#475569', '#e2e8f0'],
  'rock-quake': ['#92400e', '#fcd34d'],
  'poison-sludge': ['#7e22ce', '#c084fc'],
  'gust-dive': ['#4f46e5', '#c7d2fe'],
  'martial-combo': ['#b91c1c', '#fca5a5'],
  'dragon-meteor': ['#4338ca', '#a5b4fc'],
  'tackle-impact': ['#78716c', '#fde68a'],
  'sing-notes': ['#ec4899', '#fbcfe8'],
};

function mv(
  name: string,
  vfx: MoveVfxStyle,
  color?: string,
  accentColor?: string,
): PokemonMoveSpec {
  const [defColor, defAccent] = VFX_PALETTES[vfx];
  return {
    name,
    vfx,
    color: color ?? defColor,
    accentColor: accentColor ?? defAccent,
  };
}

/**
 * 初代 150 隻寶可夢（#001 妙蛙種子 ~ #150 超夢）全員專有招式對照表：
 * 每隻配置 [一般招式名, 一般特效, 必殺奧義名, 必殺特效]
 */
const RAW_MOVES_GEN1: ReadonlyArray<
  readonly [string, MoveVfxStyle, string, MoveVfxStyle]
> = [
  // #001 - #009 御三家
  ['藤鞭', 'vine-leaf', '飛葉快刀', 'vine-leaf'], // 001 妙蛙種子
  ['飛葉快刀', 'vine-leaf', '寄生種子爆裂', 'vine-leaf'], // 002 妙蛙草
  ['飛葉風暴', 'vine-leaf', '日光束', 'solar-beam'], // 003 妙蛙花
  ['火花', 'flamethrower', '火焰牙', 'flamethrower'], // 004 小火龍
  ['噴射火焰', 'flamethrower', '火焰漩渦', 'fireblast'], // 005 火恐龍
  ['噴射火焰', 'flamethrower', '大字爆炎', 'fireblast'], // 006 噴火龍
  ['水槍', 'hydro-stream', '泡沫光線', 'hydro-stream'], // 007 傑尼龜
  ['水之波動', 'hydro-stream', '高速旋轉水壓', 'hydro-stream'], // 008 卡咪龜
  ['加農水槍', 'hydro-stream', '水砲', 'hydro-stream'], // 009 水箭龜

  // #010 - #024 蟲、飛行、一般、毒
  ['吐絲衝撞', 'tackle-impact', '蟲咬突襲', 'vine-leaf'], // 010 綠毛蟲
  ['變硬撞擊', 'tackle-impact', '鋼鐵頭槌', 'rock-quake'], // 011 鐵甲蛹
  ['起風', 'gust-dive', '幻象鱗粉風暴', 'psychic-wave'], // 012 巴大蝶
  ['毒針', 'poison-sludge', '劇毒刺擊', 'poison-sludge'], // 013 獨角蟲
  ['硬化衝刺', 'tackle-impact', '毒棘反擊', 'poison-sludge'], // 014 鐵殼蛹
  ['雙針連擊', 'slash-rush', '飛彈針風暴', 'slash-rush'], // 015 大針蜂
  ['起風', 'gust-dive', '電光一閃', 'gust-dive'], // 016 波波
  ['翅膀攻擊', 'gust-dive', '空氣斬', 'gust-dive'], // 017 比比鳥
  ['暴風', 'gust-dive', '神鳥猛擊', 'gust-dive'], // 018 大比鳥
  ['電光一閃', 'tackle-impact', '必殺門牙', 'slash-rush'], // 019 小拉達
  ['憤怒門牙', 'slash-rush', '終極門牙衝擊', 'tackle-impact'], // 020 拉達
  ['啄擊', 'slash-rush', '亂擊突刺', 'gust-dive'], // 021 烈雀
  ['啄鑽', 'gust-dive', '神鳥俯衝', 'gust-dive'], // 022 大嘴雀
  ['溶解液', 'poison-sludge', '毒尾甩擊', 'poison-sludge'], // 023 阿柏蛇
  ['劇毒牙', 'poison-sludge', '垃圾射擊', 'poison-sludge'], // 024 阿柏怪

  // #025 - #038 電、地面、尼多、皮皮、火狐
  ['電擊', 'thunderbolt', '十萬伏特', 'thunderbolt'], // 025 皮卡丘
  ['十萬伏特', 'thunderbolt', '伏特攻擊', 'thunderbolt'], // 026 雷丘
  ['瘋狂亂抓', 'slash-rush', '挖洞突擊', 'rock-quake'], // 027 穿山鼠
  ['撕裂爪', 'slash-rush', '地震裂爪', 'rock-quake'], // 028 穿山王
  ['毒針連射', 'poison-sludge', '二連踢', 'martial-combo'], // 029 尼多蘭
  ['毒牙咬擊', 'poison-sludge', '咬碎重擊', 'slash-rush'], // 030 尼多娜
  ['污泥波', 'poison-sludge', '大地之力', 'rock-quake'], // 031 尼多后
  ['角撞', 'tackle-impact', '毒針突刺', 'poison-sludge'], // 032 尼多朗
  ['毒擊', 'poison-sludge', '超級角擊', 'slash-rush'], // 033 尼多力諾
  ['毒擊重拳', 'poison-sludge', '地震轟鳴', 'rock-quake'], // 034 尼多王
  ['連環巴掌', 'sing-notes', '月亮之力', 'solar-beam'], // 035 皮皮
  ['星光衝擊', 'sing-notes', '彗星拳光束', 'solar-beam'], // 036 皮可西
  ['火花', 'flamethrower', '鬼火狐焰', 'flamethrower'], // 037 六尾
  ['噴射火焰', 'flamethrower', '神通力炎爆', 'fireblast'], // 038 九尾

  // #039 - #055 胖丁、蝙蝠、草毒、蟲、地鼠、貓、鴨
  ['唱歌', 'sing-notes', '巨聲', 'sing-notes'], // 039 胖丁
  ['魅惑之聲', 'sing-notes', '破壞死光', 'solar-beam'], // 040 胖可丁
  ['超音波', 'gust-dive', '吸血突襲', 'poison-sludge'], // 041 超音蝠
  ['劇毒牙', 'poison-sludge', '空氣利刃', 'gust-dive'], // 042 大嘴蝠
  ['吸取', 'vine-leaf', '溶解液', 'poison-sludge'], // 043 走路草
  ['花瓣舞', 'vine-leaf', '污泥炸彈', 'poison-sludge'], // 044 臭臭花
  ['花瓣暴風雪', 'vine-leaf', '日光束', 'solar-beam'], // 045 霸王花
  ['抓擊', 'slash-rush', '蘑菇孢子', 'poison-sludge'], // 046 派拉斯
  ['十字剪', 'slash-rush', '終極吸取', 'vine-leaf'], // 047 派拉斯特
  ['念力波', 'psychic-wave', '毒粉衝擊', 'poison-sludge'], // 048 毛球
  ['銀色旋風', 'gust-dive', '蟲鳴幻波', 'psychic-wave'], // 049 摩魯蛾
  ['泥巴射擊', 'rock-quake', '挖洞突襲', 'rock-quake'], // 050 地鼠
  ['重踏', 'rock-quake', '地裂地震', 'rock-quake'], // 051 三地鼠
  ['聚寶功', 'tackle-impact', '瘋狂亂抓', 'slash-rush'], // 052 喵喵
  ['劈開', 'slash-rush', '力量寶石', 'solar-beam'], // 053 貓老大
  ['水槍', 'hydro-stream', '念力頭痛波', 'psychic-wave'], // 054 可達鴨
  ['水流尾', 'hydro-stream', '水砲衝擊', 'hydro-stream'], // 055 哥達鴨

  // #056 - #071 猴、風速狗、蚊香、超能、腕力、喇叭芽
  ['空手劈', 'martial-combo', '下盤踢', 'martial-combo'], // 056 猴怪
  ['十字劈', 'martial-combo', '近身戰', 'martial-combo'], // 057 火暴猴
  ['火焰輪', 'flamethrower', '閃焰衝鋒', 'fireblast'], // 058 卡蒂狗
  ['神速突擊', 'flamethrower', '閃焰衝鋒', 'fireblast'], // 059 風速狗
  ['泡沫光線', 'hydro-stream', '水之波動', 'hydro-stream'], // 060 蚊香蝌蚪
  ['泰山壓頂', 'tackle-impact', '水砲', 'hydro-stream'], // 061 蚊香君
  ['爆裂拳', 'martial-combo', '水砲連拳', 'hydro-stream'], // 062 蚊香泳士
  ['念力', 'psychic-wave', '瞬移幻波', 'psychic-wave'], // 063 凱西
  ['幻象光線', 'psychic-wave', '精神利刃', 'psychic-wave'], // 064 勇基拉
  ['幻象光線', 'psychic-wave', '精神強念', 'psychic-wave'], // 065 胡地
  ['手刀劈擊', 'martial-combo', '地球上投', 'martial-combo'], // 066 腕力
  ['地獄翻滾', 'martial-combo', '十字劈', 'martial-combo'], // 067 豪力
  ['爆裂拳', 'martial-combo', '四臂近身戰', 'martial-combo'], // 068 怪力
  ['藤鞭', 'vine-leaf', '溶解液', 'poison-sludge'], // 069 喇叭芽
  ['飛葉快刀', 'vine-leaf', '劇毒藤蔓', 'poison-sludge'], // 070 口呆花
  ['葉刃斬擊', 'vine-leaf', '日光束', 'solar-beam'], // 071 大食花

  // #072 - #087 水母、岩石、火馬、呆呆獸、磁怪、大蔥、海獅
  ['毒針', 'poison-sludge', '泡沫光線', 'hydro-stream'], // 072 瑪瑙水母
  ['污泥波', 'poison-sludge', '水砲觸手', 'hydro-stream'], // 073 毒刺水母
  ['滾動落石', 'rock-quake', '震級轟擊', 'rock-quake'], // 074 小拳石
  ['岩石爆擊', 'rock-quake', '地震', 'rock-quake'], // 075 隆隆石
  ['尖石攻擊', 'rock-quake', '大爆炸重壓', 'rock-quake'], // 076 隆隆岩
  ['火焰輪', 'flamethrower', '烈焰蹄踏', 'flamethrower'], // 077 小火馬
  ['閃焰衝鋒', 'flamethrower', '大字爆炎', 'fireblast'], // 078 烈焰馬
  ['水槍', 'hydro-stream', '念力衝擊', 'psychic-wave'], // 079 呆呆獸
  ['熱水噴射', 'hydro-stream', '精神強念', 'psychic-wave'], // 080 呆殼獸
  ['電擊波', 'thunderbolt', '電磁砲', 'thunderbolt'], // 081 小磁怪
  ['三重放電', 'thunderbolt', '十萬伏特', 'thunderbolt'], // 082 三合一磁怪
  ['連斬', 'slash-rush', '葉刃大蔥斬', 'slash-rush'], // 083 大蔥鴨
  ['啄擊連突', 'gust-dive', '亂擊衝刺', 'tackle-impact'], // 084 嘟嘟
  ['三重啄鑽', 'gust-dive', '高速猛撞', 'tackle-impact'], // 085 嘟嘟利
  ['極光束', 'blizzard', '水流噴射', 'hydro-stream'], // 086 小海獅
  ['冷凍光束', 'blizzard', '絕對零度', 'blizzard'], // 087 白海獅

  // #088 - #103 臭泥、貝殼、幽靈、大岩蛇、催眠、蟹、電球、椰蛋樹
  ['污泥攻擊', 'poison-sludge', '污泥炸彈', 'poison-sludge'], // 088 臭泥
  ['劇毒泥漿', 'poison-sludge', '垃圾射擊', 'poison-sludge'], // 089 臭臭泥
  ['冰錐', 'blizzard', '夾殼重擊', 'hydro-stream'], // 090 大舌貝
  ['冰柱墜擊', 'blizzard', '暴風雪', 'blizzard'], // 091 刺甲貝
  ['舌舔', 'shadow-claw', '黑夜魔影', 'shadow-claw'], // 092 鬼斯
  ['暗影拳', 'shadow-claw', '食夢咒波', 'shadow-claw'], // 093 鬼斯通
  ['暗影球', 'shadow-claw', '暗影潛襲', 'shadow-claw'], // 094 耿鬼
  ['落石', 'rock-quake', '地震', 'rock-quake'], // 095 大岩蛇
  ['催眠波', 'psychic-wave', '幻象光線', 'psychic-wave'], // 096 催眠貘
  ['精神衝擊', 'psychic-wave', '食夢深淵', 'psychic-wave'], // 097 引夢貘人
  ['蟹鉗錘', 'hydro-stream', '泡沫光線', 'hydro-stream'], // 098 大鉗蟹
  ['巨鉗錘', 'slash-rush', '斷頭鉗水壓', 'hydro-stream'], // 099 巨鉗蟹
  ['電光閃擊', 'thunderbolt', '自爆電衝', 'thunderbolt'], // 100 霹靂電球
  ['電球轟炸', 'thunderbolt', '十萬伏特大爆發', 'thunderbolt'], // 101 頑皮雷彈
  ['念力種子', 'psychic-wave', '種子炸彈', 'vine-leaf'], // 102 蛋蛋
  ['精神強念', 'psychic-wave', '日光束', 'solar-beam'], // 103 椰蛋樹

  // #104 - #122 骨頭、格鬥、大舌頭、瓦斯、犀牛、吉利蛋、蔓藤、袋獸、海馬、海星、魔牆
  ['骨頭棍', 'rock-quake', '骨頭迴力鏢', 'rock-quake'], // 104 可拉可拉
  ['骨頭迴力鏢', 'rock-quake', '骨棒亂打', 'rock-quake'], // 105 嘎啦嘎啦
  ['飛膝踢', 'martial-combo', '百萬噸重踢', 'martial-combo'], // 106 飛腿郎
  ['音速拳', 'martial-combo', '三色爆裂拳', 'martial-combo'], // 107 快拳郎
  ['舌舔重擊', 'tackle-impact', '強力鞭打', 'vine-leaf'], // 108 大舌頭
  ['濁霧', 'poison-sludge', '污泥炸彈', 'poison-sludge'], // 109 瓦斯彈
  ['污泥波', 'poison-sludge', '劇毒大爆炸', 'poison-sludge'], // 110 雙彈瓦斯
  ['角撞', 'rock-quake', '重踏', 'rock-quake'], // 111 獨角犀牛
  ['直衝鑽', 'rock-quake', '尖石地震', 'rock-quake'], // 112 鑽角犀獸
  ['連環巴掌', 'sing-notes', '炸蛋衝擊', 'tackle-impact'], // 113 吉利蛋
  ['藤鞭束縛', 'vine-leaf', '強力鞭打', 'vine-leaf'], // 114 蔓藤怪
  ['百萬噸重拳', 'martial-combo', '親子終極衝擊', 'tackle-impact'], // 115 袋獸
  ['泡沫光線', 'hydro-stream', '煙幕水槍', 'hydro-stream'], // 116 墨海馬
  ['龍之波動', 'dragon-meteor', '水砲', 'hydro-stream'], // 117 海刺龍
  ['角撞', 'hydro-stream', '攀瀑突刺', 'hydro-stream'], // 118 角金魚
  ['攀瀑', 'hydro-stream', '角鑽衝擊', 'slash-rush'], // 119 金魚王
  ['高速星星', 'tackle-impact', '力量寶石', 'solar-beam'], // 120 海星星
  ['水砲', 'hydro-stream', '星輝精神光束', 'solar-beam'], // 121 寶石海星
  ['念力屏障', 'psychic-wave', '幻象魔術波', 'psychic-wave'], // 122 魔牆人偶

  // #123 - #137 螳螂、迷唇、電擊、鴨嘴、凱羅斯、肯泰羅、鯉魚王、拉普拉斯、百變怪、伊布、多邊獸
  ['連斬', 'slash-rush', '十字剪', 'slash-rush'], // 123 飛天螳螂
  ['冰凍拳', 'blizzard', '暴風雪之吻', 'blizzard'], // 124 迷唇姐
  ['雷電拳', 'thunderbolt', '打雷', 'thunderbolt'], // 125 電擊獸
  ['火焰拳', 'flamethrower', '大字爆炎', 'fireblast'], // 126 鴨嘴火獸
  ['夾住重壓', 'slash-rush', '十字剪剪裂', 'slash-rush'], // 127 凱羅斯
  ['猛撞', 'tackle-impact', '終極衝擊', 'tackle-impact'], // 128 肯泰羅
  ['水濺躍衝撞', 'tackle-impact', '絕地掙扎', 'hydro-stream'], // 129 鯉魚王
  ['攀瀑', 'hydro-stream', '破壞光線', 'solar-beam'], // 130 暴鯉龍
  ['冷凍光束', 'blizzard', '滅亡之歌暴雪', 'sing-notes'], // 131 拉普拉斯
  ['變身衝撞', 'psychic-wave', '鏡面模仿衝擊', 'psychic-wave'], // 132 百變怪
  ['電光一閃', 'tackle-impact', '高速星星', 'tackle-impact'], // 133 伊布
  ['水之波動', 'hydro-stream', '水砲', 'hydro-stream'], // 134 水伊布
  ['飛彈電針', 'thunderbolt', '打雷', 'thunderbolt'], // 135 雷伊布
  ['火焰牙', 'flamethrower', '閃焰衝鋒', 'fireblast'], // 136 火伊布
  ['三重攻擊', 'solar-beam', '電磁光束砲', 'solar-beam'], // 137 多邊獸

  // #138 - #150 化石、卡比獸、三神鳥、快龍、超夢
  ['水槍落石', 'hydro-stream', '原始之力', 'rock-quake'], // 138 菊石獸
  ['岩石爆擊', 'rock-quake', '水砲', 'hydro-stream'], // 139 多刺菊石獸
  ['吸取爪擊', 'slash-rush', '水流噴射', 'hydro-stream'], // 140 化石盔
  ['水流裂破', 'slash-rush', '尖石連斬', 'slash-rush'], // 141 鐮刀盔
  ['尖石攻擊', 'rock-quake', '太古神鳥俯衝', 'gust-dive'], // 142 化石翼龍
  ['泰山壓頂', 'rock-quake', '終極衝擊', 'tackle-impact'], // 143 卡比獸
  ['冷凍光束', 'blizzard', '暴風雪', 'blizzard'], // 144 急凍鳥
  ['放電', 'thunderbolt', '打雷', 'thunderbolt'], // 145 閃電鳥
  ['熱風', 'flamethrower', '神鳥猛擊', 'fireblast'], // 146 火焰鳥
  ['龍之怒', 'dragon-meteor', '龍捲風', 'dragon-meteor'], // 147 迷你龍
  ['龍之波動', 'dragon-meteor', '水流龍息', 'dragon-meteor'], // 148 哈克龍
  ['龍爪衝擊', 'dragon-meteor', '流星群', 'dragon-meteor'], // 149 快龍
  ['念力', 'psychic-wave', '精神擊破', 'psychic-wave'], // 150 超夢
];

export const POKEMON_MOVES_MAP: ReadonlyMap<string, PokemonMovePair> = new Map(
  RAW_MOVES_GEN1.map(([normalName, normalVfx, ultName, ultVfx], idx) => {
    const id = `pkmn-${String(idx + 1).padStart(3, '0')}`;
    return [
      id,
      {
        normalMove: mv(normalName, normalVfx),
        ultimateMove: mv(ultName, ultVfx),
      },
    ];
  }),
);

export function getPokemonMoves(pokemonId: string): PokemonMovePair {
  return (
    POKEMON_MOVES_MAP.get(pokemonId) ?? {
      normalMove: mv('電光一閃', 'tackle-impact'),
      ultimateMove: mv('破壞光線', 'solar-beam'),
    }
  );
}
