// One-off data for the admin 'Import older listings' tool (listings from before UniStay moved).
export type OlderListing = { n: number; title: string; description: string | null; campus: string; location: string | null; rent: number; deposit: number; billing: string; roomType: string; rooms: number; people: number; services: string[]; landlord: string | null };
export const OLDER_LISTINGS: OlderListing[] = [
 {
  "n": 1,
  "title": "Kwa Moha",
  "description": "Clean and spacious bedsitter in a secure gated compound. Features tiled floors, a private kitchenette with sink, large windows for natural light, and a peaceful environment. Every tenant receives a gate key for secure and convenient access. Ideal for students.",
  "campus": "yala",
  "location": "Near New Manna Supermarket",
  "rent": 6000.0,
  "deposit": 6000.0,
  "billing": "monthly",
  "roomType": "bedsitter",
  "rooms": 2,
  "people": 1,
  "services": [
   "Security/Guard",
   "Water (24/7)",
   "Electricity (Token/Prepaid)"
  ],
  "landlord": "Moha"
 },
 {
  "n": 2,
  "title": "Arude Villas",
  "description": "Modern and spacious student-friendly rooms located in a quiet and peaceful environment, just a short distance from campus. The property is approximately KSh 30 by matatu from the school, making it ideal for students who prefer a calm place away from the busy campus area. Each room accommodates one or two students and features tiled floors, a fitted kitchen with cabinets and sink, and a private washroom. Enjoy a reliable water supply, a secure gated compound with a watchman, and a safe environment. The main gate closes at 10:00 PM for the safety of all residents.",
  "campus": "yala",
  "location": "Muhanda",
  "rent": 5000.0,
  "deposit": 5000.0,
  "billing": "monthly",
  "roomType": "single_room",
  "rooms": 3,
  "people": 2,
  "services": [
   "WiFi",
   "Water (24/7)",
   "Security/Guard"
  ],
  "landlord": "Isaah Ochieng"
 },
 {
  "n": 3,
  "title": "Arude Villas",
  "description": "Comfortable student rooms for 1–2 occupants in a secure and peaceful environment. Features a private washroom, indoor kitchen, reliable water supply, and a clean compound. Located 3.7 km from campus with a KSh 30 matatu fare. Watchman on site and the gate closes at 10:00 PM for added security.",
  "campus": "yala",
  "location": "Muhanda",
  "rent": 5000.0,
  "deposit": 5000.0,
  "billing": "monthly",
  "roomType": "bedsitter",
  "rooms": 3,
  "people": 2,
  "services": [
   "WiFi",
   "Water (24/7)",
   "Security/Guard",
   "Electricity (Token/Prepaid)"
  ],
  "landlord": "Isaah Ochieng"
 },
 {
  "n": 4,
  "title": "Kwa Ayieko",
  "description": "Recently renovated student rooms in a quiet environment Just 3.7 km from campus. Enjoy clean water all year round, tiled floors, a kitchen sink, and affordable KSh 30 transport to school Perfect for students looking for comfort at an affordable price.",
  "campus": "yala",
  "location": "Muhanda",
  "rent": 5000.0,
  "deposit": 0.0,
  "billing": "monthly",
  "roomType": "bedsitter",
  "rooms": 3,
  "people": 1,
  "services": [
   "WiFi",
   "Water (24/7)",
   "Electricity (Token/Prepaid)"
  ],
  "landlord": "Dinah"
 },
 {
  "n": 5,
  "title": "Kwa Ayieko",
  "description": "Clean and spacious student rooms situated 3.7 km from campus in a quiet and secure neighborhood. The rooms include a bathroom, with the toilet located outside the house, and mattress and bed are provided. Benefit from free water and electricity, making it an affordable and convenient place to stay.",
  "campus": "yala",
  "location": "Muhanda",
  "rent": 5000.0,
  "deposit": 0.0,
  "billing": "monthly",
  "roomType": "bedsitter",
  "rooms": 1,
  "people": 1,
  "services": [
   "WiFi",
   "Water (24/7)",
   "Electricity (Token/Prepaid)"
  ],
  "landlord": "Dinah"
 },
 {
  "n": 6,
  "title": "Kwa Ayieko",
  "description": "Clean and spacious single room with a private bathroom inside, outside toilet, tiled floor, and free electricity and water. Ideal for comfortable student living in a quiet environment.",
  "campus": "yala",
  "location": "Muhanda",
  "rent": 5000.0,
  "deposit": 0.0,
  "billing": "monthly",
  "roomType": "single_room",
  "rooms": 1,
  "people": 1,
  "services": [
   "WiFi",
   "Water (24/7)",
   "Security/Guard",
   "Electricity (Token/Prepaid)"
  ],
  "landlord": "Dinah"
 },
 {
  "n": 7,
  "title": "Bedsitter Near Market",
  "description": "A nice bedsitte within market with water ,wifi and electricity",
  "campus": "main",
  "location": "Market",
  "rent": 35000.0,
  "deposit": 0.0,
  "billing": "semester",
  "roomType": "bedsitter",
  "rooms": 1,
  "people": 1,
  "services": [
   "WiFi",
   "Water (24/7)",
   "Electricity (Token/Prepaid)",
   "Security/Guard"
  ],
  "landlord": null
 },
 {
  "n": 8,
  "title": "1 Room Available Bedsitter",
  "description": null,
  "campus": "main",
  "location": null,
  "rent": 37000.0,
  "deposit": 0.0,
  "billing": "semester",
  "roomType": "bedsitter",
  "rooms": 1,
  "people": 1,
  "services": ["WiFi", "Water (24/7)", "Electricity (Token/Prepaid)"],
  "landlord": null
 },
 {
  "n": 9,
  "title": "Available Market",
  "description": "A nice spacious bedsitter that had a price drop of 3k",
  "campus": "main",
  "location": null,
  "rent": 37000.0,
  "deposit": 0.0,
  "billing": "semester",
  "roomType": "bedsitter",
  "rooms": 1,
  "people": 1,
  "services": [
   "Water (24/7)",
   "Electricity (Token/Prepaid)"
  ],
  "landlord": null
 },
 {
  "n": 10,
  "title": "Niles & Sunrise",
  "description": null,
  "campus": "main",
  "location": "Niles",
  "rent": 30000.0,
  "deposit": 0.0,
  "billing": "semester",
  "roomType": "bedsitter",
  "rooms": 1,
  "people": 1,
  "services": [
   "Water (24/7)",
   "Electricity (Token/Prepaid)"
  ],
  "landlord": null
 },
 {
  "n": 11,
  "title": "Niles And Sunrise",
  "description": "nice bedsitter with all amenities available",
  "campus": "main",
  "location": "Niles",
  "rent": 35000.0,
  "deposit": 0.0,
  "billing": "semester",
  "roomType": "bedsitter",
  "rooms": 1,
  "people": 1,
  "services": [
   "WiFi",
   "Water (24/7)",
   "Electricity (Token/Prepaid)",
   "Security/Guard"
  ],
  "landlord": null
 },
 {
  "n": 12,
  "title": "Lower Market",
  "description": null,
  "campus": "main",
  "location": "Lower market",
  "rent": 22000.0,
  "deposit": 0.0,
  "billing": "semester",
  "roomType": "single_room",
  "rooms": 1,
  "people": 1,
  "services": [],
  "landlord": null
 },
 {
  "n": 13,
  "title": "Centre 84",
  "description": "Shared rooms for Maseno University students near Amor Heights, Yala. 4-person sharing: KES 13,000 per person per semester. 3-person sharing: KES 16,000 per person per semester. Room booking: KES 14,000 / 16,000 per semester. Contact the landlord to book.",
  "campus": "yala",
  "location": "Near amor heights",
  "rent": 13000.0,
  "deposit": 0.0,
  "billing": "semester",
  "roomType": "single_room",
  "rooms": 30,
  "people": 1,
  "services": [
   "WiFi",
   "Water (24/7)",
   "Security/Guard",
   "Study Table",
   "Fenced Compound",
   "Electricity (Token/Prepaid)",
   "Furnished",
   "Kitchen/Cooking area",
   "Shared Bathroom",
   "Balcony"
  ],
  "landlord": "Center 84"
 },
 {
  "n": 14,
  "title": "Around Space",
  "description": "Had a price drop of 5k ,it was 40000 and it is currently at 35000",
  "campus": "main",
  "location": "Around space",
  "rent": 35000.0,
  "deposit": 0.0,
  "billing": "semester",
  "roomType": "bedsitter",
  "rooms": 2,
  "people": 1,
  "services": [
   "Water (24/7)",
   "Electricity (Token/Prepaid)",
   "Security/Guard",
   "WiFi",
   "Private Bathroom",
   "Kitchen/Cooking area"
  ],
  "landlord": null
 },
 {
  "n": 15,
  "title": "Maseno",
  "description": "Affordable single room at 15k per semester",
  "campus": "main",
  "location": null,
  "rent": 15000.0,
  "deposit": 0.0,
  "billing": "semester",
  "roomType": "single_room",
  "rooms": 1,
  "people": 1,
  "services": [
   "Electricity (Token/Prepaid)",
   "Furnished",
   "Water (24/7)",
   "Security/Guard"
  ],
  "landlord": null
 },
 {
  "n": 16,
  "title": "Container Shop Around Maseno",
  "description": null,
  "campus": "main",
  "location": "Maseno",
  "rent": 8500.0,
  "deposit": 0.0,
  "billing": "monthly",
  "roomType": "single_room",
  "rooms": 1,
  "people": 1,
  "services": [
   "Security/Guard",
   "Parking",
   "Electricity (Token/Prepaid)"
  ],
  "landlord": null
 },
 {
  "n": 17,
  "title": "Bedsitter Around Market",
  "description": "Electricity and water bill included in rent Furnished and in good condition Spacious",
  "campus": "main",
  "location": "Market",
  "rent": 40000.0,
  "deposit": 0.0,
  "billing": "semester",
  "roomType": "bedsitter",
  "rooms": 3,
  "people": 1,
  "services": [
   "Water (24/7)",
   "Electricity (Token/Prepaid)",
   "Security/Guard",
   "WiFi",
   "Furnished",
   "Kitchen/Cooking area",
   "Private Bathroom"
  ],
  "landlord": null
 },
 {
  "n": 18,
  "title": "30k Per Sem Around Market",
  "description": "Shared kutchen and washroom",
  "campus": "main",
  "location": "Market",
  "rent": 30000.0,
  "deposit": 0.0,
  "billing": "semester",
  "roomType": "bedsitter",
  "rooms": 1,
  "people": 1,
  "services": [
   "Kitchen/Cooking area",
   "Electricity (Token/Prepaid)",
   "Water (24/7)",
   "Shared Bathroom"
  ],
  "landlord": null
 }
];
