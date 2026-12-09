/**
 * Checklist templates for the travel planner. The list adapts to the trip's answers; every item is a
 * plain reminder (general guidance), not a legal or medical requirement.
 */
const item = (id, text, group) => ({ id, text, group });

export const TRIP_QUESTIONS = [
  { key: 'international', label: 'Travelling to another country' },
  { key: 'solo', label: 'Travelling alone' },
  { key: 'nightArrival', label: 'Arriving or leaving after dark' },
  { key: 'medication', label: 'Taking regular medication or have a health condition' },
  { key: 'driving', label: 'Driving or renting a vehicle' },
  { key: 'children', label: 'Travelling with children' }
];

export function buildChecklist(opts = {}) {
  const items = [
    item('doc-id', 'Passport or photo ID, valid for the whole trip', 'Documents'),
    item('doc-copies', 'Copies of ID, tickets and insurance saved where you can open them offline', 'Documents'),
    item('doc-tickets', 'Tickets and booking confirmations saved offline', 'Documents'),
    item('money-cards', 'At least two ways to pay, kept in separate places', 'Money'),
    item('money-bank', 'Bank told about travel if your bank asks for that; international card number saved', 'Money'),
    item('health-aid', 'Basic first aid and any personal items you need', 'Health'),
    item('tech-charge', 'Phone charger and power bank packed', 'Phone and tech'),
    item('tech-lock', 'Phone screen lock and device-finding turned on', 'Phone and tech'),
    item('tech-offline', 'Maps and tickets downloaded for offline use', 'Phone and tech'),
    item('tech-backup', 'Photos and documents backed up', 'Phone and tech'),
    item('safe-contacts', 'Trusted contacts added in SafeMap and told your plans', 'Safety'),
    item('safe-numbers', 'Local emergency numbers for your destination checked and saved', 'Safety'),
    item('safe-address', 'Accommodation address saved (also in the local language if possible)', 'Safety'),
    item('safe-itinerary', 'Itinerary shared with a trusted contact', 'Safety'),
    item('stay-confirm', 'Accommodation booking confirmed directly with the host or hotel', 'Accommodation'),
    item('stay-checkin', 'Check-in time and late arrival arrangements confirmed', 'Accommodation'),
    item('move-airport', 'Plan for getting from the arrival point to your accommodation', 'Transport'),
    item('arrive-message', 'Message a trusted contact when you arrive safely', 'On arrival'),
    item('arrive-exits', 'Check door locks and exits at your accommodation', 'On arrival'),
    item('arrive-local', 'Ask your host or reception about areas to avoid and local transport', 'On arrival'),
    item('return-confirm', 'Return transport and check-out time confirmed', 'Return journey'),
    item('return-docs', 'Documents and valuables repacked and checked', 'Return journey'),
    item('return-home', 'Plan for the last part of the journey home, especially if late', 'Return journey')
  ];
  if (opts.international) {
    items.push(
      item('int-visa', 'Visa or entry requirements checked on the official government site', 'Documents'),
      item('int-insurance', 'Travel insurance bought and its emergency number saved', 'Documents'),
      item('int-embassy', 'Address and phone of your embassy or consulate saved', 'Safety'),
      item('int-advice', 'Official travel advice for the destination read', 'Safety'),
      item('int-sim', 'Phone plan, roaming or local SIM arranged', 'Phone and tech'),
      item('int-vaccines', 'Health requirements for the destination checked with a health professional', 'Health')
    );
  }
  if (opts.solo) {
    items.push(
      item('solo-checkin', 'Agree regular check-in times with a trusted contact', 'Safety'),
      item('solo-codeword', 'Agree a code word that means "call me now"', 'Safety'),
      item('solo-share', 'Share your accommodation details and itinerary with two people', 'Safety')
    );
  }
  if (opts.nightArrival) {
    items.push(
      item('night-transport', 'Pre-booked licensed transport for arrival or departure after dark', 'Transport'),
      item('night-late', 'Accommodation told about your late arrival; reception hours checked', 'Accommodation'),
      item('night-route', 'Well-lit route to the accommodation identified', 'Safety')
    );
  }
  if (opts.medication) {
    items.push(
      item('med-supply', 'Enough medication for the trip plus extra days', 'Health'),
      item('med-letter', 'Prescription or letter from your doctor, in original packaging', 'Health'),
      item('med-rules', 'Rules for carrying your medication into the destination checked', 'Health')
    );
  }
  if (opts.driving) {
    items.push(
      item('drive-licence', 'Driving licence and any permit needed at the destination', 'Documents'),
      item('drive-insurance', 'Vehicle insurance and breakdown cover checked', 'Transport'),
      item('drive-rules', 'Local driving rules and speed limits reviewed', 'Transport')
    );
  }
  if (opts.children) {
    items.push(
      item('kid-id', 'Child ID, and any permission letters needed for travel', 'Documents'),
      item('kid-contact', 'Child carries your contact details and accommodation address', 'Safety'),
      item('kid-meet', 'Agree where to meet if separated', 'Safety')
    );
  }
  return items;
}

export const CHECKLIST_GROUP_ORDER = ['Documents', 'Money', 'Health', 'Phone and tech', 'Safety', 'Accommodation', 'Transport', 'On arrival', 'Return journey'];

// Emergency-readiness checklist (not tied to a trip)
export const EMERGENCY_CHECKLIST = [
  item('em-contact', 'At least one trusted contact saved in SafeMap', 'Contacts'),
  item('em-primary', 'A primary emergency contact chosen', 'Contacts'),
  item('em-numbers', 'Emergency numbers for where you are checked', 'Numbers'),
  item('em-message', 'Emergency message reviewed so it is ready to send', 'Message'),
  item('em-profile', 'Optional emergency profile filled in (name, notes, medical information you choose to add)', 'Profile'),
  item('em-offline', 'App installed or opened once online, so guides and contacts work offline', 'Offline'),
  item('em-battery', 'Phone charged and a power bank available', 'Phone'),
  item('em-location', 'Location sharing method agreed with your trusted contacts', 'Contacts')
];
