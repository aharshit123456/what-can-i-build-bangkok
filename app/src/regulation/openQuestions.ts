// Open questions R1–R27, summarised by hand from research/OPEN-QUESTIONS.md (the source of record).
// Status: 🟢 → resolved (or decided, when it was a choice rather than an answer), 🔴/🟡 → open, ⚪ → parked.
import type { OpenQuestion } from './types';

const WHERE = 'research/OPEN-QUESTIONS.md';

export const OPEN_QUESTIONS: OpenQuestion[] = [
  {
    id: 'R1', title: 'Is the 30% open space a share of the plot or of the largest floor?',
    question: 'Bylaw ข้อ 52 and MR 33 ข้อ 6 say 30% of the plot; MR 55 ข้อ 33 says 30% of the largest floor. Which base applies?',
    ourReading: 'Check both and take the stricter; 30% of the plot is always at least as strict for the envelope. The plan’s OSR must not fall below the building-control minimum, so max(plan, building control) applies.',
    status: 'resolved', where: WHERE,
  },
  {
    id: 'R2', title: 'Does parking or basement area count toward FAR?',
    question: 'Whether podium and basement parking count as floor area for FAR. Podium parking is a large share of floor area.',
    ourReading: 'It counts. Only extra public parking near listed stations is exempt (plan ข้อ 54). A toggle lets you switch it off.',
    status: 'open', where: WHERE,
  },
  {
    id: 'R3', title: 'How are mechanical floors and roof plant counted?',
    question: 'Whether plant floors and rooftop plant count toward floor area and height.',
    ourReading: 'Roof plant does not count toward floor area but does count toward height. Mechanical floors count.',
    status: 'open', where: WHERE,
  },
  {
    id: 'R4', title: 'Is a condo a “public building” for FAR bonuses?',
    question: 'The open-space and park-and-ride bonuses are for public buildings (อาคารสาธารณะ). Does a condo qualify?',
    ourReading: 'No. The bylaw ข้อ 5(109) list has no residential use, so a condo gets only the affordable-housing, rainwater-retention and energy-conservation bonuses (capped at +20%, FAR 9.6).',
    status: 'resolved', where: WHERE,
  },
  {
    id: 'R5', title: 'Which height datum: ground or road, slab or highest point?',
    question: 'The 23 m high-rise test and the sky plane measure height differently. Which datum does each use?',
    ourReading: 'High-rise test: ground to the roof slab. Sky plane: road level to the highest point. The app shows both heights. The MR 55 rooftop-structure exception is still to be transcribed.',
    status: 'resolved', where: WHERE,
  },
  {
    id: 'R6', title: 'Sky plane: which road governs?',
    question: 'For deep plots, plots with two frontages or access by a private road, which road sets the sky plane?',
    ourReading: 'One road for the whole building: the public road nearest the building (ข้อ 49). On a corner of two unequal roads the wider road governs (MR 55 ข้อ 46) when the plot side on the narrower road is ≤ 60 m, a conservative stand-in for the building-length limit. The app picks it automatically and you can override it; parallel-road relief is a flag only.',
    status: 'resolved', where: WHERE,
  },
  {
    id: 'R7', title: 'Can anything sit over the 6 m fire road, and how high must the access corridor be?',
    question: 'Whether a podium or overhang may extend over the high-rise fire road, and what clear height the 12 m access corridor needs.',
    ourReading: 'Decided for v1: the ring stays fully unroofed at every level and the corridor stays clear. The 5 m clear height belongs to bylaw ข้อ 52(6), not MR 33.',
    status: 'decided', where: WHERE,
  },
  {
    id: 'R8', title: 'Parking ratio: which units count, and does the 120 m² base include parking?',
    question: 'Does “1 space per unit” cover units under 60 m², and does the 1 per 120 m² base exclude the parking area itself?',
    ourReading: 'Both readings are exposed as toggles. Units default to those of 60 m² or more; the area basis defaults to total floor area including parking (the literal text).',
    status: 'open', where: WHERE,
  },
  {
    id: 'R9', title: 'Distance between two high-rises on one plot: 6 m or 12 m?',
    question: 'How far apart two towers on the same plot must be.',
    ourReading: 'Avoided: v1 designs have one tower.',
    status: 'parked', where: WHERE,
  },
  {
    id: 'R10', title: 'Do arterial-road frontage strips cover our test sites?',
    question: 'Bangkok bylaws ban some buildings within 15 m of certain arterial roads. Do any cover Sukhumvit or the test sois?',
    ourReading: 'Not checked. Test plots sit on sois, away from Sukhumvit Road.',
    status: 'open', where: WHERE,
  },
  {
    id: 'R11', title: 'Do airport height surfaces reach our test points?',
    question: 'Whether Suvarnabhumi or Don Mueang height surfaces cap buildings at the test sites.',
    ourReading: 'Thong Lo, Ekkamai and Ari are outside the known zones. The app says “no overlay found”, not “no overlay”.',
    status: 'open', where: WHERE,
  },
  {
    id: 'R12', title: 'Canal setback for a high-rise: MR 55 (3 or 6 m) or MR 33 (6 m)?',
    question: 'MR 55 gives 3 or 6 m from a canal; MR 33 gives 6 m from others’ land. Canal reserve widths are not available as data.',
    ourReading: 'Use the larger value (6 m) for high-rises, with the canal edge chosen by hand.',
    status: 'open', where: WHERE,
  },
  {
    id: 'R13', title: 'How does the MR 33 FAR 10 cap interact with the plan’s FAR and bonus?',
    question: 'Which governs when the plan plus bonuses would exceed FAR 10.',
    ourReading: 'Not relevant in ย.10: the maximum is 9.6.',
    status: 'parked', where: WHERE,
  },
  {
    id: 'R14', title: 'What triggers Bangkok’s 12 m front open space, and what shape is it?',
    question: 'The exact trigger and geometry of the front open space in bylaw ข้อ 52(6) and 53.',
    ourReading: 'Logic validated against the text: it is a connected region, not a blanket strip, and the whole building (podium and tower) is tested.',
    status: 'resolved', where: WHERE,
  },
  {
    id: 'R15', title: 'Subdivided plots share one FAR and OSR',
    question: 'In ย.10, FAR and OSR are summed over all plots split from a parcel already in use. The app cannot know a plot’s history.',
    ourReading: 'Assume a fresh parcel and state it as a limitation.',
    status: 'open', where: WHERE,
  },
  {
    id: 'R16', title: 'Planned road widening lines',
    question: 'If the frontage road is on the plan’s widening list (ข้อ 36, last paragraph), setbacks and distances are measured from the future road line. Are any test sois on that list?',
    ourReading: 'Assumed not on the list (unchecked). Its scope is unclear: it sits inside the road test for gated uses, so it may not reach a pure condo.',
    status: 'open', where: WHERE,
  },
  {
    id: 'R17', title: 'Does the plan’s ข้อ 36 road test apply to a condo?',
    question: 'A pure condo in ย.10 is not a gated use, so only MR 33’s high-rise access rule should apply. Confirm that is how it works in practice.',
    ourReading: 'Pure condo: MR 33 only.',
    status: 'open', where: WHERE,
  },
  {
    id: 'R18', title: 'Planted area: 50% of the open space provided or of the required minimum?',
    question: 'Plan ข้อ 17(2) asks for at least 50% of the open space (พื้นที่ว่าง) to be permeable and planted. Is the base the open space provided or the required minimum? The paved high-rise fire road cannot count as permeable.',
    ourReading: 'Decided 2026-12-05: the default base is the required open space. Under the literal “provided” reading almost every tower on a small plot fails. Whether grass-block pavers on the fire lane count is unverified.',
    status: 'decided', where: WHERE,
  },
  {
    id: 'R19', title: 'Low-rise side distance: stepped or uniform?',
    question: 'MR 55 ข้อ 50 keys on whole-building height; bylaw ข้อ 54 may be read per storey.',
    ourReading: 'Uniform 3 m at every level for a 9–23 m building (the stricter reading).',
    status: 'decided', where: WHERE,
  },
  {
    id: 'R20', title: 'Hotel open space: 10% or 30%?',
    question: 'Is a hotel a public building (10% of the plot, bylaw ข้อ 52(2)) or residential, as temporary residence (30%)?',
    ourReading: '10%.',
    status: 'open', where: WHERE,
  },
  {
    id: 'R21', title: 'Multi-tenant retail podium: department store or commercial building?',
    question: 'Parking at 1 per 20 m² (department store, bylaw ข้อ 5(108)) or 1 per 60 m² (commercial building)?',
    ourReading: '1 per 20 m² (the conservative reading).',
    status: 'open', where: WHERE,
  },
  {
    id: 'R22', title: 'Hotel parking: room bands or the MR 64 rule?',
    question: 'Do bylaw ข้อ 84(2) room bands govern, or MR 64’s hall and commercial-area rule?',
    ourReading: 'Room bands; 1 per 120 m² usually binds anyway.',
    status: 'open', where: WHERE,
  },
  {
    id: 'R23', title: 'Station test: what must be within 500 m of the platform?',
    question: 'For the Z6 use gates (ข้อ 37), must the whole plot, part of it, or the building be within 500 m of the platform edge?',
    ourReading: 'You confirm it with a checkbox; the app has no station data.',
    status: 'open', where: WHERE,
  },
  {
    id: 'R24', title: 'Use gates measure operating area, not floor area',
    question: 'The Z6 retail and office thresholds use operating area (พื้นที่ประกอบการ), which includes ancillary and outdoor areas.',
    ourReading: 'The engine uses the floor area of that use.',
    status: 'open', where: WHERE,
  },
  {
    id: 'R25', title: 'Footprint: ground floor or projection of every floor?',
    question: 'For B3 open space and the Z4 planted base, is the footprint the ground floor or the projection of every floor, including overhangs and bridges?',
    ourReading: 'The projection of every floor: open ground under an overhang does not count as open space.',
    status: 'open', where: WHERE,
  },
  {
    id: 'R26', title: 'Twin buildings: per building or the whole outline?',
    question: 'With two buildings on one plot at the same height, do B8 and the storey count apply per building or to the whole outline?',
    ourReading: 'Storeys are counted once per level; B8 is tested on the combined outline.',
    status: 'open', where: WHERE,
  },
  {
    id: 'R27', title: 'Low-rise or high-rise is taken from the geometry, not intent',
    question: 'A design over 23 m that the designer meant as low-rise (for example a tall single storey): which rules apply?',
    ourReading: 'Decided: the class comes from the design’s slab height and total floor area (C1/C2 as written).',
    status: 'decided', where: WHERE,
  },
];
