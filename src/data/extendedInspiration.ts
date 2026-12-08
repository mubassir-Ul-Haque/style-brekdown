export type InspirationCategoryId =
  | 'color-typography'
  | 'hooks-subtitles'
  | 'broll-stylization'
  | 'fullscreen-animations';

export interface CuratedInspirationExample {
  id: string;
  categoryId: InspirationCategoryId;
  categoryLabel: string;
  title: string;
  sourcePlatform: string;
  referenceSearchQuery: string;
  referenceUrl: string;
  imageUrl: string;
  visualBreakdown: string;
  editingTakeaway: string;
}

export interface CategoryMasterBoardSpec {
  id: 'overview' | 'color-typography' | 'hooks-subtitles' | 'broll-animations';
  title: string;
  subtitle: string;
  categoryTag: string;
  imageIds: string[];
  ruleCategoryIds: string[];
}

export const BLUEPRINT_BOARD_URL = '/assets/boards/visual_system_board_1796719954933.jpg';

export const CATEGORY_MASTER_BOARD_SPECS: CategoryMasterBoardSpec[] = [
  {
    id: 'color-typography',
    title: 'Board 01 · Color Extraction & Typography Board',
    subtitle:
      'Compiled from provided training frames #1–#6: raw frame sampling, 4-color tinted palette derivation, and 300–400 vs 600–700 weight pairing.',
    categoryTag: 'Color & Typography',
    imageIds: ['img-01', 'img-02', 'img-04', 'img-05', 'img-06', 'img-22'],
    ruleCategoryIds: ['color-theory', 'typography-hierarchy'],
  },
  {
    id: 'hooks-subtitles',
    title: 'Board 02 · Hook Framing, Lower Thirds & Subtitles Board',
    subtitle:
      'Compiled from provided training frames #23–#28: 50/50 upper speaker + lower hook zone, bottom-left role callout, and 6–8 word caption beats.',
    categoryTag: 'Hook & Subtitles',
    imageIds: ['img-23', 'img-24', 'img-25', 'img-27', 'img-28', 'img-29'],
    ruleCategoryIds: ['hook-design', 'a-roll-composition', 'subtitle-design', 'lower-thirds'],
  },
  {
    id: 'broll-animations',
    title: 'Board 03 · Stylized B-Roll & 4 Full-Screen Archetypes Board',
    subtitle:
      'Compiled from provided training frames #30–#39: edge vignettes, tracked selector boxes, leading lines, and the 4 full-screen card layouts.',
    categoryTag: 'B-Roll & Full-Screen Motion',
    imageIds: ['img-30', 'img-32', 'img-34', 'img-35', 'img-36', 'img-39'],
    ruleCategoryIds: [
      'broll-footage',
      'broll-images',
      'two-object-layouts',
      'graphs-numbers',
      'fullscreen-animations',
      '3d-object-presentation',
    ],
  },
];

export const CURATED_EXTENDED_EXAMPLES: CuratedInspirationExample[] = [
  {
    id: 'ext-color-type-1',
    categoryId: 'color-typography',
    categoryLabel: 'Color & Typography',
    title: 'Editorial Kinetic Type & Tinted Neutrals Specimen',
    sourcePlatform: 'Pinterest · Behance Motion Type',
    referenceSearchQuery: 'Editorial typography motion design short form reel',
    referenceUrl: 'https://www.pinterest.com/search/pins/?q=editorial%20typography%20motion%20design',
    imageUrl: '/assets/boards/ext_color_type_editorial_1796721194837.jpg',
    visualBreakdown:
      'Uses four restrained color tokens (#F6EBE2 cream, #FACE7C amber, #6B8CAE slate blue, #9A3412 terracotta) on deep #141210 charcoal. Pairs clean 300–500 geometric sans copy with high-contrast 700 bold headlines and large italic serif focal phrases.',
    editingTakeaway:
      'Keep body speech weights light (300–400) so single italic or bold accent keywords create immediate scanning contrast without rainbow gradients.',
  },
  {
    id: 'ext-hook-split-1',
    categoryId: 'hooks-subtitles',
    categoryLabel: 'Hook & Subtitles',
    title: '9:16 Split Hook Zone & 6-Word Beat Rhythm',
    sourcePlatform: 'Behance · Ali Abdaal / Clean-Tech Hooks',
    referenceSearchQuery: 'Short form video text animation hook design 9:16',
    referenceUrl: 'https://www.behance.net/search/projects/kinetic%20typography%20reel',
    imageUrl: '/assets/boards/ext_hook_split_framer_1796721194519.jpg',
    visualBreakdown:
      'Reserves the top 50% strictly for speaker eye-line and facial connection while placing a crisp 3-tier asymmetric typography stack in the lower half, anchored by a bottom-left name/title lower third.',
    editingTakeaway:
      'Chunk subtitles into natural 6–8 word micro-beats inside safe zones and highlight only 1–2 focal words per cut.',
  },
  {
    id: 'ext-broll-selector-1',
    categoryId: 'broll-stylization',
    categoryLabel: 'B-Roll Stylization',
    title: 'Vignetted Grain Footage + Tracked Selector Callout',
    sourcePlatform: 'Behance · Iman Gadzhi / Documentary B-Roll',
    referenceSearchQuery: 'UI kinetic text overlay video tracked selector box',
    referenceUrl: 'https://www.behance.net/search/projects/social%20media%20motion%20design',
    imageUrl: '/assets/boards/ext_broll_selector_pan_1796721196569.jpg',
    visualBreakdown:
      'Combines moody film grain and soft radial edge blur with a razor-thin 1px glowing tracked bounding box around the hardware subject and a curved vector arrow pointing to left-aligned sans captions.',
    editingTakeaway:
      'Darken and blur the outer perimeter of busy footage before placing 1px selector lines and arrows so UI graphics never fight background noise.',
  },
  {
    id: 'ext-fullscreen-grid-1',
    categoryId: 'fullscreen-animations',
    categoryLabel: 'Full-Screen Animations',
    title: 'Four Editorial Motion Card Archetypes (2×2 Grid)',
    sourcePlatform: 'Pinterest · Devin Jatho / Editorial Cards',
    referenceSearchQuery: 'Explainer video motion graphics minimal card layout',
    referenceUrl: 'https://www.pinterest.com/search/pins/?q=kinetic%20typography%20motion%20graphics%20aesthetic',
    imageUrl: '/assets/boards/ext_fullscreen_motion_grid_1796721197162.jpg',
    visualBreakdown:
      'Contrasts four minimal scene layouts on warm off-black: asymmetric two-object split with cast shadow, high-whitespace bar chart, 2px cream-bordered multi-frame photo collage, and centered 3D focal card.',
    editingTakeaway:
      'Match each script sentence to one clean spatial archetype instead of stacking unrelated icons and clutter on a single card.',
  },
];
