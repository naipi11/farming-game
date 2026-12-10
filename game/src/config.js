// Golden Acre — shared constants: canvas size, field layout,
// crop definitions, seasons and the win goal. Nothing here knows
// about rendering or input; state.js and render.js both read it.

export const CANVAS_W = 1280;
export const CANVAS_H = 720;

// Field grid: 6 columns x 4 rows of plots.
export const FIELD = {
  x: 28,
  y: 84,
  cols: 6,
  rows: 4,
  plotW: 128,
  plotH: 118,
  gapX: 12,
  gapY: 12,
};

// Right-hand panel.
export const PANEL = { x: 884, y: 84, w: 368, h: 556 };
export const HUD_H = 68;
export const TOOLBAR_Y = 652;

export const DAYS_PER_SEASON = 7;
export const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];
export const SEASON_COLORS = ['#7ec850', '#f2b234', '#e07840', '#9fc4e8'];

// The crop the season favours sells for +50%.
export const SEASON_CROP = {
  Spring: 'carrot',
  Summer: 'tomato',
  Autumn: 'pumpkin',
  Winter: 'wheat',
};

// Crop: growDays is days to maturity when watered every day.
// An unwatered day grows half as fast. sell is the base price.
export const CROPS = {
  wheat: {
    id: 'wheat', name: 'Wheat', seedCost: 5, sell: 12, growDays: 2,
    sprout: '#8fd45a', mid: '#5da83a', ripe: '#e8b93c',
    icon: 'wheat',
  },
  carrot: {
    id: 'carrot', name: 'Carrot', seedCost: 8, sell: 20, growDays: 3,
    sprout: '#6fc24a', mid: '#3f9e33', ripe: '#e87828',
    icon: 'carrot',
  },
  tomato: {
    id: 'tomato', name: 'Tomato', seedCost: 12, sell: 30, growDays: 3,
    sprout: '#6fc24a', mid: '#2f8f2a', ripe: '#d9382b',
    icon: 'tomato',
  },
  pumpkin: {
    id: 'pumpkin', name: 'Pumpkin', seedCost: 20, sell: 55, growDays: 5,
    sprout: '#6fc24a', mid: '#2f8f2a', ripe: '#e8862a',
    icon: 'pumpkin',
  },
};
export const CROP_ORDER = ['wheat', 'carrot', 'tomato', 'pumpkin'];

// Tools, in toolbar order. Keys 1-4 select them.
export const TOOLS = [
  { id: 'hoe', name: 'Hoe', key: '1', hint: 'Till soil' },
  { id: 'seed', name: 'Seeds', key: '2', hint: 'Plant seed' },
  { id: 'water', name: 'Water', key: '3', hint: 'Water crop' },
  { id: 'harvest', name: 'Sickle', key: '4', hint: 'Harvest ripe crop' },
];

export const GOAL_GOLD = 600; // total gold earned to win the Harvest Festival
export const GOAL_LAST_DAY = 21; // end of Autumn: win checked at dawn of day 22

export const START_GOLD = 40;
export const START_SEEDS = { wheat: 3, carrot: 2, tomato: 0, pumpkin: 0 };

// One order per season: sell this many of this crop before the
// season ends for a bonus.
export function orderForSeason(seasonIndex) {
  const season = SEASONS[seasonIndex % 4];
  const crop = SEASON_CROP[season];
  const amount = 3 + seasonIndex; // 3, 4, 5, 6 ...
  return { crop, amount, bonus: 30 + seasonIndex * 15, season };
}
