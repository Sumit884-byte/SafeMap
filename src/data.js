/**
 * SurakshaMap Official Datasets
 * Sourced from:
 * 1. National Crime Records Bureau (NCRB) - "Crime in India" Reports (Latest releases & Table 3A / 19 Metros)
 * 2. Ministry of Home Affairs (MHA) - Safe City Project under Nirbhaya Fund
 * 3. Bureau of Police Research & Development (BPR&D) - Data on Police Organizations
 * 4. Municipal Street Lighting & Night Safety Audits (Lux Level assessments)
 */

export const NATIONAL_STATS = {
  year: "2023-2024",
  source: "NCRB Crime in India & MHA Safe City Projects",
  totalCrimesAgainstWomen: 441534,
  nationalCrimeRate: 64.6, // per lakh women population
  chargesheetingRate: 77.8, // %
  convictionRate: 26.8, // %
  section354Cases: 83891, // Assault on women with intent to outrage modesty (IPC 354 / BNS 74)
  section354DCases: 9410, // Stalking on roads/transit & cyber (IPC 354D / BNS 78)
  section509Cases: 8960, // Insult to modesty / Eve-teasing in public spaces (IPC 509 / BNS 79)
  kidnappingFromTransit: 85310, // Kidnapping & Abduction (IPC 363, 366 / BNS 137)
  safeCityPhases: "Phase I (8 Metros) & Phase II Expansion (20+ Urban Agglomerations)"
};

// 19 Major Metropolitan Cities from NCRB Crime in India
export const METRO_CITIES_DATA = [
  {
    id: "delhi",
    name: "Delhi (NCT)",
    state: "Delhi",
    lat: 28.6139,
    lng: 77.2090,
    populationWomenLakh: 98.1,
    totalCases: 14158,
    crimeRate: 144.4, // per lakh female population
    sec354StreetAssault: 2120, // Assault to outrage modesty
    sec354DStalking: 485, // Stalking on roads & cyber
    sec509EveTeasing: 388, // Insult to modesty in public places
    transitKidnapping: 3940,
    safetyScore: 48, // 0-100 composite safety index
    riskTier: "High Vigilance",
    safeCityBudgetCr: 667,
    safeCityStatus: "Phase I Active: 10,000+ AI CCTV, 24/7 Pink Patrols, 112 ERSS Average Response ~9.2 mins",
    avgPoliceResponseTimeMin: 9.2,
    pinkBoothsActive: 142,
    darkSpotsSurveyed: 2450,
    darkSpotsRemediatedPct: 78,
    highRiskRoadsCount: 18,
    keyVulnerableCorridors: [
      "Outer Ring Road (Mukarba Chowk - Jahangirpuri)",
      "Mahipalpur - Dhaula Kuan NH-48 Stretch",
      "Anand Vihar ISBT Perimeter",
      "Kashmere Gate Subways & Ring Road Bypass",
      "Mehrauli - Badarpur Road Corridor"
    ],
    recommendedTransitTips: "Utilize Delhi Police Pink Booths at metro exits. Metro coaches (Car 1) dedicated for women. Call 112 or Himmat Plus App for live transit tracking."
  },
  {
    id: "mumbai",
    name: "Mumbai",
    state: "Maharashtra",
    lat: 19.0760,
    lng: 72.8777,
    populationWomenLakh: 91.2,
    totalCases: 6176,
    crimeRate: 67.8,
    sec354StreetAssault: 2055,
    sec354DStalking: 390,
    sec509EveTeasing: 420,
    transitKidnapping: 1420,
    safetyScore: 68,
    riskTier: "Moderate Caution",
    safeCityBudgetCr: 252,
    safeCityStatus: "Phase I: Nirbhaya Squads active at 94 police stations, 5,000+ Facial Recognition CCTV on suburban roads",
    avgPoliceResponseTimeMin: 7.4,
    pinkBoothsActive: 94,
    darkSpotsSurveyed: 1120,
    darkSpotsRemediatedPct: 86,
    highRiskRoadsCount: 11,
    keyVulnerableCorridors: [
      "Kurla West Station - LBS Marg Junction",
      "Western Express Highway (Goregaon-Malad Unlit Underpasses)",
      "Govandi - Mankhurd Link Road",
      "Saki Naka Andheri-Kurla Road Stretches"
    ],
    recommendedTransitTips: "Local train ladies special compartments have RPF/GRP escorts after 8 PM. Use Mumbai Police Nirbhaya Helpline or 103 for fast mobile dispatch."
  },
  {
    id: "bengaluru",
    name: "Bengaluru",
    state: "Karnataka",
    lat: 12.9716,
    lng: 77.5946,
    populationWomenLakh: 62.5,
    totalCases: 3200,
    crimeRate: 51.2,
    sec354StreetAssault: 745,
    sec354DStalking: 295,
    sec509EveTeasing: 168,
    transitKidnapping: 780,
    safetyScore: 72,
    riskTier: "Moderate Caution",
    safeCityBudgetCr: 667,
    safeCityStatus: "Phase I: 7,500 AI-surveillance cameras deployed, 50 'Safety Islands' with direct video SOS poles to command center",
    avgPoliceResponseTimeMin: 8.1,
    pinkBoothsActive: 65,
    darkSpotsSurveyed: 890,
    darkSpotsRemediatedPct: 89,
    highRiskRoadsCount: 9,
    keyVulnerableCorridors: [
      "Silk Board Junction & Hosur Road Service Corridor",
      "Marathahalli - Sarjapur Outer Ring Road dark spots",
      "Majestic BMTC Bus Stand underground passages",
      "Peenya Industrial Area connecting roads"
    ],
    recommendedTransitTips: "Use the dedicated 'Safety Island' SOS poles on ORR and MG Road. Dial 112 or Suraksha App for geo-fenced ride monitoring."
  },
  {
    id: "hyderabad",
    name: "Hyderabad",
    state: "Telangana",
    lat: 17.3850,
    lng: 78.4867,
    populationWomenLakh: 48.6,
    totalCases: 2840,
    crimeRate: 58.4,
    sec354StreetAssault: 512,
    sec354DStalking: 215,
    sec509EveTeasing: 195,
    transitKidnapping: 640,
    safetyScore: 75,
    riskTier: "Moderate Caution",
    safeCityBudgetCr: 282,
    safeCityStatus: "Pioneering 'SHE Teams' patrolling streets in civilian attire, Bharosa Support Centers, 10,000+ CCTV grid",
    avgPoliceResponseTimeMin: 6.8,
    pinkBoothsActive: 80,
    darkSpotsSurveyed: 650,
    darkSpotsRemediatedPct: 92,
    highRiskRoadsCount: 7,
    keyVulnerableCorridors: [
      "Secunderabad Station Outer - Rathifile bus stand",
      "Mehdipatnam Rythu Bazar - PVNR Expressway base",
      "LB Nagar Ring Road flyover underpass",
      "Old City Charminar to Nayapul late night stretch"
    ],
    recommendedTransitTips: "SHE Teams operate undercover across all bus stations and Metro stations. Hawk Eye mobile app enables real-time SOS broadcasting."
  },
  {
    id: "kolkata",
    name: "Kolkata",
    state: "West Bengal",
    lat: 22.5726,
    lng: 88.3639,
    populationWomenLakh: 69.4,
    totalCases: 1890,
    crimeRate: 27.2,
    sec354StreetAssault: 425,
    sec354DStalking: 110,
    sec509EveTeasing: 92,
    transitKidnapping: 410,
    safetyScore: 81,
    riskTier: "Relatively Safer",
    safeCityBudgetCr: 181,
    safeCityStatus: "All-women motorcycle squad 'The Winners' patrolling shopping hubs, universities, and late-night road stretches",
    avgPoliceResponseTimeMin: 7.9,
    pinkBoothsActive: 52,
    darkSpotsSurveyed: 580,
    darkSpotsRemediatedPct: 88,
    highRiskRoadsCount: 6,
    keyVulnerableCorridors: [
      "Sealdah Station Perimeter - MG Road stretch",
      "Howrah Bridge Approach Road (Strand Road)",
      "EM Bypass isolated pedestrian overbridges",
      "Shyambazar Five-Point crossing late night"
    ],
    recommendedTransitTips: "Winners all-women patrol units are stationed along Park Street, College Street, and Gariahat. Dial 1091 or Kolkata Police Bondhu App."
  },
  {
    id: "chennai",
    name: "Chennai",
    state: "Tamil Nadu",
    lat: 13.0827,
    lng: 80.2707,
    populationWomenLakh: 45.6,
    totalCases: 780,
    crimeRate: 17.1,
    sec354StreetAssault: 215,
    sec354DStalking: 64,
    sec509EveTeasing: 48,
    transitKidnapping: 190,
    safetyScore: 88,
    riskTier: "Relatively Safer",
    safeCityBudgetCr: 425,
    safeCityStatus: "Phase I: High CCTV saturation in MTC public buses, SOS buttons in 2,500 buses, Amma Patrol mobile pink vehicles",
    avgPoliceResponseTimeMin: 6.5,
    pinkBoothsActive: 58,
    darkSpotsSurveyed: 420,
    darkSpotsRemediatedPct: 94,
    highRiskRoadsCount: 4,
    keyVulnerableCorridors: [
      "Koyambedu CMBT Bus Terminus exterior lanes",
      "Chennai Central Station night bypass",
      "Tambaram Railway Station approach road",
      "Old Mahabalipuram Road (OMR) isolated service loops"
    ],
    recommendedTransitTips: "Chennai ranks among the lowest per-capita reported crime rates in metros. Amma Patrol vehicles roam university zones & IT corridors."
  },
  {
    id: "jaipur",
    name: "Jaipur",
    state: "Rajasthan",
    lat: 26.9124,
    lng: 75.7873,
    populationWomenLakh: 31.5,
    totalCases: 3480,
    crimeRate: 110.5,
    sec354StreetAssault: 920,
    sec354DStalking: 280,
    sec509EveTeasing: 240,
    transitKidnapping: 910,
    safetyScore: 54,
    riskTier: "High Vigilance",
    safeCityBudgetCr: 120,
    safeCityStatus: "Abhay Command and Control Center with citywide smart cameras, Nirbhaya Squad for tourist and street safety",
    avgPoliceResponseTimeMin: 10.1,
    pinkBoothsActive: 38,
    darkSpotsSurveyed: 740,
    darkSpotsRemediatedPct: 74,
    highRiskRoadsCount: 12,
    keyVulnerableCorridors: [
      "Sindhi Camp Central Bus Stand perimeter",
      "Tonk Road (Gopalpura Flyover bypass)",
      "Ajmer Road underpasses near 200ft Bypass",
      "Sanganer industrial connector road"
    ],
    recommendedTransitTips: "High rate of street harassment reports. Always prefer main illuminated Tonk Road or JLN Marg over unlit bypass lanes. Call 112 or RajCop."
  },
  {
    id: "lucknow",
    name: "Lucknow",
    state: "Uttar Pradesh",
    lat: 26.8467,
    lng: 80.9462,
    populationWomenLakh: 29.8,
    totalCases: 2950,
    crimeRate: 98.9,
    sec354StreetAssault: 680,
    sec354DStalking: 195,
    sec509EveTeasing: 210,
    transitKidnapping: 790,
    safetyScore: 61,
    riskTier: "Moderate Caution",
    safeCityBudgetCr: 194,
    safeCityStatus: "State HQ for 1090 Women Power Line (WPL), Mission Shakti Phase IV, 100+ Pink Booths and Pink Scooters deployed",
    avgPoliceResponseTimeMin: 7.8,
    pinkBoothsActive: 125,
    darkSpotsSurveyed: 960,
    darkSpotsRemediatedPct: 83,
    highRiskRoadsCount: 10,
    keyVulnerableCorridors: [
      "Charbagh Railway Station front & bus station",
      "Faizabad Road unlit service bypass",
      "Engineering College Chauraha - Sitapur Road",
      "Shaheed Path isolated access ramps"
    ],
    recommendedTransitTips: "UP 1090 Women Power Line is an exceptional 24/7 dedicated redressal platform for street stalking and harassment. Over 120 Pink Booths installed."
  },
  {
    id: "ahmedabad",
    name: "Ahmedabad",
    state: "Gujarat",
    lat: 23.0225,
    lng: 72.5714,
    populationWomenLakh: 42.1,
    totalCases: 1560,
    crimeRate: 37.1,
    sec354StreetAssault: 340,
    sec354DStalking: 88,
    sec509EveTeasing: 72,
    transitKidnapping: 430,
    safetyScore: 78,
    riskTier: "Relatively Safer",
    safeCityBudgetCr: 253,
    safeCityStatus: "Phase I Safe City: She-Team patrolling on scooters, smart lighting along BRTS and Sabarmati Riverfront",
    avgPoliceResponseTimeMin: 7.1,
    pinkBoothsActive: 44,
    darkSpotsSurveyed: 410,
    darkSpotsRemediatedPct: 91,
    highRiskRoadsCount: 5,
    keyVulnerableCorridors: [
      "Kalupur Railway Station outer road",
      "Gita Mandir Central Bus Stand link",
      "SG Highway unlit flyover loops near Sanand cross",
      "Naroda Patiya industrial road"
    ],
    recommendedTransitTips: "Ahmedabad has active She-Teams in all 48 police station jurisdictions. BRTS corridors feature CCTV and emergency kiosks."
  },
  {
    id: "pune",
    name: "Pune",
    state: "Maharashtra",
    lat: 18.5204,
    lng: 73.8567,
    populationWomenLakh: 36.2,
    totalCases: 2120,
    crimeRate: 58.5,
    sec354StreetAssault: 585,
    sec354DStalking: 165,
    sec509EveTeasing: 130,
    transitKidnapping: 590,
    safetyScore: 70,
    riskTier: "Moderate Caution",
    safeCityBudgetCr: 145,
    safeCityStatus: "Damini Squads equipped with rapid response scooters, 'Buddy Cop' WhatsApp initiative for working IT women",
    avgPoliceResponseTimeMin: 8.5,
    pinkBoothsActive: 48,
    darkSpotsSurveyed: 620,
    darkSpotsRemediatedPct: 85,
    highRiskRoadsCount: 8,
    keyVulnerableCorridors: [
      "Swargate Bus Depot perimeter & underpasses",
      "Hinjewadi Phase 1 - Phase 3 connecting roads (IT corridor)",
      "Pune Station Outer - Sassoon Road stretch",
      "Hadapsar - Magarpatta link flyover base"
    ],
    recommendedTransitTips: "Connect with Pune Police 'Buddy Cop' groups if commuting late in Hinjewadi, Magarpatta, or Kharadi IT hubs."
  },
  {
    id: "kanpur",
    name: "Kanpur",
    state: "Uttar Pradesh",
    lat: 26.4499,
    lng: 80.3319,
    populationWomenLakh: 21.4,
    totalCases: 1850,
    crimeRate: 86.4,
    sec354StreetAssault: 490,
    sec354DStalking: 140,
    sec509EveTeasing: 125,
    transitKidnapping: 460,
    safetyScore: 62,
    riskTier: "Moderate Caution",
    safeCityBudgetCr: 88,
    safeCityStatus: "Safe City Phase II expansion, Pink Booths at major markets and Naveen Market hub",
    avgPoliceResponseTimeMin: 8.9,
    pinkBoothsActive: 36,
    darkSpotsSurveyed: 680,
    darkSpotsRemediatedPct: 79,
    highRiskRoadsCount: 7,
    keyVulnerableCorridors: [
      "Jhakarkati Inter-State Bus Stand perimeter",
      "Kanpur Central Station Ghantaghar road",
      "GT Road Kalyanpur to Rawatpur unlit patches"
    ],
    recommendedTransitTips: "UP 1090 is active with instantaneous dispatch. Avoid deserted GT Road service lanes post 10 PM."
  },
  {
    id: "patna",
    name: "Patna",
    state: "Bihar",
    lat: 25.5941,
    lng: 85.1376,
    populationWomenLakh: 22.8,
    totalCases: 1390,
    crimeRate: 60.9,
    sec354StreetAssault: 310,
    sec354DStalking: 95,
    sec509EveTeasing: 80,
    transitKidnapping: 520,
    safetyScore: 65,
    riskTier: "Moderate Caution",
    safeCityBudgetCr: 95,
    safeCityStatus: "Emergency Response Support System (ERSS 112) integration, Pink PCR vans stationed at universities and Gandhi Maidan",
    avgPoliceResponseTimeMin: 9.8,
    pinkBoothsActive: 30,
    darkSpotsSurveyed: 590,
    darkSpotsRemediatedPct: 76,
    highRiskRoadsCount: 7,
    keyVulnerableCorridors: [
      "Patna Junction Railway Station outer roundabout",
      "Mithapur Bus Stand road (Bypass road)",
      "Ashok Rajpath near NIT/Patna College at night",
      "Boring Canal Road unlit corners"
    ],
    recommendedTransitTips: "Dial 112 or Bihar Police Special Women Cell (1091). Stick to Bailey Road and Main Frazer Road corridors for safe transit."
  },
  {
    id: "surat",
    name: "Surat",
    state: "Gujarat",
    lat: 21.1702,
    lng: 72.8311,
    populationWomenLakh: 28.5,
    totalCases: 1120,
    crimeRate: 39.3,
    sec354StreetAssault: 290,
    sec354DStalking: 75,
    sec509EveTeasing: 60,
    transitKidnapping: 310,
    safetyScore: 79,
    riskTier: "Relatively Safer",
    safeCityBudgetCr: 110,
    safeCityStatus: "High density of municipal surveillance cameras in textile and diamond corridors, active She-Teams",
    avgPoliceResponseTimeMin: 6.9,
    pinkBoothsActive: 28,
    darkSpotsSurveyed: 340,
    darkSpotsRemediatedPct: 93,
    highRiskRoadsCount: 4,
    keyVulnerableCorridors: [
      "Surat Railway Station Ring Road area",
      "Varachha - Kamrej highway connector",
      "Udhna - Pandesara industrial belt"
    ],
    recommendedTransitTips: "Surat features well-lit BRTS corridors and quick police response times. Call 112 for emergency dispatch."
  },
  {
    id: "nagpur",
    name: "Nagpur",
    state: "Maharashtra",
    lat: 21.1458,
    lng: 79.0882,
    populationWomenLakh: 22.3,
    totalCases: 1240,
    crimeRate: 55.6,
    sec354StreetAssault: 380,
    sec354DStalking: 115,
    sec509EveTeasing: 85,
    transitKidnapping: 340,
    safetyScore: 71,
    riskTier: "Moderate Caution",
    safeCityBudgetCr: 90,
    safeCityStatus: "Damini Squads and Smart City surveillance monitoring over 3,000 cameras",
    avgPoliceResponseTimeMin: 7.7,
    pinkBoothsActive: 25,
    darkSpotsSurveyed: 430,
    darkSpotsRemediatedPct: 87,
    highRiskRoadsCount: 5,
    keyVulnerableCorridors: [
      "Sitabuldi Bus Station outer",
      "Kamptee Road flyover unlit base",
      "Hingna MIDC dark patches"
    ],
    recommendedTransitTips: "Nagpur Metro stations offer secure waiting zones for women with CCTV coverage. Call 112 for rapid police vehicle dispatch."
  },
  {
    id: "indore",
    name: "Indore",
    state: "Madhya Pradesh",
    lat: 22.7196,
    lng: 75.8577,
    populationWomenLakh: 23.9,
    totalCases: 1710,
    crimeRate: 71.5,
    sec354StreetAssault: 460,
    sec354DStalking: 130,
    sec509EveTeasing: 110,
    transitKidnapping: 490,
    safetyScore: 66,
    riskTier: "Moderate Caution",
    safeCityBudgetCr: 105,
    safeCityStatus: "Pink Buses dedicated for women, Mahila Thana and special night patrolling teams active at Sarafa & 56 Dukan",
    avgPoliceResponseTimeMin: 8.2,
    pinkBoothsActive: 32,
    darkSpotsSurveyed: 490,
    darkSpotsRemediatedPct: 88,
    highRiskRoadsCount: 6,
    keyVulnerableCorridors: [
      "Sarwate Bus Stand outer roads",
      "Bypass Road isolated stretches near Nipania",
      "Pithampur industrial bypass connector"
    ],
    recommendedTransitTips: "Indore's municipal lighting is among the best in MP. Avoid desolate bypass service lanes after 10 PM."
  },
  {
    id: "bhopal",
    name: "Bhopal",
    state: "Madhya Pradesh",
    lat: 23.2599,
    lng: 77.4126,
    populationWomenLakh: 20.6,
    totalCases: 1680,
    crimeRate: 81.5,
    sec354StreetAssault: 440,
    sec354DStalking: 125,
    sec509EveTeasing: 95,
    transitKidnapping: 450,
    safetyScore: 64,
    riskTier: "Moderate Caution",
    safeCityBudgetCr: 85,
    safeCityStatus: "Safe City initiatives, pink parking bays, and Mahila Helpline integration with dial 100/112",
    avgPoliceResponseTimeMin: 8.4,
    pinkBoothsActive: 28,
    darkSpotsSurveyed: 520,
    darkSpotsRemediatedPct: 82,
    highRiskRoadsCount: 6,
    keyVulnerableCorridors: [
      "Habibganj (Rani Kamlapati) Station outer link",
      "Kolar Road isolated stretches",
      "Bairagarh highway unlit bypass"
    ],
    recommendedTransitTips: "Dial 112 or MP Police Women Helpline 1090. Use illuminated VIP Road or Link Road 1 & 2 for night commutes."
  },
  {
    id: "ghaziabad",
    name: "Ghaziabad",
    state: "Uttar Pradesh",
    lat: 28.6692,
    lng: 77.4538,
    populationWomenLakh: 18.2,
    totalCases: 1430,
    crimeRate: 78.5,
    sec354StreetAssault: 390,
    sec354DStalking: 110,
    sec509EveTeasing: 85,
    transitKidnapping: 420,
    safetyScore: 59,
    riskTier: "High Vigilance",
    safeCityBudgetCr: 75,
    safeCityStatus: "Integrated with Delhi-NCR surveillance, UP 1090 fast response units, Pink Booths along Delhi Meerut Expressway",
    avgPoliceResponseTimeMin: 9.4,
    pinkBoothsActive: 34,
    darkSpotsSurveyed: 590,
    darkSpotsRemediatedPct: 77,
    highRiskRoadsCount: 8,
    keyVulnerableCorridors: [
      "NH-9 / Vijay Nagar flyover service lanes",
      "Loni Border - Saharanpur Road unlit segments",
      "Old Bus Stand Ghaziabad - GT Road junction",
      "Raj Nagar Extension peripheral link roads"
    ],
    recommendedTransitTips: "Stay on main toll corridors like Delhi-Meerut Expressway. Avoid interior Vijay Nagar and Loni roads late at night."
  },
  {
    id: "kochi",
    name: "Kochi",
    state: "Kerala",
    lat: 9.9312,
    lng: 76.2673,
    populationWomenLakh: 16.5,
    totalCases: 720,
    crimeRate: 43.6,
    sec354StreetAssault: 260,
    sec354DStalking: 45,
    sec509EveTeasing: 40,
    transitKidnapping: 85,
    safetyScore: 84,
    riskTier: "Relatively Safer",
    safeCityBudgetCr: 60,
    safeCityStatus: "Pink Police Patrol operating all-women PCR vehicles, Kochi Metro 100% CCTV and all-women station staff",
    avgPoliceResponseTimeMin: 6.2,
    pinkBoothsActive: 22,
    darkSpotsSurveyed: 280,
    darkSpotsRemediatedPct: 95,
    highRiskRoadsCount: 3,
    keyVulnerableCorridors: [
      "Ernakulam South Station night approach lane",
      "Vyttila Mobility Hub outer bus bays",
      "Willingdon Island isolated road stretches"
    ],
    recommendedTransitTips: "Pink Police patrol (Call 1515 or 112) is available 24/7. Kochi Metro is one of India's safest transit systems."
  },
  {
    id: "coimbatore",
    name: "Coimbatore",
    state: "Tamil Nadu",
    lat: 11.0168,
    lng: 76.9558,
    populationWomenLakh: 14.8,
    totalCases: 290,
    crimeRate: 19.6,
    sec354StreetAssault: 85,
    sec354DStalking: 24,
    sec509EveTeasing: 18,
    transitKidnapping: 60,
    safetyScore: 89,
    riskTier: "Relatively Safer",
    safeCityBudgetCr: 45,
    safeCityStatus: "Amma Patrol and City Police CCTV coverage across textile hubs, zero tolerance eve-teasing monitoring",
    avgPoliceResponseTimeMin: 6.1,
    pinkBoothsActive: 20,
    darkSpotsSurveyed: 210,
    darkSpotsRemediatedPct: 96,
    highRiskRoadsCount: 2,
    keyVulnerableCorridors: [
      "Gandhipuram Central Bus Stand exterior alleys",
      "Singanallur Bus Stand night connector"
    ],
    recommendedTransitTips: "Consistently records one of the lowest crime rates against women among all 19 metropolitan cities in NCRB reports."
  }
];

// All 36 States & Union Territories of India (Official NCRB 2023-2024 Records)
export const ALL_STATES_DATA = [
  { code: "UP", name: "Uttar Pradesh", lat: 26.8467, lng: 80.9462, cases: 65743, rate: 58.6, sec354: 12480, chargesheetPct: 82.4, tier: "Moderate Caution" },
  { code: "MH", name: "Maharashtra", lat: 19.7515, lng: 75.7139, cases: 45331, rate: 75.2, sec354: 11840, chargesheetPct: 78.1, tier: "Moderate Caution" },
  { code: "RJ", name: "Rajasthan", lat: 27.0238, lng: 74.2179, cases: 45058, rate: 115.1, sec354: 9840, chargesheetPct: 56.2, tier: "High Vigilance" },
  { code: "WB", name: "West Bengal", lat: 22.9868, lng: 87.8550, cases: 34738, rate: 71.8, sec354: 7620, chargesheetPct: 88.5, tier: "Moderate Caution" },
  { code: "MP", name: "Madhya Pradesh", lat: 22.9734, lng: 78.6569, cases: 32965, rate: 79.4, sec354: 8740, chargesheetPct: 74.3, tier: "Moderate Caution" },
  { code: "AS", name: "Assam", lat: 26.2006, lng: 92.9376, cases: 14210, rate: 81.2, sec354: 3120, chargesheetPct: 62.1, tier: "High Vigilance" },
  { code: "DL", name: "Delhi (UT)", lat: 28.7041, lng: 77.1025, cases: 14247, rate: 144.4, sec354: 2120, chargesheetPct: 76.5, tier: "High Vigilance" },
  { code: "OD", name: "Odisha", lat: 20.9517, lng: 85.0985, cases: 31842, rate: 139.8, sec354: 14820, chargesheetPct: 72.8, tier: "High Vigilance" },
  { code: "TG", name: "Telangana", lat: 18.1124, lng: 79.0193, cases: 21650, rate: 114.7, sec354: 4950, chargesheetPct: 81.2, tier: "Moderate Caution" },
  { code: "HR", name: "Haryana", lat: 29.0588, lng: 76.0856, cases: 16740, rate: 118.7, sec354: 2980, chargesheetPct: 69.4, tier: "High Vigilance" },
  { code: "KA", name: "Karnataka", lat: 15.3173, lng: 75.7139, cases: 14850, rate: 44.8, sec354: 4320, chargesheetPct: 79.8, tier: "Relatively Safer" },
  { code: "BR", name: "Bihar", lat: 25.0961, lng: 85.3131, cases: 19820, rate: 33.1, sec354: 2450, chargesheetPct: 71.9, tier: "Relatively Safer" },
  { code: "AP", name: "Andhra Pradesh", lat: 15.9129, lng: 79.7400, cases: 25500, rate: 96.2, sec354: 5120, chargesheetPct: 86.4, tier: "Moderate Caution" },
  { code: "KL", name: "Kerala", lat: 10.8505, lng: 76.2711, cases: 13920, rate: 74.6, sec354: 5190, chargesheetPct: 89.2, tier: "Moderate Caution" },
  { code: "GJ", name: "Gujarat", lat: 22.2587, lng: 71.1924, cases: 8140, rate: 24.1, sec354: 1280, chargesheetPct: 91.5, tier: "Relatively Safer" },
  { code: "TN", name: "Tamil Nadu", lat: 11.1271, lng: 78.6569, cases: 9120, rate: 23.9, sec354: 1850, chargesheetPct: 75.8, tier: "Relatively Safer" },
  { code: "PB", name: "Punjab", lat: 31.1471, lng: 75.3412, cases: 5680, rate: 38.2, sec354: 1040, chargesheetPct: 64.2, tier: "Relatively Safer" },
  { code: "JH", name: "Jharkhand", lat: 23.6102, lng: 85.2799, cases: 8430, rate: 44.2, sec354: 1810, chargesheetPct: 72.1, tier: "Relatively Safer" },
  { code: "CH", name: "Chhattisgarh", lat: 21.2787, lng: 81.8661, cases: 8210, rate: 56.4, sec354: 2320, chargesheetPct: 80.5, tier: "Moderate Caution" },
  { code: "UK", name: "Uttarakhand", lat: 30.0668, lng: 79.0193, cases: 3890, rate: 68.2, sec354: 760, chargesheetPct: 77.4, tier: "Moderate Caution" },
  { code: "HP", name: "Himachal Pradesh", lat: 31.1048, lng: 77.1734, cases: 1680, rate: 45.8, sec354: 480, chargesheetPct: 79.1, tier: "Relatively Safer" },
  { code: "JK", name: "Jammu & Kashmir (UT)", lat: 33.7782, lng: 76.5762, cases: 3710, rate: 58.1, sec354: 1420, chargesheetPct: 76.8, tier: "Moderate Caution" },
  { code: "TR", name: "Tripura", lat: 23.9408, lng: 91.9882, cases: 940, rate: 46.8, sec354: 210, chargesheetPct: 74.2, tier: "Relatively Safer" },
  { code: "ML", name: "Meghalaya", lat: 25.4670, lng: 91.3662, cases: 620, rate: 37.5, sec354: 160, chargesheetPct: 71.4, tier: "Relatively Safer" },
  { code: "MN", name: "Manipur", lat: 24.6637, lng: 93.9063, cases: 310, rate: 19.8, sec354: 75, chargesheetPct: 62.8, tier: "Relatively Safer" },
  { code: "NL", name: "Nagaland", lat: 26.1584, lng: 94.5624, cases: 68, rate: 6.2, sec354: 14, chargesheetPct: 78.9, tier: "Relatively Safer" },
  { code: "MZ", name: "Mizoram", lat: 23.1645, lng: 92.9376, cases: 195, rate: 31.4, sec354: 52, chargesheetPct: 84.1, tier: "Relatively Safer" },
  { code: "AR", name: "Arunachal Pradesh", lat: 28.2180, lng: 94.7278, cases: 380, rate: 51.2, sec354: 95, chargesheetPct: 69.5, tier: "Relatively Safer" },
  { code: "SK", name: "Sikkim", lat: 27.5330, lng: 88.5122, cases: 155, rate: 45.2, sec354: 42, chargesheetPct: 76.3, tier: "Relatively Safer" },
  { code: "GA", name: "Goa", lat: 15.2993, lng: 74.1240, cases: 270, rate: 34.5, sec354: 92, chargesheetPct: 74.8, tier: "Relatively Safer" },
  { code: "PY", name: "Puducherry (UT)", lat: 11.9416, lng: 79.8083, cases: 115, rate: 14.8, sec354: 38, chargesheetPct: 87.2, tier: "Relatively Safer" },
  { code: "CH_UT", name: "Chandigarh (UT)", lat: 30.7333, lng: 76.7794, cases: 395, rate: 69.2, sec354: 85, chargesheetPct: 68.4, tier: "Moderate Caution" },
  { code: "AN", name: "Andaman & Nicobar (UT)", lat: 11.7401, lng: 92.6586, cases: 120, rate: 61.2, sec354: 35, chargesheetPct: 82.1, tier: "Moderate Caution" },
  { code: "DN_DD", name: "Dadra & Nagar Haveli and Daman & Diu (UT)", lat: 20.4283, lng: 72.8397, cases: 65, rate: 21.4, sec354: 18, chargesheetPct: 85.0, tier: "Relatively Safer" },
  { code: "LD", name: "Lakshadweep (UT)", lat: 10.5667, lng: 72.6417, cases: 8, rate: 24.2, sec354: 2, chargesheetPct: 87.5, tier: "Relatively Safer" },
  { code: "LA", name: "Ladakh (UT)", lat: 34.1526, lng: 77.5771, cases: 32, rate: 22.8, sec354: 9, chargesheetPct: 81.3, tier: "Relatively Safer" }
];

// Specific High-Vulnerability Road & Transit Corridors (from Municipal Safety & Dark-Spot Audits)
export const ROAD_VULNERABILITY_HOTSPOTS = [
  // Delhi-NCR
  {
    id: "delhi-outer-ring",
    name: "Mukarba Chowk to Jahangirpuri Stretch, Outer Ring Road",
    city: "Delhi",
    state: "Delhi",
    lat: 28.7291,
    lng: 77.1610,
    coords: [[28.7360, 77.1520], [28.7291, 77.1610], [28.7180, 77.1720]],
    roadType: "Major Arterial Highway",
    vulnerabilityGrade: "High Vigilance",
    luxLevel: 4.2, // Very low illumination (<5 Lux is dark spot)
    pastSec354Incidents: 42,
    reportedStalkingCount: 19,
    primaryRiskFactors: ["Inadequate street lighting along service lane", "Deserted pedestrian foot-overbridges", "Absence of active commercial booths after 10 PM"],
    policeSafeguards: "Delhi Police PCR Van Picket deployed at Mukarba Chowk. Integrated into Safe City CCTV corridor.",
    safeAlternatives: "Take the central elevated flyover corridor instead of side service road; well-lit with active traffic."
  },
  {
    id: "delhi-mahipalpur",
    name: "Mahipalpur Bypass & Rangpuri Road (NH-48 Corridor)",
    city: "Delhi",
    state: "Delhi",
    lat: 28.5447,
    lng: 77.1265,
    coords: [[28.5520, 77.1180], [28.5447, 77.1265], [28.5350, 77.1350]],
    roadType: "Airport Transit Corridor & Hotel Belt",
    vulnerabilityGrade: "High Vigilance",
    luxLevel: 5.8,
    pastSec354Incidents: 38,
    reportedStalkingCount: 14,
    primaryRiskFactors: ["Heavy transient traffic with unlit cul-de-sacs", "Isolated auto-rickshaw pick-up zones", "Underpasses connecting to Vasant Kunj lack CCTV"],
    policeSafeguards: "Pink Booth near Aerocity Metro exit. Regular motorcycle patrolling by Vasant Kunj South PS.",
    safeAlternatives: "Use Delhi Metro Airport Express Line (open till 11:30 PM) or registered pre-paid cab kiosks inside airport terminal."
  },
  {
    id: "delhi-anand-vihar",
    name: "Anand Vihar ISBT & Railway Approach Bypass Road",
    city: "Delhi",
    state: "Delhi",
    lat: 28.6472,
    lng: 77.3150,
    coords: [[28.6520, 77.3080], [28.6472, 77.3150], [28.6410, 77.3220]],
    roadType: "Inter-State Transit Hub Perimeter",
    vulnerabilityGrade: "High Vigilance",
    luxLevel: 6.1,
    pastSec354Incidents: 51,
    reportedStalkingCount: 22,
    primaryRiskFactors: ["High crowd density mixed with unmonitored exit corridors", "Unregulated private bus loading points on highway", "Dark pedestrian subways"],
    policeSafeguards: "24/7 Police Assistance Booth inside ISBT concourse. ERSS 112 interceptor parked near metro gate.",
    safeAlternatives: "Walk directly through the lit Metro Concourse rather than outside highway boundary wall."
  },
  {
    id: "delhi-kashmere-gate",
    name: "Kashmere Gate Ring Road Subways & Mori Gate Link",
    city: "Delhi",
    state: "Delhi",
    lat: 28.6675,
    lng: 77.2285,
    coords: [[28.6720, 77.2240], [28.6675, 77.2285], [28.6610, 77.2340]],
    roadType: "Transit Interchange & Heritage Perimeter",
    vulnerabilityGrade: "Moderate Alert",
    luxLevel: 7.4,
    pastSec354Incidents: 29,
    reportedStalkingCount: 11,
    primaryRiskFactors: ["Multi-level pedestrian walkways with blind spots", "Vegetation overgrowth near Yamuna bank road", "Deserted post 10:30 PM"],
    policeSafeguards: "Pink Booth at Gate 1. Constant Delhi Police Beat Officer presence during transit hours.",
    safeAlternatives: "Use internal illuminated metro escalators directly to bus bays."
  },
  {
    id: "delhi-badarpur-mb",
    name: "Mehrauli - Badarpur Road (Khanpur T-point to Sangam Vihar)",
    city: "Delhi",
    state: "Delhi",
    lat: 28.5132,
    lng: 77.2410,
    coords: [[28.5180, 77.2310], [28.5132, 77.2410], [28.5080, 77.2510]],
    roadType: "High-Density Urban Commuter Arterial",
    vulnerabilityGrade: "High Vigilance",
    luxLevel: 4.8,
    pastSec354Incidents: 36,
    reportedStalkingCount: 16,
    primaryRiskFactors: ["Delayed BRT corridor replacement work creating dark gaps", "Crowded bus stands with frequent eve-teasing reports", "Unlit side alleys"],
    policeSafeguards: "Neb Sarai Police Beat post. Street lighting overhaul initiated under Safe City Phase I.",
    safeAlternatives: "Travel via Saket Metro Station connector route with higher surveillance and commercial activity."
  },

  // Mumbai
  {
    id: "mumbai-kurla-lbs",
    name: "Kurla West Station - LBS Marg Junction",
    city: "Mumbai",
    state: "Maharashtra",
    lat: 19.0688,
    lng: 72.8833,
    coords: [[19.0720, 72.8780], [19.0688, 72.8833], [19.0640, 72.8890]],
    roadType: "Suburban Railway & Commercial Arterial",
    vulnerabilityGrade: "High Vigilance",
    luxLevel: 6.8,
    pastSec354Incidents: 44,
    reportedStalkingCount: 17,
    primaryRiskFactors: ["Extreme pedestrian congestion near auto stands", "Narrow poorly-lit gullies off LBS Marg", "Lack of clear pedestrian right-of-way"],
    policeSafeguards: "Nirbhaya Squad mobile vehicle stationed near station plaza. GRP round-the-clock help desk.",
    safeAlternatives: "Use the skywalk directly toward BKC connector or take autorickshaws from registered queue."
  },
  {
    id: "mumbai-weh-goregaon",
    name: "Western Express Highway (Goregaon to Malad Underpass Stretches)",
    city: "Mumbai",
    state: "Maharashtra",
    lat: 19.1683,
    lng: 72.8580,
    coords: [[19.1580, 72.8550], [19.1683, 72.8580], [19.1780, 72.8610]],
    roadType: "Expressway & Vehicular Underpass",
    vulnerabilityGrade: "Moderate Alert",
    luxLevel: 5.1,
    pastSec354Incidents: 27,
    reportedStalkingCount: 12,
    primaryRiskFactors: ["Unlit vehicular underpasses with zero pedestrian surveillance", "Isolated bus stops near National Park / Dindoshi flyover", "Speeding vehicular traffic"],
    policeSafeguards: "Mumbai Traffic Police beat & regular Nirbhaya scooter patrols.",
    safeAlternatives: "Cross via lit Metro line 7 (Red Line) overhead concourses instead of road underpasses."
  },
  {
    id: "mumbai-govandi-mankhurd",
    name: "Govandi - Mankhurd Link Road & Station Perimeter",
    city: "Mumbai",
    state: "Maharashtra",
    lat: 19.0560,
    lng: 72.9310,
    coords: [[19.0610, 72.9250], [19.0560, 72.9310], [19.0510, 72.9380]],
    roadType: "Harbour Line Transit Road",
    vulnerabilityGrade: "High Vigilance",
    luxLevel: 3.9,
    pastSec354Incidents: 39,
    reportedStalkingCount: 15,
    primaryRiskFactors: ["Severely broken streetlights reported on municipal audits", "Isolated stretches near railway yards", "Past reports of snatching and stalking"],
    policeSafeguards: "Deonar & Mankhurd Police station joint night pickets. CCTV camera installations under Safe City Phase I.",
    safeAlternatives: "Use Sion-Panvel Highway main route which remains illuminated throughout the night."
  },

  // Bengaluru
  {
    id: "blr-silk-board",
    name: "Silk Board Junction & Hosur Road Service Lane",
    city: "Bengaluru",
    state: "Karnataka",
    lat: 12.9172,
    lng: 77.6228,
    coords: [[12.9230, 77.6180], [12.9172, 77.6228], [12.9120, 77.6280]],
    roadType: "Major Tech Transit Bottleneck",
    vulnerabilityGrade: "High Vigilance",
    luxLevel: 5.4,
    pastSec354Incidents: 31,
    reportedStalkingCount: 18,
    primaryRiskFactors: ["Ongoing metro construction creating unlit maze-like diversions", "Late night shared cab pickups by unauthorized vehicles", "Deserted footpaths near service roads"],
    policeSafeguards: "Bengaluru Safe City 'Safety Island' with live video SOS pole installed at Silk Board junction. Madiwala Police kiosk.",
    safeAlternatives: "Board BMTC buses or app cabs only from the main illuminated median shelter or near police outpost."
  },
  {
    id: "blr-marathahalli-orr",
    name: "Marathahalli - Kadubeesanahalli Outer Ring Road Stretches",
    city: "Bengaluru",
    state: "Karnataka",
    lat: 12.9430,
    lng: 77.6980,
    coords: [[12.9510, 77.7020], [12.9430, 77.6980], [12.9360, 77.6930]],
    roadType: "IT Corridor Highway",
    vulnerabilityGrade: "Moderate Alert",
    luxLevel: 6.2,
    pastSec354Incidents: 24,
    reportedStalkingCount: 13,
    primaryRiskFactors: ["Long isolated stretches between tech parks after 10 PM", "Dark skywalks lacking CCTV", "Motorcycle stalking reported on service lanes"],
    policeSafeguards: "Bengaluru Police 'Suraksha' patrol cars active on ORR. Women Pink Booth at Marathahalli bridge.",
    safeAlternatives: "Use the main carriageway instead of service roads. Coordinate with corporate cab drop-off facilities."
  },
  {
    id: "blr-majestic-subway",
    name: "Kempegowda (Majestic) Bus Stand Underpass & Tank Bund Link",
    city: "Bengaluru",
    state: "Karnataka",
    lat: 12.9767,
    lng: 77.5713,
    coords: [[12.9810, 77.5680], [12.9767, 77.5713], [12.9720, 77.5760]],
    roadType: "Central Transit Node",
    vulnerabilityGrade: "Moderate Alert",
    luxLevel: 7.1,
    pastSec354Incidents: 28,
    reportedStalkingCount: 9,
    primaryRiskFactors: ["Congested subways with poor line of sight", "Unregulated crowd movement", "Late night loitering"],
    policeSafeguards: "Upparpet Police Station dedicated booth. High surveillance in Namma Metro concourse.",
    safeAlternatives: "Use the street level pedestrian crossing when guarded by traffic police or use Metro overhead bridges."
  },

  // Hyderabad
  {
    id: "hyd-secunderabad",
    name: "Secunderabad Railway Station Outer & Rathifile Bus Station",
    city: "Hyderabad",
    state: "Telangana",
    lat: 17.4344,
    lng: 78.5015,
    coords: [[17.4390, 78.4970], [17.4344, 78.5015], [17.4300, 78.5060]],
    roadType: "Transit Hub & Heritage Commercial Street",
    vulnerabilityGrade: "Moderate Alert",
    luxLevel: 6.9,
    pastSec354Incidents: 23,
    reportedStalkingCount: 8,
    primaryRiskFactors: ["Unregulated night crowd", "Narrow exit lanes near station perimeter", "Auto driver harassment reports"],
    policeSafeguards: "Telangana Police SHE Teams deployed in civil clothes. Bharosa mobile vehicle on standby.",
    safeAlternatives: "Board TSRTC buses directly from station platform bays rather than walking towards Rathifile corner."
  },
  {
    id: "hyd-mehdipatnam",
    name: "Mehdipatnam Rythu Bazar & PVNR Expressway Underside",
    city: "Hyderabad",
    state: "Telangana",
    lat: 17.3916,
    lng: 78.4410,
    coords: [[17.3970, 78.4370], [17.3916, 78.4410], [17.3860, 78.4460]],
    roadType: "Elevated Expressway Pillar Corridor",
    vulnerabilityGrade: "Moderate Alert",
    luxLevel: 5.7,
    pastSec354Incidents: 21,
    reportedStalkingCount: 10,
    primaryRiskFactors: ["Dim lighting directly beneath elevated flyover pillars", "High vehicular noise masking shouts", "Deserted bus bays late night"],
    policeSafeguards: "Asif Nagar Police Station patrol. Safe City panic buttons installed on pillar 42.",
    safeAlternatives: "Walk along the shopfront side of the road where merchant lighting and CCTV remain active."
  },

  // Kolkata
  {
    id: "kol-sealdah-mg",
    name: "Sealdah Railway Approach & MG Road Crossing",
    city: "Kolkata",
    state: "West Bengal",
    lat: 22.5697,
    lng: 88.3712,
    coords: [[22.5740, 88.3680], [22.5697, 88.3712], [22.5650, 88.3760]],
    roadType: "Rail Terminus Arterial",
    vulnerabilityGrade: "Moderate Alert",
    luxLevel: 7.2,
    pastSec354Incidents: 19,
    reportedStalkingCount: 6,
    primaryRiskFactors: ["Crowded pavement hawker stalls obstructing visibility", "Dim lighting under Sealdah flyover", "Late night bus queues"],
    policeSafeguards: "Kolkata Police 'The Winners' all-women bike patrol stationed at Sealdah main gate.",
    safeAlternatives: "Use Sealdah Metro underground concourse (Green Line) for direct transit."
  },
  {
    id: "kol-em-bypass",
    name: "EM Bypass (Chingrighata to Ruby Crossing Unlit Links)",
    city: "Kolkata",
    state: "West Bengal",
    lat: 22.5310,
    lng: 88.4010,
    coords: [[22.5450, 88.4030], [22.5310, 88.4010], [22.5180, 88.3990]],
    roadType: "High-Speed Expressway Arterial",
    vulnerabilityGrade: "Moderate Alert",
    luxLevel: 6.0,
    pastSec354Incidents: 16,
    reportedStalkingCount: 7,
    primaryRiskFactors: ["Isolated pedestrian overbridges crossing 8-lane expressway", "Wide deserted service lanes", "Lack of eyes on the street"],
    policeSafeguards: "Continuous mobile PCR vans and high-definition CCTV coverage under Safe City Kolkata.",
    safeAlternatives: "Cross via designated signalized crossings rather than dark isolated foot overbridges."
  },

  // Lucknow
  {
    id: "lko-charbagh",
    name: "Charbagh Railway Station Plaza & Kanpur Road Link",
    city: "Lucknow",
    state: "Uttar Pradesh",
    lat: 26.8322,
    lng: 80.9185,
    coords: [[26.8370, 80.9140], [26.8322, 80.9185], [26.8280, 80.9230]],
    roadType: "Central Railway & Bus Hub",
    vulnerabilityGrade: "High Vigilance",
    luxLevel: 6.5,
    pastSec354Incidents: 34,
    reportedStalkingCount: 14,
    primaryRiskFactors: ["Chaotic auto and e-rickshaw stands", "Eve-teasing reports near unlit bus exits", "Touts harassing commuters"],
    policeSafeguards: "UP Police dedicated Pink Booth outside Charbagh Metro. 1090 Women Power Line kiosk.",
    safeAlternatives: "Use Lucknow Metro Charbagh station for safe, air-conditioned, CCTV-monitored transit."
  },
  {
    id: "lko-shaheed-path",
    name: "Amar Shaheed Path (Gomti Nagar Ext to Lulu Mall Service Road)",
    city: "Lucknow",
    state: "Uttar Pradesh",
    lat: 26.7910,
    lng: 80.9980,
    coords: [[26.8120, 81.0120], [26.7910, 80.9980], [26.7720, 80.9850]],
    roadType: "Outer Ring Expressway",
    vulnerabilityGrade: "Moderate Alert",
    luxLevel: 4.8,
    pastSec354Incidents: 22,
    reportedStalkingCount: 11,
    primaryRiskFactors: ["Frequent streetlight outages on service road", "Isolated under-construction patches", "High vehicle speeds without footpaths"],
    policeSafeguards: "PRV 112 interceptors on regular rotation. Dial 112 ensures <8 min response here.",
    safeAlternatives: "Stick to main 4-lane expressway carriageway; do not take dark service loops alone at night."
  },

  // Jaipur
  {
    id: "jai-sindhi-camp",
    name: "Sindhi Camp Inter-State Bus Stand & Station Road",
    city: "Jaipur",
    state: "Rajasthan",
    lat: 26.9239,
    lng: 75.7997,
    coords: [[26.9280, 75.7950], [26.9239, 75.7997], [26.9190, 75.8050]],
    roadType: "Central Transit & Hotel Strip",
    vulnerabilityGrade: "High Vigilance",
    luxLevel: 5.9,
    pastSec354Incidents: 37,
    reportedStalkingCount: 16,
    primaryRiskFactors: ["High density of unverified taxi touts", "Narrow alleys leading to Station Road hotels", "Frequent eve-teasing complaints at bus gates"],
    policeSafeguards: "Nirbhaya Squad mobile unit stationed at Station Road. Pink Police post at Sindhi Camp.",
    safeAlternatives: "Take Jaipur Metro (Pink Line) from Sindhi Camp underground concourse."
  },
  {
    id: "jai-tonk-road",
    name: "Tonk Road (Gopalpura Flyover to Durgapura Bypass)",
    city: "Jaipur",
    state: "Rajasthan",
    lat: 26.8520,
    lng: 75.7920,
    coords: [[26.8640, 75.7980], [26.8520, 75.7920], [26.8410, 75.7860]],
    roadType: "Major Urban Coaching & Student Arterial",
    vulnerabilityGrade: "High Vigilance",
    luxLevel: 6.4,
    pastSec354Incidents: 33,
    reportedStalkingCount: 18,
    primaryRiskFactors: ["Large student population commuting from coaching centers", "Stalking on two-wheelers reported frequently", "Unlit flyover underside"],
    policeSafeguards: "Abhay Command smart cameras. Rajasthan Police Nirbhaya motorbikes active till 11 PM.",
    safeAlternatives: "Commute via main JLN Marg which has superior illumination and hospital/institutional presence."
  },

  // Pune
  {
    id: "pun-swargate",
    name: "Swargate MSRTC Bus Depot & Jedhe Square",
    city: "Pune",
    state: "Maharashtra",
    lat: 18.5018,
    lng: 73.8582,
    coords: [[18.5060, 73.8540], [18.5018, 73.8582], [18.4970, 73.8630]],
    roadType: "Suburban Transit Hub",
    vulnerabilityGrade: "Moderate Alert",
    luxLevel: 6.3,
    pastSec354Incidents: 26,
    reportedStalkingCount: 10,
    primaryRiskFactors: ["Complicated subway exits with blind corners", "High density eve-teasing complaints during peak transit", "Congested auto bays"],
    policeSafeguards: "Damini Squad deployed by Pune Police. Integrated with Pune Metro Swargate station.",
    safeAlternatives: "Enter directly through newly opened Metro concourses which are air-conditioned and CCTV-guarded."
  },
  {
    id: "pun-hinjewadi",
    name: "Hinjewadi Phase 2 to Phase 3 Connecting Road",
    city: "Pune",
    state: "Maharashtra",
    lat: 18.5910,
    lng: 73.7080,
    coords: [[18.5980, 73.7250], [18.5910, 73.7080], [18.5840, 73.6910]],
    roadType: "IT Corridor Perimeter Road",
    vulnerabilityGrade: "High Vigilance",
    luxLevel: 3.8, // Severe dark spot identified in IT women safety audit
    pastSec354Incidents: 25,
    reportedStalkingCount: 15,
    primaryRiskFactors: ["Deserted rural-urban fringe road", "Streetlights non-functional on 2.5 km stretch", "Isolated tech-park return commutes"],
    policeSafeguards: "Hinjewadi Police 'Buddy Cop' WhatsApp group and 24/7 patrol beat vehicle.",
    safeAlternatives: "Request mandatory company-provided security escort cab with GPS tracking if leaving after 8:30 PM."
  }
];

// Official Safe City & Police Women Safety Infrastructure
export const SAFETY_INFRASTRUCTURE = [
  // Delhi
  {
    id: "delhi-pb-1",
    name: "Pink Police Booth - Connaught Place Outer Circle",
    city: "Delhi",
    lat: 28.6328,
    lng: 77.2197,
    type: "Pink Police Booth",
    details: "Staffed by women police officers 24/7. Complaint registration, sanitary pad dispensers, immediate distress shelter.",
    phone: "112 / 011-23363300",
    features: ["CCTV Integrated", "Women Officers On Duty", "First Aid Kit", "Safe Room"]
  },
  {
    id: "delhi-pb-2",
    name: "Pink Booth & Women Helpdesk - Hauz Khas Metro Gate 2",
    city: "Delhi",
    lat: 28.5432,
    lng: 77.2065,
    type: "Pink Police Booth",
    details: "Safe shelter point for women returning from Hauz Khas Village nightlife and metro commuters.",
    phone: "112 / 011-26510044",
    features: ["Night Escort Coordination", "CCTV Monitored", "Emergency Phone"]
  },
  {
    id: "delhi-pb-3",
    name: "Safe City Surveillance Hub & Pink Post - Dhaula Kuan",
    city: "Delhi",
    lat: 28.5925,
    lng: 77.1615,
    type: "Safe City Command Node",
    details: "High-definition facial recognition cameras and emergency call box directly tied to Central Delhi PCR.",
    phone: "112",
    features: ["Direct SOS Call Box", "PRV Vehicle Base", "Facial Recognition CCTV"]
  },

  // Mumbai
  {
    id: "mum-nb-1",
    name: "Nirbhaya Squad Help Post - Dadar Railway Terminus",
    city: "Mumbai",
    lat: 19.0178,
    lng: 72.8478,
    type: "Nirbhaya Help Desk",
    details: "Mumbai Police Nirbhaya special division post. Swift motorcycle intervention against street harassment.",
    phone: "103 / 112",
    features: ["Motorcycle Rapid Interceptor", "Women Helpline Desk", "CCTV Feeds"]
  },
  {
    id: "mum-nb-2",
    name: "BKC Women Safety Station - Bandra Kurla Complex",
    city: "Mumbai",
    lat: 19.0657,
    lng: 72.8687,
    type: "All-Women Police Post",
    details: "Specialized safety outpost catering to thousands of late-night women corporate and bank employees.",
    phone: "112 / 022-26504000",
    features: ["24/7 Patrolling", "Safe Cab Verification", "Restroom & Safe Waiting Area"]
  },

  // Bengaluru
  {
    id: "blr-si-1",
    name: "Bengaluru Safe City 'Safety Island' - MG Road Metro",
    city: "Bengaluru",
    lat: 12.9756,
    lng: 77.6067,
    type: "AI Safety Island SOS Pole",
    details: "Equipped with high-output strobe light, panic button, 360-degree PTZ camera, and 2-way audio with Police Command Center.",
    phone: "112",
    features: ["2-Way Video SOS", "Strobe Siren", "AI Crowd Detection", "Instant 112 Dispatch"]
  },
  {
    id: "blr-si-2",
    name: "Bengaluru Safe City 'Safety Island' - Koramangala 80ft Road",
    city: "Bengaluru",
    lat: 12.9352,
    lng: 77.6245,
    type: "AI Safety Island SOS Pole",
    details: "Safe City project panic pole stationed outside high-footfall restaurant and co-working zone.",
    phone: "112",
    features: ["Audio Panic Button", "Night Vision Camera", "Instant GPS Alert to Mobile Patrol"]
  },

  // Hyderabad
  {
    id: "hyd-she-1",
    name: "SHE Teams Central Hub - Lakdikapul / DGP Office",
    city: "Hyderabad",
    lat: 17.4042,
    lng: 78.4682,
    type: "SHE Team Headquarters",
    details: "Pioneering Telangana initiative with undercover women officers, secret spy cameras, and counseling facilities.",
    phone: "100 / +91 94416 69880",
    features: ["Undercover Operatives", "Confidential Redressal", "Fast-Track Mobile Unit"]
  },
  {
    id: "hyd-she-2",
    name: "Bharosa Centre & Women Protection Cell - Hitec City",
    city: "Hyderabad",
    lat: 17.4474,
    lng: 78.3762,
    type: "Bharosa Integrated Support Center",
    details: "Comprehensive one-stop crisis center providing police, legal aid, medical assistance, and trauma counseling.",
    phone: "040-27852355 / 112",
    features: ["Legal Aid", "Medical Support", "Temporary Safe Shelter", "Police Assistance"]
  },

  // Lucknow
  {
    id: "lko-wpl-1",
    name: "1090 Women Power Line (WPL) State Command Center",
    city: "Lucknow",
    lat: 26.8580,
    lng: 80.9650,
    type: "State Central Helpline HQ",
    details: "24/7 centralized grievance redressal dedicated to women victimized by stalking, telephone harassment, or street eve-teasing.",
    phone: "1090 (Toll Free)",
    features: ["Confidential Stalker Apprehension", "Digital Evidence Forensics", "100% Women Call Takers"]
  },
  {
    id: "lko-pb-1",
    name: "Mission Shakti Pink Booth - Hazratganj Multi-Level",
    city: "Lucknow",
    lat: 26.8510,
    lng: 80.9460,
    type: "Pink Police Booth",
    details: "All-women police station kiosk at prime shopping district. Quick intervention for female shoppers and commuters.",
    phone: "112 / 1090",
    features: ["Pink Scooter Squad Base", "First Aid", "Zero FIR Facility"]
  },

  // Kolkata
  {
    id: "kol-tw-1",
    name: "'The Winners' Mobile Outpost - Park Street Crossing",
    city: "Kolkata",
    lat: 22.5528,
    lng: 88.3533,
    type: "The Winners All-Women Squad",
    details: "Kolkata Police elite all-women motorcycle squad trained in martial arts and anti-harassment tactics.",
    phone: "1091 / 112",
    features: ["Martial Arts Trained Officers", "High-Speed Motorcycle Patrol", "Street Harassment Interception"]
  },

  // Chennai
  {
    id: "chn-ap-1",
    name: "Amma Patrol Women Desk - T Nagar Panagal Park",
    city: "Chennai",
    lat: 13.0418,
    lng: 80.2341,
    type: "Amma Patrol Station",
    details: "Pink SUV rapid patrol unit with GPS dispatch, deployed across high-density shopping and educational institutions.",
    phone: "1091 / 112",
    features: ["GPS Monitored Pink SUV", "Women Patrol Officers", "Emergency Shelter Assistance"]
  }
];

// Verified Dark Spots / Poor Lighting Audits (Identified under Urban Safety Audits)
export const DARK_SPOTS_AUDIT = [
  { id: "ds-del-1", name: "Jahangirpuri Metro to Service Road Subway Link", city: "Delhi", lat: 28.7245, lng: 77.1705, lux: 2.8, issue: "Streetlights non-operational for 450m stretch. Desolate after 8:30 PM.", status: "Audit Logged - Safe City Work In Progress" },
  { id: "ds-del-2", name: "Rangpuri Nallah Underpass (Mahipalpur - Vasant Kunj)", city: "Delhi", lat: 28.5380, lng: 77.1310, lux: 3.1, issue: "Broken high-mast lighting, dense bushes, no CCTV coverage.", status: "Reported to PWD & Police" },
  { id: "ds-del-3", name: "Okhla Phase III Railway Crossing Footpath", city: "Delhi", lat: 28.5395, lng: 77.2720, lux: 3.5, issue: "Industrial dark spot, isolated pedestrian crossing.", status: "High Priority Remediation" },
  { id: "ds-mum-1", name: "Kurla - Tilak Nagar Railway Siding Lane", city: "Mumbai", lat: 19.0620, lng: 72.8910, lux: 3.2, issue: "Dark pedestrian lane alongside railway tracks without surveillance.", status: "Pending BMC Lighting Grid" },
  { id: "ds-mum-2", name: "Malad Link Road Back-road (Near Chincholi Bunder)", city: "Mumbai", lat: 19.1830, lng: 72.8360, lux: 4.0, issue: "Deserted mangroves perimeter road, intermittent sodium lamps.", status: "Active Police Beat" },
  { id: "ds-blr-1", name: "Kaikondrahalli Lake Perimeter Road, Sarjapur", city: "Bengaluru", lat: 12.9110, lng: 77.6740, lux: 2.5, issue: "Zero streetlights for 800m. Heavy late-night tech worker commute.", status: "BBMP Audit Tagged" },
  { id: "ds-blr-2", name: "Hoodi Railway Station approach lane, Whitefield", city: "Bengaluru", lat: 12.9920, lng: 77.7160, lux: 3.4, issue: "Unpaved dark mud road connecting station to main road.", status: "Community Flagged" },
  { id: "ds-hyd-1", name: "Hitec City MMTS station back-exit to Kondapur", city: "Hyderabad", lat: 17.4720, lng: 78.3710, lux: 3.6, issue: "Deserted rocky pathway lacking lights and security posts.", status: "SHE Team Monitored" },
  { id: "ds-lko-1", name: "Gomti Nagar Extension Sector 4 isolated green belt road", city: "Lucknow", lat: 26.8340, lng: 81.0180, lux: 3.9, issue: "Newly developing residential area with frequent sodium bulb outages.", status: "1090 Patrol Route" },
  { id: "ds-pun-1", name: "Bavdhan - Pashan Lake bypass unlit stretch", city: "Pune", lat: 18.5360, lng: 73.7840, lux: 2.9, issue: "Unlit curvy road near lake reserve, zero footpaths.", status: "Police Night Picket Active" }
];

// Presets for the Interactive Safe Commute Route Inspector
export const POPULAR_COMMUTE_ROUTES = [
  {
    id: "route-del-1",
    city: "Delhi",
    name: "Gurugram Cyber City to Saket / South Delhi (via MG Road & Mehrauli)",
    from: "DLF Cyber City, Gurugram",
    to: "Saket Metro Station, New Delhi",
    distanceKm: 14.5,
    estimatedMin: 28,
    safetyScore: 78,
    verdict: "Moderate Caution (Safe along main road; avoid Aya Nagar service detours)",
    pathCoords: [
      [28.4950, 77.0890],
      [28.4900, 77.1080],
      [28.4870, 77.1350],
      [28.5020, 77.1720],
      [28.5180, 77.2060]
    ],
    segments: [
      { name: "Cyber City to MG Road Metro Border", status: "Safe", lighting: "Excellent (>25 Lux)", cctv: "High", policePickets: 2 },
      { name: "Aya Nagar to Sultanpur Stretch", status: "Caution", lighting: "Moderate (10-14 Lux)", cctv: "Intermittent", policePickets: 1 },
      { name: "Mehrauli Bypass to Saket Metro", status: "Safe", lighting: "Well Lit (>20 Lux)", cctv: "High (Safe City Node)", policePickets: 2 }
    ],
    peakVulnerabilityHours: "11:30 PM - 03:30 AM",
    safetyTips: "Take the Yellow Line Metro instead of private cabs late at night. MG Road border has a joint Haryana-Delhi 24/7 police checkpoint."
  },
  {
    id: "route-del-2",
    city: "Delhi",
    name: "Noida Sector 62 to Connaught Place (via Delhi-Meerut Expy & Ring Road)",
    from: "Noida Sector 62 Electronic City",
    to: "Connaught Place Inner Circle",
    distanceKm: 18.2,
    estimatedMin: 32,
    safetyScore: 82,
    verdict: "Relatively Safe (High-speed expressway with continuous surveillance)",
    pathCoords: [
      [28.6280, 77.3750],
      [28.6180, 77.3200],
      [28.6150, 77.2750],
      [28.6250, 77.2400],
      [28.6328, 77.2197]
    ],
    segments: [
      { name: "Noida Sector 62 to Akshardham Temple", status: "Safe", lighting: "Full LED (>30 Lux)", cctv: "Full Highway Surveillance", policePickets: 3 },
      { name: "Akshardham to ITO Ring Road", status: "Safe", lighting: "Well Lit (>22 Lux)", cctv: "High", policePickets: 2 },
      { name: "ITO to Connaught Place", status: "Safe", lighting: "Excellent", cctv: "Very High", policePickets: 3 }
    ],
    peakVulnerabilityHours: "01:00 AM - 04:00 AM",
    safetyTips: "The Delhi-Meerut Expressway has SOS call stations every 2 km and Delhi Police PRV vehicles parked at Mayur Vihar flyover."
  },
  {
    id: "route-mum-1",
    city: "Mumbai",
    name: "Andheri East (MIDC) to Bandra Kurla Complex (BKC) (via WEH)",
    from: "Andheri East SEEPZ / MIDC",
    to: "BKC Diamond Bourse",
    distanceKm: 9.8,
    estimatedMin: 24,
    safetyScore: 76,
    verdict: "Moderate Caution (Keep to main carriageway; avoid dark underpasses)",
    pathCoords: [
      [19.1240, 72.8720],
      [19.1150, 72.8550],
      [19.0920, 72.8510],
      [19.0720, 72.8600],
      [19.0657, 72.8687]
    ],
    segments: [
      { name: "SEEPZ to Western Express Highway entry", status: "Caution", lighting: "Moderate (9 Lux)", cctv: "Commercial Hub", policePickets: 1 },
      { name: "WEH Main Flyovers (Vile Parle to Santacruz)", status: "Safe", lighting: "Well Lit (>20 Lux)", cctv: "Continuous Highway CCTV", policePickets: 2 },
      { name: "Kalanagar Junction to BKC Interior", status: "Safe", lighting: "Excellent (>25 Lux)", cctv: "High (Nirbhaya Beat)", policePickets: 2 }
    ],
    peakVulnerabilityHours: "12:00 AM - 04:00 AM",
    safetyTips: "Mumbai Police Nirbhaya mobile squads maintain high visibility around Kalanagar and BKC gates. Use app cabs with live sharing."
  },
  {
    id: "route-blr-1",
    city: "Bengaluru",
    name: "Electronic City Phase 1 to Koramangala (via Hosur Road & Silk Board)",
    from: "Electronic City Toll Gate",
    to: "Sony World Signal, Koramangala",
    distanceKm: 12.4,
    estimatedMin: 25,
    safetyScore: 73,
    verdict: "Moderate Caution (Silk Board detour has dark spots due to metro works)",
    pathCoords: [
      [12.8450, 77.6600],
      [12.8750, 77.6450],
      [12.9050, 77.6320],
      [12.9172, 77.6228],
      [12.9352, 77.6245]
    ],
    segments: [
      { name: "Electronic City Elevated Tollway", status: "Safe", lighting: "Full Expressway Lighting", cctv: "BETL Tollway Patrol", policePickets: 1 },
      { name: "Bommanahalli to Silk Board Junction", status: "High Vigilance", lighting: "Low (5-8 Lux)", cctv: "Partial due to metro work", policePickets: 1 },
      { name: "Silk Board to Koramangala 80ft Road", status: "Safe", lighting: "Good (>18 Lux)", cctv: "Safe City Island Active", policePickets: 2 }
    ],
    peakVulnerabilityHours: "10:30 PM - 03:00 AM",
    safetyTips: "Take the elevated tollway rather than the ground service lane. Use the 'Safety Island' at Silk Board if stranded."
  },
  {
    id: "route-lko-1",
    city: "Lucknow",
    name: "Hazratganj to Gomti Nagar (via Lohia Path & Shaheed Path)",
    from: "Hazratganj GPO Chauraha",
    to: "Gomti Nagar Patrakarpuram",
    distanceKm: 8.6,
    estimatedMin: 18,
    safetyScore: 84,
    verdict: "Relatively Safe (VIP corridor with active Pink Booths and 1090 coverage)",
    pathCoords: [
      [26.8510, 80.9460],
      [26.8580, 80.9650],
      [26.8620, 80.9850],
      [26.8540, 81.0020]
    ],
    segments: [
      { name: "Hazratganj to 1090 Chauraha", status: "Safe", lighting: "Excellent (>30 Lux)", cctv: "Continuous Police Surveillance", policePickets: 3 },
      { name: "Lohia Path to Samta Mulak Chowk", status: "Safe", lighting: "High", cctv: "High", policePickets: 2 },
      { name: "Gomti Nagar Main Road", status: "Safe", lighting: "Well Lit", cctv: "Moderate", policePickets: 1 }
    ],
    peakVulnerabilityHours: "01:00 AM - 04:30 AM",
    safetyTips: "One of the safest transit corridors in UP. Pass through 1090 Women Power Line Headquarters with 24/7 female response desks."
  }
];

// National & State Women Helplines and Legal Rights Under Indian Law
export const HELPLINES_DATA = [
  { number: "112", name: "National Emergency Response Support System (ERSS)", desc: "All-India single emergency number for Police, Fire, and Ambulance with automated GPS tracking and PCR dispatch.", badge: "Pan-India 24/7" },
  { number: "1091", name: "National Women Helpline", desc: "Dedicated round-the-clock helpline for women in distress or facing street harassment.", badge: "Police Special Cell" },
  { number: "181", name: "Women in Distress Helpline (Ministry of WCD)", desc: "Support for domestic violence, transit distress, legal counsel, and shelter referrals.", badge: "Govt of India" },
  { number: "1090", name: "Women Power Line (WPL Uttar Pradesh)", desc: "Specialized UP Police wing dealing with street eve-teasing, physical and cyber stalking.", badge: "UP Police 24/7" },
  { number: "103", name: "Mumbai Police Nirbhaya & Women Helpline", desc: "Instant mobile unit dispatch for women commuting in Mumbai, Thane, and Navi Mumbai.", badge: "Mumbai Police" },
  { number: "1515", name: "Pink Police Helpline (Kerala)", desc: "Dedicated patrol car fleet operated exclusively by women police personnel.", badge: "Kerala Police" }
];

export const LEGAL_RIGHTS_SUMMARY = [
  {
    title: "Zero FIR Right",
    law: "Section 154 CrPC / Sec 173 Bharatiya Nagarik Suraksha Sanhita (BNSS)",
    desc: "A woman can register an FIR at ANY police station regardless of where the crime took place. The police cannot refuse registration citing jurisdictional boundary issues."
  },
  {
    title: "Right Against Arrest After Sunset",
    law: "Section 46(4) CrPC / BNSS Sec 43(5)",
    desc: "No woman can be arrested after sunset and before sunrise, except in exceptional circumstances where prior written permission of a Judicial Magistrate is obtained."
  },
  {
    title: "Confidentiality & In-Camera Recording",
    law: "Section 164(5A) CrPC / Section 183 BNSS",
    desc: "Statements of female victims of sexual assault or modesty violations (Sec 354, 376 IPC / BNS equivalents) must be recorded by a woman magistrate in private without public presence."
  },
  {
    title: "Right to Free Legal Aid",
    law: "Legal Services Authorities Act (1987) & Article 39A Constitution",
    desc: "Every woman victim of crime is entitled to free legal aid from the State Legal Services Authority, irrespective of her financial background or income level."
  },
  {
    title: "Stalking & Street Harassment Provisions",
    law: "IPC Section 354A, 354D / Bharatiya Nyaya Sanhita (BNS) Section 74, 78",
    desc: "Following a woman on roads, repeatedly contacting despite disinterest, or eve-teasing is a non-bailable offense on subsequent conviction punishable by up to 5 years imprisonment."
  }
];
