// Prices in thousands.
export const HOME_TYPES = [
  { id: 'van', name: 'Converted van with a skylight', price: [18, 40], joy: 1 },
  { id: 'studio', name: 'Studio flat', price: [70, 130], joy: 1 },
  { id: 'flat', name: 'Two-bed flat', price: [140, 260], joy: 2 },
  { id: 'terrace', name: 'Terraced house', price: [190, 340], joy: 3 },
  { id: 'cottage', name: 'Crooked cottage', price: [210, 420], joy: 4 },
  { id: 'family', name: 'Family house', price: [320, 620], joy: 4 },
  { id: 'farm', name: 'Small farm', price: [450, 900], joy: 4 },
  { id: 'loft', name: 'Warehouse loft', price: [480, 950], joy: 5 },
  { id: 'villa', name: 'Hillside villa', price: [1200, 3200], joy: 6 },
  { id: 'castle', name: 'Draughty castle', price: [4500, 16000], joy: 8 },
];
export const HOME_QUIRKS = ['with a view of another wall', 'with a suspicious stain', 'near a very good bakery', 'with original floorboards', 'under a flight path', 'with a lemon tree', 'with a neighbour who plays the tuba', 'with too many staircases', 'on a quiet street', 'with an avocado-green bathroom'];
export const CAR_TYPES = [
  { id: 'banger', name: 'Rusty hatchback', price: [1, 4], joy: 0 },
  { id: 'moped', name: 'Moped', price: [1, 3], joy: 1 },
  { id: 'hatch', name: 'Sensible hatchback', price: [9, 18], joy: 1 },
  { id: 'estate', name: 'Roomy estate car', price: [16, 34], joy: 2 },
  { id: 'ev', name: 'Electric city car', price: [22, 42], joy: 3 },
  { id: 'pickup', name: 'Pickup truck', price: [24, 48], joy: 2 },
  { id: 'classic', name: 'Vintage convertible', price: [45, 120], joy: 5 },
  { id: 'sports', name: 'Low, loud sports car', price: [95, 280], joy: 6 },
  { id: 'boat', name: 'Little sailing boat', price: [30, 90], joy: 5, lic: 'boat' },
  { id: 'plane', name: 'Two-seater plane', price: [90, 260], joy: 7, lic: 'pilot' },
];
// drift and swing are yearly.
export const STOCKS = [
  { id: 'index', name: 'Whole Market Fund', drift: .055, swing: .13 },
  { id: 'power', name: 'Gale Street Power', drift: .05, swing: .18 },
  { id: 'crumb', name: 'Crumb & Daughters Bakeries', drift: .06, swing: .22 },
  { id: 'robot', name: 'Polite Robotics', drift: .08, swing: .38 },
  { id: 'coin', name: 'NoodleCoin', drift: 0, swing: .85 },
];
export const PETS = [
  { id: 'dog', name: 'dog', cost: 250, upkeep: 700, life: 13, names: 'Biscuit Captain Pickle Moss Tango Waffles Bruno Juniper'.split(' ') },
  { id: 'cat', name: 'cat', cost: 120, upkeep: 500, life: 16, names: 'Gravy Duchess Smudge Olive Professor Nimbus Pesto Domino'.split(' ') },
  { id: 'rabbit', name: 'rabbit', cost: 60, upkeep: 250, life: 9, names: 'Turnip Clover Button Dumpling Fern Radish'.split(' ') },
  { id: 'parrot', name: 'parrot', cost: 600, upkeep: 300, life: 45, names: 'Admiral Mango Gossip Kevin Paprika Echo'.split(' ') },
  { id: 'tortoise', name: 'tortoise', cost: 200, upkeep: 120, life: 85, names: 'Turbo Agatha Pebble Gerald Rocket Mabel'.split(' ') },
];
export const TRIPS = [
  { id: 'camp', name: 'Camping in the rain', cost: 180, joy: 5 },
  { id: 'coast', name: 'Week at the coast', cost: 900, joy: 8 },
  { id: 'city', name: 'City break', cost: 1700, joy: 10 },
  { id: 'trek', name: 'Mountain trek', cost: 3200, joy: 11, h: 3 },
  { id: 'cruise', name: 'Cruise with unlimited shrimp', cost: 6500, joy: 12, h: -2 },
  { id: 'world', name: 'Trip around the world', cost: 26000, joy: 20, days: 3 },
];
export const QUIZ = [
  ['You approach a flashing amber light at an empty crossing. You should', ['Slow down and be ready to stop', 'Speed up before it turns red', 'Turn off your own lights to be polite'], 0],
  ['A car behind you is far too close. The safest response is to', ['Brake hard to teach a lesson', 'Ease off and let it pass when it can', 'Wave a fist'], 1],
  ['In heavy rain your stopping distance is', ['Shorter, because water is slippery in a fun way', 'About the same', 'Much longer'], 2],
  ['You feel sleepy on a long drive. You should', ['Open a window and sing', 'Stop somewhere safe and rest', 'Drive faster to arrive sooner'], 1],
  ['A ball rolls into the road in front of you. Expect', ['A child running after it', 'A goal', 'Nothing in particular'], 0],
  ['An ambulance with its siren on is behind you. You should', ['Race it', 'Stop dead where you are', 'Pull aside when it is safe'], 2],
  ['The safest place for your phone while driving is', ['Out of reach', 'Balanced on your knee', 'In your steering hand'], 0],
  ['On a roundabout, the vehicles you give way to are', ['Smaller ones', 'Those already on it', 'Nobody'], 1],
];
