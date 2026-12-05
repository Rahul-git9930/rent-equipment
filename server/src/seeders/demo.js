import mongoose from 'mongoose';
import { connectDatabase } from '../config/db.js';
import User from '../models/User.js';
import Product from '../models/Product.js';
import Equipment from '../models/Equipment.js';
import Booking from '../models/Booking.js';
import Notification from '../models/Notification.js';
import WorkPost from '../models/WorkPost.js';
import ProductCategory from '../models/ProductCategory.js';
import MarketPrice from '../models/MarketPrice.js';
import { Event, GovernmentScheme, Labour } from '../models/Community.js';

const nowDate = () => new Date();
if (process.env.NODE_ENV === 'production') throw new Error('Demo seeding is disabled in production.');
await connectDatabase();
const demoLogins = [
  { email: 'demo.farmer@agrisetu.test', password: 'FarmerDemo#2026', fullName: 'Krushihub Demo Farmer', phone: '9876543210', role: 'farmer', address: { village: 'Demo Farm', district: 'Pune', state: 'Maharashtra' } },
  { email: 'demo.seller@agrisetu.test', password: 'SellerDemo#2026', fullName: 'Krushihub Demo Supplier', phone: '9876543211', role: 'farmer', address: { village: 'Sample Orchard', district: 'Nashik', state: 'Maharashtra' } },
  { email: 'demo.owner@agrisetu.test', password: 'OwnerDemo#2026', fullName: 'Krushihub Demo Equipment Owner', phone: '9876543212', role: 'equipment_owner', address: { village: 'Demo Farm', district: 'Pune', state: 'Maharashtra' } },
  { email: 'demo.worker@agrisetu.test', password: 'WorkerDemo#2026', fullName: 'Krushihub Demo Worker', phone: '9876543213', role: 'labour_worker', address: { village: 'Demo Farm', district: 'Pune', state: 'Maharashtra' } }
];
for (const account of demoLogins) {
  let user = await User.findOne({ email: account.email });
  if (!user) user = new User(account);
  Object.assign(user, { ...account, isEmailVerified: true, isActive: true });
  await user.save();
}
const [seller, supplier, equipmentOwner, workerUser] = await Promise.all(demoLogins.map(({ email }) => User.findOne({ email })));
const worker = await Labour.findOneAndUpdate({ user: workerUser._id }, {
  name: 'Krushihub Demo Worker', phone: workerUser.phone, skills: ['Harvesting', 'Irrigation', 'Field preparation'],
  experienceYears: 5, dailyWage: 850, location: { district: 'Pune', state: 'Maharashtra' }, available: true, verified: true
}, { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true });
{
  const categoryNames = ['Grains', 'Pulses', 'Vegetables', 'Fruits', 'Oilseeds', 'Spices', 'Other produce'];
  const categories = {};
  for (const name of categoryNames) {
    categories[name] = await ProductCategory.findOneAndUpdate({ name }, { $setOnInsert: { name, active: true } }, { upsert: true, new: true, setDefaultsOnInsert: true });
  }

  const products = [
    { key: 'demo-wheat-pune', name: 'Demo Wheat', localName: 'Gehun', category: 'Grains', description: 'Demo listing: cleaned wheat from a sample farm near Pune. Contact the seller to arrange pickup.', quantity: 28, unit: 'quintal', pricePerUnit: 2450, district: 'Pune', state: 'Maharashtra', organic: false },
    { key: 'demo-tur-nashik', name: 'Demo Tur Dal', localName: 'Arhar', category: 'Pulses', description: 'Demo listing: sun-dried tur from a sample farm near Nashik, stored in sealed sacks.', quantity: 12, unit: 'quintal', pricePerUnit: 7200, district: 'Nashik', state: 'Maharashtra', organic: true },
    { key: 'demo-onion-nashik', name: 'Demo Red Onion', localName: 'Kanda', category: 'Vegetables', description: 'Demo listing: cured red onions from a sample harvest. Suitable for wholesale pickup.', quantity: 40, unit: 'quintal', pricePerUnit: 1800, district: 'Nashik', state: 'Maharashtra', organic: false },
    { key: 'demo-soy-indore', name: 'Demo Soybean', localName: 'Soyabean', category: 'Oilseeds', description: 'Demo listing: dry soybean from a sample farm near Indore. Price and stock are illustrative.', quantity: 18, unit: 'quintal', pricePerUnit: 4300, district: 'Indore', state: 'Madhya Pradesh', organic: false }
  ];
  const cropCatalog = [
    ['Wheat', 'Gehun', 'Grains', 2400, 'quintal'], ['Paddy Rice', 'Dhan', 'Grains', 2180, 'quintal'], ['Maize', 'Makka', 'Grains', 2050, 'quintal'],
    ['Tur', 'Arhar', 'Pulses', 7100, 'quintal'], ['Chana', 'Chickpea', 'Pulses', 5600, 'quintal'], ['Soybean', 'Soyabean', 'Oilseeds', 4450, 'quintal'],
    ['Red Onion', 'Kanda', 'Vegetables', 1900, 'quintal'], ['Tomato', 'Tamatar', 'Vegetables', 2100, 'quintal'], ['Potato', 'Aloo', 'Vegetables', 1700, 'quintal'],
    ['Banana', 'Kela', 'Fruits', 2800, 'quintal'], ['Pomegranate', 'Anar', 'Fruits', 8200, 'quintal'], ['Turmeric', 'Haldi', 'Spices', 9200, 'quintal']
  ];
  const farmLocations = [
    ['Pune', 'Maharashtra'], ['Nashik', 'Maharashtra'], ['Nagpur', 'Maharashtra'], ['Kolhapur', 'Maharashtra'],
    ['Indore', 'Madhya Pradesh'], ['Jaipur', 'Rajasthan'], ['Ludhiana', 'Punjab'], ['Mysuru', 'Karnataka'],
    ['Coimbatore', 'Tamil Nadu'], ['Guntur', 'Andhra Pradesh'], ['Lucknow', 'Uttar Pradesh'], ['Patna', 'Bihar']
  ];
  for (let index = 4; index < 300; index += 1) {
    const [crop, localName, category, price, unit] = cropCatalog[index % cropCatalog.length];
    const [district, state] = farmLocations[Math.floor(index / cropCatalog.length) % farmLocations.length];
    products.push({
      key: `demo-produce-${String(index + 1).padStart(3, '0')}`,
      name: `${crop} Harvest Lot ${String(index + 1).padStart(3, '0')}`,
      localName,
      category,
      description: `Demonstration listing from a sample farm near ${district}. Grade and quantity are illustrative; confirm quality, pickup, and final terms with the seller.`,
      quantity: 8 + ((index * 7) % 85),
      unit,
      pricePerUnit: Math.round(price * (0.88 + (index % 25) / 100)),
      district,
      state,
      organic: index % 4 === 0
    });
  }
  for (const item of products) {
    const { key, district, state, ...fields } = item;
    const productSeller = ['demo-onion-nashik', 'demo-soy-indore'].includes(key) || Number(key.slice(-3)) % 2 === 0 ? supplier : seller;
    await Product.updateOne({ demoSeedKey: key }, { $set: { ...fields, seller: productSeller._id, category: categories[item.category]._id, location: { district, state }, images: ['/images/crop-banner.jpg'], approvalStatus: 'approved', availability: true, harvestDate: new Date() }, $setOnInsert: { demoSeedKey: key } }, { upsert: true, runValidators: true });
  }

  await Equipment.updateOne({ demoSeedKey: 'demo-tractor-rental-sale' }, { $set: {
    name: 'Demo Utility Tractor', category: 'tractor', brand: 'Krushihub Demo', model: 'UT-45', manufacturingYear: 2022,
    description: 'Demo tractor listing for checking rental booking and equipment enquiry flows. Not a real machine offer.',
    location: { village: 'Demo Farm', district: 'Pune', state: 'Maharashtra' }, rentalRates: { daily: 1600, hourly: 300 },
    listingType: 'both', salePrice: 650000, saleStatus: 'available', securityDeposit: 3000, condition: 'excellent',
    availability: true, approvalStatus: 'approved', status: 'active', owner: equipmentOwner._id, images: ['/images/tractor.jpg']
  }, $setOnInsert: { demoSeedKey: 'demo-tractor-rental-sale' } }, { upsert: true, runValidators: true });

  const equipmentCatalog = [
    ['tractor', 'Utility tractor', 'Mahindra', '575 DI'], ['tractor', 'Farm tractor', 'Sonalika', 'DI 745'], ['harvester', 'Combine harvester', 'John Deere', 'W70'],
    ['tillage', 'Rotavator', 'Shaktiman', 'Regular Plus'], ['planting', 'Seed drill', 'Fieldking', 'FKSD'], ['sprayer', 'Power sprayer', 'KisanKraft', 'KK-PS'],
    ['water_pump', 'Water pump', 'Kirloskar', 'KS-20'], ['trailer', 'Farm trailer', 'Captain', 'CT-5'], ['other', 'Thresher', 'Mahindra', 'MultiCrop']
  ];
  const equipmentImageMap = {
    tractor: ['/images/tractor.jpg'],
    harvester: ['/images/harvester.jpg', '/images/sugarcane-harvester.jpg', '/images/mini-harvester.jpg'],
    tillage: ['/images/rotavator.jpg', '/images/cultivator.jpg', '/images/plough.jpg'],
    planting: ['/images/seed-drill.jpg', '/images/planting-labour.jpg'],
    sprayer: ['/images/sprayer.jpg', '/images/spraying-labour.jpg'],
    water_pump: ['/images/water-pump.jpg'],
    trailer: ['/images/trailer.jpg'],
    other: ['/images/thresher.jpg', '/images/drone.jpg']
  };
  const equipmentOps = [];
  for (let index = 0; index < 400; index += 1) {
    const [category, type, brand, model] = equipmentCatalog[index % equipmentCatalog.length];
    const [district, state] = farmLocations[Math.floor(index / equipmentCatalog.length) % farmLocations.length];
    const listingType = index % 12 === 0 ? 'both' : index % 7 === 0 ? 'sale' : 'rental';
    equipmentOps.push({ updateOne: {
      filter: { demoSeedKey: `demo-equipment-${String(index + 1).padStart(3, '0')}` },
      update: { $set: {
        owner: equipmentOwner._id,
        name: `${type} ${String(index + 1).padStart(3, '0')} · ${district}`,
        category, brand, model: `${model}-${String(index + 1).padStart(3, '0')}`,
        manufacturingYear: 2008 + (index % 19),
        description: `Demonstration ${type.toLowerCase()} listing for ${district}. Illustrative rental and sale details only; confirm the machine, availability, transport, and terms with the owner before booking.`,
        location: { village: `${district} Farm Area`, district, state },
        rentalRates: { hourly: 250 + (index % 9) * 50, daily: 1200 + (index % 17) * 125, monthly: 22000 + (index % 15) * 1500 },
        listingType, ...(listingType === 'sale' || listingType === 'both' ? { salePrice: 180000 + (index % 30) * 35000 } : {}),
        saleStatus: 'available', securityDeposit: 1500 + (index % 8) * 500,
        condition: ['excellent', 'good', 'fair', 'new'][index % 4],
        images: equipmentImageMap[category], availability: true, approvalStatus: 'approved', status: 'active'
      }, $setOnInsert: { demoSeedKey: `demo-equipment-${String(index + 1).padStart(3, '0')}` } },
      upsert: true, runValidators: true
    } });
  }
  await Equipment.bulkWrite(equipmentOps, { ordered: true });

  const bookingOps = [];
  for (let index = 0; index < 10; index += 1) {
    const equipmentKey = `demo-equipment-${String(index + 1).padStart(3, '0')}`;
    const equipment = await Equipment.findOne({ demoSeedKey: equipmentKey });
    const startDate = new Date(nowDate().getTime() + (index + 2) * 86400000);
    const endDate = new Date(startDate.getTime() + 2 * 86400000);
    const daily = equipment.rentalRates.daily;
    const rentalAmount = daily * 2;
    const demoSeedKey = `demo-booking-${String(index + 1).padStart(2, '0')}`;
    bookingOps.push({ updateOne: {
      filter: { demoSeedKey },
      update: { $set: { farmer: seller._id, owner: equipmentOwner._id, equipment: equipment._id, startDate, endDate, durationDays: 2, rentalRateDaily: daily, rentalAmount, securityDeposit: equipment.securityDeposit, totalAmount: rentalAmount + equipment.securityDeposit, status: 'pending', notes: 'Demonstration booking request. Confirm availability and transport before accepting.' }, $setOnInsert: { demoSeedKey } },
      upsert: true
    } });
  }
  await Booking.bulkWrite(bookingOps, { ordered: true });
  const demoBookings = await Booking.find({ demoSeedKey: /^demo-booking-/ });
  for (const booking of demoBookings) {
    await Notification.updateOne({ user: booking.owner, type: 'booking_request', resourceId: booking._id }, {
      $set: { message: 'A demo farmer sent you an equipment booking request.', resourceType: 'booking' },
      $setOnInsert: { user: booking.owner, type: 'booking_request', resourceId: booking._id }
    }, { upsert: true });
  }

  const workRequests = Array.from({ length: 10 }, (_, index) => ({
    key: `demo-work-request-${String(index + 1).padStart(2, '0')}`,
    kind: index < 5 ? 'worker_request' : 'equipment_request',
    title: index < 5 ? ['Need harvest workers', 'Need help with onion sorting', 'Need workers for paddy transplanting', 'Need irrigation crew this week', 'Need loaders for produce dispatch'][index]
      : ['Need tractor for field preparation', 'Need a water pump for temporary irrigation', 'Need a thresher for a grain lot', 'Need a farm trailer for transport', 'Need a seed drill for sowing'][index - 5],
    details: 'Demonstration work request. Contact the poster to confirm the schedule, location, rates, and availability before making arrangements.',
    location: `${farmLocations[index % farmLocations.length][0]}, ${farmLocations[index % farmLocations.length][1]}`,
    neededBy: new Date(nowDate().getTime() + (index + 3) * 86400000),
    author: seller
  }));
  for (const request of workRequests) {
    const { key, ...data } = request;
    await WorkPost.updateOne({ demoSeedKey: key }, { $set: { ...data, author: data.author._id, authorRole: 'farmer', status: 'open' }, $setOnInsert: { demoSeedKey: key } }, { upsert: true, runValidators: true });
    const post = await WorkPost.findOne({ demoSeedKey: key });
    const audience = post.kind === 'worker_request' ? ['labour_worker'] : ['equipment_owner'];
    const recipients = await User.find({ role: { $in: audience }, isActive: true, _id: { $ne: seller._id } }).select('_id').lean();
    for (const recipient of recipients) await Notification.updateOne({ user: recipient._id, type: post.kind, resourceId: post._id }, {
      $set: { message: `A demo farmer posted a request: ${post.title}`, resourceType: 'work_post' },
      $setOnInsert: { user: recipient._id, type: post.kind, resourceId: post._id }
    }, { upsert: true });
  }

  const now = new Date();
  const prices = [
    ['wheat', 'Pune APMC', 'Pune', 'Maharashtra', 2320, 2510, 2440],
    ['tur', 'Nashik APMC', 'Nashik', 'Maharashtra', 6800, 7450, 7200],
    ['onion', 'Lasalgaon APMC', 'Nashik', 'Maharashtra', 1350, 2250, 1800],
    ['soybean', 'Indore APMC', 'Indore', 'Madhya Pradesh', 4050, 4520, 4310],
    ['tomato', 'Pune APMC', 'Pune', 'Maharashtra', 1200, 2600, 1900]
  ];
  for (const [crop, marketName, district, state, minPrice, maxPrice, modalPrice] of prices) {
    const key = `demo-price-${crop}-${district.toLowerCase()}`;
    await MarketPrice.updateOne({ demoSeedKey: key }, { $set: { crop, marketName, district, state, minPrice, maxPrice, modalPrice, unit: 'quintal', priceDate: now, source: 'Krushihub demo data — illustrative, not live market data', lastSyncedAt: now }, $setOnInsert: { demoSeedKey: key } }, { upsert: true, runValidators: true });
  }

  const events = [
    { key: 'demo-soil-workshop', title: '[Demo] Soil health workshop', type: 'workshop', days: 8, location: 'Pune, Maharashtra', description: 'Sample event for previewing registration and event details. This is not a real scheduled workshop.' },
    { key: 'demo-drip-training', title: '[Demo] Drip irrigation training', type: 'training', days: 16, location: 'Nashik, Maharashtra', description: 'Sample training event showing the event registration flow. Confirm real dates with your local extension office.' },
    { key: 'demo-seed-fair', title: '[Demo] Seed and equipment fair', type: 'fair', days: 27, location: 'Indore, Madhya Pradesh', description: 'Sample agricultural fair record for app demonstration only.' }
  ];
  for (const item of events) {
    const startsAt = new Date(now.getTime() + item.days * 86400000);
    await Event.updateOne({ demoSeedKey: item.key }, { $set: { title: item.title, type: item.type, location: item.location, description: item.description, startsAt, endsAt: new Date(startsAt.getTime() + 3 * 3600000), registrationLimit: 40, active: true }, $setOnInsert: { demoSeedKey: item.key } }, { upsert: true, runValidators: true });
  }

  const schemes = [
    { key: 'demo-scheme-drip', name: '[Demo] Micro-irrigation support example', state: 'Maharashtra', description: 'Illustrative scheme record used to preview the schemes directory. This is not an official government scheme or an application offer.', benefits: 'Example benefit text only.', eligibility: 'Example eligibility text only.', requiredDocuments: ['Example document A', 'Example document B'], active: true },
    { key: 'demo-scheme-soil', name: '[Demo] Soil testing support example', state: 'All states', description: 'Illustrative scheme record for interface preview only. Verify current programmes with official government sources.', benefits: 'Example benefit text only.', eligibility: 'Example eligibility text only.', requiredDocuments: ['Example soil report'], active: true }
  ];
  for (const scheme of schemes) {
    const { key, ...data } = scheme;
    await GovernmentScheme.updateOne({ demoSeedKey: key }, { $set: data, $setOnInsert: { demoSeedKey: key } }, { upsert: true, runValidators: true });
  }
  console.log(`Demo data upserted: ${products.length} produce entries, ${equipmentOps.length} equipment listings plus the tractor, 10 rental requests, 10 work requests, ${prices.length} market prices, ${events.length} events, and ${schemes.length} labeled sample schemes.`);
  console.log('Demo accounts (passwords reset by this seeder):');
  for (const account of demoLogins) console.log(`${account.role}: ${account.email} / ${account.password}`);
}
await mongoose.disconnect();
