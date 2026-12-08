/**
 * Safety guides. General guidance only: written for SafeMap, not an official instruction, and not tailored
 * to any country's laws or services. Each guide has the same structure so it can be read quickly under stress.
 */
export const GUIDES_UPDATED = '2026-12-07';

export const GUIDES = [
  {
    id: 'lost', title: 'Getting lost', group: 'On the move', tags: ['navigation', 'map', 'phone battery', 'directions'],
    summary: 'Stay calm, stop moving away from where you were, and get a reliable position fix before choosing a direction.',
    immediate: ['Stop and breathe. Walking fast in the wrong direction makes things worse.', 'Move to a lit, public place such as a shop, hotel lobby or station if the area feels isolated.'],
    steps: [
      'Open a map app or SafeMap and check your position. Offline maps downloaded before the trip still show your location without data.',
      'Look for fixed landmarks (street signs, station names, shop names) and note them. They help anyone you call to find you.',
      'Ask staff in a shop, hotel, pharmacy or transport office rather than a stranger on the street.',
      'If your phone battery is low, turn on battery saver, lower screen brightness and close other apps. Send your location to someone you trust now.',
      'If you have no signal, go back to the last place you were sure of, or to a main road or busy area.',
      'Use a licensed taxi or the transport service staff recommend if you decide to leave on a vehicle.'
    ],
    avoid: ['Following a stranger who offers to "show you the way".', 'Taking shortcuts through empty or poorly lit areas.', 'Letting your battery run to zero before asking for help.'],
    emergency: ['You feel threatened or are being followed.', 'You are injured, ill, or in extreme heat or cold with no shelter.', 'It is night and you are somewhere remote with no way to leave.'],
    reminders: ['Save your accommodation address (in the local language) in Notes before you travel.', 'Carry a small paper card with your hotel name and a contact number.']
  },
  {
    id: 'followed', title: 'Feeling followed', group: 'Personal safety', tags: ['stalking', 'following', 'harassment', 'night'],
    summary: 'Trust your instincts. Head towards people and light, and get help early rather than late.',
    immediate: ['Do not go home or to your accommodation if you think you are being followed.', 'Move towards a busy, lit place with other people and staff.'],
    steps: [
      'Check calmly: cross the road, change direction, or enter a shop. See whether the person does the same.',
      'Go into an open business (shop, restaurant, hotel, pharmacy, petrol station) and tell the staff you think you are being followed.',
      'Call the local emergency number if the person stays near you. Describe where you are first, then what is happening.',
      'Keep your phone in your hand and tell someone you trust where you are. Staying on a call can deter a person.',
      'Note what you can: clothing, height, direction they went, vehicle registration. Do not confront them.',
      'If you are driving, drive to a police station or busy public place. Do not stop at home.'
    ],
    avoid: ['Walking into a quiet street, car park or building entrance.', 'Wearing both earphones so you cannot hear what is behind you.', 'Confronting or arguing with the person.'],
    emergency: ['The person approaches you, touches you or will not leave.', 'You are being followed by a vehicle.', 'You feel in danger for any reason. You do not need proof.'],
    reminders: ['Tell someone your route before walking at night and message when you arrive.', 'Agree a code word with a friend that means "call me and stay on the line".']
  },
  {
    id: 'threat', title: 'Personal threats and assault', group: 'Personal safety', tags: ['assault', 'robbery', 'attack', 'violence', 'mugging', 'harassment', 'threat'],
    summary: 'Your safety matters more than your belongings. Get away, get to people, get help, and keep evidence when you are safe.',
    immediate: ['Get out of danger. Run or move towards people and light if you can do so safely.', 'Call the local emergency number as soon as you are able.'],
    steps: [
      'If someone demands money or a phone, giving it up is usually safer than resisting. Property can be replaced.',
      'Make noise. Shouting "fire" or "call the police" tends to draw more attention than shouting "help". A personal alarm can also help.',
      'Move to a shop, hotel, or group of people. Ask staff to call the police and stay with you.',
      'When safe, write down or record everything you remember: time, place, description, direction taken.',
      'Seek medical care even if injuries seem minor. Ask for the examination to be documented.',
      'Report to the police when you are ready. You can ask to be accompanied by a friend, a consular officer or a support service.',
      'Contact a trusted person. Support services for people who have been assaulted exist in most countries.'
    ],
    avoid: ['Chasing someone who has taken something.', 'Washing or changing clothes before medical care if you may want to report a physical or sexual assault.', 'Blaming yourself. What happened is not your fault.'],
    emergency: ['Someone has a weapon or you are injured.', 'A sexual assault has occurred.', 'You or anyone nearby is in immediate danger.'],
    reminders: ['SafeMap cannot send an alert for you. Call, or use the message you prepared in the Emergency Center.', 'Many countries have a dedicated helpline for people experiencing violence. Check the Emergency Center for your country.']
  },
  {
    id: 'disruption', title: 'Travel disruptions', group: 'Travel', tags: ['flight', 'cancelled', 'delay', 'strike', 'stranded', 'missed connection'],
    summary: 'Cancelled flights, strikes and missed connections are stressful but usually solvable. Act early and keep records.',
    immediate: ['Make sure you are safe, warm and have water and a way to charge your phone.', 'Do not wait in a long queue as your only option. Use the airline or operator app, phone or social media at the same time.'],
    steps: [
      'Check the operator app or website for rebooking options. Rebooking yourself is often fastest.',
      'Contact the operator and ask for rebooking, a refund and, where applicable, meals or accommodation. Ask for it in writing.',
      'Keep every receipt for food, transport and hotels, plus screenshots of cancellation notices.',
      'Contact your travel insurer early. Many policies require you to report before you spend money.',
      'Tell your accommodation and a trusted contact about the new arrival time.',
      'If you must wait overnight, choose a well-lit public area or book a room in a reputable hotel. Keep your valuables close.'
    ],
    avoid: ['Accepting rides from unlicensed drivers offering to "help" at the airport or station.', 'Giving card details to anyone who calls you about your booking. Contact the operator through its official channels.', 'Leaving luggage unattended.'],
    emergency: ['You are stranded somewhere unsafe, in extreme weather, or you are ill.', 'There is a security incident or unrest nearby.'],
    reminders: ['Register with your country\'s travel advisory or embassy notification service if it has one.', 'Keep a copy of your insurance policy number and emergency line in Notes (works offline).']
  },
  {
    id: 'documents', title: 'Losing important documents', group: 'Travel', tags: ['passport', 'visa', 'id', 'wallet', 'cards', 'stolen'],
    summary: 'Report it, block what can be blocked, and contact your embassy for passports.',
    immediate: ['Retrace your steps and ask at the last place you had the item.', 'Cancel cards straight away if a wallet is lost or stolen.'],
    steps: [
      'Report the loss or theft to the local police and ask for a written report. You will need it for insurance and replacement documents.',
      'Call your bank or card issuer to block cards. Keep their international number saved offline.',
      'Passport: contact your country\'s embassy or consulate. They can issue an emergency travel document. Bring photos and any copies you have.',
      'Tell your accommodation, airline and insurer.',
      'Change passwords for accounts linked to a lost phone or wallet if relevant.',
      'Check whether you need to inform the immigration authority about a lost visa or entry stamp.'
    ],
    avoid: ['Paying anyone who promises to "fix" documents quickly outside official channels.', 'Posting photos of replacement paperwork or card numbers online.'],
    emergency: ['Your documents were taken with threats or violence.', 'You cannot leave a country and are in danger or without shelter.'],
    reminders: ['Before travelling, keep scanned copies of your passport, visa and insurance in a place you can open offline (SafeMap Notes works offline).', 'Carry a second payment card in a separate place.']
  },
  {
    id: 'phone', title: 'Losing your phone', group: 'Digital', tags: ['phone', 'stolen', 'sim', 'find my', 'lock'],
    summary: 'Lock or erase the phone, secure your accounts, then block the SIM.',
    immediate: ['Use another device to lock the phone: Find My (Apple) or Find Hub (Google).', 'Do not go back to a risky place to try to retrieve it.'],
    steps: [
      'Use the finding service to mark the phone as lost, display a message and lock it.',
      'If you cannot recover it, erase it remotely. This removes your data from the phone.',
      'Contact your mobile operator to suspend the SIM and ask for a replacement. This stops calls, texts and two-factor codes going to someone else.',
      'Change passwords for email, banking and social accounts, starting with your main email. Sign out of all sessions.',
      'Tell your bank. Remove cards from mobile wallets using the account website.',
      'Report a theft to the police and keep the report number. Your insurer may ask for it.',
      'Tell trusted contacts to ignore unusual messages from your number for a while.'
    ],
    avoid: ['Clicking links in messages claiming your phone was found. These are often phishing.', 'Entering your password on any page you reached through a text message.'],
    emergency: ['The phone was taken in a robbery with threats or violence.', 'You are stranded with no means of contacting anyone. Ask staff at a shop or hotel to call for you.'],
    reminders: ['Turn on a screen lock and the device-finding feature before you travel.', 'Write down two trusted phone numbers on paper. SafeMap contacts are stored on the phone itself, so sign in and sync if you want a copy elsewhere.']
  },
  {
    id: 'medical', title: 'Medical emergencies', group: 'Health', tags: ['injury', 'ill', 'ambulance', 'first aid', 'unconscious', 'bleeding', 'chest pain'],
    summary: 'Call emergency services first for anything serious. Give clear information and follow the dispatcher\'s instructions.',
    immediate: ['Check for danger to you and the person, then call the local emergency number.', 'Say where you are, what happened and how many people are hurt. Stay on the line.'],
    steps: [
      'Follow the call-taker\'s instructions. They can guide you through first aid.',
      'If someone is unresponsive and not breathing normally, the dispatcher may tell you to start chest compressions. Follow them.',
      'For heavy bleeding, press firmly on the wound with a clean cloth and keep pressing.',
      'Do not move a person with a possible head, neck or back injury unless they are in immediate danger.',
      'Keep the person warm and calm. Do not give food or drink to someone who may need surgery or is drowsy.',
      'Send someone to meet the ambulance and show the way if possible.',
      'Take medication names and any allergies to the hospital. Your SafeMap emergency profile can store these (optional).'
    ],
    avoid: ['Driving yourself if you have chest pain, severe bleeding or are faint.', 'Giving medication that was not prescribed to the person.', 'Leaving the person alone if it can be avoided.'],
    emergency: ['Trouble breathing, chest pain, stroke signs, severe bleeding, seizure, unconsciousness, severe allergic reaction, serious injury. When unsure, call.'],
    reminders: ['In many countries the emergency number differs from the ambulance number. Check the Emergency Center for your location.', 'SafeMap does not give medical advice. This is general first-response guidance, not a substitute for training.']
  },
  {
    id: 'disaster', title: 'Natural disasters', group: 'Travel', tags: ['earthquake', 'flood', 'storm', 'fire', 'wildfire', 'tsunami', 'hurricane', 'evacuation'],
    summary: 'Know the local warning system, move to safety early, and follow official instructions.',
    immediate: ['Follow official alerts and instructions from local authorities.', 'Move to the safest nearby place for the hazard. Do not wait to see if it gets worse.'],
    steps: [
      'Earthquake: drop, cover and hold on under sturdy furniture or against an inside wall. Stay away from windows. After shaking stops, move outside carefully if the building is damaged.',
      'Flood: move to higher ground. Do not walk or drive through floodwater, because it can be deeper and faster than it looks.',
      'Wildfire or smoke: leave early if told to. Close windows and doors when you leave and follow marked evacuation routes.',
      'Tsunami: if you feel a strong earthquake near the coast, or hear an official warning, move inland and uphill without waiting.',
      'Storm or hurricane: shelter in a sturdy building away from windows. Charge your phone and keep water and basic supplies.',
      'Tell a trusted contact where you are and that you are safe once you can.',
      'Contact your accommodation and embassy for assistance if you are cut off or need to leave the area.'
    ],
    avoid: ['Returning to a damaged building until authorities say it is safe.', 'Sheltering in lifts.', 'Spreading unverified rumours. Use official sources.'],
    emergency: ['People are trapped or injured.', 'You are in an evacuation zone or cannot reach safety.', 'There is a gas leak, fire or collapsed structure.'],
    reminders: ['On arrival, ask your accommodation about local hazards and evacuation routes.', 'Keep your phone charged and a power bank with you in hazard-prone areas. Offline mode in SafeMap shows your saved contacts and guides without signal.']
  },
  {
    id: 'accommodation', title: 'Unsafe accommodation', group: 'Travel', tags: ['hotel', 'airbnb', 'hostel', 'lock', 'host', 'landlord', 'room'],
    summary: 'If a place feels wrong, you are allowed to leave. Check the basics when you arrive.',
    immediate: ['If you feel in danger, leave and go to a public place. Your belongings can be collected later.', 'Contact the booking platform or hotel reception about safety concerns.'],
    steps: [
      'On arrival, check that the door and windows lock properly and that there is a working smoke alarm. Note the nearest exits.',
      'Check that the address matches your booking and that the host or reception can be reached.',
      'Share the address and host contact with someone you trust. You can save it in SafeMap Notes.',
      'If the room does not match the listing or feels unsafe, ask for another room or request a refund through the platform right away. Take photos.',
      'If you decide to leave, take your valuables and documents first.',
      'Report serious problems to the booking platform and, if appropriate, the police.'
    ],
    avoid: ['Leaving documents or valuables visible.', 'Letting unfamiliar people into your room.', 'Agreeing to pay outside the platform when asked by a host.'],
    emergency: ['A host or other person is threatening you, entering without permission or preventing you from leaving.', 'Fire, gas smell or medical emergency.'],
    reminders: ['Read recent reviews, check that the property has a registered business listing where one is expected, and keep payment inside the booking platform.']
  },
  {
    id: 'transport', title: 'Public transport safety', group: 'On the move', tags: ['bus', 'train', 'metro', 'taxi', 'ride share', 'rideshare', 'station'],
    summary: 'Choose busy, staffed options, stay aware of your surroundings and know how to ask for help.',
    immediate: ['If someone makes you uncomfortable, move seats, move to a different carriage or get off at a busy stop.', 'Tell staff or the driver. They can often intervene or call for help.'],
    steps: [
      'Wait at well-lit, staffed stops and stations where possible. Check the timetable before you leave so you wait less.',
      'Sit near the driver or in a carriage with other people, rather than an empty one.',
      'Keep bags closed and in front of you in crowded areas. Pickpockets favour crowds and distractions.',
      'Taxis and ride-hailing: confirm the car, plate and driver match the app before you get in. Share the trip with a contact. Sit in the back seat.',
      'In licensed taxis, agree the fare or check that the meter is running. Use official ranks at airports and stations.',
      'If you feel unsafe in a vehicle, ask to be let out in a busy place. Call the emergency number if you are held against your will.'
    ],
    avoid: ['Accepting rides from drivers who approach you.', 'Falling asleep in an empty carriage or vehicle at night.', 'Telling a driver your full itinerary or where you are staying.'],
    emergency: ['You are being assaulted or threatened.', 'A driver will not stop or is going the wrong way and you cannot get out.'],
    reminders: ['Many transit systems have an emergency button or helpline posted inside vehicles. Note it when you board.', 'Keep your phone charged for the return trip.']
  },
  {
    id: 'night', title: 'Night-time travel', group: 'On the move', tags: ['night', 'dark', 'walking', 'late', 'lighting', 'alone'],
    summary: 'Plan the whole journey before you leave, including the last part to your door.',
    immediate: ['Choose busy, well-lit routes even if they are longer.', 'Tell someone your route and expected arrival time.'],
    steps: [
      'Plan your route and your way home before you go out. Book a licensed taxi or ride in advance when possible.',
      'Charge your phone and carry a power bank. Check that SafeMap shows your emergency contacts and your local emergency number.',
      'Walk facing traffic on lit main roads. Avoid shortcuts through parks, alleys and car parks.',
      'Keep one ear free of headphones and your phone out of sight unless you need it.',
      'Have keys ready before you reach your door. Look around when you arrive.',
      'Message your contact when you are home safe.'
    ],
    avoid: ['Walking alone while very tired or drunk.', 'Accepting drinks you did not see poured or leaving drinks unattended.', 'Sharing your live location publicly.'],
    emergency: ['Someone is following, threatening or touching you.', 'You are injured or cannot find your way home.'],
    reminders: ['SafeMap\'s Street lighting layer shows what OpenStreetMap volunteers have recorded about lit roads. Unmapped does not mean unlit.', 'Route comparison on the Plan page shows lit, unlit and unknown lengths separately. It never labels a route safe.']
  },
  {
    id: 'scams', title: 'Online travel scams', group: 'Digital', tags: ['scam', 'fraud', 'phishing', 'booking', 'fake', 'payment', 'wifi'],
    summary: 'Scammers target travellers who are rushed, tired or in unfamiliar places. Slow down and verify through official channels.',
    immediate: ['Stop. Do not send more money or codes.', 'If you paid, call your bank or card issuer right away to dispute or block the payment.'],
    steps: [
      'Book through official websites and apps. Type the address yourself rather than following ads or messages.',
      'Be careful with "too good" prices, requests to pay by bank transfer, gift cards or cryptocurrency, and urgent deadlines.',
      'Check that messages about your booking match the details on the official booking site, not those in the message.',
      'Do not share one-time passcodes or card PINs with anyone, including people claiming to be your bank or the hotel.',
      'Use a card (rather than debit) where possible, as it often gives stronger dispute rights.',
      'Report the scam to the booking platform, your bank and the police or national fraud service.',
      'Change passwords if you entered them on a suspicious site.'
    ],
    avoid: ['Public Wi-Fi for banking without a VPN or your own mobile data.', 'Clicking links in unexpected SMS or WhatsApp messages about your trip.', 'Paying a "taxi" or "tour" in advance to a stranger.'],
    emergency: ['You are being threatened or blackmailed. Contact the police.', 'Someone has taken your documents or money in person with force.'],
    reminders: ['Official organisations rarely ask for money by gift card.', 'Keep screenshots of the listing, messages and receipts.']
  },
  {
    id: 'digital', title: 'Personal digital security', group: 'Digital', tags: ['password', 'privacy', 'two factor', '2fa', 'location sharing', 'public wifi', 'backup'],
    summary: 'A few habits protect your accounts, messages and location while travelling.',
    immediate: ['If an account is compromised, change its password from a trusted device and sign out all sessions.', 'Turn on two-factor authentication for email first.'],
    steps: [
      'Use a password manager and a unique password for each account, especially your email.',
      'Turn on two-factor authentication using an authenticator app or a security key where possible.',
      'Keep your phone and apps updated and use a screen lock.',
      'Be selective about sharing live location. Share with specific trusted contacts, for a limited time.',
      'Avoid public USB charging ports and use your own charger and cable.',
      'Back up photos and documents before you travel and store a copy somewhere you can reach if your phone is lost.',
      'Review app permissions. Turn off location for apps that do not need it.'
    ],
    avoid: ['Reusing the same password.', 'Posting boarding passes, passport pages or your live itinerary online.', 'Connecting to open Wi-Fi networks you do not recognise.'],
    emergency: ['Someone is using intimate images or personal information to threaten you. Contact the police and a support service.'],
    reminders: ['SafeMap stores contacts, notes and trips on your device. Sign in to sync them to your account (encrypted on the server) or export a copy.', 'You can delete all SafeMap data from Settings at any time.']
  }
];

export const GUIDE_GROUPS = [...new Set(GUIDES.map(g => g.group))];
export const getGuide = (id) => GUIDES.find(g => g.id === id);
