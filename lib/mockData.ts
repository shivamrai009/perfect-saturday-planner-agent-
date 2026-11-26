// Hand-curated places for five cities. Used alongside live data (better prices and crowd levels
// than OpenStreetMap can give) and as the fallback when the live sources are down.
// Prices are per-person estimates in INR; coordinates are approximate.
import type { Level } from './types';

type Veg = 'only' | 'yes' | 'no';
// [name, category, lat, lon, area, cost, crowd, note, veg?, extra interests?]
export type Row = [string, string, number, number, string, number, Level, string, Veg?, string[]?];

export interface CityData {
  aliases: string[];
  lat: number;
  lon: number;
  display: string;
  rows: Row[];
}

export const CURATED: Record<string, CityData> = {
  bengaluru: {
    aliases: ['bengaluru', 'bangalore', 'blr'],
    lat: 12.9716, lon: 77.5946, display: 'Bengaluru, Karnataka, India',
    rows: [
      ['Cubbon Park', 'park', 12.9763, 77.5929, 'Central Bengaluru', 0, 'medium', 'Big shaded park; the inner bamboo groves stay quiet even on weekends'],
      ['Lalbagh Botanical Garden', 'garden', 12.9507, 77.5848, 'Lalbagh', 30, 'medium', 'Historic botanical garden with a lake loop and a glass house'],
      ['Sankey Tank', 'park', 13.0094, 77.5730, 'Sadashivanagar', 0, 'low', 'Flat lakeside walking loop, calm in the late afternoon'],
      ['Ulsoor Lake promenade', 'park', 12.9830, 77.6200, 'Ulsoor', 0, 'low', 'Easy lakeside walk close to the city centre'],
      ['Bangalore International Centre', 'arts_centre', 12.9590, 77.6410, 'Domlur', 0, 'low', 'Calm cultural space with free concerts, talks and exhibitions most weekends', undefined, ['music', 'art']],
      ['Indian Music Experience Museum', 'museum', 12.8916, 77.5857, 'JP Nagar', 250, 'low', 'Interactive music museum with an outdoor sound garden', undefined, ['music']],
      ['Fandom at Gilly’s Redefined', 'music_venue', 12.9352, 77.6140, 'Koramangala', 600, 'high', 'Popular live-gig venue for indie bands'],
      ['Hard Rock Cafe', 'music_venue', 12.9758, 77.6010, 'St. Marks Road', 1200, 'high', 'Loud, busy live-music bar in a heritage building'],
      ['National Gallery of Modern Art', 'gallery', 12.9897, 77.5880, 'Palace Road', 20, 'low', 'Modern Indian art in a quiet heritage mansion with a garden'],
      ['Karnataka Chitrakala Parishath', 'gallery', 12.9892, 77.5807, 'Kumara Krupa Road', 50, 'low', 'Art complex with folk and contemporary galleries'],
      ['Blossom Book House', 'books', 12.9752, 77.6047, 'Church Street', 0, 'medium', 'Multi-storey second-hand bookshop'],
      ['Champaca Bookstore', 'books', 12.9869, 77.5960, 'Edward Road', 0, 'low', 'Small tree-shaded independent bookshop with a café'],
      ['Bangalore Palace', 'historic', 12.9987, 77.5921, 'Vasanth Nagar', 250, 'medium', 'Tudor-style royal palace with an audio tour'],
      ['Tipu Sultan’s Summer Palace', 'historic', 12.9594, 77.5737, 'Chamrajpet', 25, 'medium', '18th-century teak palace'],
      ['Commercial Street', 'market', 12.9822, 77.6083, 'Shivajinagar', 0, 'high', 'Dense, bargain-heavy shopping street'],
      ['Airlines Hotel', 'restaurant', 12.9730, 77.6000, 'Lavelle Road', 250, 'medium', 'Open-air vegetarian South Indian under old trees', 'only'],
      ['Green Theory', 'restaurant', 12.9690, 77.6000, 'Convent Road', 700, 'low', 'Relaxed all-vegetarian garden café-restaurant', 'only'],
      ['Konark Vegetarian Restaurant', 'restaurant', 12.9700, 77.6010, 'Residency Road', 400, 'medium', 'Dependable pure-veg North and South Indian', 'only'],
      ['MTR (Mavalli Tiffin Rooms)', 'restaurant', 12.9553, 77.5857, 'Lalbagh Road', 350, 'high', 'Legendary vegetarian tiffin room; expect a queue on Saturdays', 'only'],
      ['Vidyarthi Bhavan', 'restaurant', 12.9450, 77.5714, 'Gandhi Bazaar', 150, 'high', 'Iconic masala dosa; always a wait', 'only'],
      ['Burma Burma', 'restaurant', 12.9700, 77.6400, 'Indiranagar', 900, 'medium', 'All-vegetarian Burmese restaurant and tea room', 'only'],
      ['Carrots', 'restaurant', 12.9340, 77.6230, 'Koramangala', 600, 'low', 'Fully vegan restaurant', 'only'],
      ['Koshy’s', 'restaurant', 12.9757, 77.6010, 'St. Marks Road', 700, 'medium', 'Old-school café-restaurant, a Bengaluru institution', 'yes'],
      ['Nagarjuna', 'restaurant', 12.9730, 77.6090, 'Residency Road', 500, 'high', 'Andhra meals and biryani on banana leaf', 'yes'],
      ['Toit Brewpub', 'pub', 12.9792, 77.6408, 'Indiranagar', 1200, 'high', 'The city’s best-known microbrewery'],
      ['Third Wave Coffee', 'cafe', 12.9716, 77.5990, 'Lavelle Road', 350, 'medium', 'Speciality coffee chain', 'yes'],
    ],
  },
  mumbai: {
    aliases: ['mumbai', 'bombay'],
    lat: 18.9388, lon: 72.8354, display: 'Mumbai, Maharashtra, India',
    rows: [
      ['Marine Drive promenade', 'park', 18.9440, 72.8230, 'Marine Drive', 0, 'medium', 'Sea-facing promenade, best at sunset'],
      ['Horniman Circle Garden', 'park', 18.9319, 72.8347, 'Fort', 0, 'low', 'Small quiet garden ringed by heritage buildings'],
      ['Jehangir Art Gallery', 'gallery', 18.9274, 72.8317, 'Kala Ghoda', 0, 'medium', 'Free contemporary art shows in the Kala Ghoda art district'],
      ['Chhatrapati Shivaji Maharaj Vastu Sangrahalaya', 'museum', 18.9269, 72.8326, 'Fort', 150, 'medium', 'The city’s main museum in an Indo-Saracenic building'],
      ['Kitab Khana', 'books', 18.9323, 72.8330, 'Fort', 0, 'low', 'Calm heritage bookshop with a café'],
      ['NCPA', 'theatre', 18.9255, 72.8198, 'Nariman Point', 500, 'low', 'Concerts and theatre by the sea; check the schedule', undefined, ['music', 'art']],
      ['Gateway of India', 'attraction', 18.9220, 72.8347, 'Colaba', 0, 'high', 'Landmark waterfront arch'],
      ['Colaba Causeway', 'market', 18.9180, 72.8300, 'Colaba', 0, 'high', 'Busy street market'],
      ['Swati Snacks', 'restaurant', 18.9660, 72.8130, 'Tardeo', 500, 'high', 'Much-loved vegetarian Gujarati snacks', 'only'],
      ['Soam', 'restaurant', 18.9590, 72.8090, 'Babulnath', 600, 'medium', 'Vegetarian Gujarati and Marwari home-style food', 'only'],
      ['Shree Thaker Bhojanalay', 'restaurant', 18.9480, 72.8290, 'Kalbadevi', 800, 'medium', 'Unlimited vegetarian Gujarati thali', 'only'],
      ['Kyani & Co.', 'cafe', 18.9440, 72.8290, 'Marine Lines', 200, 'medium', 'Century-old Irani café', 'yes'],
      ['Britannia & Co.', 'restaurant', 18.9347, 72.8400, 'Ballard Estate', 800, 'medium', 'Parsi berry pulao; lunch only', 'yes'],
      ['Leopold Cafe', 'restaurant', 18.9227, 72.8317, 'Colaba', 900, 'high', 'Tourist-heavy Colaba landmark', 'yes'],
    ],
  },
  delhi: {
    aliases: ['delhi', 'new delhi'],
    lat: 28.6139, lon: 77.2090, display: 'New Delhi, Delhi, India',
    rows: [
      ['Lodhi Garden', 'park', 28.5931, 77.2197, 'Lodhi Road', 0, 'medium', 'Lawns and 15th-century tombs, good for an easy walk'],
      ['Sunder Nursery', 'garden', 28.5964, 77.2450, 'Nizamuddin', 50, 'low', 'Restored heritage park, calmer than Lodhi Garden'],
      ['Humayun’s Tomb', 'historic', 28.5933, 77.2507, 'Nizamuddin', 40, 'medium', 'Mughal garden tomb'],
      ['National Gallery of Modern Art', 'gallery', 28.6100, 77.2340, 'India Gate', 20, 'low', 'Modern Indian art at Jaipur House'],
      ['India Habitat Centre', 'arts_centre', 28.5898, 77.2254, 'Lodhi Road', 0, 'low', 'Galleries plus frequent free concerts and talks', undefined, ['music', 'art']],
      ['The Piano Man Jazz Club', 'music_venue', 28.5620, 77.1950, 'Safdarjung Enclave', 700, 'medium', 'Small jazz club with nightly gigs'],
      ['Bahrisons Booksellers', 'books', 28.6003, 77.2270, 'Khan Market', 0, 'medium', 'Well-stocked independent bookshop'],
      ['Dilli Haat INA', 'market', 28.5733, 77.2090, 'INA', 30, 'high', 'Crafts bazaar with regional food stalls'],
      ['Chandni Chowk', 'market', 28.6506, 77.2303, 'Old Delhi', 0, 'high', 'Old Delhi’s packed market lanes'],
      ['Saravana Bhavan', 'restaurant', 28.6320, 77.2190, 'Connaught Place', 400, 'high', 'Vegetarian South Indian chain', 'only'],
      ['Naivedyam', 'restaurant', 28.5540, 77.1940, 'Hauz Khas', 400, 'medium', 'Vegetarian South Indian in a temple-style room', 'only'],
      ['Triveni Terrace Cafe', 'cafe', 28.6270, 77.2330, 'Mandi House', 350, 'low', 'Quiet garden café in an arts centre', 'yes'],
      ['Cafe Lota', 'restaurant', 28.6130, 77.2420, 'Pragati Maidan', 700, 'medium', 'Regional Indian food at the Crafts Museum', 'yes'],
      ['Karim’s', 'restaurant', 28.6494, 77.2336, 'Jama Masjid', 500, 'high', 'Mughlai kebabs and curries', 'no'],
    ],
  },
  pune: {
    aliases: ['pune', 'poona'],
    lat: 18.5204, lon: 73.8567, display: 'Pune, Maharashtra, India',
    rows: [
      ['Pu La Deshpande Garden', 'garden', 18.4920, 73.8380, 'Sinhagad Road', 10, 'low', 'Japanese-style garden with walking paths'],
      ['Empress Garden', 'garden', 18.5120, 73.8930, 'Camp', 20, 'low', 'Old botanical garden with giant trees'],
      ['Vetal Tekdi', 'nature_reserve', 18.5250, 73.8200, 'Kothrud', 0, 'low', 'Hilltop trail with city views'],
      ['Aga Khan Palace', 'historic', 18.5523, 73.9015, 'Nagar Road', 25, 'medium', 'Palace and Gandhi memorial in large gardens'],
      ['Shaniwar Wada', 'historic', 18.5196, 73.8553, 'Shaniwar Peth', 25, 'high', 'Peshwa-era fort in the old city'],
      ['Raja Dinkar Kelkar Museum', 'museum', 18.5106, 73.8544, 'Shukrawar Peth', 100, 'low', 'Private collection of everyday Indian artefacts and instruments', undefined, ['music']],
      ['Pagdandi Books Chai Cafe', 'books', 18.5590, 73.7870, 'Baner', 150, 'low', 'Bookshop-café with frequent small gigs', undefined, ['music', 'coffee']],
      ['High Spirits', 'music_venue', 18.5390, 73.9060, 'Koregaon Park', 800, 'high', 'Open-air bar known for live acts'],
      ['FC Road', 'market', 18.5220, 73.8410, 'Deccan', 0, 'high', 'Student shopping street'],
      ['Vaishali', 'restaurant', 18.5210, 73.8410, 'FC Road', 300, 'high', 'Pune’s best-known vegetarian South Indian', 'only'],
      ['Wadeshwar', 'restaurant', 18.5230, 73.8410, 'FC Road', 300, 'medium', 'Vegetarian South Indian and Maharashtrian', 'only'],
      ['Shabree', 'restaurant', 18.5200, 73.8420, 'FC Road', 450, 'low', 'Vegetarian Maharashtrian thali', 'only'],
      ['Malaka Spice', 'restaurant', 18.5380, 73.8990, 'Koregaon Park', 900, 'medium', 'South-east Asian in a garden setting', 'yes'],
      ['Cafe Goodluck', 'cafe', 18.5170, 73.8410, 'Deccan', 250, 'high', 'Irani café institution', 'yes'],
    ],
  },
  hyderabad: {
    aliases: ['hyderabad', 'secunderabad'],
    lat: 17.4065, lon: 78.4772, display: 'Hyderabad, Telangana, India',
    rows: [
      ['KBR National Park', 'park', 17.4210, 78.4190, 'Jubilee Hills', 50, 'low', 'Forest walking loop; open mornings and evenings'],
      ['Necklace Road promenade', 'park', 17.4150, 78.4700, 'Hussain Sagar', 0, 'medium', 'Lakeside walk along Hussain Sagar'],
      ['Durgam Cheruvu Lakefront', 'park', 17.4300, 78.3890, 'Madhapur', 0, 'medium', 'Lake walk with a view of the cable bridge'],
      ['Salar Jung Museum', 'museum', 17.3713, 78.4804, 'Old City', 50, 'medium', 'One of India’s largest art and antiques collections'],
      ['Lamakaan', 'arts_centre', 17.4170, 78.4480, 'Banjara Hills', 0, 'low', 'Open cultural space with free music and theatre nights', undefined, ['music', 'art']],
      ['Shilparamam', 'market', 17.4520, 78.3790, 'Madhapur', 60, 'medium', 'Arts and crafts village', undefined, ['art']],
      ['Golconda Fort', 'historic', 17.3833, 78.4011, 'Golconda', 30, 'high', 'Sprawling hilltop fort; a real climb'],
      ['Charminar', 'attraction', 17.3616, 78.4747, 'Old City', 30, 'high', 'The city’s landmark, in a very busy bazaar'],
      ['Chutneys', 'restaurant', 17.4250, 78.4100, 'Jubilee Hills', 400, 'medium', 'Vegetarian South Indian', 'only'],
      ['Minerva Coffee Shop', 'restaurant', 17.4010, 78.4850, 'Himayatnagar', 350, 'medium', 'Vegetarian tiffins and meals', 'only'],
      ['Taj Mahal Hotel', 'restaurant', 17.3900, 78.4760, 'Abids', 300, 'medium', 'Old-school vegetarian restaurant', 'only'],
      ['Roastery Coffee House', 'cafe', 17.4130, 78.4380, 'Banjara Hills', 400, 'medium', 'Garden café with speciality coffee', 'yes'],
      ['Cafe Niloufer', 'cafe', 17.4000, 78.4620, 'Lakdikapul', 150, 'high', 'Irani chai and Osmania biscuits', 'yes'],
      ['Paradise Biryani', 'restaurant', 17.4410, 78.4870, 'Secunderabad', 500, 'high', 'The famous biryani house', 'no'],
    ],
  },
};

export function findCurated(city: string): (CityData & { key: string }) | null {
  const c = city.toLowerCase().trim();
  for (const [key, data] of Object.entries(CURATED)) {
    if (data.aliases.some((a) => c === a || c.startsWith(a + ' ') || c.startsWith(a + ','))) return { key, ...data };
  }
  return null;
}
