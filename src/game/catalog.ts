import { CatalogItem, HamsterBreedId, HamsterBreedSpec, PlacedItem, TextureVariantOption } from './types';

export const GRID_SIZE = 6; // 6x6 cozy floor tiles (each 1.0 unit)

export const HAMSTER_BREEDS: Record<HamsterBreedId, HamsterBreedSpec> = {
  syrian: {
    id: 'syrian',
    name: 'Golden Syrian',
    subtitle: 'Warm cinnamon saddle, velvety cream belly, gentle & affectionate',
    primaryColor: '#C98344',
    secondaryColor: '#DDA163',
    bellyColor: '#F7EFE4',
    earInnerColor: '#E4A8A4',
    scale: 1.05,
    chubbiness: 1.0,
    swatchHex: ['#C98344', '#F7EFE4'],
  },
  winter_white: {
    id: 'winter_white',
    name: 'Winter White Dwarf',
    subtitle: 'Plump snowy silver-grey coat with a soft charcoal dorsal stripe',
    primaryColor: '#D6D4D0',
    secondaryColor: '#B5B4B0',
    bellyColor: '#FAF9F6',
    stripeColor: '#6A6A6C',
    earInnerColor: '#D9A7A8',
    scale: 0.94,
    chubbiness: 1.12,
    swatchHex: ['#D6D4D0', '#6A6A6C'],
  },
  roborovski: {
    id: 'roborovski',
    name: 'Roborovski Dwarf',
    subtitle: 'Petite sandy honey coat with signature white eyebrows and speedy paws',
    primaryColor: '#D2A673',
    secondaryColor: '#B98A54',
    bellyColor: '#FCF8F0',
    eyebrowColor: '#FFFDF8',
    earInnerColor: '#DFABA2',
    scale: 0.85,
    chubbiness: 1.04,
    swatchHex: ['#D2A673', '#FFFDF8'],
  },
};

const WOOD_VARIANTS: TextureVariantOption[] = [
  { id: 'honey_oak', label: 'Honey Oak', primaryHex: '#BC8C5B', secondaryHex: '#7D5436', pattern: 'solid' },
  { id: 'smoked_walnut', label: 'Smoked Walnut', primaryHex: '#6F4C35', secondaryHex: '#4A3121', pattern: 'solid' },
  { id: 'cream_birch', label: 'Nordic Birch', primaryHex: '#DFC9AA', secondaryHex: '#B69973', pattern: 'solid' },
  { id: 'sage_painted', label: 'Sage Painted', primaryHex: '#849E88', secondaryHex: '#5C7461', pattern: 'solid' },
];

const FABRIC_SOFA_VARIANTS: TextureVariantOption[] = [
  { id: 'oat_linen', label: 'Oat Linen', primaryHex: '#E9DFCF', secondaryHex: '#B68A5D', pattern: 'solid' },
  { id: 'sage_velvet', label: 'Sage Velvet', primaryHex: '#78967E', secondaryHex: '#6F4C35', pattern: 'corduroy' },
  { id: 'rust_corduroy', label: 'Rust Corduroy', primaryHex: '#B86549', secondaryHex: '#7D5436', pattern: 'corduroy' },
  { id: 'indigo_weave', label: 'Dusk Indigo', primaryHex: '#566885', secondaryHex: '#8C623D', pattern: 'solid' },
];

const CARPET_VARIANTS: TextureVariantOption[] = [
  { id: 'nordic_diamond', label: 'Nordic Diamond', primaryHex: '#EFE6D8', secondaryHex: '#9C7E63', pattern: 'diamond' },
  { id: 'terracotta_kilim', label: 'Terracotta Kilim', primaryHex: '#C87355', secondaryHex: '#F0DEC8', pattern: 'kilim' },
  { id: 'sage_botanical', label: 'Sage Botanical', primaryHex: '#7D9982', secondaryHex: '#E9EFE6', pattern: 'botanical' },
  { id: 'cozy_plaid', label: 'Walnut Plaid', primaryHex: '#C79B6B', secondaryHex: '#5A4638', pattern: 'plaid' },
];

const RUG_VARIANTS: TextureVariantOption[] = [
  { id: 'terracotta_rings', label: 'Terracotta Braid', primaryHex: '#C87D55', secondaryHex: '#EBDCC8', pattern: 'rings' },
  { id: 'sage_rings', label: 'Sage Meadow', primaryHex: '#78967E', secondaryHex: '#EFF2EA', pattern: 'rings' },
  { id: 'coastal_rings', label: 'Coastal Slate', primaryHex: '#64839E', secondaryHex: '#EAE5DC', pattern: 'rings' },
  { id: 'honey_rings', label: 'Honey Oat', primaryHex: '#D1A054', secondaryHex: '#F7EFE0', pattern: 'rings' },
];

const POUF_VARIANTS: TextureVariantOption[] = [
  { id: 'meadow_sage', label: 'Meadow Sage', primaryHex: '#7D9985', secondaryHex: '#EFE6D8', pattern: 'corduroy' },
  { id: 'warm_blush', label: 'Dusty Blush', primaryHex: '#CF8F84', secondaryHex: '#F5ECE2', pattern: 'corduroy' },
  { id: 'honey_ochre', label: 'Honey Ochre', primaryHex: '#D49E48', secondaryHex: '#F6EEDB', pattern: 'corduroy' },
  { id: 'slate_blue', label: 'Twilight Slate', primaryHex: '#637691', secondaryHex: '#E8E3DA', pattern: 'corduroy' },
];

const HIDEOUT_VARIANTS: TextureVariantOption[] = [
  { id: 'oak_blush', label: 'Oak & Blush', primaryHex: '#BC8C5B', secondaryHex: '#D98B7C', pattern: 'solid' },
  { id: 'walnut_sage', label: 'Walnut & Sage', primaryHex: '#755037', secondaryHex: '#7F9E84', pattern: 'solid' },
  { id: 'birch_honey', label: 'Birch & Honey', primaryHex: '#DFC7A5', secondaryHex: '#E0B263', pattern: 'solid' },
];

export const CATALOG_ITEMS: CatalogItem[] = [
  // ==================== TREATS (FREE!) ====================
  {
    id: 'sunflower_seed',
    name: 'Sunflower Seeds',
    category: 'treat',
    price: 0,
    description: 'Crunchy roasted striped seeds. Every hamster’s classic favorite.',
    accentHex: '#4F4942',
    secondaryHex: '#E8DFCF',
    hungerBoost: 18,
    happinessBoost: 10,
  },
  {
    id: 'carrot_coin',
    name: 'Sweet Carrot Coins',
    category: 'treat',
    price: 0,
    description: 'Crisp garden carrot slices packed with sweet crunch.',
    accentHex: '#E07A38',
    secondaryHex: '#6E9958',
    hungerBoost: 24,
    happinessBoost: 12,
    thirstBoost: 6,
  },
  {
    id: 'strawberry_slice',
    name: 'Fresh Strawberry',
    category: 'treat',
    price: 0,
    description: 'Juicy ruby berry wedge that boosts mood and hydrates too.',
    accentHex: '#C94A4A',
    secondaryHex: '#5D8C51',
    hungerBoost: 20,
    happinessBoost: 22,
    thirstBoost: 16,
  },
  {
    id: 'yogurt_drop',
    name: 'Vanilla Yogurt Drops',
    category: 'treat',
    price: 0,
    description: 'Creamy melt-in-mouth bites for an instant bliss boost.',
    accentHex: '#F3E7D3',
    secondaryHex: '#D8B98E',
    hungerBoost: 16,
    happinessBoost: 28,
  },
  {
    id: 'honey_biscuit',
    name: 'Honey Oat Biscuit',
    category: 'treat',
    price: 0,
    description: 'Hearty baked oat star glazed with clover honey.',
    accentHex: '#C98A3A',
    secondaryHex: '#EDD3A2',
    hungerBoost: 38,
    happinessBoost: 20,
  },
  {
    id: 'cheese_cube',
    name: 'Aged Cheese Cube',
    category: 'treat',
    price: 0,
    unlockRoom: 'kitchen',
    description: 'Savory little farmhouse cheddar cube from the kitchen pantry.',
    accentHex: '#F2C14E',
    secondaryHex: '#D99B26',
    hungerBoost: 26,
    happinessBoost: 22,
  },
  {
    id: 'picnic_berry',
    name: 'Picnic Wild Berry',
    category: 'treat',
    price: 0,
    unlockRoom: 'playground',
    description: 'Plump sun-ripened park blueberry bursting with refreshing juice.',
    accentHex: '#5B62B3',
    secondaryHex: '#5E9157',
    hungerBoost: 18,
    happinessBoost: 18,
    thirstBoost: 18,
  },
  {
    id: 'teachers_apple',
    name: "Teacher's Apple Wedge",
    category: 'treat',
    price: 0,
    unlockRoom: 'classroom',
    description: 'Crisp orchard apple slice kept shiny on the homeroom desk.',
    accentHex: '#D1493F',
    secondaryHex: '#F7E7C2',
    hungerBoost: 22,
    happinessBoost: 20,
    thirstBoost: 14,
  },

  // ==================== INTERACTIVE TOYS ====================
  {
    id: 'cedar_wheel',
    name: 'Deluxe Exercise Wheel',
    category: 'toy',
    price: 65,
    description: 'Generous, ergonomic wide-track cedar wheel with cork grip for comfy sprints.',
    accentHex: '#B67B4B',
    secondaryHex: '#D8B288',
    gridWidth: 2,
    gridDepth: 1,
    interactiveRole: 'wheel',
    textureVariants: WOOD_VARIANTS,
  },
  {
    id: 'play_ball',
    name: 'Rolling Jingle Ball',
    category: 'toy',
    price: 45,
    description: 'Physics-rolling play ball your hamster pushes around the room.',
    accentHex: '#D98B5F',
    secondaryHex: '#F3DFC8',
    gridWidth: 1,
    gridDepth: 1,
    interactiveRole: 'ball',
    textureVariants: POUF_VARIANTS,
  },
  {
    id: 'cork_tunnel',
    name: 'Natural Cork Tunnel',
    category: 'toy',
    price: 55,
    description: 'Hollow mossy bark tunnel with peepholes for curious exploring.',
    accentHex: '#7A5B44',
    secondaryHex: '#6F8B5D',
    gridWidth: 2,
    gridDepth: 1,
    interactiveRole: 'tunnel',
  },
  {
    id: 'wooden_seesaw',
    name: 'Oak Balance Seesaw',
    category: 'toy',
    price: 60,
    description: 'Hinged wooden rocker that tilts with physics when nudged.',
    accentHex: '#C49563',
    secondaryHex: '#94683E',
    gridWidth: 2,
    gridDepth: 1,
    interactiveRole: 'seesaw',
    textureVariants: WOOD_VARIANTS,
  },
  {
    id: 'climbing_bridge',
    name: 'Pastel Arch Bridge',
    category: 'toy',
    price: 75,
    description: 'Curved dowel ladder bridge for climbing adventures and cozy shade.',
    accentHex: '#84A38C',
    secondaryHex: '#D9A773',
    gridWidth: 2,
    gridDepth: 1,
    interactiveRole: 'tunnel',
  },
  {
    id: 'dig_box',
    name: 'Deep Bedding Dig Box',
    category: 'toy',
    price: 70,
    description: 'Slatted timber burrow box packed with fluffy paper bedding for digging & hidden coins.',
    accentHex: '#C49563',
    secondaryHex: '#EFE6D8',
    gridWidth: 2,
    gridDepth: 1,
    interactiveRole: 'dig_box',
    textureVariants: WOOD_VARIANTS,
  },
  {
    id: 'chew_stand',
    name: 'Millet & Applewood Chew',
    category: 'toy',
    price: 40,
    description: 'Upright golden millet sprays and crisp applewood twigs for healthy gnawing.',
    accentHex: '#D6A64F',
    secondaryHex: '#8F643E',
    gridWidth: 1,
    gridDepth: 1,
    interactiveRole: 'chew',
    textureVariants: WOOD_VARIANTS,
  },
  {
    id: 'rolling_pin_chew',
    name: 'Rolling-Pin Chew',
    category: 'toy',
    price: 65,
    unlockRoom: 'kitchen',
    description: 'Miniature baker rolling pin wrapped with oat-straw chew rings on a timber cradle.',
    accentHex: '#D4A56E',
    secondaryHex: '#9E6B3E',
    gridWidth: 1,
    gridDepth: 1,
    interactiveRole: 'chew',
    textureVariants: WOOD_VARIANTS,
  },
  {
    id: 'swing_set',
    name: 'Wooden Swing Set',
    category: 'toy',
    price: 140,
    unlockRoom: 'playground',
    description: 'A-frame park timber swing that gently rocks back and forth when nudged.',
    accentHex: '#6E9887',
    secondaryHex: '#C98A55',
    gridWidth: 2,
    gridDepth: 1,
    interactiveRole: 'seesaw',
  },
  {
    id: 'merry_go_round',
    name: 'Merry-Go-Round',
    category: 'toy',
    price: 130,
    unlockRoom: 'playground',
    description: 'Colorful playground spinner carousel with grab bars — works for Wheel Sprint!',
    accentHex: '#E06D53',
    secondaryHex: '#F2C14E',
    gridWidth: 1,
    gridDepth: 1,
    interactiveRole: 'wheel',
  },
  {
    id: 'spinning_globe',
    name: 'Spinning World Globe',
    category: 'toy',
    price: 85,
    unlockRoom: 'classroom',
    description: 'Painted classroom world-globe ball that rolls across the floor when nudged.',
    accentHex: '#5B9AC4',
    secondaryHex: '#7BB66E',
    gridWidth: 1,
    gridDepth: 1,
    interactiveRole: 'ball',
  },
  {
    id: 'sand_bath',
    name: 'Ceramic Sand Bath',
    category: 'furniture',
    price: 60,
    description: 'Smooth glazed basin filled with fine bathing sand for fluffy rolling. Long-press to sift.',
    accentHex: '#E5CFA6',
    secondaryHex: '#7D9985',
    gridWidth: 1,
    gridDepth: 1,
    interactiveRole: 'sand_bath',
    textureVariants: POUF_VARIANTS,
  },

  // ==================== FURNITURE & DECOR ====================
  {
    id: 'rect_carpet',
    name: 'Woven Area Carpet',
    category: 'furniture',
    price: 55,
    description: 'Plush 3×2 rectangular fringed carpet with 4 selectable woven textures.',
    accentHex: '#C87355',
    secondaryHex: '#EFE6D8',
    gridWidth: 3,
    gridDepth: 2,
    walkable: true,
    interactiveRole: 'decor',
    textureVariants: CARPET_VARIANTS,
  },
  {
    id: 'cozy_sofa',
    name: 'Scandinavian Lounge Sofa',
    category: 'furniture',
    price: 95,
    description: 'Upholstered miniature oak sofa with plump cushions and 4 fabric finishes.',
    accentHex: '#78967E',
    secondaryHex: '#B68A5D',
    gridWidth: 2,
    gridDepth: 1,
    interactiveRole: 'perch',
    textureVariants: FABRIC_SOFA_VARIANTS,
  },
  {
    id: 'coffee_table',
    name: 'Oak Tea Coffee Table',
    category: 'furniture',
    price: 65,
    description: 'Low slatted timber table styled with a miniature stoneware mug & book.',
    accentHex: '#BC8C5B',
    secondaryHex: '#EFE6D8',
    gridWidth: 2,
    gridDepth: 1,
    interactiveRole: 'decor',
    textureVariants: WOOD_VARIANTS,
  },
  {
    id: 'record_console',
    name: 'Vinyl Hi-Fi Credenza',
    category: 'furniture',
    price: 110,
    description: 'Mid-century audio cabinet with brass turntable. Tap to play cozy lo-fi vinyl!',
    accentHex: '#7D5436',
    secondaryHex: '#D4A84E',
    gridWidth: 2,
    gridDepth: 1,
    interactiveRole: 'music',
    textureVariants: WOOD_VARIANTS,
  },
  {
    id: 'wooden_loft',
    name: 'Lookout Play Loft',
    category: 'furniture',
    price: 80,
    description: 'Elevated timber perch with climbing ramp and plush felt top cushion.',
    accentHex: '#C49563',
    secondaryHex: '#849E88',
    gridWidth: 1,
    gridDepth: 1,
    interactiveRole: 'perch',
    textureVariants: HIDEOUT_VARIANTS,
  },
  {
    id: 'hideout_bed',
    name: 'Woven Hideout Nest',
    category: 'furniture',
    price: 55,
    description: 'Snug domed wood & quilted nest where your hamster curls up to nap & stash snacks.',
    accentHex: '#C59A6C',
    secondaryHex: '#D98B7C',
    gridWidth: 1,
    gridDepth: 1,
    interactiveRole: 'bed',
    textureVariants: HIDEOUT_VARIANTS,
  },
  {
    id: 'plush_donut_bed',
    name: 'Plush Donut Cushion Bed',
    category: 'furniture',
    price: 65,
    description: 'Deep bolstered velvet cushion bed generously sized for curled-up hamster naps.',
    accentHex: '#CF8F84',
    secondaryHex: '#F5ECE2',
    gridWidth: 1,
    gridDepth: 1,
    interactiveRole: 'bed',
    textureVariants: POUF_VARIANTS,
  },
  {
    id: 'mushroom_house',
    name: 'Toadstool Cottage House',
    category: 'furniture',
    price: 110,
    description: 'Spacious fairytale mushroom house with a wide arched doorway & cozy bedding inside.',
    accentHex: '#C85D4F',
    secondaryHex: '#F6EDE0',
    gridWidth: 2,
    gridDepth: 2,
    interactiveRole: 'bed',
    textureVariants: POUF_VARIANTS,
  },
  {
    id: 'cedar_cabin',
    name: 'Cedar Log Cabin House',
    category: 'furniture',
    price: 125,
    description: 'Roomy pitched-roof timber cabin with miniature window & soft hay bed inside.',
    accentHex: '#A67247',
    secondaryHex: '#6E4A2F',
    gridWidth: 2,
    gridDepth: 2,
    interactiveRole: 'bed',
    textureVariants: WOOD_VARIANTS,
  },
  {
    id: 'canopy_bed',
    name: 'Canopy Hammock Bed',
    category: 'furniture',
    price: 95,
    description: 'Wide oak four-poster hamster bed with draped linen canopy and plump mattress.',
    accentHex: '#78967E',
    secondaryHex: '#E9DFCF',
    gridWidth: 2,
    gridDepth: 1,
    interactiveRole: 'bed',
    textureVariants: FABRIC_SOFA_VARIANTS,
  },
  {
    id: 'water_station',
    name: 'Glass Water Stand',
    category: 'furniture',
    price: 40,
    description: 'Brass-spout glass sipper on an oak frame. Tap to drink, long-press to refill.',
    accentHex: '#7CB3CC',
    secondaryHex: '#B68A5D',
    gridWidth: 1,
    gridDepth: 1,
    interactiveRole: 'water',
  },
  {
    id: 'food_bowl',
    name: 'Glazed Ceramic Bowl',
    category: 'furniture',
    price: 35,
    description: 'Speckled stoneware dish brimming with wholesome grains.',
    accentHex: '#5E8075',
    secondaryHex: '#E8DEC8',
    gridWidth: 1,
    gridDepth: 1,
    interactiveRole: 'food',
  },
  {
    id: 'floor_lamp',
    name: 'Brass Linen Floor Lamp',
    category: 'furniture',
    price: 70,
    description: 'Tap to switch on/off; long-press to cycle warm brightness levels.',
    accentHex: '#D9A84E',
    secondaryHex: '#F2E7D3',
    gridWidth: 1,
    gridDepth: 1,
    interactiveRole: 'lamp',
  },
  {
    id: 'woven_rug',
    name: 'Braided Round Rug',
    category: 'furniture',
    price: 45,
    description: 'Soft circular braided rug with 4 colorways your hamster can scurry over.',
    accentHex: '#C87D55',
    secondaryHex: '#EBDCC8',
    gridWidth: 2,
    gridDepth: 2,
    walkable: true,
    interactiveRole: 'decor',
    textureVariants: RUG_VARIANTS,
  },
  {
    id: 'monstera_plant',
    name: 'Potted Monstera',
    category: 'furniture',
    price: 50,
    description: 'Lush miniature botanical plant in a matte terracotta pot.',
    accentHex: '#4E7D57',
    secondaryHex: '#C26D4A',
    gridWidth: 1,
    gridDepth: 1,
    interactiveRole: 'decor',
  },
  {
    id: 'mini_bookshelf',
    name: 'Oak Story Bookshelf',
    category: 'furniture',
    price: 90,
    description: 'Handcrafted miniature bookcase with 4 timber finishes & clothbound books.',
    accentHex: '#9C6C44',
    secondaryHex: '#52778A',
    gridWidth: 1,
    gridDepth: 1,
    interactiveRole: 'decor',
    textureVariants: WOOD_VARIANTS,
  },
  {
    id: 'cushion_pouf',
    name: 'Knitted Meadow Pouf',
    category: 'furniture',
    price: 55,
    description: 'Plush tufted linen ottoman with 4 cozy upholstery textures.',
    accentHex: '#7A9682',
    secondaryHex: '#E8DFCF',
    gridWidth: 1,
    gridDepth: 1,
    interactiveRole: 'decor',
    textureVariants: POUF_VARIANTS,
  },
  {
    id: 'fairy_lantern',
    name: 'Glow Firefly Lantern',
    category: 'furniture',
    price: 85,
    description: 'Walnut glass lantern that shimmers softly in twilight and night.',
    accentHex: '#E5B24C',
    secondaryHex: '#6F503B',
    gridWidth: 1,
    gridDepth: 1,
    interactiveRole: 'lamp',
  },
  // ---- KayKit Furniture Bits & Restaurant Bits (CC0) ----
  {
    id: 'kaykit_armchair',
    name: 'Plush Pillow Armchair',
    category: 'furniture',
    price: 85,
    description: 'Cozy tufted reading armchair topped with plump throw pillows (CC0).',
    accentHex: '#C77A57',
    secondaryHex: '#EFE3D0',
    gridWidth: 1,
    gridDepth: 1,
    interactiveRole: 'decor',
  },
  {
    id: 'kaykit_cactus',
    name: 'Terracotta Potted Cactus',
    category: 'furniture',
    price: 45,
    description: 'Charming low-poly desert cactus in a warm clay planter (CC0).',
    accentHex: '#5A8F5E',
    secondaryHex: '#C6744E',
    gridWidth: 1,
    gridDepth: 1,
    interactiveRole: 'decor',
  },
  {
    id: 'kaykit_table_lamp',
    name: 'Cozy Bedside Lamp',
    category: 'furniture',
    price: 60,
    description: 'Warm shaded table lamp that glows softly at dusk and night (CC0).',
    accentHex: '#E5B65C',
    secondaryHex: '#B68456',
    gridWidth: 1,
    gridDepth: 1,
    interactiveRole: 'lamp',
  },
  {
    id: 'kaykit_cabinet',
    name: 'Decorated Side Cabinet',
    category: 'furniture',
    price: 75,
    description: 'Miniature timber cabinet styled with cozy tabletop trinkets (CC0).',
    accentHex: '#A67248',
    secondaryHex: '#DFC7A5',
    gridWidth: 1,
    gridDepth: 1,
    interactiveRole: 'decor',
  },
  {
    id: 'kaykit_bed',
    name: 'Cozy Timber Daybed',
    category: 'furniture',
    price: 95,
    description: 'Snug quilted single bed where your hamster can curl up for naps (CC0).',
    accentHex: '#6F8FA6',
    secondaryHex: '#B88454',
    gridWidth: 2,
    gridDepth: 1,
    interactiveRole: 'bed',
  },
  {
    id: 'kaykit_carrot_crate',
    name: 'Harvest Carrot Crate',
    category: 'furniture',
    price: 50,
    description: 'Slatted wooden pantry crate brimming with crisp garden carrots (CC0).',
    accentHex: '#E07A38',
    secondaryHex: '#A8784A',
    gridWidth: 1,
    gridDepth: 1,
    interactiveRole: 'decor',
  },
  {
    id: 'kaykit_lettuce_crate',
    name: 'Garden Greens Crate',
    category: 'furniture',
    price: 50,
    description: 'Rustic wooden crate packed with fresh crunchy leafy greens (CC0).',
    accentHex: '#6C9B5A',
    secondaryHex: '#A8784A',
    gridWidth: 1,
    gridDepth: 1,
    interactiveRole: 'decor',
  },
  {
    id: 'kaykit_treat_jar',
    name: 'Apothecary Treat Jar',
    category: 'furniture',
    price: 40,
    description: 'Vintage lidded pantry jar for stashing sunflower seeds and snacks (CC0).',
    accentHex: '#8FB7C7',
    secondaryHex: '#C9955A',
    gridWidth: 1,
    gridDepth: 1,
    interactiveRole: 'decor',
  },
  {
    id: 'kaykit_cafe_table',
    name: 'Bistro Tea Table',
    category: 'furniture',
    price: 70,
    description: 'Round miniature café table set for cozy afternoon tea (CC0).',
    accentHex: '#C28A5A',
    secondaryHex: '#F2E7D5',
    gridWidth: 1,
    gridDepth: 1,
    interactiveRole: 'decor',
  },
  {
    id: 'kaykit_kitchen_stool',
    name: 'Bistro Timber Stool',
    category: 'furniture',
    price: 35,
    description: 'Sturdy round wooden perch stool for the kitchen nook (CC0).',
    accentHex: '#B68252',
    secondaryHex: '#7A5234',
    gridWidth: 1,
    gridDepth: 1,
    interactiveRole: 'decor',
  },

  // ---- Kitchen Room Furniture & Care Props ----
  {
    id: 'mini_fridge',
    name: 'Retro Mini Fridge',
    category: 'furniture',
    price: 110,
    unlockRoom: 'kitchen',
    description: 'Mint-enamel retro refrigerator with chrome handle — tap to swing open the door!',
    accentHex: '#8EC3B0',
    secondaryHex: '#F3EDE0',
    gridWidth: 1,
    gridDepth: 1,
    interactiveRole: 'decor',
  },
  {
    id: 'toy_stove',
    name: 'Toy Stove & Oven',
    category: 'furniture',
    price: 120,
    unlockRoom: 'kitchen',
    description: 'Vintage terracotta range with brass knobs, oven window, and copper stockpot.',
    accentHex: '#D9725B',
    secondaryHex: '#3D3531',
    gridWidth: 1,
    gridDepth: 1,
    interactiveRole: 'decor',
  },
  {
    id: 'counter_sink',
    name: 'Counter with Sink',
    category: 'furniture',
    price: 115,
    unlockRoom: 'kitchen',
    description: 'Butcher-block kitchen counter with porcelain basin and fresh drinking spout. Long-press to refill.',
    accentHex: '#E8DFD1',
    secondaryHex: '#6BB8D9',
    gridWidth: 2,
    gridDepth: 1,
    interactiveRole: 'water',
  },
  {
    id: 'teacup_hideout',
    name: 'Teacup Hideout',
    category: 'furniture',
    price: 95,
    unlockRoom: 'kitchen',
    description: 'Oversized rose-glazed porcelain teacup tipped onto a saucer with a plush nap cushion.',
    accentHex: '#E6A49A',
    secondaryHex: '#FAF3E8',
    gridWidth: 1,
    gridDepth: 1,
    interactiveRole: 'bed',
  },
  {
    id: 'fruit_bowl_table',
    name: 'Fruit Bowl Table',
    category: 'furniture',
    price: 85,
    unlockRoom: 'kitchen',
    description: 'Low pedestal kitchen table topped with a stoneware grain & fruit bowl. Long-press to refill.',
    accentHex: '#C8925E',
    secondaryHex: '#E27A34',
    gridWidth: 1,
    gridDepth: 1,
    interactiveRole: 'food',
  },

  // ---- Playground Room Furniture & Care Props ----
  {
    id: 'mini_slide',
    name: 'Mini Park Slide',
    category: 'furniture',
    price: 135,
    unlockRoom: 'playground',
    description: 'Sunny tangerine playground chute with wooden ladder steps and a lookout top platform.',
    accentHex: '#E28743',
    secondaryHex: '#5B9279',
    gridWidth: 2,
    gridDepth: 1,
    interactiveRole: 'perch',
  },
  {
    id: 'sandbox',
    name: 'Timber Sandbox',
    category: 'furniture',
    price: 150,
    unlockRoom: 'playground',
    description: 'Roomy 2×2 cedar park sandbox with corner seats, sand bucket, and fluffy bathing sand.',
    accentHex: '#E7D3AD',
    secondaryHex: '#B87D4B',
    gridWidth: 2,
    gridDepth: 2,
    interactiveRole: 'sand_bath',
  },
  {
    id: 'hopscotch_mat',
    name: 'Hopscotch Mat',
    category: 'furniture',
    price: 75,
    unlockRoom: 'playground',
    description: 'Walkable pastel chalk-numbered hopscotch runner rug for joyful park zoomies.',
    accentHex: '#8FB8DE',
    secondaryHex: '#F4D35E',
    gridWidth: 1,
    gridDepth: 2,
    walkable: true,
    interactiveRole: 'decor',
  },
  {
    id: 'park_bench',
    name: 'Cozy Park Bench',
    category: 'furniture',
    price: 105,
    unlockRoom: 'playground',
    description: 'Slatted oak garden bench with wrought-iron armrests for shady park lounging.',
    accentHex: '#9E6F47',
    secondaryHex: '#3F4E44',
    gridWidth: 2,
    gridDepth: 1,
    interactiveRole: 'decor',
  },

  // ---- Classroom Room Furniture & Care Props ----
  {
    id: 'school_desk',
    name: 'Wooden School Desk',
    category: 'furniture',
    price: 95,
    unlockRoom: 'classroom',
    description: 'Classic oak student desk with steel legs, pencil groove, and notebook lookout perch.',
    accentHex: '#C79561',
    secondaryHex: '#5A6D7C',
    gridWidth: 1,
    gridDepth: 1,
    interactiveRole: 'perch',
  },
  {
    id: 'easel_chalkboard',
    name: 'Easel Chalkboard',
    category: 'furniture',
    price: 110,
    unlockRoom: 'classroom',
    description: 'Standing A-frame slate chalkboard with sunflower math doodles and colored chalk ledge.',
    accentHex: '#355843',
    secondaryHex: '#B88454',
    gridWidth: 1,
    gridDepth: 1,
    interactiveRole: 'decor',
  },
  {
    id: 'pencil_cup_hideout',
    name: 'Pencil-Cup Hideout',
    category: 'furniture',
    price: 100,
    unlockRoom: 'classroom',
    description: 'Cozy desk organizer cup with giant colored pencils, arched doorway, and fleece nap bed.',
    accentHex: '#E6B84D',
    secondaryHex: '#D96B52',
    gridWidth: 1,
    gridDepth: 1,
    interactiveRole: 'bed',
  },
  {
    id: 'book_stack_stairs',
    name: 'Book-Stack Stairs',
    category: 'furniture',
    price: 90,
    unlockRoom: 'classroom',
    description: 'Spiral staircase of cloth-bound encyclopedias with gilded spines for high lookout perching.',
    accentHex: '#8B4F4B',
    secondaryHex: '#4F778B',
    gridWidth: 1,
    gridDepth: 1,
    interactiveRole: 'perch',
  },
  {
    id: 'abacus',
    name: 'Beaded Abacus',
    category: 'furniture',
    price: 95,
    unlockRoom: 'classroom',
    description: 'Colorful wooden counting frame — tap to toggle cheerful classroom tunes and grooving!',
    accentHex: '#C98A55',
    secondaryHex: '#D96B52',
    gridWidth: 1,
    gridDepth: 1,
    interactiveRole: 'music',
  },

  // ==================== FLOOR TYPES ====================
  {
    id: 'fl_warm_oak',
    name: 'Honey Oak Planks',
    category: 'floor',
    price: 0,
    description: 'Classic warm satin oak hardwood floorboards with soft grain.',
    accentHex: '#C8A074',
    secondaryHex: '#9C734B',
    floorStyle: 'warm_oak',
  },
  {
    id: 'fl_birch_herringbone',
    name: 'Birch Herringbone',
    category: 'floor',
    price: 65,
    description: 'Airy Scandinavian pale birch parquet laid in classic herringbone.',
    accentHex: '#E2CEB0',
    secondaryHex: '#C5AC87',
    floorStyle: 'birch_herringbone',
  },
  {
    id: 'fl_smoked_walnut',
    name: 'Smoked Walnut',
    category: 'floor',
    price: 75,
    description: 'Rich espresso-tinted walnut timber planks for moody lamp-lit evenings.',
    accentHex: '#6D4B35',
    secondaryHex: '#483021',
    floorStyle: 'smoked_walnut',
  },
  {
    id: 'fl_terracotta_tile',
    name: 'Sunbaked Terracotta',
    category: 'floor',
    price: 70,
    description: 'Hand-pressed clay courtyard tiles with warm sandy lime grout.',
    accentHex: '#C47755',
    secondaryHex: '#DECDBB',
    floorStyle: 'terracotta_tile',
  },
  {
    id: 'fl_tatami_weave',
    name: 'Woven Tatami Mats',
    category: 'floor',
    price: 85,
    description: 'Calm Japanese rush-straw mats edged with deep forest cotton trim.',
    accentHex: '#C8C395',
    secondaryHex: '#4B5B45',
    floorStyle: 'tatami_weave',
  },
  {
    id: 'fl_sage_checker',
    name: 'Cream & Sage Check',
    category: 'floor',
    price: 80,
    description: 'Vintage cottage diagonal stone tiles in soft cream and eucalyptus.',
    accentHex: '#B6C7B5',
    secondaryHex: '#F0EAE0',
    floorStyle: 'sage_checker',
  },
  {
    id: 'fl_kitchen_checker',
    name: 'Diner Terracotta Check',
    category: 'floor',
    price: 75,
    unlockRoom: 'kitchen',
    description: 'Warm baked-clay and buttercream checkerboard kitchen quarry tiles.',
    accentHex: '#D47B5A',
    secondaryHex: '#F5EFE4',
    floorStyle: 'kitchen_checker',
  },
  {
    id: 'fl_park_grass',
    name: 'Clover Lawn Turf',
    category: 'floor',
    price: 80,
    unlockRoom: 'playground',
    description: 'Soft sunlit meadow grass dotted with tiny white clover blossoms.',
    accentHex: '#6E9E56',
    secondaryHex: '#568341',
    floorStyle: 'park_grass',
  },
  {
    id: 'fl_school_linoleum',
    name: 'Speckled Terrazzo Lino',
    category: 'floor',
    price: 75,
    unlockRoom: 'classroom',
    description: 'Polished cream homeroom linoleum scattered with colorful confetti terrazzo flecks.',
    accentHex: '#E3DDD0',
    secondaryHex: '#8B9AA3',
    floorStyle: 'school_linoleum',
  },

  // ==================== WALLPAPERS ====================
  {
    id: 'wp_oat_linen',
    name: 'Warm Oat Linen',
    category: 'wallpaper',
    price: 0,
    description: 'Soft woven cream plaster with delicate flax texture.',
    accentHex: '#EFE7DA',
    secondaryHex: '#DFD2BE',
    wallpaperStyle: 'oat_linen',
  },
  {
    id: 'wp_sage_stripe',
    name: 'Sage Botanical Stripe',
    category: 'wallpaper',
    price: 55,
    description: 'Serene cottage vertical stripes in muted eucalyptus and cream.',
    accentHex: '#C6D4C2',
    secondaryHex: '#EDF0E8',
    wallpaperStyle: 'sage_stripe',
  },
  {
    id: 'wp_honey_gingham',
    name: 'Honeycomb Gingham',
    category: 'wallpaper',
    price: 65,
    description: 'Cheerful sunlit apricot-and-butter woven cottage check.',
    accentHex: '#E9C896',
    secondaryHex: '#FAF0DC',
    wallpaperStyle: 'honey_gingham',
  },
  {
    id: 'wp_starry_dusk',
    name: 'Starry Dusk Nursery',
    category: 'wallpaper',
    price: 85,
    description: 'Dreamy slate-indigo twilight sky dotted with brushed gold stars.',
    accentHex: '#3C4B66',
    secondaryHex: '#E0BE74',
    wallpaperStyle: 'starry_dusk',
  },
  {
    id: 'wp_terracotta_arch',
    name: 'Terracotta Arch Tile',
    category: 'wallpaper',
    price: 75,
    description: 'Modern mid-century geometric arches in clay, blush, and sand.',
    accentHex: '#D0886B',
    secondaryHex: '#F0DEC9',
    wallpaperStyle: 'terracotta_arch',
  },
  {
    id: 'wp_cedar_slats',
    name: 'Japanese Cedar Slats',
    category: 'wallpaper',
    price: 95,
    description: 'Architectural warm vertical hinoki timber slats for serene calm.',
    accentHex: '#B6865A',
    secondaryHex: '#8C623D',
    wallpaperStyle: 'cedar_slats',
  },
  {
    id: 'wp_kitchen_tile',
    name: 'Cream Subway Tile',
    category: 'wallpaper',
    price: 70,
    unlockRoom: 'kitchen',
    description: 'Glossy ceramic subway tiles with warm grout lines and sage upper plaster.',
    accentHex: '#F4F1EA',
    secondaryHex: '#C6BEB2',
    wallpaperStyle: 'kitchen_tile',
  },
  {
    id: 'wp_classroom_mint',
    name: 'Homeroom Mint Wainscot',
    category: 'wallpaper',
    price: 70,
    unlockRoom: 'classroom',
    description: 'Soft mint-green upper plaster paired with honey-oak classroom wainscoting.',
    accentHex: '#C9DFD2',
    secondaryHex: '#9B734E',
    wallpaperStyle: 'classroom_mint',
  },

  // ==================== WALL ART ====================
  {
    id: 'art_sun_hills',
    name: 'Sunlit Hills Print',
    category: 'wall_art',
    price: 0,
    description: 'Minimalist framed terracotta sun over rolling sage meadows.',
    accentHex: '#D98B5F',
    secondaryHex: '#78967B',
    wallArtStyle: 'sun_hills',
  },
  {
    id: 'art_botanical_fern',
    name: 'Pressed Fern Study',
    category: 'wall_art',
    price: 45,
    description: 'Herbarium-style botanical illustration on warm cotton archival paper.',
    accentHex: '#4E7A56',
    secondaryHex: '#F5EFE4',
    wallArtStyle: 'botanical_fern',
  },
  {
    id: 'art_starry_moon',
    name: 'Golden Moon & Stars',
    category: 'wall_art',
    price: 55,
    description: 'Midnight indigo gouache night sky with gilded crescent moon.',
    accentHex: '#283652',
    secondaryHex: '#EAC46E',
    wallArtStyle: 'starry_moon',
  },
  {
    id: 'art_hamster_folk',
    name: 'Sunflower Hamster Folk',
    category: 'wall_art',
    price: 65,
    description: 'Charming folk-art portrait of a plump hamster holding a sunflower.',
    accentHex: '#D99B43',
    secondaryHex: '#C97B48',
    wallArtStyle: 'hamster_folk',
  },
  {
    id: 'art_indigo_waves',
    name: 'Calm Indigo Waves',
    category: 'wall_art',
    price: 55,
    description: 'Japanese woodblock-inspired serene ocean swells beneath a cream sky.',
    accentHex: '#4A6E8C',
    secondaryHex: '#F0E5D3',
    wallArtStyle: 'indigo_waves',
  },
  {
    id: 'art_terracotta_geo',
    name: 'Bauhaus Clay Arches',
    category: 'wall_art',
    price: 60,
    description: 'Warm architectural mid-century composition in clay, charcoal, and sand.',
    accentHex: '#C46E4E',
    secondaryHex: '#3B302A',
    wallArtStyle: 'terracotta_geo',
  },
];

export const CATALOG_BY_ID: Record<string, CatalogItem> = Object.fromEntries(
  CATALOG_ITEMS.map((item) => [item.id, item])
);

export const STARTER_PLACED_ITEMS: PlacedItem[] = [
  { instanceId: 'starter_bed', itemId: 'hideout_bed', gridX: 0, gridZ: 0, rotation: 0, variantId: 'oak_blush' },
  { instanceId: 'starter_wheel', itemId: 'cedar_wheel', gridX: 4, gridZ: 0, rotation: 0, variantId: 'honey_oak' },
  { instanceId: 'starter_lamp', itemId: 'floor_lamp', gridX: 0, gridZ: 4, rotation: 0 },
  { instanceId: 'starter_water', itemId: 'water_station', gridX: 2, gridZ: 0, rotation: 0 },
  { instanceId: 'starter_bowl', itemId: 'food_bowl', gridX: 1, gridZ: 2, rotation: 0 },
  { instanceId: 'starter_rug', itemId: 'woven_rug', gridX: 2, gridZ: 2, rotation: 0, variantId: 'terracotta_rings' },
];

export function getItemVariant(item: CatalogItem, variantId?: string): TextureVariantOption | null {
  if (!item.textureVariants || item.textureVariants.length === 0) return null;
  return item.textureVariants.find((v) => v.id === variantId) ?? item.textureVariants[0];
}

export function getItemFootprint(
  item: CatalogItem,
  rotation: 0 | 90 | 180 | 270
): { w: number; d: number } {
  const baseW = item.gridWidth ?? 1;
  const baseD = item.gridDepth ?? 1;
  if (rotation === 90 || rotation === 270) {
    return { w: baseD, d: baseW };
  }
  return { w: baseW, d: baseD };
}

export function getOccupiedCells(placed: PlacedItem): Array<{ x: number; z: number }> {
  const item = CATALOG_BY_ID[placed.itemId];
  if (!item) return [];
  const { w, d } = getItemFootprint(item, placed.rotation);
  const cells: Array<{ x: number; z: number }> = [];
  for (let dx = 0; dx < w; dx++) {
    for (let dz = 0; dz < d; dz++) {
      cells.push({ x: placed.gridX + dx, z: placed.gridZ + dz });
    }
  }
  return cells;
}

export function gridToWorldCenter(
  gridX: number,
  gridZ: number,
  w: number,
  d: number
): { x: number; z: number } {
  const half = GRID_SIZE / 2;
  return {
    x: -half + gridX + w * 0.5,
    z: -half + gridZ + d * 0.5,
  };
}

export function calculateWheelCoins(
  distanceMeters: number,
  sweetSpotHits: number,
  autoCare: boolean
): number {
  if (autoCare) return 0;
  return Math.max(12, Math.round(distanceMeters * 0.7 + sweetSpotHits * 1.4));
}

export function calculateForageMultiplier(carrying: number): number {
  if (carrying <= 1) return 1.0;
  if (carrying === 2) return 1.25;
  if (carrying === 3) return 1.5;
  if (carrying === 4) return 1.85;
  return 2.25;
}

export function calculateForageCoins(
  score: number,
  treatsCollected: number,
  autoCare: boolean
): number {
  if (autoCare) return 0;
  if (treatsCollected <= 0 && score <= 0) return 8;
  return Math.max(12, Math.round(score * 0.42 + treatsCollected * 1.5));
}

export function pruneExpiredFloorFood<T extends { droppedAtDay: number }>(
  items: T[],
  currentDay: number,
  maxAgeDays = 2
): T[] {
  return items.filter((item) => currentDay - item.droppedAtDay < maxAgeDays);
}

export function lampIntensityFromStep(step: 0 | 1 | 2 | undefined): number {
  if (step === 0) return 0.4;
  if (step === 1) return 0.72;
  return 1.0;
}

export const BED_DIRTY_HAPPINESS_THRESHOLD = 70;

export interface PetInteractionOutcome {
  nextStats: {
    happiness: number;
    hunger: number;
    thirst: number;
    sleepiness: number;
  };
  coinsEarned: number;
  nextPetCoinCounter: number;
  wasOverPetted: boolean;
}

/**
 * Applies a single pet interaction:
 * - Below 100% happiness: increases happiness (+4.5) and awards +3 coins every 3rd pet (unless autoCare).
 * - At 100% happiness (over-petting): stops awarding coins (prevents farming exploit) and adds +1% sleepiness per pet.
 */
export function applyPetInteraction(
  stats: { happiness: number; hunger: number; thirst: number; sleepiness: number },
  petCoinCounter: number,
  autoCare: boolean
): PetInteractionOutcome {
  if (stats.happiness >= 100) {
    return {
      nextStats: {
        ...stats,
        happiness: 100,
        sleepiness: Math.min(100, stats.sleepiness + 1),
      },
      coinsEarned: 0,
      nextPetCoinCounter: petCoinCounter,
      wasOverPetted: true,
    };
  }

  const nextPetCoinCounter = petCoinCounter + 1;
  const coinsEarned = !autoCare && nextPetCoinCounter % 3 === 0 ? 3 : 0;
  return {
    nextStats: {
      ...stats,
      happiness: Math.min(100, stats.happiness + 4.5),
    },
    coinsEarned,
    nextPetCoinCounter,
    wasOverPetted: false,
  };
}

/**
 * Computes per-tick (500ms) happiness delta when sleeping or awake,
 * penalizing happiness when sleeping in a bed with dirtiness > 70%.
 */
export function calculateTickHappinessDelta(
  sleeping: boolean,
  needsLow: boolean,
  bedDirtiness: number
): number {
  if (sleeping && bedDirtiness > BED_DIRTY_HAPPINESS_THRESHOLD) {
    return -0.45;
  }
  if (needsLow) return -0.22;
  return sleeping ? 0.08 : -0.05;
}

export const HUNGER_THIRST_DAYS_TO_EMPTY = 2;
export const BED_DIRTINESS_SLEEP_TICK = 0.16;

/**
 * Computes hunger / thirst decay for a given elapsed fraction of an in-game day
 * so that 100 -> 0 takes exactly 2 in-game days regardless of dayDurationMinutes.
 */
export function calculateVitalDecayForDayDelta(dayDelta: number): number {
  const safeDayDelta = Number.isFinite(dayDelta) && dayDelta > 0 ? dayDelta : 0;
  return (100 / HUNGER_THIRST_DAYS_TO_EMPTY) * safeDayDelta;
}

/**
 * Computes next nest/bed dirtiness for a 500ms tick.
 * Dirt builds up only while the hamster is actively using (sleeping in) the nest,
 * at the same 0.16/tick rate as before.
 */
export function calculateNextBedDirtiness(
  currentDirtiness: number,
  hasBed: boolean,
  isUsingBed: boolean
): number {
  if (!hasBed || !isUsingBed) return currentDirtiness;
  return Math.min(100, currentDirtiness + BED_DIRTINESS_SLEEP_TICK);
}

export interface BreedBehaviorProfile {
  /** Multiplier on how fast sustained petting melts into pancake mode */
  pancakeRate: number;
  /** Multiplier on autonomous wheel & playful hop frequency */
  zoomieFactor: number;
  /** Multiplier on voluntary nap tendency */
  napBias: number;
  /** Multiplier on autonomous walk speed */
  speedMultiplier: number;
}

/**
 * Distinct, authentic personality weights per hamster breed:
 * - Syrian: affectionate, relaxes into pancake mode fastest
 * - Winter White: plump, cozy napper and relaxed lounger
 * - Roborovski: speedy desert sprinter with high zoomie energy
 */
export function getBreedBehaviorProfile(breedId: HamsterBreedId): BreedBehaviorProfile {
  switch (breedId) {
    case 'syrian':
      return { pancakeRate: 1.35, zoomieFactor: 1.0, napBias: 1.0, speedMultiplier: 1.0 };
    case 'winter_white':
      return { pancakeRate: 1.15, zoomieFactor: 0.85, napBias: 1.3, speedMultiplier: 0.94 };
    case 'roborovski':
      return { pancakeRate: 0.85, zoomieFactor: 1.45, napBias: 0.78, speedMultiplier: 1.22 };
  }
}

export interface CircadianActivityProfile {
  /** Higher in morning (cozy daytime rest), lower at dusk/night */
  napChanceScale: number;
  /** Higher at dusk & night (crepuscular/nocturnal hamster zoomies) */
  activePlayScale: number;
  /** Higher in morning/day for relaxed floor pancaking & grooming */
  loungeScale: number;
}

/**
 * Computes crepuscular/nocturnal activity weights from TimeMode and sky sunPhase (0..1, where
 * ~0.0-0.35 is morning/day, ~0.35-0.65 is golden dusk, ~0.65-1.0 is starry night).
 */
export function getCircadianActivityProfile(
  timeMode: 'auto' | 'morning' | 'dusk' | 'night',
  sunPhase = 0.25
): CircadianActivityProfile {
  const effectivePhase =
    timeMode === 'morning'
      ? 0.18
      : timeMode === 'dusk'
        ? 0.52
        : timeMode === 'night'
          ? 0.85
          : ((sunPhase % 1) + 1) % 1;

  if (effectivePhase < 0.38) {
    // Morning: sleepy, cozy naps & calm grooming/pancaking
    return { napChanceScale: 1.45, activePlayScale: 0.72, loungeScale: 1.4 };
  }
  if (effectivePhase < 0.68) {
    // Golden hour dusk: waking up, curious & playful
    return { napChanceScale: 0.85, activePlayScale: 1.28, loungeScale: 1.0 };
  }
  // Night: peak nocturnal energy—wheel marathons & playful hops
  return { napChanceScale: 0.65, activePlayScale: 1.45, loungeScale: 0.75 };
}

