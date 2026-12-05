// Jurisdiction-neutral concepts (spec 2026-12-05-rule-registry §3.1): what a rule is about, true in any city.
// `aka` holds general terminology only, never another city's legal values.
import type { Concept } from './types';

export const CONCEPTS: Concept[] = [
  // Classification
  {
    id: 'class.high_rise', name: 'High-rise threshold', group: 'classification',
    plain: 'Codes often put extra rules on buildings above a set height, such as larger setbacks, fire access and a stricter road test. The threshold decides which set of rules your building falls under.',
    measure: 'Height of your design from the ground to its top floor slab, compared with the threshold.',
    aka: ['high-rise building', 'tall building'],
  },
  {
    id: 'class.extra_large', name: 'Extra-large building threshold', group: 'classification',
    plain: 'Some codes treat a building above a set total floor area like a high-rise, whatever its height.',
    measure: 'Floor area of every floor of one building added up, parking included, compared with the threshold.',
  },
  {
    id: 'class.large', name: 'Large building threshold', group: 'classification',
    plain: 'A lower floor-area threshold that switches on extra duties, such as parking and road setbacks.',
    measure: 'Total floor area (and height, where the code uses it), compared with the threshold.',
  },

  // Development potential
  {
    id: 'potential.base', name: 'Floor area ratio (FAR)', group: 'potential', diagram: 'far',
    plain: 'The total floor area you may build, as a multiple of your plot area. It limits how much you build, not where or how tall.',
    measure: 'Counted floor area of every floor of every building on the plot, divided by the plot area.',
    aka: ['FAR', 'FSI (India)', 'plot ratio (UK, Singapore, Hong Kong)', 'floor space ratio'],
  },
  {
    id: 'potential.bonus', name: 'FAR bonus', group: 'potential',
    plain: 'Extra floor area granted in return for something the plan wants, such as affordable housing or rainwater storage. Bonuses usually have a combined cap.',
    measure: 'A percentage added to the base FAR when you switch it on.',
    aka: ['density bonus', 'incentive FAR', 'bonus floor area'],
  },
  {
    id: 'potential.cap', name: 'Absolute FAR cap', group: 'potential',
    plain: 'A ceiling on floor area ratio set by a different law, which applies even if the plan and its bonuses would allow more.',
    measure: 'Counted floor area divided by plot area, compared with the cap.',
  },

  // Open space
  {
    id: 'open_space.ratio_of_floor_area', name: 'Open space ratio (OSR)', group: 'open_space', diagram: 'open_space',
    plain: 'Open ground you must leave, as a share of the floor area you build. The more you build, the more ground must stay open.',
    measure: 'Plot area minus the building footprint, compared with a percentage of total floor area.',
    aka: ['OSR', 'open space ratio'],
  },
  {
    id: 'open_space.planted_share', name: 'Planted, permeable share', group: 'open_space', diagram: 'open_space',
    plain: 'Part of your open ground must be permeable soil with planting, not paving or a roof.',
    measure: 'Open ground minus paved areas, compared with a share of the open space.',
    aka: ['permeable area', 'soft landscaping requirement'],
  },
  {
    id: 'open_space.share_of_plot', name: 'Open space as a share of the plot', group: 'open_space', diagram: 'open_space',
    plain: 'A minimum part of your plot that must stay unbuilt. It caps how much of the plot your building can cover.',
    measure: 'Plot area minus the building footprint, compared with a percentage of the plot area.',
    aka: ['site coverage (its inverse)', 'lot coverage', 'ground coverage'],
  },
  {
    id: 'open_space.definition', name: 'What counts as open space', group: 'open_space',
    plain: 'The definition behind every open-space rule: which ground counts as open. Usually ground with no roof or cover over it.',
    measure: 'Plot area minus the ground projection of every floor.',
  },
  {
    id: 'open_space.front_access', name: 'Front open space', group: 'open_space',
    plain: 'Rules that make sure a building set deep in its plot can still be reached from the road, through open space linked to it.',
    measure: 'How much of the building’s road-facing side lies close to the road.',
  },

  // Use
  {
    id: 'use.permitted', name: 'Permitted use', group: 'use',
    plain: 'Whether the plan allows your building’s use in this zone at all.',
    measure: 'Your chosen use looked up in the zone’s rules.',
    aka: ['permitted use', 'land-use control'],
  },
  {
    id: 'use.size_gate', name: 'Use size gate', group: 'use',
    plain: 'Some uses are allowed only up to a size, unless the site has better road or transit access.',
    measure: 'Floor area (or rooms) of the gated use, compared with the size your site’s access allows.',
  },
  {
    id: 'use.below_ground', name: 'Uses below ground', group: 'use',
    plain: 'Limits on what may go in basements, for example no homes.',
    measure: 'Uses placed on floors below ground level.',
  },

  // Setbacks
  {
    id: 'setback.road', name: 'Road setback', group: 'setbacks', diagram: 'setbacks',
    plain: 'A minimum distance between your building and the road.',
    measure: 'Shortest distance from any floor to the road-facing plot edge.',
    aka: ['front setback', 'building line', 'front yard'],
  },
  {
    id: 'setback.water', name: 'Waterway setback', group: 'setbacks',
    plain: 'A minimum distance between your building and a canal, river or lake.',
    measure: 'Shortest distance from any floor to a plot edge that faces water.',
    aka: ['riparian setback', 'canal setback'],
  },
  {
    id: 'setback.corner_splay', name: 'Corner splay', group: 'setbacks',
    plain: 'At some street corners, a triangle at the corner of the plot must stay free of buildings and fences.',
    measure: 'A triangle cut from the plot corner where two roads meet.',
    aka: ['corner chamfer', 'visibility splay', 'sight triangle'],
  },
  {
    id: 'setback.side_rear', name: 'Side and rear setbacks', group: 'setbacks', diagram: 'setbacks',
    plain: 'Minimum distances between your building and the neighbours’ land.',
    measure: 'Shortest distance from any floor to the plot edges that do not face the road.',
    aka: ['side yard', 'rear yard', 'boundary distance'],
  },
  {
    id: 'setback.all_boundaries', name: 'Setback from every boundary', group: 'setbacks', diagram: 'setbacks',
    plain: 'One distance your building keeps from every plot edge, road and neighbours alike.',
    measure: 'Shortest distance from any floor to every plot edge.',
  },

  // Envelope
  {
    id: 'envelope.sky_plane', name: 'Sky plane', group: 'envelope', diagram: 'sky_plane',
    plain: 'A sloping plane that rises from the road. Your building must stay under it, so it can only get taller as it moves away from the road.',
    measure: 'At each floor, the building’s top compared with the plane’s height at that floor’s point closest to the road.',
    aka: ['daylight plane', 'height-to-road ratio', 'sky exposure plane'],
  },

  // Parking
  {
    id: 'parking.min_stalls', name: 'Minimum parking', group: 'parking',
    plain: 'The fewest parking spaces you must provide for the size and use of your building.',
    measure: 'Spaces required from floor area and from units or rooms, compared with the spaces your design provides.',
    aka: ['parking standard', 'parking ratio'],
  },

  // Environment
  {
    id: 'environment.impact_assessment', name: 'Environmental impact assessment', group: 'environment',
    plain: 'Projects above a size need an environmental study before a permit. It adds time and may add conditions.',
    measure: 'A flag from unit count and floor area; it does not change the geometry.',
    aka: ['EIA', 'environmental assessment'],
  },

  // Access
  {
    id: 'access.frontage_road', name: 'Frontage and road width', group: 'access',
    plain: 'Large or tall buildings may need a minimum length of plot along a road of a minimum width.',
    measure: 'Length of the road-facing plot edge and the road’s right-of-way width.',
    aka: ['access road requirement', 'road frontage'],
  },
  {
    id: 'access.corridor', name: 'Access corridor', group: 'access', diagram: 'access_corridor',
    plain: 'A clear strip from the road to the building, so fire engines can reach it.',
    measure: 'A strip of fixed width from the frontage to the building, kept free of floors.',
    aka: ['fire access route', 'emergency vehicle access'],
  },
  {
    id: 'fire.access_ring', name: 'Fire access ring', group: 'access', diagram: 'fire_ring',
    plain: 'A clear, unroofed lane all around a building, so fire engines can drive around it.',
    measure: 'A band of fixed width around the footprint, kept free of floors above it.',
    aka: ['fire lane', 'fire tender access'],
  },

  // Overlays
  {
    id: 'overlay.height', name: 'Height overlay', group: 'overlay',
    plain: 'Extra height limits in mapped areas, such as around heritage sites, palaces or airports, on top of the zone rules.',
    measure: 'Whether the plot lies inside a mapped overlay area.',
    aka: ['height control area', 'airport obstacle surfaces'],
  },
  {
    id: 'overlay.frontage_strip', name: 'Road frontage strip', group: 'overlay',
    plain: 'A strip along certain roads in which some building types or heights are banned.',
    measure: 'Whether the plot touches a listed strip along a named road.',
  },

  // Geometry and data checks
  {
    id: 'geometry.inside_plot', name: 'Building inside the plot', group: 'geometry',
    plain: 'Every floor of your design must sit inside the plot boundary. A check on the design, not a law.',
    measure: 'Each floor plate minus the plot polygon must leave no area.',
  },
  {
    id: 'geometry.zone_supported', name: 'Zone supported', group: 'geometry',
    plain: 'Rules are encoded only for some zones. Anywhere else, results are for illustration only.',
    measure: 'The zone at the plot centroid, compared with the zones that have rule data.',
  },
  {
    id: 'geometry.road_identified', name: 'Governing road identified', group: 'geometry',
    plain: 'Road-based rules need a road. If none is found near the plot, the road width is a default and results stay open.',
    measure: 'Whether a mapped road was found near the frontage edge.',
  },
  {
    id: 'geometry.single_zone', name: 'Plot inside one zone', group: 'geometry',
    plain: 'A plot that crosses a zone boundary may fall under two sets of rules.',
    measure: 'Points sampled along the plot edges, each looked up in the zoning map.',
  },

  // Modelling assumptions
  {
    id: 'assumption.parapet', name: 'Parapet allowance', group: 'assumption',
    plain: 'Your building’s highest point sits above its top floor slab. A fixed allowance stands in for the parapet where a rule measures to the highest point.',
    measure: 'A fixed height added above each floor’s slab.',
  },
  {
    id: 'assumption.stall_area', name: 'Floor area per parking stall', group: 'assumption',
    plain: 'A planning estimate of floor area per car, including aisles. It is not a legal test.',
    measure: 'Stalls multiplied by a fixed area, or parking floor area divided by it.',
  },
  {
    id: 'assumption.unit_size', name: 'Default unit size', group: 'assumption',
    plain: 'The average unit size used to count units from floor area when you have not set one.',
    measure: 'Residential floor area divided by the unit size, rounded down.',
  },
];
