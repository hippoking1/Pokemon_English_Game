import type { ItemId } from '../types/domain';
import type { IconName } from '../ui/feedback';

export interface ShopItemDefinition {
  readonly id: ItemId;
  readonly name: string;
  readonly description: string;
  readonly price: number;
  readonly category: 'ball' | 'battle' | 'energy';
  readonly captureRate?: number;
  readonly iconName: IconName;
}

export const SHOP_ITEMS: readonly ShopItemDefinition[] = [
  {
    id: 'pokeball',
    name: '精靈球',
    description: '標準捕獲球（無限免費補充），基礎捕獲率 78%。',
    price: 0,
    category: 'ball',
    captureRate: 0.78,
    iconName: 'circle-dot',
  },
  {
    id: 'greatball',
    name: '超級球',
    description: '性能強化的精靈球，捕獲率提升至 92%。',
    price: 25,
    category: 'ball',
    captureRate: 0.92,
    iconName: 'disc',
  },
  {
    id: 'ultraball',
    name: '高級球',
    description: '頂級特製品，對體力耗盡的寶可夢 100% 必中收服。',
    price: 50,
    category: 'ball',
    captureRate: 1.0,
    iconName: 'target',
  },
  {
    id: 'potion',
    name: '傷藥',
    description: '對戰中立刻回復我方夥伴 50% 最大生命值。',
    price: 20,
    category: 'battle',
    iconName: 'heart-pulse',
  },
  {
    id: 'hint_card',
    name: '思路提示卡',
    description: '選擇題刪除 2 個錯誤干擾項，拼字題自動揭示下一個正確字母。',
    price: 15,
    category: 'battle',
    iconName: 'sparkles',
  },
  {
    id: 'energy_drink',
    name: '活力能量飲',
    description: '立即補充 5 分鐘今日學習能量，可繼續冒險對戰。',
    price: 40,
    category: 'energy',
    iconName: 'zap',
  },
];

export const ITEM_MAP = new Map<ItemId, ShopItemDefinition>(
  SHOP_ITEMS.map((item) => [item.id, item]),
);
