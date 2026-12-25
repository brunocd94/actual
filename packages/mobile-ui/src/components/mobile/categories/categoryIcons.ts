import { createFlaticonIcon } from '@myfinances/components/icons/FlaticonIcon';
import type { TFunction } from 'i18next';

// The factory splits words on capitals and drops hyphens.
function createIcon(id: string) {
  return createFlaticonIcon(
    id.replace(/(^|-)([a-z])/g, (_, __, letter) => letter.toUpperCase()),
  );
}

// Each id is saved with the category and names the glyph in the icon font.
export function getCategoryIcons(t: TFunction) {
  return [
    { id: 'wallet', label: t('Wallet'), Icon: createIcon('wallet') },
    { id: 'home', label: t('House'), Icon: createIcon('home') },
    {
      id: 'shopping-cart',
      label: t('Shopping'),
      Icon: createIcon('shopping-cart'),
    },
    { id: 'coffee', label: t('Food'), Icon: createIcon('coffee') },
    { id: 'heart', label: t('Health'), Icon: createIcon('heart') },
    { id: 'bolt', label: t('Utilities'), Icon: createIcon('bolt') },
    {
      id: 'piggy-bank',
      label: t('Savings'),
      Icon: createIcon('piggy-bank'),
    },
    { id: 'gift', label: t('Gifts'), Icon: createIcon('gift') },
    { id: 'utensils', label: t('Meals'), Icon: createIcon('utensils') },
    {
      id: 'hamburger',
      label: t('Snacks'),
      Icon: createIcon('hamburger'),
    },
    {
      id: 'pizza-slice',
      label: t('Pizza'),
      Icon: createIcon('pizza-slice'),
    },
    {
      id: 'apple-whole',
      label: t('Fruit and vegetables'),
      Icon: createIcon('apple-whole'),
    },
    { id: 'beer', label: t('Bar'), Icon: createIcon('beer') },
    {
      id: 'cocktail',
      label: t('Drinks'),
      Icon: createIcon('cocktail'),
    },
    { id: 'car', label: t('Car'), Icon: createIcon('car') },
    { id: 'gas-pump', label: t('Fuel'), Icon: createIcon('gas-pump') },
    {
      id: 'bus',
      label: t('Public transport'),
      Icon: createIcon('bus'),
    },
    { id: 'taxi', label: t('Taxi'), Icon: createIcon('taxi') },
    {
      id: 'motorcycle',
      label: t('Motorcycle'),
      Icon: createIcon('motorcycle'),
    },
    { id: 'parking', label: t('Parking'), Icon: createIcon('parking') },
    { id: 'plane', label: t('Travel'), Icon: createIcon('plane') },
    {
      id: 'umbrella-beach',
      label: t('Vacation'),
      Icon: createIcon('umbrella-beach'),
    },
    { id: 'building', label: t('Rent'), Icon: createIcon('building') },
    { id: 'couch', label: t('Furniture'), Icon: createIcon('couch') },
    { id: 'bed', label: t('Bedroom'), Icon: createIcon('bed') },
    { id: 'water', label: t('Water bill'), Icon: createIcon('water') },
    { id: 'flame', label: t('Gas bill'), Icon: createIcon('flame') },
    { id: 'plug', label: t('Electricity'), Icon: createIcon('plug') },
    { id: 'wifi', label: t('Internet'), Icon: createIcon('wifi') },
    {
      id: 'smartphone',
      label: t('Phone'),
      Icon: createIcon('smartphone'),
    },
    { id: 'tools', label: t('Maintenance'), Icon: createIcon('tools') },
    { id: 'broom', label: t('Cleaning'), Icon: createIcon('broom') },
    { id: 'washer', label: t('Laundry'), Icon: createIcon('washer') },
    {
      id: 'medicine',
      label: t('Pharmacy'),
      Icon: createIcon('medicine'),
    },
    {
      id: 'stethoscope',
      label: t('Doctor'),
      Icon: createIcon('stethoscope'),
    },
    { id: 'tooth', label: t('Dentist'), Icon: createIcon('tooth') },
    { id: 'glasses', label: t('Glasses'), Icon: createIcon('glasses') },
    { id: 'gym', label: t('Gym'), Icon: createIcon('gym') },
    { id: 'running', label: t('Sports'), Icon: createIcon('running') },
    {
      id: 'graduation-cap',
      label: t('Education'),
      Icon: createIcon('graduation-cap'),
    },
    { id: 'book-alt', label: t('Books'), Icon: createIcon('book-alt') },
    {
      id: 'laptop',
      label: t('Technology'),
      Icon: createIcon('laptop'),
    },
    {
      id: 'briefcase',
      label: t('Work'),
      Icon: createIcon('briefcase'),
    },
    { id: 'gamepad', label: t('Games'), Icon: createIcon('gamepad') },
    { id: 'film', label: t('Movies'), Icon: createIcon('film') },
    {
      id: 'music-alt',
      label: t('Music'),
      Icon: createIcon('music-alt'),
    },
    {
      id: 'tv-music',
      label: t('Streaming'),
      Icon: createIcon('tv-music'),
    },
    { id: 'ticket', label: t('Tickets'), Icon: createIcon('ticket') },
    {
      id: 'camera',
      label: t('Photography'),
      Icon: createIcon('camera'),
    },
    { id: 'palette', label: t('Hobbies'), Icon: createIcon('palette') },
    { id: 'tshirt', label: t('Clothes'), Icon: createIcon('tshirt') },
    {
      id: 'shoe-prints',
      label: t('Shoes'),
      Icon: createIcon('shoe-prints'),
    },
    {
      id: 'shopping-bag',
      label: t('Purchases'),
      Icon: createIcon('shopping-bag'),
    },
    {
      id: 'scissors',
      label: t('Barber and salon'),
      Icon: createIcon('scissors'),
    },
    {
      id: 'makeup-brush',
      label: t('Beauty'),
      Icon: createIcon('makeup-brush'),
    },
    { id: 'gem', label: t('Jewelry'), Icon: createIcon('gem') },
    { id: 'paw', label: t('Pets'), Icon: createIcon('paw') },
    { id: 'baby', label: t('Baby'), Icon: createIcon('baby') },
    { id: 'family', label: t('Family'), Icon: createIcon('family') },
    { id: 'church', label: t('Church'), Icon: createIcon('church') },
    { id: 'donate', label: t('Donations'), Icon: createIcon('donate') },
    {
      id: 'sack-dollar',
      label: t('Salary'),
      Icon: createIcon('sack-dollar'),
    },
    {
      id: 'coins',
      label: t('Extra income'),
      Icon: createIcon('coins'),
    },
    {
      id: 'chart-line-up',
      label: t('Investments'),
      Icon: createIcon('chart-line-up'),
    },
    { id: 'bank', label: t('Bank'), Icon: createIcon('bank') },
    { id: 'receipt', label: t('Bills'), Icon: createIcon('receipt') },
    {
      id: 'file-invoice-dollar',
      label: t('Taxes'),
      Icon: createIcon('file-invoice-dollar'),
    },
    { id: 'shield', label: t('Insurance'), Icon: createIcon('shield') },
    { id: 'star', label: t('Other'), Icon: createIcon('star') },
  ];
}

export function getCategoryIcon(id: string | null | undefined) {
  return createIcon(id || 'wallet');
}
